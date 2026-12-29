import api from '../../../utils/api';

export const securityService = {
  getDashboard: async () => (await api.get('/security/dashboard')).data,

  getAuditLogs: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    });
    return (await api.get(`/security/audit-logs?${params.toString()}`)).data;
  },

  getAlerts: async (filters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') params.append(k, v);
    });
    return (await api.get(`/security/alerts?${params.toString()}`)).data;
  },

  resolveAlert: async (alertId) => (await api.patch(`/security/alerts/${alertId}/resolve`)).data,

  getUserSecurityProfiles: async (page = 1, limit = 20) =>
    (await api.get(`/security/user-profiles?page=${page}&limit=${limit}`)).data,

  getCompliance: async () => (await api.get('/security/compliance')).data,

  updateSecuritySettings: async (settings) => (await api.put('/security/settings', settings)).data,

  getVulnerabilities: async () => (await api.get('/security/vulnerabilities')).data,

  getAuditSummary: async () => securityService.getDashboard(),
};

export default securityService;