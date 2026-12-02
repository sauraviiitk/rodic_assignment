import React from 'react';
import { formatDateTimeIST } from '@/utils/format';
import type { AuditLogEntry } from '@/types';

const ACTION_ICON: Record<string, { icon: string; badgeClass: string; label: string }> = {
  create: { icon: 'add_circle', badgeClass: 'bg-draft-bg text-on-draft-bg', label: 'Created RFI' },
  update: { icon: 'edit', badgeClass: 'bg-light-blue text-primary', label: 'Updated Fields' },
  submit: { icon: 'send', badgeClass: 'bg-light-blue text-secondary', label: 'Submitted RFI' },
  status_change: { icon: 'fact_check', badgeClass: 'bg-inspected-bg text-on-inspected-bg', label: 'Inspection Started' },
  approve: { icon: 'check_circle', badgeClass: 'bg-success-bg text-on-success-bg', label: 'Approved' },
  reject: { icon: 'cancel', badgeClass: 'bg-error-bg text-on-error-bg', label: 'Rejected' },
  resubmit: { icon: 'replay', badgeClass: 'bg-overdue-bg text-on-overdue-bg', label: 'Resubmitted' },
  conflict_resolution: { icon: 'gavel', badgeClass: 'bg-warning-bg text-on-warning-bg', label: 'Variant A Conflict Resolved' },
  flag_phone_clock: { icon: 'schedule', badgeClass: 'bg-warning-bg text-on-warning-bg', label: 'Phone Clock Flagged' },
  flag_late_sync: { icon: 'sync_problem', badgeClass: 'bg-overdue-bg text-on-overdue-bg', label: 'Late Sync Flagged' },
};

interface AuditLogViewerProps {
  entries: AuditLogEntry[];
  exportFileName?: string;
}

export const AuditLogViewer: React.FC<AuditLogViewerProps> = ({
  entries,
  exportFileName = 'rodic-audit-log.json',
}) => {
  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = ['ID', 'Action', 'Field', 'OldValue', 'NewValue', 'ChangedBy', 'ChangedAt'];
    const rows = entries.map((entry) => [
      entry._id,
      entry.action,
      entry.field || '',
      JSON.stringify(entry.oldValue ?? ''),
      JSON.stringify(entry.newValue ?? ''),
      entry.changedByName || entry.changedBy,
      entry.changedAt,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName.replace(/\.json$/, '.csv');
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-md pb-md border-b border-border">
        <div>
          <h2 className="font-title text-title-lg text-on-surface">Immutable Audit Trail</h2>
          <p className="font-body text-body-sm text-secondary-text">
            Chronological log of all state transitions, edits, and conflict resolutions
          </p>
        </div>
        <div className="flex items-center gap-sm">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-xs px-md py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-primary disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              download
            </span>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-xs px-md py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-secondary disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              code
            </span>
            <span>Export JSON</span>
          </button>
        </div>
      </header>

      {entries.length === 0 ? (
        <p className="font-body text-body-sm text-secondary-text">No audit entries recorded yet.</p>
      ) : (
        <ol className="flex flex-col gap-lg">
          {entries.map((entry) => {
            const meta = ACTION_ICON[entry.action] ?? {
              icon: 'history',
              badgeClass: 'bg-light-blue text-primary',
              label: entry.action,
            };
            return (
              <li key={entry._id} className="flex items-start gap-md">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${meta.badgeClass}`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {meta.icon}
                  </span>
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-sm">
                    <span className="font-label text-label-md text-on-surface">{meta.label}</span>
                    {entry.field && (
                      <span className="font-mono text-mono-sm text-primary bg-light-blue px-sm py-0.5 rounded">
                        {entry.field}
                      </span>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-secondary-text mt-xs">
                    Actor: <strong className="text-on-surface">{entry.changedByName || entry.changedBy}</strong> ·{' '}
                    <span className="font-mono text-mono-sm">{formatDateTimeIST(entry.changedAt)}</span>
                  </p>
                  {(entry.oldValue !== undefined || entry.newValue !== undefined) && (
                    <p className="font-mono text-mono-sm text-on-surface-subtle mt-xs break-all">
                      {entry.oldValue !== undefined && entry.oldValue !== null
                        ? `${typeof entry.oldValue === 'string' ? entry.oldValue : JSON.stringify(entry.oldValue)} → `
                        : ''}
                      {entry.newValue !== undefined
                        ? typeof entry.newValue === 'string'
                          ? entry.newValue
                          : JSON.stringify(entry.newValue)
                        : ''}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
