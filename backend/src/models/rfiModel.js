const mongoose = require('mongoose');
const AuditLog = require('./auditModel');

const inspectionSchema = new mongoose.Schema(
  {
    inspectionUuid: { type: String, required: true },
    engineer: { type: mongoose.Schema.ObjectId, ref: 'User', required: true },
    decision: { type: String, enum: ['Approved', 'Rejected'] },
    decisionReason: String,
    notes: String,
    gpsLocation: { lat: Number, lng: Number },
    phoneTime: Date,
    serverReceiveTime: { type: Date, required: true },
    photoIds: { type: [String], default: [] },
    localVersion: Number,
    serverVersion: { type: Number, required: true },
    conflictDetected: { type: Boolean, default: false },
    ruleApplied: String,
  },
  { _id: false }
);

const photoSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    url: String,
    originalPath: String,
    capturedAt: Date,
    gps: { lat: Number, lng: Number },
    size: { width: Number, height: Number, bytes: Number },
    uploadStatus: {
      type: String,
      enum: ['pending', 'success', 'failed'],
      default: 'pending',
    },
    uploadAttempts: { type: Number, default: 0 },
    cloudinaryPublicId: String,
  },
  { _id: false }
);

const rfiSchema = new mongoose.Schema(
  {
    package: { type: String, required: true, trim: true },
    chainageFrom: { type: Number, required: true, min: 0 },
    chainageTo: { type: Number, required: true, min: 0 },
    layer: {
      type: String,
      enum: ['Embankment', 'Subgrade', 'GSB', 'WMM', 'DBM', 'BC'],
      required: true,
    },
    description: { type: String, required: true, trim: true },
    location: String,
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Inspected', 'Approved', 'Rejected', 'Closed'],
      default: 'Draft',
    },
    contractor: { type: mongoose.Schema.ObjectId, ref: 'User', required: true },
    assignedEngineer: { type: mongoose.Schema.ObjectId, ref: 'User' },
    assignedEngineerName: String,
    assignedEngineerEmail: String,
    decision: { type: String, enum: ['Approved', 'Rejected'] },
    decisionReason: String,
    decidedBy: { type: mongoose.Schema.ObjectId, ref: 'User' },
    submittedAt: Date,
    inspectedAt: Date,
    decidedAt: Date,
    gpsLocation: { lat: Number, lng: Number },
    inspectionNotes: { type: String, maxlength: 5000 },
    photos: { type: [photoSchema], default: [] },
    inspectionHistory: { type: [inspectionSchema], default: [] },
    inspectionUuid: { type: String, unique: true, sparse: true },
    inspectionUuidHistory: { type: [String], default: [] },
    version: { type: Number, default: 0 },
    resubmissionCount: { type: Number, default: 0 },
    phoneTime: Date,
    serverReceiveTime: Date,
    trustedPhoneTime: Date,
    trustedServerTime: Date,
    clockOffset: Number,
    lateSync: { type: Boolean, default: false },
    suspiciousClock: { type: Boolean, default: false },
    auditEntryCount: { type: Number, default: 0 },
    auditLogRefs: [{ type: mongoose.Schema.ObjectId, ref: 'AuditLog' }],
    isOverdue: { type: Boolean, default: false },
    daysOverdue: { type: Number, default: 0 },
    lastEditor: { type: mongoose.Schema.ObjectId, ref: 'User' },
    lastEditedAt: Date,
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

rfiSchema.index({ status: 1, assignedEngineer: 1 });
rfiSchema.index({ package: 1, status: 1 });
rfiSchema.index({ inspectionUuidHistory: 1 });
rfiSchema.index({ 'photos.cloudinaryPublicId': 1 }, { unique: true, sparse: true });

rfiSchema.methods.addAuditEntry = async function (action, changedBy, oldValue, newValue, field) {
  const auditEntry = await AuditLog.create({
    entityId: this._id,
    entityType: 'RFI',
    action,
    changedBy,
    oldValue,
    newValue,
    field,
  });

  this.auditEntryCount = (this.auditEntryCount || 0) + 1;
  this.auditLogRefs.push(auditEntry._id);
  await this.constructor.updateOne(
    { _id: this._id },
    {
      $inc: { auditEntryCount: 1 },
      $push: { auditLogRefs: { $each: [auditEntry._id], $slice: -100 } },
    }
  );
  return auditEntry;
};

const RFI = mongoose.model('RFI', rfiSchema);
module.exports = RFI;
