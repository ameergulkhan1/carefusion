const express = require('express');
const router = express.Router();
const s = require('../controllers/security.controller');
const { authenticate, authorize } = require('../middleware/authMiddleware');

router.use(authenticate);
router.use(authorize('admin'));

router.get('/audit-logs', s.getAuditLogs);
router.get('/dashboard', s.getSecurityDashboard);
router.get('/alerts', s.getAlerts);
router.patch('/alerts/:id/resolve', s.resolveAlert);
router.get('/user-profiles', s.getUserSecurityProfiles);
router.get('/compliance', s.getSecuritySettings);
router.put('/settings', s.updateSecuritySettings);
router.get('/vulnerabilities', s.getVulnerabilities);

module.exports = router;