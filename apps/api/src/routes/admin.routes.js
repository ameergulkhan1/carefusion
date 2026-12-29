const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// All routes in this file require the user to be logged in AND have the 'admin' role
router.use(authenticate);
router.use(authorize('admin'));

/* ============================================================
   User Approval Management
   ============================================================ */
router.get('/pending', adminController.getPendingUsers);
router.put('/approve/:userId', adminController.approveUser);
router.put('/reject/:userId', adminController.rejectUser);

/* ---------- Lab approval aliases (used by LabApprovals.jsx) ---------- */
router.get('/labs/pending', adminController.getPendingLabs);
router.post('/labs/:labId/approve', adminController.approveLab);
router.post('/labs/:labId/reject', adminController.rejectLab);

/* ============================================================
   Module 11: Dashboard & Analytics
   ============================================================ */
router.get('/dashboard', adminController.getAdminDashboard);
router.get('/stats', adminController.getAdminDashboard); // alias
router.get('/overview', adminController.getPlatformOverview);
router.get('/analytics/appointments', adminController.getAppointmentStats);
router.get('/analytics/users', adminController.getUserAnalytics);
router.get('/reports', adminController.generateReports);
router.get('/users', adminController.getUserManagement);
router.get('/analytics', adminController.getCombinedAnalytics);
router.get('/analytics/users', adminController.getUserAnalytics);
router.get('/analytics/appointments', adminController.getAppointmentStats);

/* ============================================================
   System monitoring + aliases (frontend calls these exact paths)
   ============================================================ */
router.get('/system-monitoring', adminController.getSystemMonitoring);
router.get('/system/health', adminController.getSystemHealth);
router.get('/system/performance', adminController.getSystemPerformance);
router.get('/system/logs', adminController.getSystemLogs);

/* ============================================================
   Admin alerts (proxy to SecurityAlert)
   ============================================================ */
router.get('/alerts', adminController.getAdminAlerts);
router.put('/alerts/:alertId/resolve', adminController.resolveAdminAlert);

module.exports = router;