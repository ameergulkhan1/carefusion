const mongoose = require('mongoose');
const os = require('os');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const AuditLog = require('../models/AuditLog');
const SecurityAlert = require('../models/SecurityAlert');

/* ============ Helper: write audit trail ============ */
const logAudit = async (req, action, resourceId, metadata = {}) => {
  try {
    await AuditLog.create({
      userId: req.user?.userId,
      role: req.user?.role,
      action,
      resource: 'User',
      resourceId,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success',
      metadata,
    });
  } catch (e) {
    console.error('[Audit] admin log failed:', e.message);
  }
};

/* ============================================================
   User approvals
   ============================================================ */

exports.getPendingUsers = async (req, res) => {
  try {
    const users = await User.find({
      role: { $in: ['doctor', 'lab', 'laboratory', 'pharmacy'] },
      status: 'pending_approval',
    }).select('-password -refreshToken');

    res.status(200).json({ success: true, count: users.length, data: users });
  } catch (error) {
    console.error('Admin get pending error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending users' });
  }
};

exports.approveUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.status !== 'pending_approval') {
      return res.status(400).json({ success: false, message: 'User is not in pending status' });
    }

    user.status = 'active';
    user.isVerified = true;
    user.approvedBy = req.user.userId;
    user.approvedAt = new Date();
    await user.save();

    await logAudit(req, 'APPROVE_USER', user._id, { role: user.role });
    res.status(200).json({ success: true, message: 'User approved successfully', data: user });
  } catch (error) {
    console.error('Admin approve error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve user' });
  }
};

exports.rejectUser = async (req, res) => {
  try {
    const { reason } = req.body;
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.status = 'rejected';
    user.rejectionReason = reason || 'Documents did not meet requirements';
    user.approvedAt = new Date();
    user.approvedBy = req.user.userId;
    await user.save();

    await logAudit(req, 'REJECT_USER', user._id, { reason: user.rejectionReason });
    res.status(200).json({ success: true, message: 'User rejected', data: user });
  } catch (error) {
    console.error('Admin reject error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject user' });
  }
};

/* ---------- Lab-specific aliases ---------- */

exports.getPendingLabs = async (req, res) => {
  try {
    const labs = await User.find({
      role: { $in: ['lab', 'laboratory'] },
      status: 'pending_approval',
    }).select('-password -refreshToken');

    const shaped = labs.map((u) => ({
      _id: u._id,
      labName: u.fullName || u.onboardingDetails?.clinicName || 'Unnamed Lab',
      licenseNumber: u.onboardingDetails?.licenseNumber || 'N/A',
      location: { city: u.onboardingDetails?.clinicAddress || 'N/A', state: '' },
      address: u.onboardingDetails?.clinicAddress || 'N/A',
      phone: u.phone || 'N/A',
      email: u.email,
      requestedAt: u.onboardingDetails?.submittedAt || u.createdAt,
      onboardingDetails: u.onboardingDetails,
    }));
    res.status(200).json({ success: true, data: shaped });
  } catch (error) {
    console.error('getPendingLabs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending labs' });
  }
};

exports.approveLab = (req, res) => {
  req.params.userId = req.params.labId || req.params.id;
  return exports.approveUser(req, res);
};

exports.rejectLab = (req, res) => {
  req.params.userId = req.params.labId || req.params.id;
  return exports.rejectUser(req, res);
};

/* ============================================================
   Module 11: Dashboard / Analytics
   ============================================================ */

exports.getAdminDashboard = async (req, res) => {
  try {
    const [
      totalUsers, totalAppointments, pendingApprovals, pendingUsers,
      byRole, byStatus, recentUsers, unresolvedAlerts,
    ] = await Promise.all([
      User.countDocuments(),
      Appointment.countDocuments(),
      User.countDocuments({ status: 'pending_approval' }),
      User.find({
        role: { $in: ['doctor', 'lab', 'laboratory', 'pharmacy'] },
        status: 'pending_approval',
      })
        .select('-password -refreshToken')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.find().sort({ createdAt: -1 }).limit(10)
        .select('fullName name email role status createdAt').lean(),
      SecurityAlert.countDocuments({ resolved: false }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totals: {
          users: totalUsers,
          appointments: totalAppointments,
          pendingApprovals,
          unresolvedSecurityAlerts: unresolvedAlerts,
        },
        usersByRole: byRole.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        usersByStatus: byStatus.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        recentUsers,
        pendingUsers,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getAdminDashboard error:', error);
    res.status(500).json({ success: false, message: 'Failed to load admin dashboard' });
  }
};

exports.getPlatformOverview = async (req, res) => {
  try {
    const [totalUsers, totalAppointments, pendingApprovals, byRole, byStatus] = await Promise.all([
      User.countDocuments(),
      Appointment.countDocuments(),
      User.countDocuments({ status: 'pending_approval' }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalAppointments,
        pendingApprovals,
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
exports.getCombinedAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const since = new Date();
    since.setMonth(since.getMonth() - 12);

    const appointmentMatch = {};
    if (startDate || endDate) {
      appointmentMatch.createdAt = {};
      if (startDate) appointmentMatch.createdAt.$gte = new Date(startDate);
      if (endDate) appointmentMatch.createdAt.$lte = new Date(endDate);
    }

    const [
      totalUsers,
      totalAppointments,
      consultations,
      activeLast30,
      usersByRole,
      usersByStatus,
      apptByStatus,
      newUsersByMonth,
      apptByMonth,
    ] = await Promise.all([
      User.countDocuments(),
      Appointment.countDocuments(),
      Appointment.countDocuments({ ...appointmentMatch, type: 'telemedicine' }),
      User.countDocuments({ updatedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Appointment.aggregate([{ $match: appointmentMatch }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Appointment.aggregate([
        { $match: appointmentMatch },
        { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
    ]);

    const toMap = (arr) => arr.reduce((acc, { _id, count }) => ({ ...acc, [_id]: count }), {});

    res.status(200).json({
      success: true,
      data: {
        // Totals
        totalUsers,
        totalAppointments,
        consultations,
        activeLast30Days: activeLast30,

        // Distributions
        usersByRole: toMap(usersByRole),
        usersByStatus: toMap(usersByStatus),
        appointmentsByStatus: toMap(apptByStatus),
        byStatus: toMap(apptByStatus), // convenience alias

        // Time-series
        newUsersByMonth,
        newByMonth: newUsersByMonth,   // convenience alias
        appointmentsByMonth: apptByMonth,
        byMonth: apptByMonth,          // convenience alias

        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getCombinedAnalytics error:', error);
    res.status(500).json({ success: false, message: 'Failed to load analytics' });
  }
};

exports.getAppointmentStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const match = {};
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = new Date(startDate);
      if (endDate) match.createdAt.$lte = new Date(endDate);
    }

    const [byStatus, byMonth, consultations] = await Promise.all([
      Appointment.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Appointment.aggregate([
        { $match: match },
        { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      Appointment.countDocuments({ ...match, type: 'telemedicine' }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        byStatus: byStatus.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
        byMonth,
        consultations,
      },
    });
  } catch (error) {
    console.error('getAppointmentStats error:', error);
    res.status(500).json({ success: false, message: 'Failed to load appointment analytics' });
  }
};

exports.getUserAnalytics = async (req, res) => {
  try {
    const since = new Date();
    since.setMonth(since.getMonth() - 12);

    const [newByMonth, activeLast30, roleDistribution] = await Promise.all([
      User.aggregate([
        { $match: { createdAt: { $gte: since } } },
        { $group: { _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
      ]),
      User.countDocuments({ updatedAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }),
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ]);

    res.status(200).json({
      success: true,
      data: {
        newByMonth,
        activeLast30Days: activeLast30,
        roleDistribution: roleDistribution.reduce((a, { _id, count }) => ({ ...a, [_id]: count }), {}),
      },
    });
  } catch (error) {
    console.error('getUserAnalytics error:', error);
    res.status(500).json({ success: false, message: 'Failed to load user analytics' });
  }
};

exports.generateReports = async (req, res) => {
  try {
    const { type = 'users', startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    const match = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    let data;
    if (type === 'users') {
      data = await User.find(match).select('fullName name email role status createdAt')
        .sort({ createdAt: -1 }).limit(1000).lean();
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

exports.getUserManagement = async (req, res) => {
  try {
    const { role, status, search, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { fullName: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [users, total] = await Promise.all([
      User.find(filter).select('-password -refreshToken').sort({ createdAt: -1 })
        .skip(skip).limit(Number(limit)).lean(),
      User.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: users,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('getUserManagement error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
};

/* ============================================================
   System monitoring
   ============================================================ */

exports.getSystemMonitoring = async (req, res) => {
  try {
    const mem = process.memoryUsage();
    const dbState = mongoose.connection.readyState;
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
    console.error('getSystemMonitoring error:', error);
    res.status(500).json({ success: false, message: 'Failed to load system monitoring' });
  }
};

exports.getSystemHealth = async (req, res) => {
  try {
    const dbState = mongoose.connection.readyState;
    res.status(200).json({
      success: true,
      data: {
        status: dbState === 1 ? 'healthy' : 'degraded',
        dbConnected: dbState === 1,
        uptimeSeconds: process.uptime(),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getSystemHealth error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch system health' });
  }
};

exports.getSystemPerformance = async (req, res) => {
  try {
    const mem = process.memoryUsage();
    res.status(200).json({
      success: true,
      data: {
        memory: {
          rssMB: +(mem.rss / 1024 / 1024).toFixed(2),
          heapUsedMB: +(mem.heapUsed / 1024 / 1024).toFixed(2),
          heapTotalMB: +(mem.heapTotal / 1024 / 1024).toFixed(2),
        },
        cpuLoad: os.loadavg(),
        uptimeSeconds: process.uptime(),
        nodeVersion: process.version,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getSystemPerformance error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch performance metrics' });
  }
};

exports.getSystemLogs = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const offset = Number(req.query.offset) || 0;

    const [logs, total] = await Promise.all([
      AuditLog.find().sort({ createdAt: -1 }).skip(offset).limit(limit).lean(),
      AuditLog.countDocuments(),
    ]);

    res.status(200).json({
      success: true,
      data: logs,
      pagination: { limit, offset, total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('getSystemLogs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch system logs' });
  }
};

/* ============================================================
   Admin-facing alerts (proxy to SecurityAlert)
   ============================================================ */

exports.getAdminAlerts = async (req, res) => {
  try {
    const { resolved, severity, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (resolved !== undefined) filter.resolved = resolved === 'true';
    if (severity) filter.severity = severity;

    const skip = (Number(page) - 1) * Number(limit);
    const [alerts, total] = await Promise.all([
      SecurityAlert.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      SecurityAlert.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: alerts,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('getAdminAlerts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch alerts' });
  }
};

exports.resolveAdminAlert = async (req, res) => {
  try {
    const alert = await SecurityAlert.findById(req.params.alertId);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });

    alert.resolved = true;
    alert.resolvedBy = req.user.userId;
    alert.resolvedAt = new Date();
    await alert.save();

    res.status(200).json({ success: true, data: alert });
  } catch (error) {
    console.error('resolveAdminAlert error:', error);
    res.status(500).json({ success: false, message: 'Failed to resolve alert' });
  }
};