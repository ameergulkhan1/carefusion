const User = require('../models/User');
const Appointment = require('../models/Appointment');
const AuditLog = require('../models/AuditLog');
const os = require('os');
const mongoose = require('mongoose');

const monthsAgo = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() - n);
  return d;
};

// @desc    Platform overview (users, roles, activity)
// @route   GET /api/admin/overview
exports.getPlatformOverview = async (req, res) => {
  try {
    const [byRole, byStatus, totalUsers, totalAppointments, totalPending] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.countDocuments(),
      Appointment.countDocuments(),
      User.countDocuments({ status: 'pending_approval' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalAppointments,
        pendingApprovals: totalPending,
        usersByRole: byRole.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        usersByStatus: byStatus.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getPlatformOverview error:', error);
    res.status(500).json({ success: false, message: 'Failed to load overview' });
  }
};

// @desc    Appointment & consultation stats
// @route   GET /api/admin/analytics/appointments
exports.getAppointmentStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const match = {};
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = new Date(startDate);
      if (endDate) match.createdAt.$lte = new Date(endDate);
    }

    const [byStatus, byMonth, consultationCount] = await Promise.all([
      Appointment.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Appointment.aggregate([
        { $match: match },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Appointment.countDocuments({ ...match, type: 'telemedicine' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        byStatus: byStatus.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        byMonth,
        consultations: consultationCount,
      },
    });
  } catch (error) {
    console.error('getAppointmentStats error:', error);
    res.status(500).json({ success: false, message: 'Failed to load appointment stats' });
  }
};

// @desc    User analytics (new registrations, active users)
// @route   GET /api/admin/analytics/users
exports.getUserAnalytics = async (req, res) => {
  try {
    const [newByMonth, activeLast30, roles] = await Promise.all([
      User.aggregate([
        { $match: { createdAt: { $gte: monthsAgo(12) } } },
        {
          $group: {
            _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      User.countDocuments({ updatedAt: { $gte: monthsAgo(1) } }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        newByMonth,
        activeLast30Days: activeLast30,
        roleDistribution: roles.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
      },
    });
  } catch (error) {
    console.error('getUserAnalytics error:', error);
    res.status(500).json({ success: false, message: 'Failed to load user analytics' });
  }
};

// @desc    Generate report (JSON; can extend to CSV)
// @route   GET /api/admin/reports?type=users|appointments&start=...&end=...
exports.generateReports = async (req, res) => {
  try {
    const { type = 'users', startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    const match = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    let data;
    if (type === 'users') {
      data = await User.find(match).select('name email role status createdAt').sort({ createdAt: -1 }).limit(1000).lean();
    } else if (type === 'appointments') {
      data = await Appointment.find(match).sort({ createdAt: -1 }).limit(1000).lean();
    } else {
      return res.status(400).json({ success: false, message: 'Invalid report type' });
    }

    res.status(200).json({
      success: true,
      report: { type, generatedAt: new Date().toISOString(), count: data.length, data },
    });
  } catch (error) {
    console.error('generateReports error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate report' });
  }
};

// @desc    System performance metrics
// @route   GET /api/admin/system-monitoring
exports.getSystemPerformance = async (req, res) => {
  try {
    const mem = process.memoryUsage();
    const dbState = mongoose.connection.readyState; // 1 = connected
    const recentErrors = await AuditLog.countDocuments({
      status: 'failure',
      createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    });

    res.status(200).json({
      success: true,
      data: {
        uptimeSeconds: process.uptime(),
        memory: {
          rssMB: +(mem.rss / 1024 / 1024).toFixed(2),
          heapUsedMB: +(mem.heapUsed / 1024 / 1024).toFixed(2),
        },
        cpuLoad: os.loadavg(),
        dbConnected: dbState === 1,
        recentErrors24h: recentErrors,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getSystemPerformance error:', error);
    res.status(500).json({ success: false, message: 'Failed to load system metrics' });
  }
};