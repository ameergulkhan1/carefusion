const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    role: { type: String },
    action: { type: String, required: true, index: true },
    resource: { type: String, index: true },
    resourceId: { type: mongoose.Schema.Types.ObjectId },
    ip: { type: String },
    userAgent: { type: String },
    status: {
      type: String,
      enum: ['success', 'failure'],
      default: 'success',
    },
    metadata: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ userId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, status: 1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);