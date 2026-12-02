import React from 'react';
import type { RFIStatus } from '@/types';

const STATUS_STYLE: Record<
  RFIStatus,
  { container: string; dot: string; label: string }
> = {
  Draft: {
    container: 'bg-draft-bg text-on-draft-bg',
    dot: 'bg-draft',
    label: 'Draft',
  },
  Submitted: {
    container: 'bg-light-blue text-on-light-blue',
    dot: 'bg-secondary',
    label: 'Submitted',
  },
  Inspected: {
    container: 'bg-inspected-bg text-on-inspected-bg',
    dot: 'bg-inspected',
    label: 'Inspected',
  },
  Approved: {
    container: 'bg-success-bg text-on-success-bg',
    dot: 'bg-success',
    label: 'Approved',
  },
  Rejected: {
    container: 'bg-error-bg text-on-error-bg',
    dot: 'bg-error',
    label: 'Rejected',
  },
  Closed: {
    container: 'bg-error-bg text-on-error-bg',
    dot: 'bg-error',
    label: 'Closed',
  },
};

export const StatusBadge: React.FC<{ status: RFIStatus }> = ({ status }) => {
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.Draft;
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-xs px-md py-xs rounded-full font-label text-label-md whitespace-nowrap ${style.container}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} aria-hidden="true" />
      <span>{style.label}</span>
    </span>
  );
};

export const OverdueBadge: React.FC<{
  isOverdue: boolean;
  elapsedHours?: number;
}> = ({ isOverdue, elapsedHours }) => {
  if (!isOverdue) {
    return <span className="font-body text-body-sm text-secondary-text">On Track</span>;
  }
  const label = elapsedHours ? `Overdue (${elapsedHours}h)` : 'Overdue (>48h)';
  return (
    <span
      role="status"
      className="inline-flex items-center gap-xs px-sm py-0.5 rounded-full bg-overdue-bg text-on-overdue-bg font-label text-label-sm tabular-nums whitespace-nowrap"
    >
      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
        schedule
      </span>
      <span>{label}</span>
    </span>
  );
};
