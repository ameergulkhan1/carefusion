import React, { useEffect, useState } from 'react';
import securityService from '../../services/securityService';
import './UserSecurityProfiles.css';

const UserSecurityProfiles = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const res = await securityService.getUserSecurityProfiles(page, 20);
        setUsers(Array.isArray(res?.data) ? res.data : []);
        setError(null);
      } catch (err) {
        setError(err?.response?.data?.message || 'Failed to load users');
      } finally {
        setLoading(false);
      }
    })();
  }, [page]);

  if (loading) return <div className="security-loading">Loading user profiles...</div>;
  if (error) return <div className="error-alert">{error}</div>;

  return (
    <div className="user-security-profiles">
      <div className="page-header">
        <h1>👤 User Security Profiles</h1>
        <p>Real user account data across the platform</p>
      </div>

      <div className="profiles-container">
        <table className="profiles-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Last Login</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center', padding: '1rem' }}>No users found</td></tr>
            ) : (
              users.map((u) => (
                <tr key={u._id}>
                  <td>{u.fullName || u.name || '—'}</td>
                  <td>{u.email}</td>
                  <td>{u.role}</td>
                  <td>{u.status}</td>
                  <td>{u.lastLogin ? new Date(u.lastLogin).toLocaleString() : '—'}</td>
                  <td>{u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <div className="pagination-bar">
          <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>← Prev</button>
          <span>Page {page}</span>
          <button onClick={() => setPage((p) => p + 1)} disabled={users.length < 20}>Next →</button>
        </div>
      </div>
    </div>
  );
};

export default UserSecurityProfiles;