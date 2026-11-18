import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../../../../services/api';
import './Onboarding.css';

const Onboarding = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [files, setFiles] = useState([]);
  
  const [formData, setFormData] = useState({
    phone: '',
    clinicName: '',
    clinicAddress: '',
    licenseNumber: '',
    experienceYears: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e) => {
    const selectedFiles = Array.from(e.target.files);
    setFiles(selectedFiles);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (files.length === 0) {
      return toast.warning('Please upload at least one certificate or license.');
    }

    setLoading(true);

    try {
      const data = new FormData();
      Object.keys(formData).forEach(key => data.append(key, formData[key]));
      
      // Append all selected files
      files.forEach(file => {
        data.append('documents', file);
      });

      // Send request to backend
      const response = await api.post('/auth/onboarding', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (response.data.success) {
        toast.success('Details submitted successfully! Admin will verify your account soon.');
        
        // Log the user out so they don't see the "Pending" error loop, 
        // forcing them to log in again once approved.
        localStorage.clear();
        navigate('/login'); 
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit details. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onboarding-container">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1>Professional Verification</h1>
          <p>Please provide your official details and upload your medical/clinical licenses for Admin verification. You will be able to access your dashboard once approved.</p>
        </div>

        <form onSubmit={handleSubmit} className="onboarding-form">
          <div className="form-row">
            <div className="form-group">
              <label>Contact Phone Number</label>
              <input 
                type="text" 
                name="phone" 
                value={formData.phone} 
                onChange={handleChange} 
                placeholder="e.g. +92 300 1234567"
                required 
              />
            </div>
            <div className="form-group">
              <label>License / Registration Number</label>
              <input 
                type="text" 
                name="licenseNumber" 
                value={formData.licenseNumber} 
                onChange={handleChange} 
                placeholder="e.g. PMDC-12345"
                required 
              />
            </div>
          </div>

          <div className="form-group">
            <label>Clinic / Hospital / Pharmacy Name</label>
            <input 
              type="text" 
              name="clinicName" 
              value={formData.clinicName} 
              onChange={handleChange} 
              placeholder="e.g. City Care Clinic"
              required 
            />
          </div>

          <div className="form-group">
            <label>Full Address</label>
            <textarea 
              name="clinicAddress" 
              value={formData.clinicAddress} 
              onChange={handleChange} 
              rows="2"
              placeholder="Street, City, Province"
              required 
            />
          </div>

          <div className="form-group">
            <label>Years of Experience</label>
            <input 
              type="number" 
              name="experienceYears" 
              value={formData.experienceYears} 
              onChange={handleChange} 
              placeholder="e.g. 5"
            />
          </div>

          <div className="form-group file-upload-group">
            <label>Upload Certificates / Licenses (Images or PDFs)</label>
            <div className="file-drop-area">
              <input 
                type="file" 
                multiple 
                accept="image/*,.pdf" 
                onChange={handleFileChange} 
                id="file-upload"
                className="file-input-hidden"
              />
              <label htmlFor="file-upload" className="file-upload-label">
                <span className="upload-icon">📄</span>
                <span>{files.length > 0 ? `${files.length} file(s) selected` : 'Click to browse or drag files here'}</span>
              </label>
            </div>
            <small className="help-text">Max 5 files. Accepted formats: JPG, PNG, PDF.</small>
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Submitting for Verification...' : 'Submit for Verification'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Onboarding;