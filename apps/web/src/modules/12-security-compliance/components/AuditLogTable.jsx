import React from 'react';

const AuditLogTable = ({ logs = [] }) => {
  if (!logs.length) {
    return <div className="audit-empty">No audit entries to display.</div>;
  }

  return (
    <div className="audit-table-wrapper">
      <table className="audit-table">
        <thead>
          <tr>
            <th>Timestamp</th>
            <th>Action</th>
            <th>Role</th>
            <th>Resource</th>
            <th>Status</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log, idx) => (
            <tr key={log._id || `${log.action || 'row'}-${log.createdAt || idx}`}>
              <td>{log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}</td>
              <td>{log.action || '—'}</td>
              <td>{log.role || '—'}</td>
              <td>{log.resource || '—'}</td>
              <td>
                <span className={`status-pill status-${log.status || 'unknown'}`}>
                  {log.status || 'unknown'}
                </span>
              </td>
              <td>{log.ip || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default AuditLogTable;