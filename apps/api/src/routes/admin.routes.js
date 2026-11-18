const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

// All routes in this file require the user to be logged in AND have the 'admin' role
router.use(authenticate);
router.use(authorize('admin'));

// Get all pending professionals
router.get('/pending', adminController.getPendingUsers);

// Approve a specific professional
router.put('/approve/:userId', adminController.approveUser);

// Reject a specific professional
router.put('/reject/:userId', adminController.rejectUser);

module.exports = router;