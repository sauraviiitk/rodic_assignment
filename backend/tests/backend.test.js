process.env.JWT_SECRET = 'rodic_backend_test_secret_key_at_least_32_chars';
process.env.ENGINEER_REGISTRATION_KEY = 'rodic_test_engineer_registration_key';
delete process.env.CLOUDINARY_CLOUD_NAME;
delete process.env.CLOUDINARY_API_KEY;
delete process.env.CLOUDINARY_API_SECRET;

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const RFI = require('../src/models/rfiModel');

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
    { $set: { submittedAt: new Date(Date.now() - 72 * 60 * 60 * 1000) } }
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
