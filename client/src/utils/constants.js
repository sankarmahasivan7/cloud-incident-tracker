export const USER_ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  ENGINEER: 'ENGINEER',
});

export const INCIDENT_SEVERITIES = ['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'];

export const INCIDENT_STATUSES = Object.freeze({
  INVESTIGATING: 'INVESTIGATING',
  MITIGATED: 'MITIGATED',
  RESOLVED: 'RESOLVED',
});

export const NEXT_LIFECYCLE_STATUS = Object.freeze({
  INVESTIGATING: 'MITIGATED',
  MITIGATED: 'RESOLVED',
  RESOLVED: null,
});

export const SERVICE_ENVIRONMENTS = ['PRODUCTION', 'STAGING', 'DEVELOPMENT'];

export const TOKEN_STORAGE_KEY = 'cit_auth_token';
