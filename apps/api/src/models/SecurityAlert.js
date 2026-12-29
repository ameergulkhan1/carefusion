const mongoose = require('mongoose');

const securityAlertSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['brute_force', 'unauthorized_access', 'anomaly', 'cors_violation', 'suspicious_activity'],
      required: true,
      index: true,
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    ip: { type: String },
    details: { type: mongoose.Schema.Types.Mixed },
    resolved: { type: Boolean, default: false, index: true },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

securityAlertSchema.index({ resolved: 1, createdAt: -1 });
securityAlertSchema.index({ severity: 1, resolved: 1 });

module.exports = mongoose.model('SecurityAlert', securityAlertSchema);