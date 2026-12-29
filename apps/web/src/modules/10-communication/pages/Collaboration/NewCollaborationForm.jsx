import React, { useState } from 'react';
import communicationService from '../../services/communicationService';
import UserPicker from '../../../../components/UserPicker/UserPicker';
import './NewCollaborationForm.css';

const NewCollaborationForm = ({ onCreated, onCancel }) => {
  const [form, setForm] = useState({
    patientId: '',
    collaboratingDoctorIds: [],
    diagnosis: '',
    initialPlan: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const update = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!form.patientId || form.collaboratingDoctorIds.length === 0) {
      setError('Please select a patient and at least one collaborating doctor');
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const response = await communicationService.createCollaboration({
        patientId: form.patientId,
        collaboratingDoctors: form.collaboratingDoctorIds,
        diagnosis: form.diagnosis,
        initialTreatmentPlan: form.initialPlan,
      });
      const created = response?.data || response;
      onCreated?.(created);
    } catch (err) {
      console.error('Failed to create collaboration:', err);
      setError(err?.response?.data?.message || 'Failed to create collaboration');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="new-collab" onSubmit={handleSubmit}>
      <div className="new-collab-header">
        <h3>Start New Collaboration</h3>
        <p className="new-collab-subtitle">
          Pick a patient and one or more providers to collaborate with.
        </p>
      </div>

      {error && <div className="new-collab-error">{error}</div>}

      <div className="new-collab-field">
        <label className="new-collab-label">Patient</label>
        <UserPicker
          role="patient"
          multiple={false}
          value={form.patientId}
          onChange={(id) => update({ patientId: id })}
          placeholder="Search patient by name or email..."
        />
      </div>

      <div className="new-collab-field">
        <label className="new-collab-label">Collaborating Doctors</label>
        <UserPicker
          role="doctor"
          multiple
          value={form.collaboratingDoctorIds}
          onChange={(ids) => update({ collaboratingDoctorIds: ids })}
          placeholder="Search doctors by name or email..."
        />
      </div>

      <div className="new-collab-field">
        <label className="new-collab-label">Diagnosis</label>
        <input
          type="text"
          className="new-collab-input"
          placeholder="e.g. Persistent fever, suspected viral infection"
          value={form.diagnosis}
          onChange={(e) => update({ diagnosis: e.target.value })}
        />
      </div>

      <div className="new-collab-field">
        <label className="new-collab-label">Initial Treatment Plan</label>
        <textarea
          className="new-collab-textarea"
          rows={5}
          placeholder="Outline the initial plan, follow-ups, and considerations..."
          value={form.initialPlan}
          onChange={(e) => update({ initialPlan: e.target.value })}
        />
      </div>

      <div className="new-collab-actions">
        <button
          type="button"
          className="new-collab-btn new-collab-btn--ghost"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="new-collab-btn new-collab-btn--primary"
          disabled={submitting}
        >
          {submitting ? 'Creating...' : 'Create Collaboration'}
        </button>
      </div>
    </form>
  );
};

export default NewCollaborationForm;