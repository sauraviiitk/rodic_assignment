export type UserRole = 'contractor' | 'engineer';

export type RFIStatus =
  | 'Draft'
  | 'Submitted'
  | 'Inspected'
  | 'Approved'
  | 'Rejected'
  | 'Closed';

export type RFILayer =
  | 'Embankment'
  | 'Subgrade'
  | 'GSB'
  | 'WMM'
  | 'DBM'
  | 'BC';

export type RFIDecision = 'Approved' | 'Rejected';

export type PhotoUploadStatus = 'pending' | 'success' | 'failed';

export type AuditAction =
  | 'create'
  | 'update'
  | 'submit'
  | 'status_change'
  | 'photo_add'
  | 'photo_remove'
  | 'photo_upload'
  | 'sync'
  | 'reject'
  | 'approve'
  | 'resubmit'
  | 'conflict_resolution'
  | 'flag_phone_clock'
  | 'flag_late_sync';
