const RFI = require('../models/rfiModel');
const honestTimeService = require('../services/honestTime');
const jwt = require('jsonwebtoken');
const auditService = require('../services/audit');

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
      trustedTimeProof,
      photoUuids = [],
      changes = {},
      notes,
      gpsLocation,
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
    let trustedReference = { trustedPhoneTime, trustedServerTime };
    if (trustedTimeProof !== undefined) {
      try {
        const proof = jwt.verify(trustedTimeProof, process.env.JWT_SECRET);
        if (
          proof.type !== 'phone-clock-reference' ||
          proof.sub !== String(req.user._id) ||
          Number.isNaN(new Date(proof.phoneTime).getTime()) ||
          Number.isNaN(new Date(proof.serverTime).getTime())
        ) {
          throw new Error('Invalid clock reference');
        }
        trustedReference = {
          trustedPhoneTime: proof.phoneTime,
          trustedServerTime: proof.serverTime,
        };
      } catch {
        return res.status(400).json({
          status: 'fail',
          message: 'trustedTimeProof is invalid or belongs to another account',
        });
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
    // RFI details (package, chainage, layer, description) belong to the
    // contractor. An offline inspection sync may only carry inspection data.
    if (Object.keys(changes).length > 0) {
      return res.status(400).json({
        status: 'fail',
        message: `Sync cannot change RFI details: ${Object.keys(changes).join(', ')}`,
      });
    }
    if (notes !== undefined && (typeof notes !== 'string' || notes.length > 5000)) {
      return res
        .status(400)
        .json({ status: 'fail', message: 'notes must be a string up to 5000 characters' });
    }
    if (gpsLocation !== undefined && !isValidGps(gpsLocation)) {
      return res
        .status(400)
        .json({ status: 'fail', message: 'gpsLocation must contain lat and lng' });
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
        const previousInspection = rfi.inspectionHistory.find(
          (entry) => entry.inspectionUuid === inspectionUuid
        );
        return res.status(200).json({
          status: 'success',
          data: {
            rfi,
            idempotent: true,
            serverVersion: rfi.version,
            conflictDetected: previousInspection?.conflictDetected ?? false,
            ruleApplied: previousInspection?.ruleApplied,
          },
        });
      }
      if (rfi.status === 'Draft') {
        return res.status(409).json({
          status: 'fail',
          message: 'This RFI is still a draft and cannot be inspected until it is submitted',
        });
      }
      if (
        rfi.inspectionUuid &&
        rfi.inspectionUuid !== inspectionUuid &&
        !['Submitted', 'Inspected'].includes(rfi.status) &&
        !localDecision
      ) {
        return res.status(409).json({
          status: 'fail',
          message: 'A new inspection UUID is only accepted for a submitted or inspected RFI',
        });
      }

      const receivedAt = new Date();
      const next = {
        version: rfi.version + 1,
        lastEditor: req.user._id,
        lastEditedAt: receivedAt,
        serverReceiveTime: receivedAt,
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

      // A conflict is any server-side change since the engineer downloaded the
      // RFI (contractor edit, another engineer's decision, reassignment...).
      const versionChanged = localVersion !== undefined && localVersion !== rfi.version;
      let conflictDetected = versionChanged;
      let ruleApplied = 'No decision conflict';
      if (notes !== undefined) next.inspectionNotes = notes;
      if (gpsLocation !== undefined) next.gpsLocation = gpsLocation;
      if (localDecision) {
        next.inspectedAt = rfi.inspectedAt || new Date();
      }
      if (localDecision && localDecision.action === 'reject') {
        const resubmissionCount =
          rfi.decision === 'Rejected' ? rfi.resubmissionCount : rfi.resubmissionCount + 1;
        next.resubmissionCount = resubmissionCount;
        next.decision = 'Rejected';
        next.decisionReason = localDecision.reason || rfi.decisionReason;
        next.decidedBy = req.user._id;
        next.decidedAt = new Date();
        // Variant D: the third rejection closes the RFI for good.
        next.status = resubmissionCount > 2 ? 'Closed' : 'Rejected';
        if (rfi.decision === 'Approved') {
          // Variant A: a rejection always wins over an approval.
          conflictDetected = true;
          ruleApplied = 'Rejection wins over approval';
        } else {
          ruleApplied = 'Rejection applied';
        }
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

      if (versionChanged && ['Approval applied', 'Rejection applied'].includes(ruleApplied)) {
        ruleApplied = `${ruleApplied}; the RFI was changed on the server while you were offline, so your inspection was applied to the latest version and flagged for review`;
      }

      next.inspectionHistory = [
        ...rfi.inspectionHistory,
        {
          inspectionUuid,
          engineer: req.user._id,
          decision: next.decision,
          decisionReason: next.decisionReason,
          notes: next.inspectionNotes,
          gpsLocation: next.gpsLocation,
          phoneTime: phoneTime ? new Date(phoneTime) : undefined,
          serverReceiveTime: receivedAt,
          photoIds: photoUuids,
          localVersion,
          serverVersion: next.version,
          conflictDetected,
          ruleApplied,
        },
      ];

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
          trustedReference
        );
      }
      await auditService.recordFieldChanges(updated, req.user._id, rfi, [
        'status',
        'decision',
        'decisionReason',
        'inspectionNotes',
        'gpsLocation',
        'inspectionUuid',
        'inspectionUuidHistory',
        'inspectionHistory',
        'serverReceiveTime',
        'photos',
      ]);
      await updated.addAuditEntry(
        conflictDetected ? 'conflict_resolution' : 'sync',
        req.user._id,
        rfi.version,
        updated.version,
        'serverVersion'
      );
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

function isValidGps(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const lat = Number(value.lat);
  const lng = Number(value.lng);
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}
