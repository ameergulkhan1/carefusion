// Services
export { default as securityService } from './services/securityService';
export { default as auditService } from './services/auditService';
export { default as complianceService } from './services/complianceService';
export { default as encryptionService } from './services/encryptionService';
export { default as rolePermissionService } from './services/rolePermissionService';
export { default as threatDetectionService } from './services/threatDetectionService';

// Pages
export { default as SecurityDashboard } from './pages/SecurityDashboard/SecurityDashboard';
export { default as AuditLogs } from './pages/AuditLogs/AuditLogs';
export { default as SecurityCompliance } from './pages/SecurityCompliance/SecurityCompliance';
export { default as SecuritySettings } from './pages/SecuritySettings/SecuritySettings';
export { default as UserSecurityProfiles } from './pages/UserSecurityProfiles/UserSecurityProfiles';
export { default as SecurityVulnerabilities } from './pages/SecurityVulnerabilities/SecurityVulnerabilities';

// Components (keep existing; only the named exports matter)
export { default as AuditLogTable } from './components/AuditLogTable';
export { default as AuditDashboard } from './components/AuditDashboard';
export { default as ComplianceReport } from './components/ComplianceReport';
export { default as ViolationsList } from './components/ViolationsList';