import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../../hooks/useAuth';
import communicationService from '../../services/communicationService';
import UserPicker from '../../../../components/UserPicker/UserPicker';
import './PatientRecordsSharing.css';

const RECORD_TYPES = [
  { id: 'clinical-notes', label: 'Clinical Notes', icon: '📋' },
  { id: 'lab-results', label: 'Lab Results', icon: '🧪' },
  { id: 'prescriptions', label: 'Prescriptions', icon: '💊' },
  { id: 'imaging', label: 'Imaging Reports', icon: '🖼️' },
  { id: 'vital-signs', label: 'Vital Signs', icon: '❤️' },
  { id: 'medical-history', label: 'Medical History', icon: '📚' },
  { id: 'other', label: 'Other', icon: '📄' },
];

const PatientRecordsSharing = () => {
  const { user } = useAuth();
  const [sharedRecords, setSharedRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedDoctors, setSelectedDoctors] = useState([]);
  const [selectedRecordTypes, setSelectedRecordTypes] = useState([]);
  const [accessLevel, setAccessLevel] = useState('read-only');
  const [expiryDate, setExpiryDate] = useState(
    new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [showShareModal, setShowShareModal] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const loadSharedRecords = async () => {
      try {
        setLoading(true);
        const response = await communicationService.getSharedRecords();
        const records = Array.isArray(response?.data)
          ? response.data
          : response?.records || [];
        setSharedRecords(records);
        setError(null);
      } catch (err) {
        console.error('Failed to load shared records:', err);
        setError(err?.response?.data?.message || 'Failed to load shared records');
      } finally {
        setLoading(false);
      }
    };
    if (user) loadSharedRecords();
  }, [user]);

  const toggleRecordType = (rt) => {
    setSelectedRecordTypes((prev) =>
      prev.some((r) => r.id === rt.id)
        ? prev.filter((r) => r.id !== rt.id)
        : [...prev, rt]
    );
  };

  const resetShareForm = () => {
    setSelectedPatient(null);
    setSelectedDoctors([]);
    setSelectedRecordTypes([]);
    setAccessLevel('read-only');
    setExpiryDate(
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    );
    setShowShareModal(false);
  };

  const handleShareRecords = async () => {
    if (!selectedPatient || selectedDoctors.length === 0 || selectedRecordTypes.length === 0) {
      setError('Please select patient, at least one doctor, and at least one record type');
      return;
    }
    try {
      setError(null);
      const shareData = {
        patientId: selectedPatient,
        recipientDoctorIds: selectedDoctors,
        recordTypes: selectedRecordTypes.map((rt) => rt.id),
        accessLevel,
        expiryDate: new Date(expiryDate).toISOString(),
      };
      const response = await communicationService.sharePatientRecords(shareData);
      if (response?.data) setSharedRecords((prev) => [...prev, response.data]);
      resetShareForm();
      setSuccess('Patient records shared successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to share records:', err);
      setError(err?.response?.data?.message || 'Failed to share records');
    }
  };

  const handleRevokeAccess = async (shareId) => {
    try {
      await communicationService.revokeRecordShare(shareId);
      setSharedRecords((prev) =>
        prev.filter((r) => (r._id || r.id) !== shareId)
      );
      setSuccess('Access revoked successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to revoke access:', err);
      setError(err?.response?.data?.message || 'Failed to revoke access');
    }
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const doctorName = (d) => d?.fullName || d?.name || 'Doctor';
  const patientNameOf = (r) =>
    r?.patientName || r?.patient?.fullName || r?.patient?.name || 'Unknown patient';

  return (
    <div className="patient-records-sharing">
      <div className="sharing-header">
        <h2>Patient Records Sharing</h2>
        <p className="subtitle">
          Securely share patient medical records with other healthcare providers
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="sharing-container">
        {/* Share New Records */}
        <div className="share-section">
          <h3>Share New Records</h3>

          <label className="form-label">Patient</label>
          <UserPicker
            role="patient"
            multiple={false}
            value={selectedPatient || ''}
            onChange={(id) => setSelectedPatient(id)}
            placeholder="Search patient by name or email..."
          />

          {selectedPatient && (
            <button
              className="btn-share"
              style={{ marginTop: '1rem' }}
              onClick={() => setShowShareModal(true)}
            >
              Configure Share
            </button>
          )}
        </div>

        {/* Already Shared Records */}
        <div className="shared-section">
          <h3>Currently Shared Records</h3>
          {loading ? (
            <div className="loading-state">Loading shared records...</div>
          ) : sharedRecords.length === 0 ? (
            <div className="empty-state">
              <p>No records shared yet</p>
            </div>
          ) : (
            <div className="shared-list">
              {sharedRecords.map((record) => (
                <div
                  key={record._id || record.id}
                  className="shared-record-item"
                >
                  <div className="record-info">
                    <h4>{patientNameOf(record)}</h4>
                    <p className="shared-with">
                      Shared with:{' '}
                      <strong>
                        {record.recipientDoctors
                          ?.map(doctorName)
                          .join(', ') || '—'}
                      </strong>
                    </p>
                    <p className="record-types">
                      Types: {record.recordTypes?.join(', ') || '—'}
                    </p>
                    <p className="access-level">
                      Access:{' '}
                      <span className={`badge access-${record.accessLevel}`}>
                        {record.accessLevel || 'read-only'}
                      </span>
                    </p>
                    <p className="expiry-date">
                      Expires: {formatDate(record.expiryDate)}
                    </p>
                  </div>
                  <button
                    onClick={() => handleRevokeAccess(record._id || record.id)}
                    className="btn-revoke"
                  >
                    Revoke Access
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Share Modal */}
      {showShareModal && selectedPatient && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Share Records</h3>
              <button
                className="close-btn"
                onClick={() => setShowShareModal(false)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="selection-section">
                <h4>Select Record Types to Share</h4>
                <div className="record-types-list">
                  {RECORD_TYPES.map((rt) => (
                    <label key={rt.id} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={selectedRecordTypes.some((r) => r.id === rt.id)}
                        onChange={() => toggleRecordType(rt)}
                      />
                      <span>
                        {rt.icon} {rt.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="selection-section">
                <h4>Select Doctors to Share With</h4>
                <UserPicker
                  role="doctor"
                  multiple
                  value={selectedDoctors}
                  onChange={(ids) => setSelectedDoctors(ids)}
                  placeholder="Search doctors by name or email..."
                />
              </div>

              <div className="selection-section">
                <h4>Access Level</h4>
                <div className="access-options">
                  <label className="radio-item">
                    <input
                      type="radio"
                      name="access"
                      checked={accessLevel === 'read-only'}
                      onChange={() => setAccessLevel('read-only')}
                    />
                    <span>Read-Only (Recommended)</span>
                  </label>
                  <label className="radio-item">
                    <input
                      type="radio"
                      name="access"
                      checked={accessLevel === 'read-comment'}
                      onChange={() => setAccessLevel('read-comment')}
                    />
                    <span>Read & Comment</span>
                  </label>
                </div>
              </div>

              <div className="selection-section">
                <h4>Access Expiry</h4>
                <input
                  type="date"
                  className="form-input"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button onClick={handleShareRecords} className="btn-primary">
                Share Records
              </button>
              <button
                onClick={() => setShowShareModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientRecordsSharing;