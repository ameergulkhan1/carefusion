import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../../hooks/useAuth';
import communicationService from '../../services/communicationService';
import NewCollaborationForm from './NewCollaborationForm';
import './Collaboration.css';

const Collaboration = () => {
  const { user } = useAuth();
  const [collaborations, setCollaborations] = useState([]);
  const [selectedCollaboration, setSelectedCollaboration] = useState(null);
  const [treatmentPlan, setTreatmentPlan] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [showNewCollaboration, setShowNewCollaboration] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const loadCollaborations = async () => {
      try {
        setLoading(true);
        const response = await communicationService.getPatientCollaborations('');
        const colls = Array.isArray(response?.data)
          ? response.data
          : response?.collaborations || [];
        setCollaborations(colls);
        setError(null);
      } catch (err) {
        console.error('Failed to load collaborations:', err);
        setError(err?.response?.data?.message || 'Failed to load collaborations');
      } finally {
        setLoading(false);
      }
    };
    if (user) loadCollaborations();
  }, [user]);

  useEffect(() => {
    const loadCollaborationDetails = async () => {
      if (!selectedCollaboration) return;
      const id = selectedCollaboration._id || selectedCollaboration.id;
      try {
        const getter =
          communicationService.getCollaborationById ||
          ((cid) => communicationService.updateTreatmentPlan(cid, {}));
        const planResponse = await getter(id);
        setTreatmentPlan(planResponse?.data || planResponse || null);

        const commentsResponse = await communicationService.getPlanComments(id);
        const commentsList = Array.isArray(commentsResponse?.data)
          ? commentsResponse.data
          : commentsResponse?.comments || [];
        setComments(commentsList);
      } catch (err) {
        console.error('Failed to load details:', err);
        setError(err?.response?.data?.message || 'Failed to load collaboration details');
      }
    };
    loadCollaborationDetails();
  }, [selectedCollaboration]);

  const handleCreated = (created) => {
    if (created) setCollaborations((prev) => [...prev, created]);
    setShowNewCollaboration(false);
    setSuccess('Collaboration created successfully');
    setTimeout(() => setSuccess(null), 3000);
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedCollaboration) return;
    const id = selectedCollaboration._id || selectedCollaboration.id;
    try {
      const response = await communicationService.addPlanComment(id, newComment);
      const newCommentObj = response?.data || {
        text: newComment,
        author: user?.fullName || user?.name,
        createdAt: new Date(),
        authorId: user?._id || user?.id,
      };
      setComments((prev) => [...prev, newCommentObj]);
      setNewComment('');
      setSuccess('Comment added successfully');
      setTimeout(() => setSuccess(null), 2000);
    } catch (err) {
      console.error('Failed to add comment:', err);
      setError(err?.response?.data?.message || 'Failed to add comment');
    }
  };

  const formatDate = (date) =>
    new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const patientLabel = (collab) =>
    collab?.patientName || collab?.patient?.fullName || collab?.patient?.name || 'Unknown patient';
  const doctorLabel = (doc) => doc?.fullName || doc?.name || 'Doctor';

  return (
    <div className="collaboration-container">
      <div className="collab-header">
        <h2>Treatment Plan Collaboration</h2>
        <button
          className="btn-new-collab"
          onClick={() => setShowNewCollaboration((v) => !v)}
        >
          + New Collaboration
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="collab-layout">
        {/* Sidebar list */}
        <div className="collabs-sidebar">
          <div className="collabs-header">
            <h3>Active Collaborations</h3>
            <span className="collab-count">{collaborations.length}</span>
          </div>

          {loading ? (
            <div className="loading-state">Loading collaborations...</div>
          ) : collaborations.length === 0 ? (
            <div className="empty-state">
              <p>No active collaborations</p>
              <p className="text-muted">
                Start a new collaboration to work with other providers
              </p>
            </div>
          ) : (
            <div className="collabs-list">
              {collaborations.map((collab) => (
                <div
                  key={collab._id || collab.id}
                  className={`collab-item ${
                    (selectedCollaboration?._id || selectedCollaboration?.id) ===
                    (collab._id || collab.id)
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => setSelectedCollaboration(collab)}
                >
                  <div className="collab-item-header">
                    <h4>{patientLabel(collab)}</h4>
                    <span className={`status-badge status-${collab.status}`}>
                      {collab.status}
                    </span>
                  </div>
                  <p className="diagnosis">{collab.diagnosis}</p>
                  <div className="collaborators">
                    {collab.collaboratingDoctors?.slice(0, 2).map((doc) => (
                      <span key={doc._id || doc.id} className="collaborator-badge">
                        {doctorLabel(doc).split(' ')[0]}
                      </span>
                    ))}
                    {collab.collaboratingDoctors?.length > 2 && (
                      <span className="more-badge">
                        +{collab.collaboratingDoctors.length - 2}
                      </span>
                    )}
                  </div>
                  <small className="last-updated">
                    Updated {formatDate(collab.updatedAt || collab.createdAt)}
                  </small>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Details or form */}
        <div className="collab-details">
          {showNewCollaboration ? (
            <NewCollaborationForm
              onCreated={handleCreated}
              onCancel={() => setShowNewCollaboration(false)}
            />
          ) : selectedCollaboration ? (
            <>
              <div className="details-header">
                <div className="patient-info">
                  <h2>{patientLabel(selectedCollaboration)}</h2>
                  <p className="diagnosis-label">{selectedCollaboration.diagnosis}</p>
                </div>
                <div className="collab-status">
                  <span className={`badge status-${selectedCollaboration.status}`}>
                    {selectedCollaboration.status}
                  </span>
                </div>
              </div>

              <div className="section collaborators-section">
                <h3>Healthcare Team</h3>
                <div className="collaborators-grid">
                  {selectedCollaboration.collaboratingDoctors?.map((doc) => (
                    <div key={doc._id || doc.id} className="collaborator-card">
                      <h4>{doctorLabel(doc)}</h4>
                      <p className="specialty">{doc.specialty || 'Provider'}</p>
                      <p className="contact">
                        <a href={`mailto:${doc.email}`}>{doc.email}</a>
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="section treatment-plan-section">
                <div className="section-header">
                  <h3>Treatment Plan</h3>
                  <button className="btn-edit">Edit Plan</button>
                </div>
                <div className="plan-content">
                  {treatmentPlan ? (
                    <div className="plan-text">
                      {treatmentPlan.plan ||
                        treatmentPlan.description ||
                        selectedCollaboration.initialTreatmentPlan}
                    </div>
                  ) : (
                    <p className="no-plan">No treatment plan yet</p>
                  )}
                </div>
              </div>

              <div className="section comments-section">
                <h3>Team Discussion</h3>
                <div className="comments-list">
                  {comments.length === 0 ? (
                    <p className="no-comments">
                      No comments yet. Start the discussion!
                    </p>
                  ) : (
                    comments.map((comment, index) => (
                      <div key={comment._id || index} className="comment">
                        <div className="comment-header">
                          <strong>{comment.author || comment.authorId}</strong>
                          <small>{formatDate(comment.createdAt)}</small>
                        </div>
                        <p className="comment-text">
                          {comment.text || comment.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <div className="comment-input">
                  <textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add your input to the treatment plan..."
                    className="form-input form-textarea"
                    rows="3"
                  />
                  <button
                    onClick={handleAddComment}
                    disabled={!newComment.trim()}
                    className="btn-comment"
                  >
                    Add Comment
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="no-selection">
              <div className="empty-state">
                <p>Select a collaboration to view details</p>
                <p className="text-muted">
                  Or create a new one to start collaborating
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Collaboration;