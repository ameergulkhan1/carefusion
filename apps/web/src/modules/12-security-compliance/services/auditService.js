import api from '../../../utils/api';

export const auditService = {
  getAuditLogs: async (filters = {}) => {
    const params = {};
    ['startDate', 'endDate', 'userId', 'action', 'resource', 'status', 'page', 'limit'].forEach((k) => {
      if (filters[k] !== undefined && filters[k] !== '') params[k] = filters[k];
    });
    const res = await api.get('/security/audit-logs', { params });
    return res.data;
  },

  getAuditSummary: async () => {
    const res = await api.get('/security/dashboard');
    return { summary: res.data?.data || {} };
  },

  getSuspiciousActivities: async (filters = {}) => {
    const res = await api.get('/security/alerts', {
      params: {
        resolved: 'false',
        severity: filters.severity || undefined,
        limit: filters.limit || 50,
      },
    });
    const items = res.data?.data || [];
    return {
      activities: items.map((a) => ({
        id: a._id,
        type: a.type,
        severity: a.severity,
        description: a.details?.description || a.type,
        timestamp: a.createdAt,
      })),
    };
  },

  getResourceAuditTrail: async () => ({ logs: [] }),
  getUserActivityHistory: async () => ({ logs: [] }),

  exportAuditLogs: async (filters = {}, format = 'csv') => {
    const res = await auditService.getAuditLogs({ ...filters, limit: 1000 });
    const logs = res?.data || [];
    if (format === 'json') {
      return new Blob([JSON.stringify(logs, null, 2)], { type: 'application/json' });
    }
    const header = ['Timestamp', 'Action', 'Role', 'Status', 'Resource', 'IP'];
    const rows = logs.map((l) => [
      l.createdAt || '',
      l.action || '',
      l.role || '',
      l.status || '',
      l.resource || '',
      l.ip || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    return new Blob([csv], { type: 'text/csv' });
  },

  logAction: async () => ({ success: true }),
  logDataAccess: async () => ({ success: true }),
  logSecurityEvent: async () => ({ success: true }),
  getComplianceReport: async () => {
    const res = await api.get('/security/compliance');
    return res.data;
  },
};

export default auditService;