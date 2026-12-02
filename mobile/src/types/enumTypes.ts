export type UserRole = 'contractor' | 'engineer';

export type RFIStatus =
  | 'Draft'
  | 'Submitted'
  | 'Inspected'
  | 'Approved'
  | 'Rejected'
  | 'Closed';

export type RFILayer = 'Embankment' | 'Subgrade' | 'GSB' | 'WMM' | 'DBM' | 'BC';

export type RFIDecision = 'Approved' | 'Rejected';

export type SyncStatus = 'synced' | 'pending' | 'failed';

export type UploadStatus = 'pending' | 'success' | 'failed';
