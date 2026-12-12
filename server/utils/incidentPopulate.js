export const INCIDENT_BASE_POPULATE = [
  { path: 'affectedServices', select: 'name description environment owner' },
  { path: 'reportedBy', select: 'name email role' },
  { path: 'assignedTo', select: 'name email role' },
];

export const INCIDENT_DETAIL_POPULATE = [
  ...INCIDENT_BASE_POPULATE,
  { path: 'statusHistory.changedBy', select: 'name email role' },
];
