const express = require('express');
const router = express.Router();
const d = require('../controllers/directoryController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

router.use(authenticate);
router.use(authorize('doctor', 'admin', 'pharmacy', 'lab', 'laboratory'));

router.get('/doctors', d.searchDoctors);
router.get('/patients', d.searchPatients);
router.get('/pharmacies', d.searchPharmacies);
router.get('/labs', d.searchLabs);
router.get('/users/:id', d.getUserPublic);

module.exports = router;