process.env.JWT_SECRET = 'rodic_backend_test_secret_key_at_least_32_chars';
process.env.ENGINEER_REGISTRATION_KEY = 'rodic_test_engineer_registration_key';
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/userModel');
const RFI = require('../src/models/rfiModel');
const AuditLog = require('../src/models/auditModel');
const Holiday = require('../src/models/holidayModel');
const honestTime = require('../src/services/honestTime');

const mongoUri =
  process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/rodic_assignment_test';
let contractorToken;
let engineerToken;

async function register(email, role) {
  let registration = request(app)
    .post('/api/v1/users/register')
    .send({ name: role, email, password: 'TestPass123!', role });
  if (role === 'engineer') {
    registration = registration.set(
      'x-engineer-registration-key',
      process.env.ENGINEER_REGISTRATION_KEY
    );
  }
  const response = await registration;
  expect(response.status).toBe(201);
  return response.body.token;
}

async function createRFI() {
  const response = await request(app)
    .post('/api/v1/rfis')
    .set('Authorization', `Bearer ${contractorToken}`)
    .send({
      package: 'Package test',
      chainageFrom: 1,
      chainageTo: 2,
      layer: 'Subgrade',
      description: `Test RFI ${new mongoose.Types.ObjectId()}`,
      assignedEngineer: 'engineer@test.invalid',
    });
  expect(response.status).toBe(201);
  return response.body.data.rfi;
}

beforeAll(async () => {
  await mongoose.connect(mongoUri);
  contractorToken = await register('contractor@test.invalid', 'contractor');
  engineerToken = await register('engineer@test.invalid', 'engineer');
});

afterEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
  contractorToken = await register('contractor@test.invalid', 'contractor');
  engineerToken = await register('engineer@test.invalid', 'engineer');
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('requires authentication and enforces the RFI workflow with audit history', async () => {
  const unauthorized = await request(app).get('/api/v1/rfis');
  expect(unauthorized.status).toBe(401);

  const rfi = await createRFI();
  const submit = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(submit.status).toBe(200);
  expect(submit.body.data.rfi.status).toBe('Submitted');

  const inspect = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ gpsLocation: { lat: 10, lng: 20 } });
  expect(inspect.status).toBe(200);
  expect(inspect.body.data.rfi.status).toBe('Inspected');

  const approve = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/approve`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ reason: 'Meets requirements' });
  expect(approve.status).toBe(200);
  expect(approve.body.data.rfi.status).toBe('Approved');

  const details = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(details.status).toBe(200);
  expect(details.body.data.audit.map((entry) => entry.action)).toEqual(
    expect.arrayContaining(['create', 'submit', 'status_change', 'approve'])
  );
  const reasonChange = details.body.data.audit.find(
    (entry) => entry.field === 'decisionReason' && entry.newValue === 'Meets requirements'
  );
  expect(reasonChange).toMatchObject({
    action: 'update',
    oldValue: null,
    newValue: 'Meets requirements',
    changedBy: inspect.body.data.rfi.assignedEngineer,
  });
});

test('public registration cannot grant the engineer role without an administrator key', async () => {
  const response = await request(app)
    .post('/api/v1/users/register')
    .send({
      name: 'Untrusted engineer',
      email: 'untrusted-engineer@test.invalid',
      password: 'TestPass123!',
      role: 'engineer',
    });
  expect(response.status).toBe(403);
});

test('engineers can register a private push token and obtain a signed time reference', async () => {
  const token = 'ExponentPushToken[test-device-token]';
  const registration = await request(app)
    .post('/api/v1/users/push-token')
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ token });
  expect(registration.status).toBe(200);

  const engineer = await User.findOne({ email: 'engineer@test.invalid' }).select('+pushTokens');
  expect(engineer.pushTokens).toContain(token);

  const profile = await request(app)
    .get('/api/v1/users/me')
    .set('Authorization', `Bearer ${engineerToken}`);
  expect(profile.body.data.user.pushTokens).toBeUndefined();
  const removal = await request(app)
    .delete('/api/v1/users/push-token')
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ token });
  expect(removal.status).toBe(200);

  const phoneTime = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  const timeProofResponse = await request(app)
    .post('/api/v1/users/time-proof')
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ phoneTime });
  expect(timeProofResponse.status).toBe(200);
  expect(timeProofResponse.body.data.timeProof).toEqual(expect.any(String));

  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  const sync = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'signed-clock-proof',
      localDecision: { action: 'approve' },
      phoneTime,
      trustedTimeProof: timeProofResponse.body.data.timeProof,
    });
  expect(sync.status).toBe(200);
  expect(sync.body.data.rfi.suspiciousClock).toBe(true);
});

test('engineer assignment accepts email and scopes engineer access to assigned RFIs', async () => {
  const rfi = await createRFI();
  expect(rfi.assignedEngineer).toBeTruthy();
  expect(rfi.assignedEngineerName).toBe('engineer');
  expect(rfi.assignedEngineerEmail).toBe('engineer@test.invalid');

  const assignedList = await request(app)
    .get('/api/v1/rfis')
    .set('Authorization', `Bearer ${engineerToken}`);
  expect(assignedList.status).toBe(200);
  expect(assignedList.body.data.rfis.map((item) => item._id)).toContain(rfi._id);

  const otherEngineerToken = await register('other-engineer@test.invalid', 'engineer');
  const updated = await request(app)
    .patch(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`)
    .send({
      assignedEngineer: 'other-engineer@test.invalid',
      location: 'Updated test location',
    });
  expect(updated.status).toBe(200);
  expect(updated.body.data.rfi.assignedEngineerEmail).toBe('other-engineer@test.invalid');
  expect(updated.body.data.rfi.location).toBe('Updated test location');

  const deniedDetail = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${otherEngineerToken}`);
  expect(deniedDetail.status).toBe(200);

  const previousEngineerDetail = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${engineerToken}`);
  expect(previousEngineerDetail.status).toBe(403);

  const deniedInspection = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);
  expect(deniedInspection.status).toBe(403);

  const deniedSync = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'unassigned-inspection' });
  expect(deniedSync.status).toBe(403);

  const contractorSync = await request(app)
    .post(`/api/v1/sync/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`)
    .send({ inspectionUuid: 'contractor-inspection' });
  expect(contractorSync.status).toBe(403);
});

test('sync is idempotent and preserves a server rejection over an offline approval', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/reject`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ reason: 'Defect found' });

  const syncUrl = `/api/v1/rfis/${rfi._id}/sync`;
  const sync = await request(app)
    .post(syncUrl)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'inspection-sync-test',
      localVersion: 2,
      localDecision: { action: 'approve' },
      photoUuids: ['photo-sync-test'],
    });
  expect(sync.status).toBe(200);
  expect(sync.body.data.ruleApplied).toBe('Existing rejection preserved');
  expect(sync.body.data.rfi.decision).toBe('Rejected');
  expect(sync.body.data.newPhotosAdded).toBe(1);

  const retry = await request(app)
    .post(syncUrl)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'inspection-sync-test',
      localVersion: 2,
      localDecision: { action: 'approve' },
      photoUuids: ['photo-sync-test'],
    });
  expect(retry.status).toBe(200);
  expect(retry.body.data.idempotent).toBe(true);
  expect(retry.body.data.rfi.photos).toHaveLength(1);
  expect(retry.body.data.rfi.inspectionHistory).toHaveLength(1);
});

test('a later offline rejection wins over an approval and is recorded once with all photos', async () => {
  const rfi = await createRFI();
  const submit = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  const versionAtInspection = submit.body.data.rfi.version;
  const syncUrl = `/api/v1/rfis/${rfi._id}/sync`;
  const headers = { Authorization: `Bearer ${engineerToken}` };

  const approval = await request(app)
    .post(syncUrl)
    .set(headers)
    .send({
      inspectionUuid: 'first-engineer-decision',
      localVersion: versionAtInspection,
      localDecision: { action: 'approve', reason: 'Initial approval' },
    });
  expect(approval.status).toBe(200);

  const photoIds = ['offline-photo-one', 'offline-photo-two', 'offline-photo-three'];
  const rejection = await request(app)
    .post(syncUrl)
    .set(headers)
    .send({
      inspectionUuid: 'later-offline-rejection',
      localVersion: versionAtInspection,
      localDecision: { action: 'reject', reason: 'Cracking found on site' },
      photoUuids: photoIds,
    });
  expect(rejection.status).toBe(200);
  expect(rejection.body.data.conflictDetected).toBe(true);
  expect(rejection.body.data.ruleApplied).toBe('Rejection wins over approval');
  expect(rejection.body.data.rfi.decision).toBe('Rejected');
  expect(rejection.body.data.rfi.photos.map((photo) => photo.id)).toEqual(photoIds);
  expect(rejection.body.data.rfi.inspectionHistory).toHaveLength(2);

  const retry = await request(app).post(syncUrl).set(headers).send({
    inspectionUuid: 'later-offline-rejection',
    localVersion: versionAtInspection,
    localDecision: { action: 'reject', reason: 'Cracking found on site' },
    photoUuids: photoIds,
  });
  expect(retry.status).toBe(200);
  expect(retry.body.data.idempotent).toBe(true);
  expect(retry.body.data.conflictDetected).toBe(true);
  expect(retry.body.data.rfi.photos).toHaveLength(3);
  expect(retry.body.data.rfi.inspectionHistory).toHaveLength(2);
});

test('audit records reject application-level updates and deletes', async () => {
  const rfi = await createRFI();
  const audit = await AuditLog.findOne({ entityId: rfi._id });
  expect(audit).toBeTruthy();

  await expect(AuditLog.updateOne({ _id: audit._id }, { $set: { newValue: 'tampered' } }))
    .rejects.toThrow('immutable');
  await expect(AuditLog.deleteOne({ _id: audit._id })).rejects.toThrow('immutable');
  expect(await AuditLog.countDocuments({ entityId: rfi._id })).toBe(1);
});

test('a resubmitted RFI accepts a new inspection UUID and remembers the prior UUID', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);

  const syncUrl = `/api/v1/rfis/${rfi._id}/sync`;
  const firstSync = await request(app)
    .post(syncUrl)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'first-inspection-id',
      localDecision: { action: 'reject', reason: 'Correct and resubmit' },
    });
  expect(firstSync.status).toBe(200);

  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/resubmit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);
  const secondSync = await request(app)
    .post(syncUrl)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'second-inspection-id' });
  expect(secondSync.status).toBe(200);
  expect(secondSync.body.data.rfi.inspectionUuid).toBe('second-inspection-id');

  const duplicateOldSync = await request(app)
    .post(syncUrl)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'first-inspection-id' });
  expect(duplicateOldSync.status).toBe(200);
  expect(duplicateOldSync.body.data.idempotent).toBe(true);
});

test('photo upload reports missing Cloudinary configuration and retains a retryable failure', async () => {
  const rfi = await createRFI();
  const response = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/photos`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .field('photoId', 'photo-upload-test')
    .attach('photo', Buffer.from('not-a-real-image'), {
      filename: 'photo.jpg',
      contentType: 'image/jpeg',
    });

  expect(response.status).toBe(503);
  const saved = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(saved.body.data.rfi.photos[0].uploadStatus).toBe('failed');
  expect(saved.body.data.rfi.photos[0].uploadAttempts).toBe(1);
});

test('concurrent approval and rejection finishes rejected', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);

  const headers = { Authorization: `Bearer ${engineerToken}` };
  await Promise.all([
    request(app).post(`/api/v1/rfis/${rfi._id}/approve`).set(headers),
    request(app).post(`/api/v1/rfis/${rfi._id}/reject`).set(headers).send({ reason: 'Rejected' }),
  ]);
  const details = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(details.body.data.rfi.status).toBe('Rejected');
  expect(details.body.data.rfi.decision).toBe('Rejected');
});

test('trusted phone time flags clock drift and a delayed inspection sync', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  const eventTime = Date.now() - 26 * 60 * 60 * 1000;
  const inspect = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      phoneTime: new Date(eventTime + 60 * 60 * 1000).toISOString(),
      trustedPhoneTime: new Date(eventTime + 60 * 60 * 1000).toISOString(),
      trustedServerTime: new Date(eventTime).toISOString(),
    });

  expect(inspect.status).toBe(200);
  expect(inspect.body.data.rfi.suspiciousClock).toBe(true);
  expect(inspect.body.data.rfi.lateSync).toBe(true);
});

test('overdue status is calculated from server time for uninspected submissions', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  await RFI.updateOne(
    { _id: rfi._id },
    // 5 calendar days always spans more than 2 working days (at most one Sunday).
    { $set: { submittedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000) } }
  );
  const details = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(details.body.data.rfi.isOverdue).toBe(true);
  expect(details.body.data.rfi.daysOverdue).toBeGreaterThan(0);
});

test('allows two resubmissions and closes after the third rejection', async () => {
  const rfi = await createRFI();
  for (let rejection = 1; rejection <= 3; rejection += 1) {
    if (rejection === 1) {
      await request(app)
        .post(`/api/v1/rfis/${rfi._id}/submit`)
        .set('Authorization', `Bearer ${contractorToken}`);
    } else {
      const resubmit = await request(app)
        .post(`/api/v1/rfis/${rfi._id}/resubmit`)
        .set('Authorization', `Bearer ${contractorToken}`);
      expect(resubmit.status).toBe(200);
    }
    await request(app)
      .post(`/api/v1/rfis/${rfi._id}/inspect`)
      .set('Authorization', `Bearer ${engineerToken}`);
    const result = await request(app)
      .post(`/api/v1/rfis/${rfi._id}/reject`)
      .set('Authorization', `Bearer ${engineerToken}`)
      .send({ reason: `Rejection ${rejection}` });
    expect(result.status).toBe(200);
  }
  const details = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(details.body.data.rfi.status).toBe('Closed');
  expect(details.body.data.rfi.resubmissionCount).toBe(3);
});

test('offline sync persists inspection notes and GPS without dropping data', async () => {
  const rfi = await createRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);

  const notes = 'Compaction tested at 3 locations. Layer thickness within tolerance.';
  const gpsLocation = { lat: 18.5204, lng: 73.8567, accuracy: 8, capturedAt: new Date().toISOString() };
  const sync = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'inspection-with-notes',
      localDecision: { action: 'approve', reason: 'Meets specification' },
      notes,
      gpsLocation,
      phoneTime: new Date().toISOString(),
      photoUuids: ['note-photo-1', 'note-photo-2', 'note-photo-3'],
    });

  expect(sync.status).toBe(200);
  expect(sync.body.data.rfi.gpsLocation.lat).toBeCloseTo(gpsLocation.lat);
  expect(sync.body.data.rfi.gpsLocation.lng).toBeCloseTo(gpsLocation.lng);
  expect(sync.body.data.rfi.photos).toHaveLength(3);
  expect(sync.body.data.rfi.inspectedAt).toBeTruthy();

  const details = await request(app)
    .get(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`);
  const auditActions = details.body.data.audit.map((entry) => entry.action);
  expect(auditActions).toContain('inspection_notes');
  expect(auditActions).toContain('photo_add');
});

test('overdue working days skip Sundays and database holidays but count Saturdays', async () => {
  // 2026-01-05 is a Monday; 2026-01-12 is the following Monday.
  // Days counted: Tue 6, Wed 7, Thu 8, Fri 9, Sat 10, Sun 11 (skipped), Mon 12.
  expect(await honestTime.calculateWorkingDays('2026-01-05', '2026-01-12')).toBe(6);

  await Holiday.create({ date: new Date('2026-01-08T00:00:00.000Z'), name: 'Test Holiday' });
  expect(await honestTime.calculateWorkingDays('2026-01-05', '2026-01-12')).toBe(5);
});

async function submittedRFI() {
  const rfi = await createRFI();
  const submit = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/submit`)
    .set('Authorization', `Bearer ${contractorToken}`);
  expect(submit.status).toBe(200);
  return submit.body.data.rfi;
}

test('Variant C: due date is 2 working days after submission, skipping Sundays and holidays', async () => {
  // Saturday 10:00 -> Sunday skipped -> Monday (1) -> Tuesday (2).
  const due = await honestTime.addWorkingDays('2026-01-10T10:00:00.000Z', 2);
  expect(due.toISOString()).toBe('2026-01-13T10:00:00.000Z');

  await Holiday.create({ date: new Date('2026-01-12T00:00:00.000Z'), name: 'Test Holiday' });
  const dueWithHoliday = await honestTime.addWorkingDays('2026-01-10T10:00:00.000Z', 2);
  expect(dueWithHoliday.toISOString()).toBe('2026-01-14T10:00:00.000Z');

  // Submitted Saturday, checked Monday evening: within 2 working days, not overdue.
  const notYet = await honestTime.evaluateOverdue(
    { submittedAt: new Date('2026-01-10T10:00:00.000Z') },
    new Date('2026-01-12T20:00:00.000Z')
  );
  expect(notYet.isOverdue).toBe(false);
  const overdue = await honestTime.evaluateOverdue(
    { submittedAt: new Date('2026-01-10T10:00:00.000Z') },
    new Date('2026-01-15T10:00:00.000Z')
  );
  expect(overdue.isOverdue).toBe(true);
  expect(overdue.daysOverdue).toBe(1);
});

test('panel scenario: retried photo uploads and syncs leave exactly one inspection and three photos', async () => {
  const fs = require('fs');
  const path = require('path');
  const { UPLOADS_ROOT } = require('../src/services/cloudinary');
  process.env.PHOTO_STORAGE_LOCAL_FALLBACK = 'true';
  const rfi = await submittedRFI();
  const photoIds = ['panel-photo-1', 'panel-photo-2', 'panel-photo-3'];
  try {
    // The phone uploads photos, "crashes", restarts and uploads everything again.
    for (let round = 0; round < 2; round += 1) {
      for (const photoId of photoIds) {
        const upload = await request(app)
          .post(`/api/v1/rfis/${rfi._id}/photos`)
          .set('Authorization', `Bearer ${engineerToken}`)
          .field('photoId', photoId)
          .attach('photo', Buffer.from([0xff, 0xd8, 0xff, 0xd9]), {
            filename: `${photoId}.jpg`,
            contentType: 'image/jpeg',
          });
        expect([200, 201]).toContain(upload.status);
      }
    }
    const payload = {
      inspectionUuid: 'panel-inspection',
      localVersion: rfi.version,
      localDecision: { action: 'approve', reason: 'OK' },
      phoneTime: new Date().toISOString(),
      photoUuids: photoIds,
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const sync = await request(app)
        .post(`/api/v1/rfis/${rfi._id}/sync`)
        .set('Authorization', `Bearer ${engineerToken}`)
        .send(payload);
      expect(sync.status).toBe(200);
    }
    const stored = await RFI.findById(rfi._id);
    expect(stored.inspectionHistory).toHaveLength(1);
    expect(stored.photos).toHaveLength(3);
    expect(stored.photos.every((photo) => photo.uploadStatus === 'success')).toBe(true);
  } finally {
    delete process.env.PHOTO_STORAGE_LOCAL_FALLBACK;
    await fs.promises.rm(path.join(UPLOADS_ROOT, String(rfi._id)), { recursive: true, force: true });
  }
});

test('sync rejects decisions on drafts and changes to contractor fields', async () => {
  const draft = await createRFI();
  const draftSync = await request(app)
    .post(`/api/v1/rfis/${draft._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'draft-inspection', localDecision: { action: 'approve' } });
  expect(draftSync.status).toBe(409);

  const rfi = await submittedRFI();
  const edit = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'edit-inspection', changes: { description: 'Engineer rewrote it' } });
  expect(edit.status).toBe(400);
});

test('contractor edit while the engineer was offline is detected and reported', async () => {
  const rfi = await submittedRFI();
  const edit = await request(app)
    .patch(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`)
    .send({ description: 'Contractor changed the scope from the office' });
  expect(edit.status).toBe(200);

  const sync = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'stale-inspection',
      localVersion: rfi.version,
      localDecision: { action: 'approve' },
    });
  expect(sync.status).toBe(200);
  expect(sync.body.data.conflictDetected).toBe(true);
  expect(sync.body.data.ruleApplied).toMatch(/changed on the server/);
  expect(sync.body.data.rfi.description).toBe('Contractor changed the scope from the office');
});

test('a late offline rejection keeps a closed RFI closed', async () => {
  const rfi = await submittedRFI();
  await RFI.updateOne(
    { _id: rfi._id },
    { $set: { status: 'Closed', decision: 'Rejected', resubmissionCount: 3 } }
  );
  const sync = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ inspectionUuid: 'late-reject', localDecision: { action: 'reject', reason: 'Late' } });
  expect(sync.status).toBe(200);
  expect(sync.body.data.rfi.status).toBe('Closed');
  expect(sync.body.data.rfi.resubmissionCount).toBe(3);
});

test('phone clock is flagged when the inspection is dated in the future or before submission', async () => {
  const future = await submittedRFI();
  const futureSync = await request(app)
    .post(`/api/v1/rfis/${future._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'future-inspection',
      localDecision: { action: 'approve' },
      phoneTime: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    });
  expect(futureSync.status).toBe(200);
  expect((await RFI.findById(future._id)).suspiciousClock).toBe(true);

  const backdated = await submittedRFI();
  await request(app)
    .post(`/api/v1/rfis/${backdated._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'backdated-inspection',
      localDecision: { action: 'approve' },
      phoneTime: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    });
  expect((await RFI.findById(backdated._id)).suspiciousClock).toBe(true);

  const honest = await submittedRFI();
  await request(app)
    .post(`/api/v1/rfis/${honest._id}/sync`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({
      inspectionUuid: 'honest-inspection',
      localDecision: { action: 'approve' },
      phoneTime: new Date().toISOString(),
    });
  const honestRfi = await RFI.findById(honest._id);
  expect(honestRfi.suspiciousClock).toBe(false);
  expect(honestRfi.lateSync).toBe(false);
});

test('a rejected RFI can be corrected by the contractor and audit labels match the decision', async () => {
  const rfi = await submittedRFI();
  await request(app)
    .post(`/api/v1/rfis/${rfi._id}/inspect`)
    .set('Authorization', `Bearer ${engineerToken}`);
  const reject = await request(app)
    .post(`/api/v1/rfis/${rfi._id}/reject`)
    .set('Authorization', `Bearer ${engineerToken}`)
    .send({ reason: 'Compaction low' });
  expect(reject.status).toBe(200);

  const correction = await request(app)
    .patch(`/api/v1/rfis/${rfi._id}`)
    .set('Authorization', `Bearer ${contractorToken}`)
    .send({ description: 'Re-compacted to 98% MDD' });
  expect(correction.status).toBe(200);

  const audit = await AuditLog.find({ entityId: rfi._id });
  const statusEntries = audit.filter((entry) => entry.field === 'status');
  expect(statusEntries.some((entry) => entry.action === 'reject')).toBe(true);
  expect(statusEntries.some((entry) => entry.action === 'approve')).toBe(false);
});
