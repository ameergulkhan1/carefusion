import React, { useEffect, useState } from 'react';
import complianceService from '../../services/complianceService';
import ComplianceReport from '../../components/ComplianceReport';
import ViolationsList from '../../components/ViolationsList';
import './SecurityCompliance.css';

const SecurityCompliance = () => {
  const [status, setStatus] = useState(null);
  const [raw, setRaw] = useState(null);
  const [activeStandard, setActiveStandard] = useState('hipaa');
  const [reports, setReports] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const s = await complianceService.getComplianceStatus();
        setStatus(s.status);
        setRaw(s.raw);
        setError(null);
      } catch (err) {
        console.error(err);
        setError(err?.response?.data?.message || 'Failed to load compliance data');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const map = {
          hipaa: complianceService.getHIPAAReport,
          gdpr: complianceService.getGDPRReport,
          hitech: complianceService.getHITECHReport,
        };
        const fn = map[activeStandard];
        if (!fn) return;
        const r = await fn();
        setReports((prev) => ({ ...prev, [activeStandard]: r.report }));
      } catch (err) {
        console.error(`Report ${activeStandard} failed:`, err);
      }
    })();
  }, [activeStandard]);

  const score = (std) => reports[std]?.score ?? 0;
  const color = (s) => (s >= 90 ? 'green' : s >= 70 ? 'yellow' : 'red');

  if (loading) return <div className="loading-spinner">Loading compliance data...</div>;
  if (error) return <div className="error-alert">{error}</div>;

  return (
    <div className="security-compliance-container">
      <div className="compliance-header">
        <h1>Security & Compliance Management</h1>
        <p>Live compliance status from the security backend</p>
      </div>

      <div className="compliance-overview">
        <h2>Standards Overview</h2>
        <div className="compliance-scores">
          {['hipaa', 'gdpr', 'hitech'].map((std) => {
            const s = score(std);
            return (
              <div
                key={std}
                className={`compliance-card standard-${std} ${color(s)} ${
                  activeStandard === std ? 'active' : ''
                }`}
                onClick={() => setActiveStandard(std)}
              >
                <h3>{std.toUpperCase()}</h3>
                <div className="score">{s}%</div>
                <p className="status">
                  {s >= 90 ? 'Compliant' : s >= 70 ? 'Partial' : 'Needs Attention'}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="compliance-detail-section">
        <ComplianceReport standard={activeStandard} report={reports[activeStandard]} />
      </div>

      <div className="violations-section">
        <div className="violations-header">
          <h2>Compliance Violations</h2>
        </div>
        <ViolationsList violations={[]} />
      </div>

      {status && (
        <div className="compliance-status-section">
          <h2>System Compliance Status</h2>
          <div className="status-grid">
            {[
              ['Data Encryption', status.dataEncryption],
              ['Access Control', status.accessControl],
              ['Audit Logging', status.auditLogging],
              ['Backup & Recovery', status.backupRecovery],
              ['Incident Response', status.incidentResponse],
              ['Staff Training', status.staffTraining],
            ].map(([label, val]) => (
              <div key={label} className="status-item">
                <h4>{label}</h4>
                <span className={`status-badge ${val}`}>{val}</span>
              </div>
            ))}
          </div>
          {raw?.complianceFrameworks && (
            <p className="frameworks">
              Frameworks: <strong>{raw.complianceFrameworks.join(', ')}</strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default SecurityCompliance;