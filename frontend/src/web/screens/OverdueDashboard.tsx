import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useRFI } from '@/hooks/useRFI';
import { formatChainageRange, formatDate, formatRFIDisplayId } from '@/utils/format';
import { AuditLogViewer } from '@/web/components/AuditLogViewer';
import { PortalLayout } from '@/web/components/PortalLayout';
import { StatusBadge } from '@/web/components/StatusBadge';
import { useOverdueCalculation } from '@/web/hooks/useOverdueCalculation';
import type { AuditLogEntry } from '@/types';

export const OverdueDashboard: React.FC = () => {
  const { rfis } = useRFI();
  const { overdueItems, byEngineer, totalOverdue } = useOverdueCalculation(rfis);

  const syntheticAuditEntries = useMemo<AuditLogEntry[]>(() => {
    return rfis.map((rfi) => ({
      _id: `audit_${rfi._id}`,
      entityId: rfi._id,
      entityType: 'RFI',
      action:
        rfi.status === 'Approved'
          ? 'approve'
          : rfi.status === 'Rejected' || rfi.status === 'Closed'
          ? 'reject'
          : rfi.status === 'Inspected'
          ? 'status_change'
          : rfi.status === 'Submitted'
          ? 'submit'
          : 'create',
      changedBy: rfi.lastEditor || rfi.contractor,
      changedByName: `${formatRFIDisplayId(rfi)} (${rfi.package})`,
      changedAt: rfi.updatedAt || rfi.createdAt,
      oldValue: rfi.status,
      newValue: rfi.decision || rfi.status,
      field: 'status',
    }));
  }, [rfis]);

  return (
    <PortalLayout
      breadcrumb={['Overdue RFIs & SLA']}
      subtitle="48-Hour SLA Escalation & Working-Day Tracking (Variant C)"
    >
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Overdue Inspections &amp; Audit Export
          </h1>
          <p className="font-body text-body-md text-secondary-text mt-xs">
            RFIs exceeding the 48-hour inspection SLA, measured in working days (excluding Sundays).
          </p>
        </div>
        <span className="px-lg py-sm rounded-full bg-overdue-bg text-on-overdue-bg font-label text-label-md tabular-nums self-start sm:self-auto">
          {totalOverdue} SLA Breaches
        </span>
      </section>

      {/* Per-Engineer Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-xl">
        {byEngineer.length === 0 ? (
          <div className="md:col-span-3 bg-surface border border-border rounded-md p-2xl text-center">
            <p className="font-title text-title-md text-on-surface">No Overdue RFIs</p>
            <p className="font-body text-body-sm text-secondary-text mt-xs">
              Every submitted inspection request is currently within the 48-hour SLA.
            </p>
          </div>
        ) : (
          byEngineer.map((summary) => (
            <article
              key={summary.engineerKey}
              className="bg-surface border border-warning rounded-md p-2xl shadow-sm flex flex-col gap-md"
            >
              <div className="flex items-center justify-between gap-sm">
                <h2 className="font-title text-title-md text-on-surface">{summary.engineerName}</h2>
                <span className="px-sm py-0.5 rounded-full bg-overdue-bg text-on-overdue-bg font-mono text-mono-sm tabular-nums">
                  {summary.count} Overdue
                </span>
              </div>
              <p className="font-body text-body-sm text-secondary-text">
                Max delay:{' '}
                <strong className="font-mono text-on-overdue-bg">
                  {summary.maxWorkingDays} working {summary.maxWorkingDays === 1 ? 'day' : 'days'}
                </strong>
              </p>
            </article>
          ))
        )}
      </section>

      {/* Overdue RFI Table */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <header className="px-2xl py-lg border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">
              Overdue RFI Queue (&gt;48 Hours)
            </h2>
            <p className="font-body text-body-sm text-secondary-text">
              Submitted RFIs awaiting site inspection beyond SLA
            </p>
          </div>
        </header>

        {overdueItems.length === 0 ? (
          <div className="p-2xl text-center font-body text-body-sm text-secondary-text">
            No overdue items to display.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    RFI ID
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    Package &amp; Chainage
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    Assigned Engineer
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    Submitted
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    Elapsed / Working Days
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase">
                    Status
                  </th>
                  <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {overdueItems.map(({ rfi, engineerName, elapsedHours, workingDaysOverdue }) => (
                  <tr key={rfi._id} className="hover:bg-light-blue transition-colors duration-state-change">
                    <td className="px-lg py-md font-mono text-mono-md text-primary tabular-nums">
                      {formatRFIDisplayId(rfi)}
                    </td>
                    <td className="px-lg py-md font-body text-body-sm text-on-surface">
                      {rfi.package} ·{' '}
                      <span className="font-mono text-mono-sm text-secondary-text">
                        {formatChainageRange(rfi.chainageFrom, rfi.chainageTo)}
                      </span>
                    </td>
                    <td className="px-lg py-md font-body text-body-sm text-on-surface">
                      {engineerName}
                    </td>
                    <td className="px-lg py-md font-body text-body-sm text-secondary-text tabular-nums">
                      {formatDate(rfi.submittedAt)}
                    </td>
                    <td className="px-lg py-md font-mono text-mono-sm text-on-overdue-bg tabular-nums">
                      {elapsedHours}h ({workingDaysOverdue} working d)
                    </td>
                    <td className="px-lg py-md">
                      <StatusBadge status={rfi.status} />
                    </td>
                    <td className="px-lg py-md text-right">
                      <Link
                        to={`/rfis/${rfi._id}`}
                        className="px-md py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-primary"
                      >
                        View RFI
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Portal Audit History & Export */}
      <div id="audit">
        <AuditLogViewer
          entries={syntheticAuditEntries}
          exportFileName="rodic-portal-audit-export.json"
        />
      </div>
    </PortalLayout>
  );
};
