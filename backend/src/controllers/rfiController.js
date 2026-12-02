const RFI = require('../models/rfiModel');
const AuditLog = require('../models/auditModel');
const User = require('../models/userModel');
const mongoose = require('mongoose');
const honestTimeService = require('../services/honestTime');
const cloudinary = require('../services/cloudinary');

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
    const rfis = await RFI.find(filter).sort({ createdAt: -1 }).limit(100);
    await Promise.all(rfis.map(refreshOverdue));
    res.status(200).json({ status: 'success', results: rfis.length, data: { rfis } });
  } catch (err) {
    next(err);
  }
};

exports.getRFI = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (req.user.role === 'contractor' && !rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot access this RFI' });
    }
    if (req.user.role === 'engineer' && !isAssignedEngineer(rfi, req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
    }
    await refreshOverdue(rfi);
    const audit = await AuditLog.find({ entityId: rfi._id }).sort({ changedAt: 1 });
    res.status(200).json({ status: 'success', data: { rfi, audit } });
  } catch (err) {
    next(err);
  }
};

exports.updateRFI = async (req, res, next) => {
  try {
    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (!rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot edit this RFI' });
    }
    if (!['Draft', 'Submitted'].includes(rfi.status)) {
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

    const oldValues = {};
    let changesForAudit = changes;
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
        changesForAudit = { ...changes, assignedEngineer: engineer._id };
      } else {
        rfi[field] = changes[field];
      }
    }
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    rfi.lastEditedAt = new Date();
    await rfi.save();
    await rfi.addAuditEntry('update', req.user._id, oldValues, changesForAudit, 'fields');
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
    const oldStatus = rfi.status;
    rfi.status = 'Submitted';
    rfi.submittedAt = new Date();
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    await rfi.save();
    await rfi.addAuditEntry('submit', req.user._id, oldStatus, rfi.status, 'status');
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
    await rfi.addAuditEntry('resubmit', req.user._id, 'Rejected', 'Submitted', 'status');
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
    const { gpsLocation, photos = [], phoneTime, trustedPhoneTime, trustedServerTime } = req.body;
    if (!Array.isArray(photos)) {
      return res.status(400).json({ status: 'fail', message: 'Photos must be an array' });
    }
    for (const [name, value] of Object.entries({ phoneTime, trustedPhoneTime, trustedServerTime })) {
      if (value !== undefined && Number.isNaN(new Date(value).getTime())) {
        return res.status(400).json({ status: 'fail', message: `${name} must be a valid timestamp` });
      }
    }
    const existingIds = new Set(rfi.photos.map((photo) => photo.id));
    const newPhotoIds = [];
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
        newPhotoIds.push(photo.id);
      }
    }
    if (gpsLocation) rfi.gpsLocation = gpsLocation;
    rfi.status = 'Inspected';
    rfi.inspectedAt = new Date();
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    rfi.lastEditedAt = new Date();
    await rfi.save();
    await rfi.addAuditEntry('status_change', req.user._id, 'Submitted', 'Inspected', 'status');
    if (newPhotoIds.length) {
      await rfi.addAuditEntry('photo_add', req.user._id, null, newPhotoIds, 'photos');
    }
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

    const rfi = await RFI.findById(req.params.id);
    if (!rfi) return notFound(res);
    if (req.user.role === 'contractor' && !rfi.contractor.equals(req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You cannot upload photos to this RFI' });
    }
    if (req.user.role === 'engineer' && !isAssignedEngineer(rfi, req.user._id)) {
      return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
    }
    const photo = rfi.photos.find((entry) => entry.id === photoId);
    if (photo && photo.uploadStatus === 'success') {
      return res.status(200).json({
        status: 'success',
        data: { photo, idempotent: true, rfiVersion: rfi.version },
      });
    }
    if (photo && photo.uploadAttempts >= 3) {
      return res.status(409).json({
        status: 'fail',
        message: 'Photo upload retry limit reached',
      });
    }

    let photoRecord = photo || {
      id: photoId,
      capturedAt: new Date(),
      uploadAttempts: 0,
      uploadStatus: 'pending',
    };
    if (!photo) {
      rfi.photos.push(photoRecord);
      photoRecord = rfi.photos[rfi.photos.length - 1];
    }
    photoRecord.uploadAttempts += 1;
    photoRecord.uploadStatus = 'pending';
    await rfi.save();

    let uploaded;
    try {
      uploaded = await cloudinary.uploadPhoto(
        req.file.buffer,
        `${rfi._id}/${photoId}`,
        req.file.mimetype
      );
    } catch (err) {
      photoRecord.uploadStatus = 'failed';
      await rfi.save();
      return next(err);
    }

    photoRecord.url = uploaded.url;
    photoRecord.cloudinaryPublicId = uploaded.publicId;
    photoRecord.size = {
      width: uploaded.width,
      height: uploaded.height,
      bytes: uploaded.bytes,
    };
    photoRecord.uploadStatus = 'success';
    rfi.version += 1;
    rfi.lastEditor = req.user._id;
    await rfi.save();
    await rfi.addAuditEntry('photo_upload', req.user._id, null, uploaded.publicId, photoId);
    res.status(201).json({
      status: 'success',
      data: { photo: photoRecord, rfiVersion: rfi.version },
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
      await rfi.addAuditEntry('approve', req.user._id, current.status, 'Approved', 'status');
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
      await rfi.addAuditEntry('reject', req.user._id, current.status, nextStatus, 'status');
      return res.status(200).json({ status: 'success', data: { rfi } });
    }
    return res.status(409).json({ status: 'fail', message: 'RFI changed concurrently; retry the decision' });
  } catch (err) {
    next(err);
  }
};

async function refreshOverdue(rfi) {
  const now = new Date();
  const dueAt = rfi.submittedAt ? new Date(rfi.submittedAt.getTime() + 48 * 60 * 60 * 1000) : null;
  const isOverdue = Boolean(dueAt && now > dueAt && !rfi.inspectedAt);
  const daysOverdue = isOverdue ? await honestTimeService.calculateWorkingDays(dueAt, now) : 0;
  if (rfi.isOverdue !== isOverdue || rfi.daysOverdue !== daysOverdue) {
    rfi.isOverdue = isOverdue;
    rfi.daysOverdue = daysOverdue;
    await rfi.save();
  }
}

function notFound(res) {
  return res.status(404).json({ status: 'fail', message: 'No RFI found with that ID' });
}

function isAssignedEngineer(rfi, userId) {
  return Boolean(rfi.assignedEngineer && rfi.assignedEngineer.equals(userId));
}

async function findEngineer(identifier) {
  if (typeof identifier !== 'string' || !identifier.trim()) return null;
  const value = identifier.trim();
  const filter = mongoose.isValidObjectId(value)
    ? { _id: value, role: 'engineer' }
    : { email: value.toLowerCase(), role: 'engineer' };
  return User.findOne(filter).select('_id name email');
}
