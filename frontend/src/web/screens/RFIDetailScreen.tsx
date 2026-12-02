import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EDITABLE_STATUSES, MAX_RESUBMISSIONS } from '@/config/constants';
import { useRFI } from '@/hooks/useRFI';
import {
  formatChainageRange,
  formatDateTimeIST,
  formatRFIDisplayId,
} from '@/utils/format';
import { getElapsedHours, isOverdue } from '@/utils/honestTime';
import { AuditLogViewer } from '@/web/components/AuditLogViewer';
import { PortalLayout } from '@/web/components/PortalLayout';
import { OverdueBadge, StatusBadge } from '@/web/components/StatusBadge';
import { resolveEngineerName } from '@/web/hooks/useOverdueCalculation';

export const RFIDetailScreen: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    currentRFI,
    currentAudit,
    fetchRFIDetail,
    submitRFI,
    resubmitRFI,
    isLoading,
    error,
  } = useRFI();

  const [auditExpanded, setAuditExpanded] = useState(true);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      void fetchRFIDetail(id);
    }
  }, [id, fetchRFIDetail]);

  const showToast = (msg: string) => {
    setActionToast(msg);
    setTimeout(() => setActionToast(null), 3500);
  };

  if (isLoading && !currentRFI) {
    return (
      <PortalLayout breadcrumb={['All RFIs', 'RFI Detail']} subtitle="Loading RFI Details">
        <div className="bg-surface border border-border rounded-md p-3xl text-center text-secondary-text">
          Loading RFI record and audit trail...
        </div>
      </PortalLayout>
    );
  }

  if (!currentRFI) {
    return (
      <PortalLayout breadcrumb={['All RFIs', 'Not Found']} subtitle="RFI Detail">
        <div className="bg-surface border border-border rounded-md p-3xl text-center flex flex-col items-center gap-md">
          <span className="material-symbols-outlined text-[36px] text-muted-text" aria-hidden="true">
            search_off
          </span>
          <h1 className="font-headline text-headline-md text-on-surface">RFI Not Found</h1>
          <p className="font-body text-body-sm text-secondary-text">
            {error || 'The requested inspection record could not be loaded.'}
          </p>
          <Link
            to="/rfis"
            className="px-lg py-sm rounded bg-primary text-on-primary font-label text-label-md"
          >
            Back to All RFIs
          </Link>
        </div>
      </PortalLayout>
    );
  }

  const displayId = formatRFIDisplayId(currentRFI);
  const canEdit = EDITABLE_STATUSES.includes(currentRFI.status);
  const canSubmit = currentRFI.status === 'Draft';
  const canResubmit =
    currentRFI.status === 'Rejected' && currentRFI.resubmissionCount <= MAX_RESUBMISSIONS;
  const overdue =
    currentRFI.isOverdue || isOverdue(currentRFI.submittedAt, currentRFI.inspectedAt);
  const elapsedHours = overdue
    ? getElapsedHours(currentRFI.submittedAt, currentRFI.inspectedAt)
    : 0;

  const handleSubmitDraft = async () => {
    await submitRFI(currentRFI._id);
    await fetchRFIDetail(currentRFI._id);
    showToast(`${displayId} submitted for engineer inspection.`);
  };

  const handleResubmit = async () => {
    await resubmitRFI(currentRFI._id);
    await fetchRFIDetail(currentRFI._id);
    showToast(`${displayId} resubmitted for re-inspection.`);
  };

  return (
    <PortalLayout
      breadcrumb={['All RFIs', displayId]}
      subtitle={`Inspection Record · ${currentRFI.package}`}
    >
      {/* Header & Action Bar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
        <div className="flex flex-wrap items-center gap-md">
          <Link
            to="/rfis"
            aria-label="Back to All RFIs"
            className="w-9 h-9 rounded border border-border bg-surface hover:bg-light-blue flex items-center justify-center text-primary"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              arrow_back
            </span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-sm">
              <h1 className="font-mono text-headline-lg text-primary">{displayId}</h1>
              <StatusBadge status={currentRFI.status} />
              <OverdueBadge isOverdue={overdue} elapsedHours={elapsedHours} />
            </div>
            <p className="font-body text-body-sm text-secondary-text mt-xs">
              Version v{currentRFI.version} · Resubmissions: {currentRFI.resubmissionCount}/
              {MAX_RESUBMISSIONS}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-sm">
          {canEdit ? (
            <Link
              to={`/rfis/${currentRFI._id}/edit`}
              className="inline-flex items-center gap-xs px-lg py-sm rounded border border-border-strong bg-surface hover:bg-light-blue text-primary font-label text-label-md"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                edit
              </span>
              <span>Edit RFI</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              title="This RFI can no longer be edited because the inspection process has started."
              className="inline-flex items-center gap-xs px-lg py-sm rounded border border-border bg-draft-bg text-muted-text font-label text-label-md cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                lock
              </span>
              <span>Editing Locked</span>
            </button>
          )}

          {canSubmit && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleSubmitDraft()}
              className="inline-flex items-center gap-xs px-xl py-sm rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-md shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                send
              </span>
              <span>Submit RFI</span>
            </button>
          )}

          {canResubmit && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void handleResubmit()}
              className="inline-flex items-center gap-xs px-xl py-sm rounded bg-accent hover:bg-accent-hover text-on-accent font-label text-label-md shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                replay
              </span>
              <span>Correct &amp; Resubmit</span>
            </button>
          )}
        </div>
      </section>

      {/* Decision / Honest Time / Conflict Alerts */}
      {currentRFI.decision === 'Rejected' && (
        <div
          role="alert"
          className="rounded-md bg-error-bg border border-error p-lg flex items-start gap-md text-on-error-bg"
        >
          <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
            report
          </span>
          <div>
            <p className="font-title text-title-md">
              {currentRFI.status === 'Closed'
                ? 'RFI Permanently Closed (3rd Rejection — Variant D)'
                : 'Inspection Rejected — Rework Required'}
            </p>
            <p className="font-body text-body-sm mt-xs">
              {currentRFI.decisionReason || 'No rejection reason provided.'}
            </p>
          </div>
        </div>
      )}

      {currentRFI.decision === 'Approved' && (
        <div className="rounded-md bg-success-bg border border-success p-lg flex items-start gap-md text-on-success-bg">
          <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
            verified
          </span>
          <div>
            <p className="font-title text-title-md">Inspection Approved</p>
            <p className="font-body text-body-sm mt-xs">
              {currentRFI.decisionReason || 'Site layer approved by assigned engineer.'}
            </p>
          </div>
        </div>
      )}

      {(currentRFI.suspiciousClock || currentRFI.lateSync) && (
        <div className="rounded-md bg-warning-bg border border-warning p-lg flex items-start gap-md text-on-warning-bg">
          <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
            schedule
          </span>
          <div>
            <p className="font-title text-title-md">Honest Time Integrity Notice</p>
            <p className="font-body text-body-sm mt-xs">
              {currentRFI.suspiciousClock &&
                `Device clock offset detected (${Math.round(currentRFI.clockOffset ?? 0)} min). `}
              {currentRFI.lateSync && 'Offline inspection synced more than 24 hours after capture.'}
            </p>
          </div>
        </div>
      )}

      {/* Core Metadata Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
        <article className="lg:col-span-2 bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-xl">
          <header className="pb-md border-b border-border">
            <h2 className="font-title text-title-lg text-on-surface">Inspection Scope</h2>
          </header>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-xl">
            <div>
              <dt className="font-label text-label-md text-secondary-text">Package</dt>
              <dd className="font-body text-body-md text-on-surface mt-xs">{currentRFI.package}</dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-secondary-text">Layer</dt>
              <dd className="font-body text-body-md text-on-surface mt-xs">{currentRFI.layer}</dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-secondary-text">Chainage Limits</dt>
              <dd className="font-mono text-mono-md text-primary mt-xs tabular-nums">
                {formatChainageRange(currentRFI.chainageFrom, currentRFI.chainageTo)}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-md text-secondary-text">Assigned Engineer</dt>
              <dd className="font-body text-body-md text-on-surface mt-xs">
                {resolveEngineerName(currentRFI)}
              </dd>
            </div>
            {currentRFI.location && (
              <div className="sm:col-span-2">
                <dt className="font-label text-label-md text-secondary-text">Location</dt>
                <dd className="font-body text-body-md text-on-surface mt-xs">
                  {currentRFI.location}
                </dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="font-label text-label-md text-secondary-text">
                Work Description &amp; Readiness Notes
              </dt>
              <dd className="font-body text-body-md text-on-surface mt-xs leading-relaxed">
                {currentRFI.description}
              </dd>
            </div>
          </dl>
        </article>

        <article className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-lg">
          <header className="pb-md border-b border-border">
            <h2 className="font-title text-title-lg text-on-surface">Timeline &amp; Telemetry</h2>
          </header>

          <dl className="flex flex-col gap-md">
            <div>
              <dt className="font-label text-label-sm text-secondary-text uppercase">Created</dt>
              <dd className="font-mono text-mono-sm text-on-surface mt-xs">
                {formatDateTimeIST(currentRFI.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-secondary-text uppercase">Submitted</dt>
              <dd className="font-mono text-mono-sm text-on-surface mt-xs">
                {formatDateTimeIST(currentRFI.submittedAt)}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-secondary-text uppercase">Inspected</dt>
              <dd className="font-mono text-mono-sm text-on-surface mt-xs">
                {formatDateTimeIST(currentRFI.inspectedAt)}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-secondary-text uppercase">
                GPS Coordinates
              </dt>
              <dd className="font-mono text-mono-sm text-primary mt-xs">
                {currentRFI.gpsLocation
                  ? `${currentRFI.gpsLocation.lat.toFixed(5)}, ${currentRFI.gpsLocation.lng.toFixed(5)}`
                  : 'Pending site capture'}
              </dd>
            </div>
          </dl>
        </article>
      </section>

      {/* Photo Gallery */}
      <section className="bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col gap-lg">
        <header className="pb-md border-b border-border flex items-center justify-between">
          <div>
            <h2 className="font-title text-title-lg text-on-surface">Site Photo Evidence</h2>
            <p className="font-body text-body-sm text-secondary-text">
              UUID-tracked photographs attached to this RFI
            </p>
          </div>
          <span className="font-mono text-mono-sm text-primary bg-light-blue px-md py-xs rounded-full">
            {currentRFI.photos.length} Photos
          </span>
        </header>

        {currentRFI.photos.length === 0 ? (
          <p className="font-body text-body-sm text-secondary-text">
            No site photographs attached yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-lg">
            {currentRFI.photos.map((photo) => (
              <div
                key={photo.id}
                className="border border-border rounded-md overflow-hidden bg-surface-subtle flex flex-col"
              >
                {photo.url ? (
                  <button
                    type="button"
                    onClick={() => setZoomPhotoUrl(photo.url || null)}
                    className="group relative h-44 w-full overflow-hidden bg-background"
                  >
                    <img
                      src={photo.url}
                      alt={photo.fileName || photo.id}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-surface-enter"
                    />
                  </button>
                ) : (
                  <div className="h-44 flex items-center justify-center text-muted-text">
                    <span className="material-symbols-outlined text-[32px]" aria-hidden="true">
                      photo
                    </span>
                  </div>
                )}
                <div className="p-md flex items-center justify-between gap-sm">
                  <span className="font-mono text-mono-sm text-on-surface truncate">
                    {photo.fileName || photo.id}
                  </span>
                  <span className="px-sm py-0.5 rounded-full bg-light-blue text-primary font-label text-label-sm">
                    {photo.uploadStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Expandable Audit Trail */}
      <div>
        <div className="mb-sm flex justify-end">
          <button
            type="button"
            onClick={() => setAuditExpanded((prev) => !prev)}
            className="inline-flex items-center gap-xs font-label text-label-md text-secondary hover:text-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {auditExpanded ? 'expand_less' : 'expand_more'}
            </span>
            <span>{auditExpanded ? 'Collapse Audit Trail' : 'Expand Audit Trail'}</span>
          </button>
        </div>
        {auditExpanded && (
          <AuditLogViewer
            entries={currentAudit}
            exportFileName={`${displayId.toLowerCase()}-audit.json`}
          />
        )}
      </div>

      {/* Lightbox Modal */}
      {zoomPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-deep-navy/80 flex items-center justify-center p-xl"
          onClick={() => setZoomPhotoUrl(null)}
          role="dialog"
          aria-modal="true"
        >
          <img
            src={zoomPhotoUrl}
            alt="Zoomed inspection evidence"
            className="max-h-[85vh] max-w-[90vw] rounded-lg shadow-2xl border border-border"
          />
        </div>
      )}

      {actionToast && (
        <div
          role="status"
          className="fixed bottom-2xl right-2xl z-50 bg-primary text-on-primary px-xl py-md rounded-md shadow-lg flex items-center gap-md"
        >
          <span className="material-symbols-outlined text-[20px] text-accent" aria-hidden="true">
            check_circle
          </span>
          <span className="font-label text-label-md">{actionToast}</span>
        </div>
      )}
    </PortalLayout>
  );
};
