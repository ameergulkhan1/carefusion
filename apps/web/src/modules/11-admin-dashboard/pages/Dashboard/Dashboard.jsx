import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import adminService from '../../services/adminService';
import '../AdminVerifications/AdminVerifications.css';
import './Dashboard.css'; // if you have a separate css, keep it

const Dashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [pending, setPending] = useState([]);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await adminService.getDashboardStats();
        // fallback if /admin/stats doesn't exist yet — try /admin/dashboard
        if (res?.success) {
          const d = res.data || {};
          setDashboard(d);
          setPending(d.pendingUsers || []);
        } else {
          // Try the new dashboard endpoint
          const r2 = await adminService.getPendingVerifications();
          if (r2.success) setPending(r2.data || []);
        }
      } catch (err) {
        console.error('Dashboard load error:', err);
        // fallback to pending-only load
        try {
          const r2 = await adminService.getPendingVerifications();
          if (r2.success) setPending(r2.data || []);
        } catch (e2) {
          console.error('Pending fallback error:', e2);
        }
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleApprove = async (id) => {
    try {
      const res = await adminService.approveUser(id);
      if (res.success) {
        toast.success('User approved successfully!');
        setPending((p) => p.filter((u) => u._id !== id));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Approval failed');
    }
  };

  const submitReject = async (id) => {
    if (!rejectReason.trim()) return toast.warning('Provide a rejection reason');
    try {
      const res = await adminService.rejectUser(id, rejectReason);
      if (res.success) {
        toast.success('User rejected');
        setPending((p) => p.filter((u) => u._id !== id));
        setRejectingId(null);
        setRejectReason('');
      }
    } catch (err) {
      toast.error('Rejection failed');
    }
  };

  const totals = dashboard?.totals || {};

  return (
    <div className="admin-dashboard">
      <div className="dashboard-header">
        <div className="welcome-section">
          <h1>Admin Dashboard</h1>
          <p className="dashboard-subtitle">Manage platform operations and verifications</p>
        </div>
        <div className="quick-actions">
          <Link to="/admin/verifications" className="btn-primary">
            Review Verifications
          </Link>
          <Link to="/admin/analytics" className="btn-secondary">
            View Analytics
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#ede9fe', color: '#7c3aed' }}>👥</div>
          <div className="stat-info">
            <h3>{totals.users ?? '—'}</h3>
            <p>Total Users</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#dbeafe', color: '#2563eb' }}>📅</div>
          <div className="stat-info">
            <h3>{totals.appointments ?? '—'}</h3>
            <p>Appointments</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>⏳</div>
          <div className="stat-info">
            <h3>{totals.pendingApprovals ?? pending.length}</h3>
            <p>Pending Approvals</p>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: '#fee2e2', color: '#dc2626' }}>🚨</div>
          <div className="stat-info">
            <h3>{totals.unresolvedSecurityAlerts ?? 0}</h3>
            <p>Security Alerts</p>
          </div>
        </div>
      </div>

      {/* ===== PENDING PROFESSIONAL VERIFICATIONS (FULL WIDTH) ===== */}
      <section className="dashboard-section pending-verifications-section">
        <div className="section-header">
          <h2>Pending Professional Verifications ({pending.length})</h2>
          <Link to="/admin/verifications" className="view-all-link">
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="empty-state"><p>Loading pending verifications...</p></div>
        ) : pending.length === 0 ? (
          <div className="empty-state"><p>No pending verifications 🎉</p></div>
        ) : (
          <div className="verifications-grid">
            {pending.map((user) => (
              <div key={user._id} className="verification-card">
                <div className="card-header">
                  <h2>{user.fullName || user.name || 'Unnamed'}</h2>
                  <span className="role-badge">{user.role?.toUpperCase()}</span>
                </div>
                <div className="card-body">
                  <p><strong>Email:</strong> {user.email}</p>
                  <p><strong>Phone:</strong> {user.onboardingDetails?.phone || user.phone || 'N/A'}</p>
                  <p><strong>License No:</strong> {user.onboardingDetails?.licenseNumber || 'N/A'}</p>
                  <p><strong>Clinic:</strong> {user.onboardingDetails?.clinicName || 'N/A'}</p>
                  <p><strong>Experience:</strong> {user.onboardingDetails?.experienceYears ?? 0} years</p>
                  <p><strong>Address:</strong> {user.onboardingDetails?.clinicAddress || 'N/A'}</p>

                  <div className="documents-section">
                    <h3>Uploaded Documents:</h3>
                    {user.onboardingDetails?.documentUrls?.length > 0 ? (
                      <div className="documents-list">
                        {user.onboardingDetails.documentUrls.map((url, i) => (
                          <a
                            key={i}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="document-link"
                          >
                            📄 View Document {i + 1}
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="no-docs">No documents uploaded.</p>
                    )}
                  </div>
                </div>
                <div className="card-actions">
                  {rejectingId === user._id ? (
                    <div className="reject-form">
                      <input
                        type="text"
                        placeholder="Reason for rejection..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <div className="reject-buttons">
                        <button className="btn-cancel" onClick={() => setRejectingId(null)}>
                          Cancel
                        </button>
                        <button
                          className="btn-confirm-reject"
                          onClick={() => submitReject(user._id)}
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button className="btn-reject" onClick={() => setRejectingId(user._id)}>
                        Reject
                      </button>
                      <button className="btn-approve" onClick={() => handleApprove(user._id)}>
                        Approve
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default Dashboard;