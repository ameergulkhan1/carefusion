import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import adminService from '../../services/adminService';
import './AdminVerifications.css';

const AdminVerifications = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const fetchPendingUsers = async () => {
    try {
      setLoading(true);
      const response = await adminService.getPendingVerifications();
      if (response.success) setUsers(response.data || []);
    } catch (error) {
      toast.error('Failed to load pending verifications');
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId) => {
    try {
      const response = await adminService.approveUser(userId);
      if (response.success) {
        toast.success('User approved successfully!');
        setUsers(users.filter((u) => u._id !== userId));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Approval failed');
    }
  };

  const submitReject = async (userId) => {
    if (!rejectReason.trim()) {
      return toast.warning('Please provide a rejection reason.');
    }
    try {
      const response = await adminService.rejectUser(userId, rejectReason);
      if (response.success) {
        toast.success('User rejected.');
        setUsers(users.filter((u) => u._id !== userId));
        setRejectingId(null);
        setRejectReason('');
      }
    } catch (error) {
      toast.error('Rejection failed');
    }
  };

  if (loading) return <div className="admin-loading">Loading pending verifications...</div>;

  return (
    <div className="admin-verifications-container">
      <h1 className="page-title">Pending Verifications</h1>
      <p className="page-subtitle">
        Review licenses and documents before granting access to the platform.
      </p>

      {users.length === 0 ? (
        <div className="empty-state">
          <p>No pending verifications at the moment. 🎉</p>
        </div>
      ) : (
        <div className="verifications-grid">
          {users.map((user) => (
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
                      {user.onboardingDetails.documentUrls.map((url, index) => (
                        <a
                          key={index}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="document-link"
                        >
                          📄 View Document {index + 1}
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
    </div>
  );
};

export default AdminVerifications;