const RFI = require('../models/rfiModel');
const honestTimeService = require('../services/honestTime');

const editableFields = ['package', 'chainageFrom', 'chainageTo', 'layer', 'description'];

exports.syncRFI = async (req, res, next) => {
  try {
    const rfiId = req.params.id || req.params.rfiId;
    const {
      inspectionUuid,
      localVersion,
      localDecision,
      phoneTime,
      trustedPhoneTime,
      trustedServerTime,
      photoUuids = [],
      changes = {},
    } = req.body;

    if (!Array.isArray(photoUuids)) {
      return res.status(400).json({ status: 'fail', message: 'photoUuids must be an array' });
    }
    if (typeof inspectionUuid !== 'string' || inspectionUuid.trim().length === 0 || inspectionUuid.length > 128) {
      return res.status(400).json({ status: 'fail', message: 'A valid inspectionUuid is required' });
    }
    if (photoUuids.some((uuid) => typeof uuid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uuid))) {
      return res.status(400).json({ status: 'fail', message: 'Each photo UUID must be a valid stable ID' });
    }
    if (localVersion !== undefined && (!Number.isInteger(localVersion) || localVersion < 0)) {
      return res.status(400).json({ status: 'fail', message: 'localVersion must be a non-negative integer' });
    }
    if (changes === null || typeof changes !== 'object' || Array.isArray(changes)) {
      return res.status(400).json({ status: 'fail', message: 'changes must be an object' });
    }
    for (const [name, value] of Object.entries({ phoneTime, trustedPhoneTime, trustedServerTime })) {
      if (value !== undefined && Number.isNaN(new Date(value).getTime())) {
        return res.status(400).json({ status: 'fail', message: `${name} must be a valid timestamp` });
      }
    }
    if (
      localDecision !== undefined &&
      (!localDecision || !['approve', 'reject'].includes(localDecision.action))
    ) {
      return res.status(400).json({
        status: 'fail',
        message: 'localDecision.action must be approve or reject',
      });
    }
    const invalidFields = Object.keys(changes).filter((field) => !editableFields.includes(field));
    if (invalidFields.length) {
      return res.status(400).json({
        status: 'fail',
        message: `Sync cannot change: ${invalidFields.join(', ')}`,
      });
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const rfi = await RFI.findById(rfiId);
      if (!rfi) {
        return res.status(404).json({ status: 'fail', message: 'No RFI found with that ID' });
      }

      if (req.user.role === 'contractor' && !rfi.contractor.equals(req.user._id)) {
        return res.status(403).json({ status: 'fail', message: 'You cannot sync this RFI' });
      }
      if (
        req.user.role === 'engineer' &&
        (!rfi.assignedEngineer || !rfi.assignedEngineer.equals(req.user._id))
      ) {
        return res.status(403).json({ status: 'fail', message: 'You are not assigned to this RFI' });
      }
      if (rfi.inspectionUuid === inspectionUuid || rfi.inspectionUuidHistory.includes(inspectionUuid)) {
        return res.status(200).json({
          status: 'success',
          data: { rfi, idempotent: true, serverVersion: rfi.version },
        });
      }
      if (
        rfi.inspectionUuid &&
        rfi.inspectionUuid !== inspectionUuid &&
        !['Submitted', 'Inspected'].includes(rfi.status)
      ) {
        return res.status(409).json({
          status: 'fail',
          message: 'A new inspection UUID is only accepted for a submitted or inspected RFI',
        });
      }

      const next = {
        ...changes,
        version: rfi.version + 1,
        lastEditor: req.user._id,
        lastEditedAt: new Date(),
        serverReceiveTime: new Date(),
      };
      const inspectionHistory = new Set(rfi.inspectionUuidHistory);
      if (rfi.inspectionUuid) inspectionHistory.add(rfi.inspectionUuid);
      inspectionHistory.add(inspectionUuid);
      next.inspectionUuid = inspectionUuid;
      next.inspectionUuidHistory = [...inspectionHistory];
      const existingPhotoIds = new Set(rfi.photos.map((photo) => photo.id));
      const addedPhotos = [];
      for (const uuid of photoUuids) {
        if (existingPhotoIds.has(uuid)) continue;
        existingPhotoIds.add(uuid);
        addedPhotos.push({
          id: uuid,
          capturedAt: new Date(),
          uploadStatus: 'pending',
          uploadAttempts: 0,
        });
      }
      if (addedPhotos.length) next.photos = [...rfi.photos, ...addedPhotos];

      let conflictDetected = localVersion !== undefined && localVersion !== rfi.version;
      let ruleApplied = 'No decision conflict';
      if (localDecision && localDecision.action === 'reject') {
        if (rfi.decision !== 'Rejected') {
          next.resubmissionCount = rfi.resubmissionCount + 1;
        }
        next.decision = 'Rejected';
        next.decisionReason = localDecision.reason || rfi.decisionReason;
        next.decidedBy = req.user._id;
        next.decidedAt = new Date();
        next.status = next.resubmissionCount > 2 ? 'Closed' : 'Rejected';
        ruleApplied = 'Rejection wins over approval';
      } else if (localDecision && localDecision.action === 'approve') {
        if (rfi.decision === 'Rejected') {
          ruleApplied = 'Existing rejection preserved';
          conflictDetected = true;
        } else {
          next.decision = 'Approved';
          next.decisionReason = localDecision.reason;
          next.decidedBy = req.user._id;
          next.decidedAt = new Date();
          next.status = 'Approved';
          ruleApplied = 'Approval applied';
        }
      } else if (localDecision) {
        return res.status(400).json({
          status: 'fail',
          message: 'localDecision.action must be approve or reject',
        });
      }

      const updated = await RFI.findOneAndUpdate(
        { _id: rfi._id, version: rfi.version },
        { $set: next },
        { new: true, runValidators: true }
      );
      if (!updated) continue;

      if (phoneTime) {
        await honestTimeService.checkAndFlag(
          updated,
          req.user._id,
          phoneTime,
          { trustedPhoneTime, trustedServerTime }
        );
      }
      const auditAction = conflictDetected ? 'conflict_resolution' : 'sync';
      await updated.addAuditEntry(
        auditAction,
        req.user._id,
        `localVersion_${localVersion ?? 'unknown'}`,
        `serverVersion_${updated.version}`,
        'sync'
      );
      if (addedPhotos.length) {
        await updated.addAuditEntry(
          'photo_add',
          req.user._id,
          null,
          addedPhotos.map((photo) => photo.id),
          'photos'
        );
      }

      return res.status(200).json({
        status: 'success',
        data: {
          rfi: updated,
          idempotent: false,
          conflictDetected,
          ruleApplied,
          serverVersion: updated.version,
          newPhotosAdded: addedPhotos.length,
        },
      });
    }

    return res.status(409).json({
      status: 'fail',
      message: 'RFI changed concurrently; retry sync with the latest server version',
    });
  } catch (err) {
    next(err);
  }
};
