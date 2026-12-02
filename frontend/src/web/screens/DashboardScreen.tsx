import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useRFI } from '@/hooks/useRFI';
import { formatChainageRange, formatDate, formatDateTimeIST, formatRFIDisplayId } from '@/utils/format';
import { MonthlyActivityChart } from '@/web/components/MonthlyActivityChart';
import { PortalLayout } from '@/web/components/PortalLayout';
import { StatusBadge } from '@/web/components/StatusBadge';
import { StatusDonutChart } from '@/web/components/StatusDonutChart';
import { resolveEngineerName, useOverdueCalculation } from '@/web/hooks/useOverdueCalculation';

export const DashboardScreen: React.FC = () => {
  const { user } = useAuth();
  const { rfis, selectedProject, isLoading, error } = useRFI();
  const { overdueItems, totalOverdue } = useOverdueCalculation(rfis);

  const stats = useMemo(() => {
    const total = rfis.length;
    const draft = rfis.filter((r) => r.status === 'Draft').length;
    const submitted = rfis.filter((r) => r.status === 'Submitted').length;
    const inspected = rfis.filter((r) => r.status === 'Inspected').length;
    const approved = rfis.filter((r) => r.status === 'Approved').length;
    const rejected = rfis.filter((r) => r.status === 'Rejected' || r.status === 'Closed').length;
    const passRate = total > 0 ? ((approved / total) * 100).toFixed(1) : '0.0';
    return { total, draft, submitted, inspected, approved, rejected, passRate };
  }, [rfis]);

  const recentRFIs = useMemo(() => rfis.slice(0, 4), [rfis]);

  const recentActivity = useMemo(() => {
    return rfis.slice(0, 4).map((rfi) => {
      const displayId = formatRFIDisplayId(rfi);
      const engineerName = resolveEngineerName(rfi);
      if (rfi.status === 'Rejected' || rfi.status === 'Closed') {
        return {
          id: rfi._id,
          icon: 'cancel',
          iconClass: 'bg-error-bg text-on-error-bg',
          actor: engineerName,
          verb: 'rejected',
          rfiId: displayId,
          detail: rfi.decisionReason ? `(${rfi.decisionReason})` : '',
          meta: `${formatDateTimeIST(rfi.decidedAt || rfi.updatedAt)} · ${rfi.package} ${rfi.layer}`,
        };
      }
      if (rfi.status === 'Approved') {
        return {
          id: rfi._id,
          icon: 'check_circle',
          iconClass: 'bg-success-bg text-on-success-bg',
          actor: engineerName,
          verb: 'approved',
          rfiId: displayId,
          detail: 'after site inspection',
          meta: `${formatDateTimeIST(rfi.decidedAt || rfi.updatedAt)} · ${rfi.package} ${rfi.layer}`,
        };
      }
      if (rfi.status === 'Inspected') {
        return {
          id: rfi._id,
          icon: 'fact_check',
          iconClass: 'bg-inspected-bg text-on-inspected-bg',
          actor: engineerName,
          verb: 'started inspection on',
          rfiId: displayId,
          detail: '',
          meta: `${formatDateTimeIST(rfi.inspectedAt || rfi.updatedAt)} · Editing locked`,
        };
      }
      return {
        id: rfi._id,
        icon: 'send',
        iconClass: 'bg-light-blue text-secondary',
        actor: user?.name || 'Contractor',
        verb: rfi.status === 'Draft' ? 'saved draft' : 'submitted',
        rfiId: displayId,
        detail: rfi.status === 'Submitted' ? `to ${engineerName}` : '',
        meta: `${formatDateTimeIST(rfi.submittedAt || rfi.createdAt)} · ${rfi.package} ${rfi.layer}`,
      };
    });
  }, [rfis, user?.name]);

  return (
    <PortalLayout breadcrumb={['Overview']} subtitle="Project Inspection Dashboard">
      {/* Page Header + Primary CTA */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Welcome back, {user?.name?.split(' ')[0] || 'Contractor'}
          </h1>
          <p className="font-body text-body-md text-secondary-text mt-xs">
            Monitor your inspection requests and project progress across {selectedProject}.
          </p>
        </div>
        <Link
          to="/rfis/new"
          className="inline-flex items-center justify-center gap-sm px-xl py-md bg-accent hover:bg-accent-hover text-on-accent rounded font-label text-label-lg shadow-sm transition-colors duration-state-change shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            add_circle
          </span>
          <span>Create New RFI</span>
        </Link>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-md bg-error-bg border border-error px-lg py-md text-on-error-bg font-body text-body-sm flex items-center gap-sm"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            error
          </span>
          <span>{error}</span>
        </div>
      )}

      {/* 7 KPI Cards */}
      <section
        aria-label="Key RFI metrics"
        className="grid grid-cols-2 sm:grid-cols-4 gap-lg items-stretch"
      >
        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Total RFIs</span>
            <span className="w-8 h-8 rounded bg-light-blue text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                folder_open
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {isLoading && stats.total === 0 ? '—' : stats.total}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">All active packages</p>
          </div>
        </article>

        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Draft RFIs</span>
            <span className="w-8 h-8 rounded bg-draft-bg text-on-draft-bg flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                edit_note
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {stats.draft}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">Saved locally</p>
          </div>
        </article>

        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Submitted</span>
            <span className="w-8 h-8 rounded bg-light-blue text-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-secondary tabular-nums">
              {stats.submitted}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">Editable pre-start</p>
          </div>
        </article>

        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Pending Insp.</span>
            <span className="w-8 h-8 rounded bg-inspected-bg text-on-inspected-bg flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                pending_actions
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-inspected tabular-nums">
              {stats.inspected}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">Engineer queued</p>
          </div>
        </article>

        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Approved</span>
            <span className="w-8 h-8 rounded bg-success-bg text-on-success-bg flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                verified
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-on-success-bg tabular-nums">
              {stats.approved}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">
              {stats.passRate}% pass rate
            </p>
          </div>
        </article>

        <article className="bg-surface border border-border rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-secondary-text">Rejected</span>
            <span className="w-8 h-8 rounded bg-error-bg text-on-error-bg flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                report
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-on-error-bg tabular-nums">
              {stats.rejected}
            </p>
            <p className="font-body text-label-sm text-secondary-text mt-xs">Needs rework</p>
          </div>
        </article>

        <article className="bg-surface border border-warning rounded-md p-lg shadow-sm flex flex-col justify-between gap-md h-full">
          <div className="flex items-center justify-between gap-sm">
            <span className="font-label text-label-md text-on-overdue-bg">Overdue (&gt;48h)</span>
            <span className="w-8 h-8 rounded bg-overdue-bg text-on-overdue-bg flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                schedule
              </span>
            </span>
          </div>
          <div>
            <p className="font-headline text-headline-lg text-on-overdue-bg tabular-nums">
              {totalOverdue}
            </p>
            <p className="font-body text-label-sm text-on-overdue-bg mt-xs">SLA breached</p>
          </div>
        </article>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        <StatusDonutChart rfis={rfis} />
        <MonthlyActivityChart />
      </section>

      {/* Recent RFI Requests Table */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <header className="px-2xl py-lg border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-md">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">Recent RFI Requests</h2>
            <p className="font-body text-body-sm text-secondary-text">
              Latest inspection requests submitted by your site team
            </p>
          </div>
          <Link
            to="/rfis"
            className="inline-flex items-center gap-xs font-label text-label-md text-secondary hover:text-primary"
          >
            <span>View All RFIs</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </header>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle border-b border-border">
              <tr>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  RFI ID
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  Package
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  Chainage
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  Assigned Engineer
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  Submission Date
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
                  Status
                </th>
                <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {recentRFIs.map((rfi) => (
                <tr
                  key={rfi._id}
                  className="hover:bg-light-blue transition-colors duration-state-change"
                >
                  <td className="px-lg py-md font-mono text-mono-md text-primary tabular-nums whitespace-nowrap">
                    {formatRFIDisplayId(rfi)}
                  </td>
                  <td className="px-lg py-md font-body text-body-md text-on-surface whitespace-nowrap">
                    {rfi.package}
                  </td>
                  <td className="px-lg py-md font-mono text-mono-sm text-on-surface-subtle tabular-nums whitespace-nowrap">
                    {formatChainageRange(rfi.chainageFrom, rfi.chainageTo)}
                  </td>
                  <td className="px-lg py-md font-body text-body-md text-on-surface whitespace-nowrap">
                    {resolveEngineerName(rfi)}
                  </td>
                  <td className="px-lg py-md font-body text-body-sm text-secondary-text tabular-nums whitespace-nowrap">
                    {formatDate(rfi.submittedAt || rfi.createdAt)}
                  </td>
                  <td className="px-lg py-md whitespace-nowrap">
                    <StatusBadge status={rfi.status} />
                  </td>
                  <td className="px-lg py-md text-right whitespace-nowrap">
                    <Link
                      to={`/rfis/${rfi._id}`}
                      className={`font-label text-label-md ${
                        rfi.status === 'Rejected'
                          ? 'text-on-overdue-bg hover:underline'
                          : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {rfi.status === 'Rejected' ? 'Resubmit' : 'View'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Row: Overdue Alerts & Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-xl items-stretch">
        {/* Overdue Inspection Alerts (>48h) */}
        <article className="lg:col-span-6 bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-lg h-full">
          <header className="flex items-center justify-between gap-md">
            <div className="flex items-center gap-sm">
              <span className="w-8 h-8 rounded bg-overdue-bg text-on-overdue-bg flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  warning
                </span>
              </span>
              <div>
                <h2 className="font-title text-title-lg text-on-surface">
                  Overdue Inspection Alerts
                </h2>
                <p className="font-body text-body-sm text-secondary-text">
                  Not inspected within 48 hours of submission
                </p>
              </div>
            </div>
            <span className="px-md py-xs rounded-full bg-overdue-bg text-on-overdue-bg font-label text-label-md tabular-nums">
              {totalOverdue} Active
            </span>
          </header>

          <div className="flex flex-col gap-md">
            {overdueItems.length === 0 ? (
              <p className="font-body text-body-sm text-secondary-text">
                All submitted RFIs are within the 48-hour inspection SLA.
              </p>
            ) : (
              overdueItems.slice(0, 3).map(({ rfi, engineerName, elapsedHours }) => (
                <div
                  key={rfi._id}
                  className="p-lg rounded border border-border bg-surface-subtle flex items-center justify-between gap-md"
                >
                  <div>
                    <div className="flex items-center gap-sm">
                      <span className="font-mono text-mono-md text-primary">
                        {formatRFIDisplayId(rfi)}
                      </span>
                      <span className="px-sm py-0.5 rounded-full bg-error-bg text-on-error-bg font-label text-label-sm tabular-nums">
                        {elapsedHours}h elapsed
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-secondary-text mt-xs">
                      {rfi.package} · {rfi.layer} · Assigned: {engineerName}
                    </p>
                  </div>
                  <Link
                    to={`/rfis/${rfi._id}`}
                    className="px-md py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-primary shrink-0"
                  >
                    Inspect SLA
                  </Link>
                </div>
              ))
            )}
          </div>
        </article>

        {/* Recent Activity */}
        <article className="lg:col-span-6 bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-lg h-full">
          <header className="flex items-center justify-between gap-md">
            <div>
              <h2 className="font-title text-title-lg text-on-surface">Recent Activity</h2>
              <p className="font-body text-body-sm text-secondary-text">
                Latest RFI creation, submission, and inspection decisions
              </p>
            </div>
            <Link
              to="/overdue#audit"
              className="font-label text-label-md text-secondary hover:text-primary"
            >
              Audit Trail
            </Link>
          </header>

          <ol className="flex flex-col gap-lg">
            {recentActivity.map((item) => (
              <li key={item.id} className="flex items-start gap-md">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${item.iconClass}`}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    {item.icon}
                  </span>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-body-md text-on-surface">
                    <strong className="font-semibold">{item.actor}</strong> {item.verb}{' '}
                    <span className="font-mono text-mono-sm text-primary">{item.rfiId}</span>{' '}
                    {item.detail}
                  </p>
                  <p className="font-body text-label-sm text-secondary-text mt-0.5">{item.meta}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>
      </section>
    </PortalLayout>
  );
};
