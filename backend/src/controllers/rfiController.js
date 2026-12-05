const RFI = require('../models/rfiModel');
const AuditLog = require('../models/auditModel');
const User = require('../models/userModel');
const mongoose = require('mongoose');
const honestTimeService = require('../services/honestTime');
const cloudinary = require('../services/cloudinary');
const pushNotifications = require('../services/pushNotifications');
const auditService = require('../services/audit');

const editableFields = [
  'package',
  'chainageFrom',
  'chainageTo',
  'layer',
  'description',
  'location',
  'assignedEngineer',
];

exports.createRFI = async (req, res, next) => {
  try {
    const assignedEngineer = req.body.assignedEngineer
      ? await findEngineer(req.body.assignedEngineer)
      : null;
    if (req.body.assignedEngineer && !assignedEngineer) {
      return res.status(400).json({ status: 'fail', message: 'Assigned engineer was not found' });
    }
    const rfi = await RFI.create({
      package: req.body.package,
      chainageFrom: req.body.chainageFrom,
      chainageTo: req.body.chainageTo,
      layer: req.body.layer,
      description: req.body.description,
      location: req.body.location,
      contractor: req.user._id,
      assignedEngineer: assignedEngineer?._id,
      assignedEngineerName: assignedEngineer?.name,
      assignedEngineerEmail: assignedEngineer?.email,
      lastEditor: req.user._id,
      version: 1,
    });
    await rfi.addAuditEntry('create', req.user._id, null, rfi.toObject(), 'full_record');
    if (rfi.assignedEngineer) notifyEngineerAssigned(rfi.assignedEngineer, rfi);
    res.status(201).json({ status: 'success', data: { rfi } });
  } catch (err) {
    next(err);
  }
};

exports.getRFIs = async (req, res, next) => {
  try {
    const filter = {};
    for (const key of ['status', 'package', 'layer']) {
      if (req.query[key]) filter[key] = req.query[key];
    }
    const engineerFilter = req.query.engineer || req.query.assignedEngineerId;
    if (engineerFilter) {
      const engineer = await findEngineer(engineerFilter);
      if (!engineer) {
        return res.status(400).json({ status: 'fail', message: 'Assigned engineer was not found' });
      }
      if (req.user.role === 'engineer' && !engineer._id.equals(req.user._id)) {
        return res.status(403).json({ status: 'fail', message: 'You cannot view another engineer’s RFIs' });
      }
      filter.assignedEngineer = engineer._id;
    }
    if (req.user.role === 'contractor') filter.contractor = req.user._id;
    if (req.user.role === 'engineer' && !engineerFilter) {
      filter.assignedEngineer = req.user._id;
    }
    const rfis = await RFI.find(filter)
      .populate('inspectionHistory.engineer', 'name')
      .sort({ createdAt: -1 })
      .limit(100);
    const holidayDates = await honestTimeService.resolveHolidayDates();
    await Promise.all(rfis.map((rfi) => refreshOverdue(rfi, req.user._id, holidayDates)));
    res.status(200).json({ status: 'success', results: rfis.length, data: { rfis } });
  } catch (err) {
    next(err);
  }
};

exports.getRFI = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id).populate('inspectionHistory.engineer', 'name');
    if (!rfi) return notFound(res);
    if (req.user.role === 'contractor' && !rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot access this RFI' });
    }
    if (req.user.role === 'engineer' && !isAssignedEngineer(rfi, req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
    }
    await refreshOverdue(rfi, req.user._id);
    const audit = await AuditLog.find({ entityId: rfi._id }).sort({ changedAt: 1 });
    res.status(200).json({ status: 'success', data: { rfi, audit } });
  } catch (err) {
    next(err);
  }
};

exports.updateRFI = async (req, res, next) => {
  try {
    let rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (!rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot edit this RFI' });
    }
    // Contractors may edit until an inspection starts, and may correct a
    // rejected RFI before resubmitting it.
    if (!['Draft', 'Submitted', 'Rejected'].includes(rfi.status)) {
      return res.status(400).json({ status: 'fail', message: 'Cannot edit after inspection starts' });
    }

    const changes = req.body.field
      ? { [req.body.field]: req.body.newValue }
      : req.body;
    const updatedFields = Object.keys(changes).filter((key) => editableFields.includes(key));
    if (updatedFields.length === 0 || updatedFields.length !== Object.keys(changes).length) {
      return res.status(400).json({
        status: 'fail',
        message: `Only these fields can be edited: ${editableFields.join(', ')}`,
      });
    }

    const before = rfi.toObject();
    const oldValues = {};
    for (const field of updatedFields) {
      oldValues[field] = rfi[field];
      if (field === 'assignedEngineer') {
        const engineer = await findEngineer(changes[field]);
        if (!engineer) {
          return res.status(400).json({ status: 'fail', message: 'Assigned engineer was not found' });
        }
        rfi.assignedEngineer = engineer._id;
        rfi.assignedEngineerName = engineer.name;
        rfi.assignedEngineerEmail = engineer.email;
      } else {
        rfi[field] = changes[field];
      }
    }
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    rfi.lastEditedAt = new Date();
    await rfi.save();
    await auditService.recordFieldChanges(rfi, req.user._id, before, [
      ...updatedFields,
      ...(updatedFields.includes('assignedEngineer')
        ? ['assignedEngineerName', 'assignedEngineerEmail']
        : []),
      'version',
      'lastEditor',
      'lastEditedAt',
    ]);
    if (
      updatedFields.includes('assignedEngineer') &&
      String(oldValues.assignedEngineer ?? '') !== String(rfi.assignedEngineer ?? '')
    ) {
      notifyEngineerAssigned(rfi.assignedEngineer, rfi);
    }
    res.status(200).json({ status: 'success', data: { rfi } });
  } catch (err) {
    next(err);
  }
};

exports.submitRFI = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (!rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot submit this RFI' });
    }
    if (rfi.status !== 'Draft') {
      return res.status(400).json({ status: 'fail', message: 'Only draft RFIs can be submitted' });
    }
    const before = rfi.toObject();
    rfi.status = 'Submitted';
    rfi.submittedAt = new Date();
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    await rfi.save();
    await auditService.recordFieldChanges(rfi, req.user._id, before, [
      'status',
      'submittedAt',
      'version',
      'lastEditor',
    ]);
    await rfi.addAuditEntry('submit', req.user._id, before.status, rfi.status, 'status');
    res.status(200).json({ status: 'success', data: { rfi } });
  } catch (err) {
    next(err);
  }
};

exports.resubmitRFI = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (!rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot resubmit this RFI' });
    }
    if (rfi.status !== 'Rejected' || rfi.resubmissionCount >= 3) {
      return res.status(400).json({ status: 'fail', message: 'This RFI cannot be resubmitted' });
    }
    const before = rfi.toObject();
    rfi.status = 'Submitted';
    rfi.decision = undefined;
    rfi.decisionReason = undefined;
    rfi.decidedBy = undefined;
    rfi.decidedAt = undefined;
    rfi.inspectedAt = undefined;
    rfi.submittedAt = new Date();
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    await rfi.save();
    await auditService.recordFieldChanges(rfi, req.user._id, before, [
      'status',
      'decision',
      'decisionReason',
      'decidedBy',
      'decidedAt',
      'inspectedAt',
      'submittedAt',
      'version',
      'lastEditor',
    ]);
    await rfi.addAuditEntry('resubmit', req.user._id, before.status, rfi.status, 'status');
    res.status(200).json({ status: 'success', data: { rfi } });
  } catch (err) {
    next(err);
  }
};

exports.markInspected = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (!isAssignedEngineer(rfi, req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
    }
    if (rfi.status !== 'Submitted') {
      return res.status(400).json({ status: 'fail', message: 'Only submitted RFIs can be inspected' });
    }
    const {
      gpsLocation,
      photos = [],
      notes,
      phoneTime,
      trustedPhoneTime,
      trustedServerTime,
    } = req.body;
    if (!Array.isArray(photos)) {
      return res.status(400).json({ status: 'fail', message: 'Photos must be an array' });
    }
    if (notes !== undefined && (typeof notes !== 'string' || notes.length > 5000)) {
      return res
        .status(400)
        .json({ status: 'fail', message: 'notes must be a string up to 5000 characters' });
    }
    if (gpsLocation !== undefined && !isValidGps(gpsLocation)) {
      return res.status(400).json({ status: 'fail', message: 'gpsLocation must contain lat and lng' });
    }
    const before = rfi.toObject();
    for (const [name, value] of Object.entries({ phoneTime, trustedPhoneTime, trustedServerTime })) {
      if (value !== undefined && Number.isNaN(new Date(value).getTime())) {
        return res.status(400).json({ status: 'fail', message: `${name} must be a valid timestamp` });
      }
    }
    const existingIds = new Set(rfi.photos.map((photo) => photo.id));
    for (const photo of photos) {
      if (typeof photo.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(photo.id)) {
        return res.status(400).json({
          status: 'fail',
          message: 'Each photo must have a 1-128 character stable id',
        });
      }
      if (!existingIds.has(photo.id)) {
        rfi.photos.push({
          id: photo.id,
          url: photo.url,
          originalPath: photo.originalPath,
          capturedAt: photo.capturedAt || new Date(),
          gps: photo.gps,
          size: photo.size,
          uploadStatus: 'pending',
        });
        existingIds.add(photo.id);
      }
    }
    if (gpsLocation) rfi.gpsLocation = gpsLocation;
    if (notes !== undefined) rfi.inspectionNotes = notes;
    rfi.status = 'Inspected';
    rfi.inspectedAt = new Date();
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    rfi.lastEditedAt = new Date();
    await rfi.save();
    await auditService.recordFieldChanges(rfi, req.user._id, before, [
      'status',
      'inspectedAt',
      'gpsLocation',
      'inspectionNotes',
      'photos',
      'version',
      'lastEditor',
      'lastEditedAt',
    ]);
    await honestTimeService.checkAndFlag(
      rfi,
      req.user._id,
      phoneTime,
      { trustedPhoneTime, trustedServerTime }
    );
    res.status(200).json({ status: 'success', data: { rfi } });
  } catch (err) {
    next(err);
  }
};

exports.uploadPhoto = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ status: 'fail', message: 'A photo file is required' });
    }
    const { photoId } = req.body;
    if (!photoId || !/^[A-Za-z0-9_-]{1,128}$/.test(photoId)) {
      return res.status(400).json({
        status: 'fail',
        message: 'photoId must contain 1-128 letters, digits, underscores, or hyphens',
      });
    }

    let rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (req.user.role === 'contractor' && !rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot upload photos to this RFI' });
    }
    if (req.user.role === 'engineer' && !isAssignedEngineer(rfi, req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
    }
    let photo = rfi.photos.find((entry) => entry.id === photoId);
    if (photo && photo.uploadStatus === 'success') {
      return res.status(200).json({
        status: 'success',
        data: { photo, idempotent: true, rfiVersion: rfi.version },
      });
    }
    if (!photo) {
      const capturedAt = req.body.capturedAt ? new Date(req.body.capturedAt) : new Date();
      if (Number.isNaN(capturedAt.getTime())) {
        return res.status(400).json({ status: 'fail', message: 'capturedAt must be a valid timestamp' });
      }
      const ownerFilter =
        req.user.role === 'engineer'
          ? { assignedEngineer: req.user._id }
          : { contractor: req.user._id };
      const reservedRfi = await RFI.findOneAndUpdate(
        { _id: rfi._id, 'photos.id': { $ne: photoId }, ...ownerFilter },
        {
          $push: {
            photos: {
              id: photoId,
              capturedAt,
              uploadAttempts: 0,
              uploadStatus: 'pending',
            },
          },
        },
        { new: true, runValidators: true }
      );
      if (reservedRfi) {
        const reservedPhoto = reservedRfi.photos.find((entry) => entry.id === photoId);
        await reservedRfi.addAuditEntry(
          'photo_add',
          req.user._id,
          null,
          reservedPhoto.toObject(),
          'photos'
        );
        rfi = reservedRfi;
      } else {
        rfi = await RFI.findById(req.params.id);
        if (!rfi) return notFound(res);
        photo = rfi.photos.find((entry) => entry.id === photoId);
        if (!photo) {
          return res.status(409).json({
            status: 'fail',
            message: 'RFI assignment changed while the photo was being uploaded',
          });
        }
      }
    }

    const ownerFilter =
      req.user.role === 'engineer'
        ? { assignedEngineer: req.user._id }
        : { contractor: req.user._id };
    const photoBeforeAttempt = rfi.photos.find((entry) => entry.id === photoId)?.toObject();
    const uploadingRfi = await RFI.findOneAndUpdate(
      {
        _id: rfi._id,
        ...ownerFilter,
        photos: { $elemMatch: { id: photoId, uploadStatus: { $ne: 'success' } } },
      },
      {
        $inc: { 'photos.$.uploadAttempts': 1 },
        $set: { 'photos.$.uploadStatus': 'pending' },
      },
      { new: true, runValidators: true }
    );
    if (!uploadingRfi) {
      rfi = await RFI.findById(req.params.id);
      photo = rfi?.photos.find((entry) => entry.id === photoId);
      if (photo?.uploadStatus === 'success') {
        return res.status(200).json({
          status: 'success',
          data: { photo, idempotent: true, rfiVersion: rfi.version },
        });
      }
      return res.status(409).json({
        status: 'fail',
        message: 'RFI assignment changed while the photo was being uploaded',
      });
    }
    const attemptedPhoto = uploadingRfi.photos.find((entry) => entry.id === photoId);
    if (photoBeforeAttempt) {
      await uploadingRfi.addAuditEntry(
        'update',
        req.user._id,
        photoBeforeAttempt,
        attemptedPhoto.toObject(),
        `photos.${photoId}.uploadAttempts`
      );
    }
    const previousPhoto = uploadingRfi.photos.find((entry) => entry.id === photoId).toObject();

    let uploaded;
    try {
      uploaded = await cloudinary.uploadPhoto(
        req.file.buffer,
        `${uploadingRfi._id}/${photoId}`,
        req.file.mimetype
      );
    } catch (err) {
      const failedRfi = await RFI.findOneAndUpdate(
        {
          _id: uploadingRfi._id,
          photos: { $elemMatch: { id: photoId, uploadStatus: { $ne: 'success' } } },
        },
        { $set: { 'photos.$.uploadStatus': 'failed' } },
        { new: true }
      );
      const failedPhoto = failedRfi?.photos.find((entry) => entry.id === photoId);
      if (failedPhoto) {
        await failedRfi.addAuditEntry(
          'photo_upload',
          req.user._id,
          previousPhoto,
          failedPhoto.toObject(),
          photoId
        );
      }
      return next(err);
    }

    const completedRfi = await RFI.findOneAndUpdate(
      {
        _id: uploadingRfi._id,
        ...ownerFilter,
        photos: { $elemMatch: { id: photoId, uploadStatus: { $ne: 'success' } } },
      },
      {
        $set: {
          'photos.$.url': uploaded.url,
          'photos.$.cloudinaryPublicId': uploaded.publicId,
          'photos.$.size': {
            width: uploaded.width,
            height: uploaded.height,
            bytes: uploaded.bytes,
          },
          'photos.$.uploadStatus': 'success',
          lastEditor: req.user._id,
        },
      },
      { new: true, runValidators: true }
    );
    if (!completedRfi) {
      rfi = await RFI.findById(req.params.id);
      photo = rfi?.photos.find((entry) => entry.id === photoId);
      if (photo?.uploadStatus === 'success') {
        return res.status(200).json({
          status: 'success',
          data: { photo, idempotent: true, rfiVersion: rfi.version },
        });
      }
      return res.status(409).json({
        status: 'fail',
        message: 'RFI assignment changed while the photo was being uploaded',
      });
    }
    const photoRecord = completedRfi.photos.find((entry) => entry.id === photoId);
    await completedRfi.addAuditEntry(
      'photo_upload',
      req.user._id,
      previousPhoto,
      photoRecord.toObject(),
      photoId
    );
    res.status(201).json({
      status: 'success',
      data: { photo: photoRecord, rfiVersion: completedRfi.version },
    });
  } catch (err) {
    next(err);
  }
};

exports.approveRFI = async (req, res, next) => {
  try {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await RFI.findById(req.params.id);
      if (!current) return notFound(res);
      if (!isAssignedEngineer(current, req.user._id)) {
        return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
      }
      if (current.decision === 'Rejected') {
        return res.status(409).json({
          status: 'fail',
          message: 'Cannot approve: rejection wins over approval',
        });
      }
      if (current.status !== 'Inspected') {
        return res.status(400).json({ status: 'fail', message: 'Only inspected RFIs can be approved' });
      }
      const before = current.toObject();
      const now = new Date();
      const rfi = await RFI.findOneAndUpdate(
        { _id: current._id, version: current.version, decision: { $ne: 'Rejected' } },
        {
          $set: {
            status: 'Approved',
            decision: 'Approved',
            decisionReason: req.body.reason,
            decidedBy: req.user._id,
            decidedAt: now,
            lastEditor: req.user._id,
            lastEditedAt: now,
          },
          $inc: { version: 1 },
        },
        { new: true, runValidators: true }
      );
      if (!rfi) continue;
      await auditService.recordFieldChanges(rfi, req.user._id, before, [
        'status',
        'decision',
        'decisionReason',
        'decidedBy',
        'decidedAt',
        'version',
        'lastEditor',
        'lastEditedAt',
      ]);
      await rfi.addAuditEntry('approve', req.user._id, before.status, rfi.status, 'status');
      return res.status(200).json({ status: 'success', data: { rfi } });
    }
    return res.status(409).json({ status: 'fail', message: 'RFI changed concurrently; retry the decision' });
  } catch (err) {
    next(err);
  }
};

exports.rejectRFI = async (req, res, next) => {
  try {
    if (typeof req.body.reason !== 'string' || req.body.reason.trim().length === 0) {
      return res.status(400).json({ status: 'fail', message: 'A rejection reason is required' });
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await RFI.findById(req.params.id);
      if (!current) return notFound(res);
      if (!isAssignedEngineer(current, req.user._id)) {
        return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
      }
      if (!['Inspected', 'Approved'].includes(current.status)) {
        return res.status(400).json({ status: 'fail', message: 'Only inspected or approved RFIs can be rejected' });
      }
      const before = current.toObject();
      const now = new Date();
      const rejectionCount = current.resubmissionCount + 1;
      const nextStatus = rejectionCount > 2 ? 'Closed' : 'Rejected';
      const rfi = await RFI.findOneAndUpdate(
        { _id: current._id, version: current.version },
        {
          $set: {
            status: nextStatus,
            decision: 'Rejected',
            decisionReason: req.body.reason,
            decidedBy: req.user._id,
            decidedAt: now,
            resubmissionCount: rejectionCount,
            lastEditor: req.user._id,
            lastEditedAt: now,
          },
          $inc: { version: 1 },
        },
        { new: true, runValidators: true }
      );
      if (!rfi) continue;
      await auditService.recordFieldChanges(rfi, req.user._id, before, [
        'status',
        'decision',
        'decisionReason',
        'decidedBy',
        'decidedAt',
        'resubmissionCount',
        'version',
        'lastEditor',
        'lastEditedAt',
      ]);
      await rfi.addAuditEntry('reject', req.user._id, before.status, rfi.status, 'status');
      return res.status(200).json({ status: 'success', data: { rfi } });
    }
    return res.status(409).json({ status: 'fail', message: 'RFI changed concurrently; retry the decision' });
  } catch (err) {
    next(err);
  }
};

async function refreshOverdue(rfi, changedBy, holidayDates) {
  // Variant C: overdue once 2 working days (Sundays and DB holidays skipped)
  // pass after submission without an inspection.
  const { isOverdue, daysOverdue } = await honestTimeService.evaluateOverdue(
    rfi,
    new Date(),
    holidayDates
  );
  if (rfi.isOverdue !== isOverdue || rfi.daysOverdue !== daysOverdue) {
    const before = rfi.toObject();
    rfi.isOverdue = isOverdue;
    rfi.daysOverdue = daysOverdue;
    await rfi.save();
    await auditService.recordFieldChanges(rfi, changedBy, before, ['isOverdue', 'daysOverdue']);
  }
}

function isValidGps(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function notFound(res) {
  return res.status(404).json({ status: 'fail', message: 'No RFI found with that ID' });
}

function isAssignedEngineer(rfi, userId) {
  return Boolean(rfi.assignedEngineer && rfi.assignedEngineer.equals(userId));
}

function notifyEngineerAssigned(engineerId, rfi) {
  void pushNotifications.notifyEngineerAssigned(engineerId, rfi).catch((error) => {
    console.error(`Unable to send assignment notification for RFI ${rfi._id}`, error);
  });
}

async function findEngineer(identifier) {
  if (typeof identifier !== 'string' || !identifier.trim()) return null;
  const value = identifier.trim();
  const filter = mongoose.isValidObjectId(value)
    ? { _id: value, role: 'engineer' }
    : { email: value.toLowerCase(), role: 'engineer' };
  return User.findOne(filter).select('_id name email');
}
