import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../../../context/AuthContext';
import { patientService } from '../../services/patientService';
import appointmentService from '../../../05-appointment-management/services/appointmentService';
import laboratoryService from '../../../08-laboratory/services/laboratoryService';
import './PatientDashboard.css';

const PatientDashboard = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [labReports, setLabReports] = useState([]);

  useEffect(() => {
    const abortController = new AbortController();
    let isMounted = true;

    const fetchDashboardData = async () => {
      try {
        if (!isMounted) return;
        setLoading(true);

        const [statsResponse, labTestsResponse] = await Promise.allSettled([
          patientService.getStats(),
          laboratoryService.getPatientResults().catch(() => ({ success: false, data: [] }))
        ]);

        if (!isMounted) return;

        if (statsResponse.status === 'fulfilled' && statsResponse.value?.success) {
          setStats(statsResponse.value.data);
        }

        if (labTestsResponse.status === 'fulfilled' && labTestsResponse.value?.success) {
          const results = Array.isArray(labTestsResponse.value.data) 
            ? labTestsResponse.value.data 
            : labTestsResponse.value.data?.results || [];
          setLabReports(results.slice(0, 3));
        }

      } catch (error) {
        if (!isMounted || error.name === 'AbortError') return;
        if (error.response?.status === 429) toast.error('Too many requests. Please wait a moment.');
        else if (error.response?.status === 401) toast.error('Session expired. Please login again.');
        else if (!error.response) toast.error('Network error. Please check your connection.');
        else toast.error('Failed to load dashboard data.');
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchDashboardData();
    return () => { isMounted = false; abortController.abort(); };
  }, []);

  const quickActions = [
    { id: 'book-appointment', title: 'Book Appointment', icon: '📅', path: '/patient/book-appointment', color: '#3b82f6' },
    { id: 'consult-doctor', title: 'Consult Doctor', icon: '💬', path: '/telemedicine', color: '#10b981' },
    { id: 'order-medicine', title: 'Order Medicine', icon: '💊', path: '/patient/order-medicine', color: '#f59e0b' },
    { id: 'book-lab-test', title: 'Book Lab Test', icon: '🔬', path: '/laboratory/book-test', color: '#8b5cf6' }
  ];

  const getResultBadgeClass = (result) => {
    switch (result?.toLowerCase()) {
      case 'normal': return 'badge badge-normal';
      case 'abnormal': return 'badge badge-abnormal';
      case 'critical': return 'badge badge-critical';
      default: return 'badge badge-default';
    }
  };

  if (loading) {
    return (
      <div className="patient-dashboard loading-state">
        <div className="spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  return (
    <div className="patient-dashboard">
      {/* Modern Hero Header */}
      <header className="dashboard-header">
        <div>
          <h1 className="welcome-text">Welcome back, {user?.fullName?.split(' ')[0] || 'Patient'} 👋</h1>
          <p className="subtitle-text">Here is an overview of your health profile.</p>
        </div>
        <span className="status-pill">Active Patient</span>
      </header>

      {/* Metrics Section */}
      <section className="metrics-grid">
        <div className="metric-card">
          <div className="icon-wrapper blue-bg">📅</div>
          <div className="metric-info">
            <span className="metric-value">{stats?.totalAppointments || 0}</span>
            <span className="metric-label">Appointments</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="icon-wrapper green-bg">📋</div>
          <div className="metric-info">
            <span className="metric-value">{stats?.totalMedicalRecords || 0}</span>
            <span className="metric-label">Medical Records</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="icon-wrapper orange-bg">💊</div>
          <div className="metric-info">
            <span className="metric-value">{stats?.totalPrescriptions || 0}</span>
            <span className="metric-label">Prescriptions</span>
          </div>
        </div>
        <div className="metric-card">
          <div className="icon-wrapper purple-bg">🧪</div>
          <div className="metric-info">
            <span className="metric-value">{stats?.totalLabReports || 0}</span>
            <span className="metric-label">Lab Reports</span>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section className="dashboard-section">
        <h2 className="section-title">Quick Actions</h2>
        <div className="actions-grid">
          {quickActions.map((action) => (
            <Link key={action.id} to={action.path} className="action-card">
              <div className="action-icon" style={{ backgroundColor: `${action.color}15`, color: action.color }}>
                {action.icon}
              </div>
              <span className="action-title">{action.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Recent Lab Reports (Full Width) */}
      <section className="dashboard-section">
        <div className="section-header">
          <h2 className="section-title">Recent Lab Reports</h2>
          <Link to="/patient/lab-reports" className="view-all">View All →</Link>
        </div>

        {labReports.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">📂</span>
            <p>No lab reports available yet.</p>
            <Link to="/laboratory/book-test" className="btn-primary">Book a Lab Test</Link>
          </div>
        ) : (
          <div className="reports-list">
            {labReports.map((report) => (
              <div key={report._id} className="list-item-card">
                <div className="list-item-content">
                  <h3 className="item-title">{report.testName || report.test?.testName || 'Lab Test'}</h3>
                  <p className="item-subtitle">{report.testCode || report.test?.testCode || '—'}</p>
                  <p className="item-date">
                    {report.reportedAt ? new Date(report.reportedAt).toLocaleDateString() : 'Pending'}
                  </p>
                </div>
                <div className="list-item-actions">
                  <span className={getResultBadgeClass(report.overallResult)}>
                    {report.overallResult?.toUpperCase() || 'PENDING'}
                  </span>
                  <Link to="/patient/lab-reports" className="btn-text">View →</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default PatientDashboard;