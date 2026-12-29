const mongoose = require('mongoose');

const reactionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    reaction: { type: String, required: true }, // e.g. 'like', 'agree', 'insightful'
  },
  { _id: false }
);

const postSchema = new mongoose.Schema(
  {
    author: { type: String, default: 'Unknown' },
    authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    attachments: [{ url: String, name: String, type: String }],
    reactions: [reactionSchema],
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const groupDiscussionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    specialty: { type: String, default: 'general', index: true },
    department: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    posts: [postSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

groupDiscussionSchema.index({ specialty: 1, createdAt: -1 });

module.exports = mongoose.model('GroupDiscussion', groupDiscussionSchema);