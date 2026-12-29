const mongoose = require('mongoose');

const callLogSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      index: true,
    },
    callerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    calleeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    type: { type: String, enum: ['audio', 'video'], default: 'video' },
    status: {
      type: String,
      enum: ['initiated', 'ongoing', 'completed', 'missed', 'declined', 'failed'],
      default: 'initiated',
    },
    durationSeconds: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
  },
  { timestamps: true }
);

callLogSchema.index({ conversationId: 1, startedAt: -1 });

module.exports = mongoose.model('CallLog', callLogSchema);