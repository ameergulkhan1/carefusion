const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const RecordShare = require('../models/RecordShare');
const CollaborationCase = require('../models/CollaborationCase');
const GroupDiscussion = require('../models/GroupDiscussion');
const Notification = require('../models/Notification');
const CallLog = require('../models/CallLog');
const AuditLog = require('../models/AuditLog');

// Helper: audit trail
const logAudit = async (req, action, resource, resourceId, metadata = {}) => {
  try {
    await AuditLog.create({
      userId: req.user?.userId,
      role: req.user?.role,
      action,
      resource,
      resourceId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success',
      metadata,
    });
  } catch (e) {
    console.error('[Audit] communication log failed:', e.message);
  }
};

// Helper: shape conversation for UI
const shapeConversation = async (conv, currentUserId) => {
  const unreadCount = await Message.countDocuments({
    conversationId: conv._id,
    readBy: { $ne: currentUserId },
    senderId: { $ne: currentUserId },
  });
  return { ...conv, unreadCount };
};

/* ===================== CONVERSATIONS ===================== */

exports.getConversations = async (req, res) => {
  try {
    const convs = await Conversation.find({ participants: req.user.userId })
      .populate('participants', 'name fullName email role profilePicture')
      .sort({ lastMessageTime: -1, updatedAt: -1 })
      .lean();

    const shaped = await Promise.all(convs.map((c) => shapeConversation(c, req.user.userId)));
    res.status(200).json({ success: true, data: shaped });
  } catch (error) {
    console.error('getConversations error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch conversations' });
  }
};

exports.createConversation = async (req, res) => {
  try {
    const { participantIds = [], title = '' } = req.body;
    if (!Array.isArray(participantIds) || participantIds.length === 0) {
      return res.status(400).json({ success: false, message: 'participantIds required' });
    }

    const uniqueParticipants = [...new Set([req.user.userId, ...participantIds])];
    const type = uniqueParticipants.length > 2 ? 'group' : 'direct';

    if (type === 'direct') {
      const existing = await Conversation.findOne({
        type: 'direct',
        participants: { $all: uniqueParticipants, $size: 2 },
      }).populate('participants', 'name fullName email role');
      if (existing) return res.status(200).json({ success: true, data: existing });
    }

    const conv = await Conversation.create({
      type,
      participants: uniqueParticipants,
      title,
      createdBy: req.user.userId,
    });

    const populated = await Conversation.findById(conv._id).populate(
      'participants',
      'name fullName email role profilePicture'
    );

    await logAudit(req, 'CREATE_CONVERSATION', 'Conversation', conv._id);
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    console.error('createConversation error:', error);
    res.status(500).json({ success: false, message: 'Failed to create conversation' });
  }
};

exports.getConversation = async (req, res) => {
  try {
    const { limit = 50, offset = 0 } = req.query;
    const conv = await Conversation.findById(req.params.conversationId);
    if (!conv) return res.status(404).json({ success: false, message: 'Conversation not found' });
    if (!conv.participants.some((p) => String(p) === String(req.user.userId))) {
      return res.status(403).json({ success: false, message: 'Not a participant' });
    }

    const messages = await Message.find({ conversationId: conv._id })
      .populate('senderId', 'name fullName role profilePicture')
      .sort({ createdAt: 1 })
      .skip(Number(offset))
      .limit(Number(limit))
      .lean();

    res.status(200).json({ success: true, data: messages });
  } catch (error) {
    console.error('getConversation error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch messages' });
  }
};

/* ===================== MESSAGES ===================== */

exports.sendMessage = async (req, res) => {
  try {
    const { conversationId, content, senderId, attachments = [] } = req.body;
    if (!content || !conversationId) {
      return res.status(400).json({ success: false, message: 'conversationId and content required' });
    }

    const conv = await Conversation.findById(conversationId);
    if (!conv) return res.status(404).json({ success: false, message: 'Conversation not found' });
    if (!conv.participants.some((p) => String(p) === String(req.user.userId))) {
      return res.status(403).json({ success: false, message: 'Not a participant' });
    }

    const msg = await Message.create({
      conversationId,
      senderId: senderId || req.user.userId,
      content,
      attachments,
      readBy: [{ userId: req.user.userId, readAt: new Date() }],
    });

    conv.lastMessage = content;
    conv.lastMessageTime = new Date();
    await conv.save();

    const populated = await Message.findById(msg._id).populate(
      'senderId',
      'name fullName role profilePicture'
    );

    await logAudit(req, 'SEND_MESSAGE', 'Message', msg._id, { conversationId });
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    console.error('sendMessage error:', error);
    res.status(500).json({ success: false, message: 'Failed to send message' });
  }
};

exports.searchMessages = async (req, res) => {
  try {
    const { query, conversationId } = req.query;
    if (!query) return res.status(400).json({ success: false, message: 'query required' });

    const filter = { content: { $regex: query, $options: 'i' } };
    const userConvs = await Conversation.find({ participants: req.user.userId }).distinct('_id');

    if (conversationId) {
      filter.conversationId = userConvs.some((id) => String(id) === String(conversationId))
        ? conversationId
        : { $in: [] };
    } else {
      filter.conversationId = { $in: userConvs };
    }

    const results = await Message.find(filter)
      .populate('senderId', 'name fullName role')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.status(200).json({ success: true, data: results, results });
  } catch (error) {
    console.error('searchMessages error:', error);
    res.status(500).json({ success: false, message: 'Failed to search messages' });
  }
};

/* ===================== PATIENT RECORD SHARING ===================== */

exports.sharePatientRecords = async (req, res) => {
  try {
    const {
      patientId,
      recipientDoctorIds = [],
      recordTypes = [],
      accessLevel = 'read-only',
      expiryDate,
    } = req.body;

    if (!patientId || !recipientDoctorIds.length || !recordTypes.length) {
      return res.status(400).json({
        success: false,
        message: 'patientId, recipientDoctorIds, recordTypes required',
      });
    }

    const share = await RecordShare.create({
      patientId,
      sharedBy: req.user.userId,
      recipientDoctorIds,
      recordTypes,
      accessLevel,
      expiryDate: expiryDate || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    });

    const populated = await RecordShare.findById(share._id)
      .populate('patientId', 'name fullName')
      .populate('recipientDoctorIds', 'name fullName')
      .lean();

    await logAudit(req, 'SHARE_RECORD', 'RecordShare', share._id, {
      patientId,
      recipientDoctorIds,
      recordTypes,
    });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    console.error('sharePatientRecords error:', error);
    res.status(500).json({ success: false, message: 'Failed to share records' });
  }
};

exports.getSharedRecords = async (req, res) => {
  try {
    const shares = await RecordShare.find({
      $or: [{ sharedBy: req.user.userId }, { recipientDoctorIds: req.user.userId }],
    })
      .populate('patientId', 'name fullName email')
      .populate('recipientDoctorIds', 'name fullName email')
      .populate('sharedBy', 'name fullName')
      .sort({ createdAt: -1 })
      .lean();

    const shaped = shares.map((s) => ({
      ...s,
      patientName: s.patientId?.name || s.patientId?.fullName || 'Unknown',
      recipientDoctors: s.recipientDoctorIds || [],
    }));

    res.status(200).json({ success: true, data: shaped });
  } catch (error) {
    console.error('getSharedRecords error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch shared records' });
  }
};

exports.getSharedDoctors = async (req, res) => {
  try {
    const shares = await RecordShare.find({ patientId: req.params.patientId })
      .populate('recipientDoctorIds', 'name fullName email specialty')
      .lean();

    const doctorMap = new Map();
    shares.forEach((s) => {
      (s.recipientDoctorIds || []).forEach((doc) => {
        if (doc && doc._id) doctorMap.set(String(doc._id), doc);
      });
    });

    res.status(200).json({ success: true, data: [...doctorMap.values()] });
  } catch (error) {
    console.error('getSharedDoctors error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch shared doctors' });
  }
};

exports.revokeRecordShare = async (req, res) => {
  try {
    const share = await RecordShare.findById(req.params.shareId);
    if (!share) return res.status(404).json({ success: false, message: 'Share not found' });
    if (String(share.sharedBy) !== String(req.user.userId) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    share.revokedAt = new Date();
    await share.save();

    await logAudit(req, 'REVOKE_RECORD_SHARE', 'RecordShare', share._id);
    res.status(200).json({ success: true, message: 'Share revoked', data: share });
  } catch (error) {
    console.error('revokeRecordShare error:', error);
    res.status(500).json({ success: false, message: 'Failed to revoke share' });
  }
};

/* ===================== COLLABORATION ===================== */

exports.createCollaboration = async (req, res) => {
  try {
    const {
      patientId,
      collaboratingDoctors = [],
      diagnosis = '',
      initialTreatmentPlan = '',
    } = req.body;
    const isId = (v) => typeof v === 'string' && /^[a-fA-F0-9]{24}$/.test(v);

    if (!isId(patientId)) {
      return res.status(400).json({ success: false, message: 'Valid patientId is required' });
    }

    const collab = await CollaborationCase.create({
      patientId,
      createdBy: req.user.userId,
      collaboratingDoctors: collaboratingDoctors.filter(isId),
      diagnosis,
      initialTreatmentPlan,
      plan: initialTreatmentPlan,
      status: 'active',
    });

    const populated = await CollaborationCase.findById(collab._id)
      .populate('patientId', 'fullName name email')
      .populate('collaboratingDoctors', 'fullName name email specialty')
      .lean();

    res.status(201).json({
      success: true,
      data: {
        ...populated,
        patientName: populated.patientId?.fullName || populated.patientId?.name || 'Unknown',
        patient: populated.patientId,
      },
    });
  } catch (err) {
    console.error('createCollaboration error:', err);
    res.status(500).json({ success: false, message: err.message || 'Failed to create collaboration' });
  }
};

exports.getPatientCollaborations = async (req, res) => {
  try {
    const { patientId } = req.query;
    const filter = {
      $or: [{ createdBy: req.user.userId }, { collaboratingDoctors: req.user.userId }],
    };
    if (patientId && /^[a-fA-F0-9]{24}$/.test(patientId)) filter.patientId = patientId;

    const collabs = await CollaborationCase.find(filter)
      .populate('patientId', 'name fullName email')
      .populate('collaboratingDoctors', 'name fullName email specialty')
      .sort({ updatedAt: -1 })
      .lean();

    const shaped = collabs.map((c) => ({
      ...c,
      patientName: c.patientId?.name || c.patientId?.fullName || 'Unknown',
      patient: c.patientId,
    }));

    res.status(200).json({ success: true, data: shaped });
  } catch (error) {
    console.error('getPatientCollaborations error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch collaborations' });
  }
};

// ✅ ADDED — resolves the frontend 404 when selecting a collaboration
exports.getCollaborationById = async (req, res) => {
  try {
    const collab = await CollaborationCase.findById(req.params.collaborationId)
      .populate('patientId', 'fullName name email')
      .populate('collaboratingDoctors', 'fullName name email specialty')
      .lean();

    if (!collab) {
      return res.status(404).json({ success: false, message: 'Collaboration not found' });
    }

    const userId = String(req.user.userId);
    const isCreator = String(collab.createdBy) === userId;
    const isCollaborator = (collab.collaboratingDoctors || []).some(
      (d) => String(d?._id || d) === userId
    );
    if (!isCreator && !isCollaborator && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.status(200).json({
      success: true,
      data: {
        ...collab,
        patientName: collab.patientId?.fullName || collab.patientId?.name || 'Unknown patient',
        patient: collab.patientId,
      },
    });
  } catch (error) {
    console.error('getCollaborationById error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch collaboration' });
  }
};

exports.updateTreatmentPlan = async (req, res) => {
  try {
    const { plan, description, initialTreatmentPlan } = req.body;
    const collab = await CollaborationCase.findById(req.params.collaborationId);
    if (!collab) return res.status(404).json({ success: false, message: 'Collaboration not found' });

    const isParticipant =
      String(collab.createdBy) === String(req.user.userId) ||
      collab.collaboratingDoctors.some((d) => String(d) === String(req.user.userId)) ||
      req.user.role === 'admin';
    if (!isParticipant) return res.status(403).json({ success: false, message: 'Not authorized' });

    if (plan !== undefined) collab.plan = plan;
    if (description !== undefined) collab.description = description;
    if (initialTreatmentPlan !== undefined && !collab.plan) collab.plan = initialTreatmentPlan;

    await collab.save();

    const populated = await CollaborationCase.findById(collab._id)
      .populate('patientId', 'name fullName email')
      .populate('collaboratingDoctors', 'name fullName email specialty')
      .lean();

    res.status(200).json({
      success: true,
      data: {
        ...populated,
        patientName: populated.patientId?.name || populated.patientId?.fullName || 'Unknown',
        patient: populated.patientId,
      },
    });
  } catch (error) {
    console.error('updateTreatmentPlan error:', error);
    res.status(500).json({ success: false, message: 'Failed to update treatment plan' });
  }
};

exports.addPlanComment = async (req, res) => {
  try {
    const { comment, text } = req.body;
    const bodyText = comment || text;
    if (!bodyText) return res.status(400).json({ success: false, message: 'comment required' });

    const collab = await CollaborationCase.findById(req.params.collaborationId);
    if (!collab) return res.status(404).json({ success: false, message: 'Collaboration not found' });

    const newComment = {
      author: req.user.name || req.user.fullName || 'Provider',
      authorId: req.user.userId,
      text: bodyText,
      createdAt: new Date(),
    };
    collab.comments.push(newComment);
    await collab.save();

    res.status(201).json({ success: true, data: newComment });
  } catch (error) {
    console.error('addPlanComment error:', error);
    res.status(500).json({ success: false, message: 'Failed to add comment' });
  }
};

exports.getPlanComments = async (req, res) => {
  try {
    const collab = await CollaborationCase.findById(req.params.collaborationId)
      .select('comments')
      .lean();
    if (!collab) return res.status(404).json({ success: false, message: 'Collaboration not found' });
    res.status(200).json({ success: true, data: collab.comments || [] });
  } catch (error) {
    console.error('getPlanComments error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch comments' });
  }
};

/* ===================== COMMUNICATION HISTORY ===================== */

exports.getCommunicationHistory = async (req, res) => {
  try {
    const { startDate, endDate, patientId, page = 1, limit = 30 } = req.query;
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    const baseMatch = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
    const skip = (Number(page) - 1) * Number(limit);

    const [shares, collabs, messages] = await Promise.all([
      RecordShare.find({
        ...baseMatch,
        $or: [{ sharedBy: req.user.userId }, { recipientDoctorIds: req.user.userId }],
        ...(patientId && { patientId }),
      })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      CollaborationCase.find({
        ...baseMatch,
        $or: [{ createdBy: req.user.userId }, { collaboratingDoctors: req.user.userId }],
        ...(patientId && { patientId }),
      })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Message.find({ senderId: req.user.userId, ...baseMatch })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: { shares, collaborations: collabs, messages },
    });
  } catch (error) {
    console.error('getCommunicationHistory error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch communication history' });
  }
};

exports.exportCommunicationHistory = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    const baseMatch = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    const messages = await Message.find({ senderId: req.user.userId, ...baseMatch })
      .populate('senderId', 'name email')
      .sort({ createdAt: -1 })
      .limit(5000)
      .lean();

    const header = 'Timestamp,ConversationId,Sender,Content\n';
    const rows = messages
      .map((m) => {
        const sender = m.senderId?.name || m.senderId?.email || '';
        const content = (m.content || '').replace(/"/g, '""').replace(/\n/g, ' ');
        return `${m.createdAt},"${m.conversationId}","${sender}","${content}"`;
      })
      .join('\n');

    await logAudit(req, 'EXPORT_COMMUNICATION_HISTORY', 'Message', null, { count: messages.length });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=communication-history.csv');
    res.status(200).send(header + rows);
  } catch (error) {
    console.error('exportCommunicationHistory error:', error);
    res.status(500).json({ success: false, message: 'Failed to export history' });
  }
};

/* ===================== GROUP DISCUSSIONS ===================== */

exports.createGroupDiscussion = async (req, res) => {
  try {
    const { title, description, specialty, department, participants = [] } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'title required' });

    const discussion = await GroupDiscussion.create({
      title,
      description,
      specialty: specialty || 'general',
      department,
      createdBy: req.user.userId,
      participants: [...new Set([req.user.userId, ...participants])],
    });

    await logAudit(req, 'CREATE_GROUP_DISCUSSION', 'GroupDiscussion', discussion._id);
    res.status(201).json({ success: true, data: discussion });
  } catch (error) {
    console.error('createGroupDiscussion error:', error);
    res.status(500).json({ success: false, message: 'Failed to create group discussion' });
  }
};

exports.getGroupDiscussions = async (req, res) => {
  try {
    const { specialty, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };
    if (specialty) filter.specialty = specialty;

    const skip = (Number(page) - 1) * Number(limit);
    const [discussions, total] = await Promise.all([
      GroupDiscussion.find(filter)
        .populate('createdBy', 'name fullName specialty')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      GroupDiscussion.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: discussions,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('getGroupDiscussions error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch group discussions' });
  }
};

exports.postToDiscussion = async (req, res) => {
  try {
    const { content, attachments = [] } = req.body;
    if (!content) return res.status(400).json({ success: false, message: 'content required' });

    const discussion = await GroupDiscussion.findById(req.params.discussionId);
    if (!discussion) return res.status(404).json({ success: false, message: 'Discussion not found' });

    const post = {
      author: req.user.name || req.user.fullName || 'Provider',
      authorId: req.user.userId,
      content,
      attachments,
      createdAt: new Date(),
    };
    discussion.posts.push(post);
    await discussion.save();

    res.status(201).json({ success: true, data: post });
  } catch (error) {
    console.error('postToDiscussion error:', error);
    res.status(500).json({ success: false, message: 'Failed to post to discussion' });
  }
};

exports.getDiscussionPosts = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const discussion = await GroupDiscussion.findById(req.params.discussionId).lean();
    if (!discussion) return res.status(404).json({ success: false, message: 'Discussion not found' });

    const start = (Number(page) - 1) * Number(limit);
    const posts = (discussion.posts || []).slice().reverse().slice(start, start + Number(limit));

    res.status(200).json({
      success: true,
      data: posts,
      pagination: { page: Number(page), limit: Number(limit), total: discussion.posts.length },
    });
  } catch (error) {
    console.error('getDiscussionPosts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch posts' });
  }
};

exports.reactToPost = async (req, res) => {
  try {
    const { reaction } = req.body;
    if (!reaction) return res.status(400).json({ success: false, message: 'reaction required' });

    const discussion = await GroupDiscussion.findOne({ 'posts._id': req.params.postId });
    if (!discussion) return res.status(404).json({ success: false, message: 'Post not found' });

    const post = discussion.posts.id(req.params.postId);
    const existingIdx = post.reactions.findIndex((r) => String(r.userId) === String(req.user.userId));

    if (existingIdx >= 0) {
      if (post.reactions[existingIdx].reaction === reaction) {
        post.reactions.splice(existingIdx, 1);
      } else {
        post.reactions[existingIdx].reaction = reaction;
      }
    } else {
      post.reactions.push({ userId: req.user.userId, reaction });
    }

    await discussion.save();
    res.status(200).json({ success: true, data: post });
  } catch (error) {
    console.error('reactToPost error:', error);
    res.status(500).json({ success: false, message: 'Failed to react to post' });
  }
};

/* ===================== NOTIFICATIONS ===================== */

exports.getNotifications = async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    const notifications = await Notification.find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .limit(Number(limit))
      .lean();

    res.status(200).json({ success: true, data: notifications });
  } catch (error) {
    console.error('getNotifications error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch notifications' });
  }
};

exports.markNotificationRead = async (req, res) => {
  try {
    const notif = await Notification.findOne({
      _id: req.params.notificationId,
      userId: req.user.userId,
    });
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found' });

    notif.read = true;
    notif.readAt = new Date();
    await notif.save();

    res.status(200).json({ success: true, data: notif });
  } catch (error) {
    console.error('markNotificationRead error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark notification read' });
  }
};

exports.markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.userId, read: false },
      { $set: { read: true, readAt: new Date() } }
    );
    res.status(200).json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('markAllNotificationsRead error:', error);
    res.status(500).json({ success: false, message: 'Failed to mark all read' });
  }
};

exports.deleteNotification = async (req, res) => {
  try {
    const notif = await Notification.findOneAndDelete({
      _id: req.params.notificationId,
      userId: req.user.userId,
    });
    if (!notif) return res.status(404).json({ success: false, message: 'Notification not found' });
    res.status(200).json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    console.error('deleteNotification error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete notification' });
  }
};

/* ===================== CALLS ===================== */

exports.getCallHistory = async (req, res) => {
  try {
    const calls = await CallLog.find({ conversationId: req.params.conversationId })
      .populate('callerId', 'name fullName')
      .populate('calleeId', 'name fullName')
      .sort({ startedAt: -1 })
      .lean();

    res.status(200).json({ success: true, data: calls });
  } catch (error) {
    console.error('getCallHistory error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch call history' });
  }
};

exports.logCall = async (req, res) => {
  try {
    const {
      conversationId,
      calleeId,
      participants = [],
      type = 'video',
      status = 'completed',
      durationSeconds = 0,
    } = req.body;

    const call = await CallLog.create({
      conversationId,
      callerId: req.user.userId,
      calleeId,
      participants: participants.length
        ? participants
        : [req.user.userId, calleeId].filter(Boolean),
      type,
      status,
      durationSeconds,
      startedAt: req.body.startedAt || new Date(),
      endedAt: status === 'completed' ? new Date() : undefined,
    });

    await logAudit(req, 'LOG_CALL', 'CallLog', call._id, { conversationId });
    res.status(201).json({ success: true, data: call });
  } catch (error) {
    console.error('logCall error:', error);
    res.status(500).json({ success: false, message: 'Failed to log call' });
  }
};