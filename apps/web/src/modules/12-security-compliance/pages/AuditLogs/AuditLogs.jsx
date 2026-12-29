import React, { useState, useEffect, useCallback } from 'react';
import securityService from '../../services/securityService';
import AuditLogTable from '../../components/AuditLogTable';
import './AuditLogs.css';

const AuditLogs = () => {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    action: '',
    userId: '',
    status: '',
    page: 1,
    limit: 50,
  });

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await securityService.getAuditLogs(filters);
      setLogs(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setPagination(res.pagination);
      setError(null);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
      setError(err?.response?.data?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value, page: 1 }));
  };

  const handleReset = () =>
    setFilters({ startDate: '', endDate: '', action: '', userId: '', status: '', page: 1, limit: 50 });

  const handleExport = () => {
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
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-logs-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const nextPage = () => setFilters((p) => ({ ...p, page: Math.min(p.page + 1, pagination.pages || 1) }));
  const prevPage = () => setFilters((p) => ({ ...p, page: Math.max(p.page - 1, 1) }));

  return (
    <div className="audit-logs-container">
      <div className="audit-logs-header">
        <h1>Audit Logs & Compliance Tracking</h1>
        <p>Every user action and security event recorded across the platform</p>
      </div>

      {error && (
        <div className="error-alert">
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="audit-logs-controls">
        <div className="export-actions">
          <button className="export-btn" onClick={handleExport} disabled={logs.length === 0}>
            Export CSV ({logs.length})
          </button>
          <button className="export-btn" onClick={fetchLogs}>
            Refresh
          </button>
        </div>
      </div>

      <div className="audit-logs-filters">
        <h3>Filters</h3>
        <div className="filter-grid">
          <div className="filter-group">
            <label>Start Date</label>
            <input type="date" name="startDate" value={filters.startDate} onChange={handleChange} />
          </div>
          <div className="filter-group">
            <label>End Date</label>
            <input type="date" name="endDate" value={filters.endDate} onChange={handleChange} />
          </div>
          <div className="filter-group">
            <label>Action</label>
            <input
              type="text"
              name="action"
              placeholder="e.g. APPROVE_USER, LOGIN, SEND_MESSAGE"
              value={filters.action}
              onChange={handleChange}
            />
          </div>
          <div className="filter-group">
            <label>User ID</label>
            <input
              type="text"
              name="userId"
              placeholder="24-hex user _id"
              value={filters.userId}
              onChange={handleChange}
            />
          </div>
          <div className="filter-group">
            <label>Status</label>
            <select name="status" value={filters.status} onChange={handleChange}>
              <option value="">All</option>
              <option value="success">Success</option>
              <option value="failure">Failure</option>
            </select>
          </div>
        </div>
        <button className="reset-btn" onClick={handleReset}>
          Reset Filters
        </button>
      </div>

      {loading ? (
        <div className="loading-spinner">Loading audit logs...</div>
      ) : (
        <>
          <AuditLogTable logs={logs} />
          <div className="pagination-bar">
            <button onClick={prevPage} disabled={filters.page <= 1}>
              ← Prev
            </button>
            <span>
              Page {pagination.page} / {pagination.pages || 1} — {pagination.total ?? logs.length} entries
            </span>
            <button onClick={nextPage} disabled={filters.page >= (pagination.pages || 1)}>
              Next →
            </button>
          </div>
          {logs.length === 0 && (
            <div className="empty-state">
              <p>No audit logs match the current filters.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default AuditLogs;