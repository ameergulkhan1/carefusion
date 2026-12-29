const mongoose = require('mongoose');

const recordShareSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sharedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientDoctorIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
    ],
    recordTypes: [
      {
        type: String,
        enum: [
          'clinical-notes',
          'lab-results',
          'prescriptions',
          'imaging',
          'vital-signs',
          'medical-history',
          'other',
        ],
      },
    ],
    accessLevel: {
      type: String,
      enum: ['read-only', 'read-comment', 'full'],
      default: 'read-only',
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    accessLog: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        accessedAt: { type: Date, default: Date.now },
        action: String,
      },
    ],
  },
  { timestamps: true }
);

recordShareSchema.index({ patientId: 1, sharedBy: 1 });
recordShareSchema.index({ recipientDoctorIds: 1 });

module.exports = mongoose.model('RecordShare', recordShareSchema);