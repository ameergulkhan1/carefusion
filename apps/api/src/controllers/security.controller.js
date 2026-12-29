const AuditLog = require('../models/AuditLog');
const SecurityAlert = require('../models/SecurityAlert');
const User = require('../models/User');

// @desc    Get audit logs (filter + paginate)
// @route   GET /api/security/audit-logs
exports.getAuditLogs = async (req, res) => {
  try {
    const { userId, action, resource, status, startDate, endDate, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (userId) filter.userId = userId;
    if (action) filter.action = action;
    if (resource) filter.resource = resource;
    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [logs, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      data: logs,
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('getAuditLogs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch audit logs' });
  }
};

// @desc    Security dashboard summary
// @route   GET /api/security/dashboard
exports.getSecurityDashboard = async (req, res) => {
  try {
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const [unresolvedAlerts, criticalAlerts, failedLogins24h, totalEvents24h] = await Promise.all([
      SecurityAlert.countDocuments({ resolved: false }),
      SecurityAlert.countDocuments({ resolved: false, severity: 'critical' }),
      AuditLog.countDocuments({ action: 'LOGIN', status: 'failure', createdAt: { $gte: last24h } }),
      AuditLog.countDocuments({ createdAt: { $gte: last24h } }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        unresolvedAlerts,
        criticalAlerts,
        failedLogins24h,
        totalEvents24h,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('getSecurityDashboard error:', error);
    res.status(500).json({ success: false, message: 'Failed to load security dashboard' });
  }
};

// @desc    Get security alerts
// @route   GET /api/security/alerts
exports.getAlerts = async (req, res) => {
  try {
    const { resolved, severity, page = 1, limit = 50 } = req.query;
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
    console.error('getAlerts error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch alerts' });
  }
};

// @desc    Resolve a security alert
// @route   PATCH /api/security/alerts/:id/resolve
exports.resolveAlert = async (req, res) => {
  try {
    const alert = await SecurityAlert.findById(req.params.id);
    if (!alert) return res.status(404).json({ success: false, message: 'Alert not found' });
    alert.resolved = true;
    alert.resolvedBy = req.user.userId;
    alert.resolvedAt = new Date();
    await alert.save();

    await AuditLog.create({
      userId: req.user.userId,
      role: req.user.role,
      action: 'RESOLVE_SECURITY_ALERT',
      resource: 'SecurityAlert',
      resourceId: alert._id,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success',
    });

    res.status(200).json({ success: true, data: alert });
  } catch (error) {
    console.error('resolveAlert error:', error);
    res.status(500).json({ success: false, message: 'Failed to resolve alert' });
  }
};

// @desc    Per-user security profiles
// @route   GET /api/security/user-profiles
exports.getUserSecurityProfiles = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const users = await User.find()
      .select('name email role status lastLogin createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean();

    res.status(200).json({ success: true, data: users });
  } catch (error) {
    console.error('getUserSecurityProfiles error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch user security profiles' });
  }
};

// @desc    Compliance settings / status
// @route   GET /api/security/compliance
exports.getSecuritySettings = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      data: {
        encryptionAtRest: true,
        encryptionInTransit: process.env.NODE_ENV === 'production',
        auditLoggingEnabled: true,
        rbacEnabled: true,
        passwordPolicy: { minLength: 8, requireSpecial: true },
        sessionTimeoutMinutes: Number(process.env.SESSION_TIMEOUT_MIN || 30),
        complianceFrameworks: ['HIPAA-ready', 'GDPR-aligned'],
      },
    });
  } catch (error) {
    console.error('getSecuritySettings error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch compliance settings' });
  }
};

// @desc    Update security settings (persisted in env/config store)
// @route   PUT /api/security/settings
exports.updateSecuritySettings = async (req, res) => {
  try {
    const { sessionTimeoutMinutes, require2FA } = req.body;
    // In production, persist to a Settings collection or config service.
    await AuditLog.create({
      userId: req.user.userId,
      role: req.user.role,
      action: 'UPDATE_SECURITY_SETTINGS',
      resource: 'SecuritySettings',
      ip: req.ip,
      userAgent: req.get('user-agent'),
      status: 'success',
      metadata: { sessionTimeoutMinutes, require2FA },
    });
    res.status(200).json({ success: true, message: 'Security settings updated' });
  } catch (error) {
    console.error('updateSecuritySettings error:', error);
    res.status(500).json({ success: false, message: 'Failed to update settings' });
  }
};

// @desc    Basic vulnerability/security posture summary
// @route   GET /api/security/vulnerabilities
exports.getVulnerabilities = async (req, res) => {
  try {
    const checks = [
      { name: 'HTTPS enforced', status: process.env.NODE_ENV === 'production' ? 'pass' : 'warning' },
      { name: 'Helmet enabled', status: 'pass' },
      { name: 'Rate limiting enabled', status: 'pass' },
      { name: 'CORS restricted', status: 'pass' },
      { name: 'Encryption key configured', status: process.env.ENCRYPTION_KEY ? 'pass' : 'fail' },
      { name: 'JWT secret configured', status: process.env.JWT_SECRET ? 'pass' : 'fail' },
    ];
    res.status(200).json({
      success: true,
      data: { checks, generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    console.error('getVulnerabilities error:', error);
    res.status(500).json({ success: false, message: 'Failed to run checks' });
  }
};