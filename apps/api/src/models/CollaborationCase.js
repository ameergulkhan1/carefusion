const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    author: { type: String, default: 'Unknown' },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const collaborationSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    collaboratingDoctors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    diagnosis: {
      type: String,
      default: '',
      trim: true,
    },
    initialTreatmentPlan: {
      type: String,
      default: '',
    },
    plan: {
      type: String,
      default: '',
    },
    description: {
      type: String,
      default: '',
    },
    treatmentOptions: [
      {
        proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        option: String,
        votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    comments: [commentSchema],
    status: {
      type: String,
      enum: ['active', 'open', 'resolved', 'archived'],
      default: 'active',
    },
  },
  { timestamps: true }
);

collaborationSchema.index({ patientId: 1, status: 1 });
collaborationSchema.index({ collaboratingDoctors: 1 });

module.exports = mongoose.model('CollaborationCase', collaborationSchema);