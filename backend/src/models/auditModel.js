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
        'conflict_resolution', 'flag_phone_clock', 'flag_late_sync',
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

module.exports = mongoose.model('AuditLog', auditSchema);
