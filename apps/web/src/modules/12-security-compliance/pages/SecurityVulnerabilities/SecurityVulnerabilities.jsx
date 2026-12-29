import React, { useEffect, useState } from 'react';
import securityService from '../../services/securityService';
import './SecurityVulnerabilities.css';

const SecurityVulnerabilities = () => {
  const [checks, setChecks] = useState([]);
  const [generatedAt, setGeneratedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await securityService.getVulnerabilities();
        const d = res?.data || res || {};
        setChecks(d.checks || []);
        setGeneratedAt(d.generatedAt || null);
        setError(null);
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load checks');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) return <div className="security-loading">Running security checks...</div>;
  if (error) return <div className="error-alert">{error}</div>;

  const badge = (s) =>
    s === 'pass' ? { bg: '#10b981', text: 'PASS' } : s === 'warning' ? { bg: '#f59e0b', text: 'WARN' } : { bg: '#ef4444', text: 'FAIL' };

  return (
    <div className="security-vulnerabilities">
      <div className="page-header">
        <h1>🛡️ Security Posture Checks</h1>
        <p>{generatedAt ? `Generated ${new Date(generatedAt).toLocaleString()}` : 'Live configuration checks'}</p>
      </div>

      <div className="vulnerabilities-list">
        {checks.length === 0 ? (
          <p>No checks returned.</p>
        ) : (
          checks.map((c, i) => {
            const b = badge(c.status);
            return (
              <div key={i} className={`vulnerability-card ${c.status}`}>
                <div className="expansion-header">
                  <div className="header-left">
                    <div className="severity-badge" style={{ backgroundColor: b.bg }}>{b.text}</div>
                    <div className="header-info"><h3>{c.name}</h3></div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="security-summary">
        <div className="summary-grid">
          <div className="summary-card">
            <div className="summary-number">{checks.filter((c) => c.status === 'pass').length}</div>
            <div className="summary-label">Passing</div>
          </div>
          <div className="summary-card">
            <div className="summary-number">{checks.filter((c) => c.status === 'warning').length}</div>
            <div className="summary-label">Warnings</div>
          </div>
          <div className="summary-card critical">
            <div className="summary-number">{checks.filter((c) => c.status === 'fail').length}</div>
            <div className="summary-label">Failures</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecurityVulnerabilities;