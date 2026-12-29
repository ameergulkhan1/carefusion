import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import securityService from '../../services/securityService';
import './SecurityDashboard.css';

const SecurityDashboard = () => {
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    try {
      setLoading(true);
      const [dash, alertsRes] = await Promise.all([
        securityService.getDashboard(),
        securityService.getAlerts({ resolved: false, limit: 10 }),
      ]);
      setMetrics(dash?.data || dash || {});
      setAlerts(alertsRes?.data || []);
      setError(null);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load security dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resolve = async (id) => {
    try {
      await securityService.resolveAlert(id);
      toast.success('Alert resolved');
      setAlerts((prev) => prev.filter((a) => a._id !== id));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to resolve alert');
    }
  };

  const modules = [
    { title: 'Audit Logs', icon: '📋', color: '#3b82f6', route: '/admin/audit-logs' },
    { title: 'Compliance', icon: '✅', color: '#10b981', route: '/admin/security-compliance' },
    { title: 'Security Settings', icon: '⚙️', color: '#f59e0b', route: '/admin/security-settings' },
    { title: 'User Security', icon: '👥', color: '#8b5cf6', route: '/admin/user-security-profiles' },
    { title: 'Vulnerabilities', icon: '🛡️', color: '#ef4444', route: '/admin/security-vulnerabilities' },
  ];

  if (loading) return <div className="security-dashboard-loading">Loading security dashboard...</div>;
  if (error) return <div className="security-dashboard-error">{error}</div>;

  const m = metrics || {};

  return (
    <div className="security-dashboard">
      <div className="dashboard-header">
        <h1>🔐 Security & Compliance Hub</h1>
        <p>Real-time overview of platform security posture</p>
      </div>

      <div className="metrics-container">
        <div className="metrics-grid">
          <div className="metric-card">
            <div className="metric-icon">🚨</div>
            <div className="metric-content">
              <div className="metric-value">{m.unresolvedAlerts ?? 0}</div>
              <div className="metric-label">Unresolved Alerts</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">🔥</div>
            <div className="metric-content">
              <div className="metric-value">{m.criticalAlerts ?? 0}</div>
              <div className="metric-label">Critical Alerts</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">🔒</div>
            <div className="metric-content">
              <div className="metric-value">{m.failedLogins24h ?? 0}</div>
              <div className="metric-label">Failed Logins (24h)</div>
            </div>
          </div>
          <div className="metric-card">
            <div className="metric-icon">📊</div>
            <div className="metric-content">
              <div className="metric-value">{m.totalEvents24h ?? 0}</div>
              <div className="metric-label">Total Events (24h)</div>
            </div>
          </div>
        </div>
      </div>

      <div className="modules-section">
        <h2>Security Modules</h2>
        <div className="modules-grid">
          {modules.map((mod) => (
            <div key={mod.route} className="module-card" onClick={() => navigate(mod.route)} style={{ borderLeftColor: mod.color }}>
              <div className="module-header">
                <div className="module-icon" style={{ backgroundColor: `${mod.color}20` }}>{mod.icon}</div>
                <div className="module-title">{mod.title}</div>
              </div>
              <button className="module-btn" style={{ backgroundColor: mod.color }}>Access →</button>
            </div>
          ))}
        </div>
      </div>

      <div className="alerts-section">
        <h2>Unresolved Alerts</h2>
        {alerts.length === 0 ? (
          <p className="no-alerts">✅ No unresolved alerts.</p>
        ) : (
          <table className="alerts-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Severity</th>
                <th>IP</th>
                <th>When</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a._id}>
                  <td>{a.type}</td>
                  <td><span className={`sev sev-${a.severity}`}>{a.severity}</span></td>
                  <td>{a.ip || '—'}</td>
                  <td>{a.createdAt ? new Date(a.createdAt).toLocaleString() : '—'}</td>
                  <td><button className="btn-resolve" onClick={() => resolve(a._id)}>Resolve</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default SecurityDashboard;