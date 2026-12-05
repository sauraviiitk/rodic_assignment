const mongoose = require('mongoose');

const auditSchema = new mongoose.Schema(
  {
    entityId: { type: mongoose.Schema.ObjectId, required: true, index: true },
    entityType: { type: String, enum: ['RFI', 'Inspection', 'Photo'], default: 'RFI' },
    rfi: { type: mongoose.Schema.ObjectId, ref: 'RFI' },
    action: {
      type: String,
      enum: [
        'create', 'update', 'submit', 'status_change', 'photo_add', 'photo_remove',
        'photo_upload', 'sync', 'reject', 'approve', 'resubmit',
        'conflict_resolution', 'flag_phone_clock', 'flag_late_sync', 'inspection_notes',
      ],
      required: true,
    },
    changedBy: { type: mongoose.Schema.ObjectId, ref: 'User', required: true },
    changedAt: { type: Date, default: Date.now, immutable: true },
    oldValue: mongoose.Schema.Types.Mixed,
    newValue: mongoose.Schema.Types.Mixed,
    field: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const immutableAuditError = () =>
  new Error('Audit records are immutable and cannot be changed or deleted');

auditSchema.pre('save', function () {
  if (!this.isNew) throw immutableAuditError();
});

for (const operation of [
  'updateOne',
  'updateMany',
  'replaceOne',
  'findOneAndUpdate',
  'findOneAndReplace',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
]) {
  auditSchema.pre(operation, function () {
    throw immutableAuditError();
  });
}

auditSchema.pre('deleteOne', { document: true, query: false }, function () {
  throw immutableAuditError();
});

module.exports = mongoose.model('AuditLog', auditSchema);
