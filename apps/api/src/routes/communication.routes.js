const express = require('express');
const router = express.Router();
const c = require('../controllers/communication.controller');
const { authenticate, authorize } = require('../middleware/authMiddleware');

router.use(authenticate);
router.use(authorize('doctor', 'admin'));

/* Conversations */
router.get('/conversations', c.getConversations);
router.post('/conversations', c.createConversation);
router.get('/conversations/:conversationId', c.getConversation);

/* Messages — /search MUST come before any :id-style route */
router.get('/messages/search', c.searchMessages);
router.post('/messages', c.sendMessage);

/* Record sharing */
router.post('/share-records', c.sharePatientRecords);
router.get('/shared-records', c.getSharedRecords);
router.get('/shared-doctors/:patientId', c.getSharedDoctors);
router.delete('/shared-records/:shareId', c.revokeRecordShare);

/* Collaborations */
router.post('/collaborations', c.createCollaboration);
router.get('/collaborations', c.getPatientCollaborations);
router.get('/collaborations/:collaborationId', c.getCollaborationById);
router.put('/collaborations/:collaborationId/plan', c.updateTreatmentPlan);
router.get('/collaborations/:collaborationId/comments', c.getPlanComments);
router.post('/collaborations/:collaborationId/comments', c.addPlanComment);

/* History */
router.get('/history', c.getCommunicationHistory);
router.get('/history/export', c.exportCommunicationHistory);

/* Group discussions */
router.post('/group-discussions', c.createGroupDiscussion);
router.get('/group-discussions', c.getGroupDiscussions);
router.post('/group-discussions/:discussionId/posts', c.postToDiscussion);
router.get('/group-discussions/:discussionId/posts', c.getDiscussionPosts);
router.post('/posts/:postId/react', c.reactToPost);

/* Notifications — /read-all MUST come before /:notificationId */
router.get('/notifications', c.getNotifications);
router.put('/notifications/read-all', c.markAllNotificationsRead);
router.put('/notifications/:notificationId/read', c.markNotificationRead);
router.delete('/notifications/:notificationId', c.deleteNotification);

/* Calls */
router.get('/calls/:conversationId', c.getCallHistory);
router.post('/calls', c.logCall);

module.exports = router;