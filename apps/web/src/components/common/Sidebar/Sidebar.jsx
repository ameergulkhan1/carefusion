import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import './Sidebar.css';

const Sidebar = () => {
  const { user } = useAuth();
  const location = useLocation();
  const role = user?.role || 'patient';
  const [open, setOpen] = useState(false);

  // Close drawer when the route changes
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Lock body scroll while drawer is open on mobile
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const navigationLinks = {
    patient: [
      { path: '/patient/dashboard', label: 'Dashboard', icon: '📊' },
      { path: '/profile', label: 'My Profile', icon: '👤' },
      { path: '/patient/book-appointment', label: 'Book Appointment', icon: '📅' },
      { path: '/appointments', label: 'My Appointments', icon: '📋' },
      { path: '/telemedicine', label: 'Consultations', icon: '🎥' },
      { path: '/prescriptions', label: 'Prescriptions', icon: '💊' },
      { path: '/patient/order-medicine', label: 'Order Medicine', icon: '🛒' },
      { path: '/laboratory/book-test', label: 'Book Lab Tests', icon: '🔬' },
      { path: '/patient/lab-reports', label: 'Lab Reports', icon: '🧪' },
      { path: '/medical-records', label: 'Medical Records', icon: '📄' },
      { path: '/medical-history', label: 'Medical History', icon: '📜' },
      { path: '/symptoms/checker', label: 'Symptom Checker', icon: '🩺' },
      { path: '/patient/messages', label: 'Messages', icon: '💬' },
      { path: '/notifications', label: 'Notifications', icon: '🔔' },
    ],

    doctor: [
      { path: '/doctor/dashboard', label: 'Dashboard', icon: '📊' },
      { path: '/doctor/patients', label: 'My Patients', icon: '👥' },
      { path: '/doctor/appointments', label: 'Appointments', icon: '📅' },
      { path: '/doctor/consultations', label: 'Consultations', icon: '🩺' },
      { path: '/doctor/prescriptions', label: 'Prescriptions', icon: '💊' },
      { path: '/doctor/clinical-notes', label: 'Clinical Notes', icon: '📝' },
      { path: '/doctor/schedule', label: 'My Schedule', icon: '🕐' },
      { path: '/doctor/messages', label: 'Messages', icon: '💬' },
      { path: '/doctor/patient-records-sharing', label: 'Share Records', icon: '📤' },
      { path: '/doctor/collaborations', label: 'Collaborations', icon: '🤝' },
      { path: '/notifications', label: 'Notifications', icon: '🔔' },
      { path: '/doctor/profile', label: 'My Profile', icon: '👨‍⚕️' },
    ],

    admin: [
      { path: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
      { path: '/admin/verifications', label: 'Pending Verifications', icon: '✅' },
      { path: '/admin/users', label: 'User Management', icon: '👥' },
      { path: '/admin/appointments', label: 'Appointments', icon: '📅' },
      { path: '/admin/analytics', label: 'Analytics', icon: '📈' },
      { path: '/admin/reports', label: 'Reports', icon: '📄' },
      { path: '/admin/system-monitoring', label: 'System Monitoring', icon: '🖥️' },

      { path: '/admin/security-dashboard', label: 'Security Dashboard', icon: '🛡️', section: 'Security & Compliance' },
      { path: '/admin/audit-logs', label: 'Audit Logs', icon: '📋', section: 'Security & Compliance' },
      { path: '/admin/security-compliance', label: 'Compliance', icon: '✅', section: 'Security & Compliance' },
      { path: '/admin/security-settings', label: 'Security Settings', icon: '⚙️', section: 'Security & Compliance' },
      { path: '/admin/user-security-profiles', label: 'User Security', icon: '👤', section: 'Security & Compliance' },
      { path: '/admin/security-vulnerabilities', label: 'Vulnerabilities', icon: '⚠️', section: 'Security & Compliance' },
    ],

    pharmacy: [
      { path: '/pharmacy/dashboard', label: 'Dashboard', icon: '📊' },
      { path: '/pharmacy/prescriptions', label: 'Prescriptions', icon: '💊' },
      { path: '/pharmacy/inventory', label: 'Inventory', icon: '📦' },
      { path: '/pharmacy/orders', label: 'Orders', icon: '🛒' },
      { path: '/pharmacy/track-delivery', label: 'Track Delivery', icon: '🚚' },
      { path: '/pharmacy/reports', label: 'Reports', icon: '📈' },
      { path: '/notifications', label: 'Notifications', icon: '🔔' },
    ],

    lab: [
      { path: '/laboratory/dashboard', label: 'Operations Dashboard', icon: '📊' },
      { path: '/laboratory/catalog', label: 'Manage Tests Catalog', icon: '📝' },
      { path: '/laboratory/orders', label: 'Patient Orders', icon: '📋' },
      { path: '/laboratory/patient-records', label: 'Patient Records', icon: '📄' },
      { path: '/notifications', label: 'Notifications', icon: '🔔' },
    ],

    laboratory: [
      { path: '/laboratory/dashboard', label: 'Operations Dashboard', icon: '📊' },
      { path: '/laboratory/catalog', label: 'Manage Tests Catalog', icon: '📝' },
      { path: '/laboratory/orders', label: 'Patient Orders', icon: '📋' },
      { path: '/laboratory/patient-records', label: 'Patient Records', icon: '📄' },
      { path: '/notifications', label: 'Notifications', icon: '🔔' },
    ],
  };

  const links = navigationLinks[role] || navigationLinks.patient;
  const isActive = (path) =>
    location.pathname === path || location.pathname.startsWith(path + '/');

  const grouped = {};
  links.forEach((l) => {
    const sec = l.section || '__main__';
    if (!grouped[sec]) grouped[sec] = [];
    grouped[sec].push(l);
  });

  return (
    <>
      {/* Hamburger (visible only on mobile) */}
      <button
        type="button"
        className="sidebar-hamburger"
        aria-label="Open navigation"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? '✕' : '☰'}
      </button>

      {/* Overlay (mobile only) */}
      {open && (
        <div
          className="sidebar-overlay"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-header">
          <h3 className="sidebar-title">
            {role === 'doctor' && '👨‍⚕️ Doctor Portal'}
            {role === 'admin' && '🔐 Admin Panel'}
            {role === 'pharmacy' && '💊 Pharmacy System'}
            {(role === 'lab' || role === 'laboratory') && '🔬 Lab Dashboard'}
            {role === 'patient' && '🏥 Patient Portal'}
          </h3>
          {/* Close button inside drawer (mobile) */}
          <button
            type="button"
            className="sidebar-close"
            aria-label="Close navigation"
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        <nav className="sidebar-menu">
          {Object.entries(grouped).map(([section, items]) => (
            <div key={section} className="sidebar-section">
              {section !== '__main__' && (
                <div className="sidebar-section-title">{section}</div>
              )}
              {items.map((link) => (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`sidebar-item ${isActive(link.path) ? 'active' : ''}`}
                  onClick={() => setOpen(false)}
                >
                  <span className="sidebar-icon">{link.icon}</span>
                  <span className="sidebar-label">{link.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;