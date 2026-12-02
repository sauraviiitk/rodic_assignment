import React from 'react';
import { Link } from 'react-router-dom';
import { EDITABLE_STATUSES } from '@/config/constants';
import { formatChainageRange, formatDate, formatRFIDisplayId } from '@/utils/format';
import { getElapsedHours, isOverdue } from '@/utils/honestTime';
import { resolveEngineerName } from '@/web/hooks/useOverdueCalculation';
import { OverdueBadge, StatusBadge } from './StatusBadge';
import type { RFI } from '@/types';

interface RFITableProps {
  rfis: RFI[];
  emptyMessage?: string;
}

export const RFITable: React.FC<RFITableProps> = ({
  rfis,
  emptyMessage = 'No RFIs match the selected filters.',
}) => {
  if (rfis.length === 0) {
    return (
      <div className="p-3xl text-center flex flex-col items-center gap-sm">
        <span className="material-symbols-outlined text-[32px] text-muted-text" aria-hidden="true">
          folder_off
        </span>
        <p className="font-title text-title-md text-on-surface">{emptyMessage}</p>
        <p className="font-body text-body-sm text-secondary-text">
          Try clearing filters or create a new site inspection request.
        </p>
      </div>
    );
  }

  return (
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
              Chainage From–To
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Layer
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Assigned Engineer
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Created
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Submitted
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Status
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider">
              Overdue
            </th>
            <th scope="col" className="px-lg py-md font-label text-label-md text-secondary-text uppercase tracking-wider text-right">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rfis.map((rfi) => {
            const canEdit = EDITABLE_STATUSES.includes(rfi.status);
            const overdue = rfi.isOverdue || isOverdue(rfi.submittedAt, rfi.inspectedAt);
            const elapsedHours = overdue ? getElapsedHours(rfi.submittedAt, rfi.inspectedAt) : 0;

            return (
              <tr
                key={rfi._id}
                className="hover:bg-light-blue transition-colors duration-state-change"
              >
                <td className="px-lg py-md font-mono text-mono-md text-primary tabular-nums whitespace-nowrap">
                  <Link to={`/rfis/${rfi._id}`} className="hover:underline">
                    {formatRFIDisplayId(rfi)}
                  </Link>
                </td>
                <td className="px-lg py-md font-body text-body-md text-on-surface whitespace-nowrap">
                  {rfi.package}
                </td>
                <td className="px-lg py-md font-mono text-mono-sm text-on-surface-subtle tabular-nums whitespace-nowrap">
                  {formatChainageRange(rfi.chainageFrom, rfi.chainageTo)}
                </td>
                <td className="px-lg py-md font-body text-body-sm text-on-surface">
                  {rfi.layer}
                </td>
                <td className="px-lg py-md font-body text-body-sm text-on-surface whitespace-nowrap">
                  {resolveEngineerName(rfi)}
                </td>
                <td className="px-lg py-md font-body text-body-sm text-secondary-text tabular-nums whitespace-nowrap">
                  {formatDate(rfi.createdAt)}
                </td>
                <td className="px-lg py-md font-body text-body-sm text-secondary-text tabular-nums whitespace-nowrap">
                  {formatDate(rfi.submittedAt)}
                </td>
                <td className="px-lg py-md whitespace-nowrap">
                  <StatusBadge status={rfi.status} />
                </td>
                <td className="px-lg py-md whitespace-nowrap">
                  <OverdueBadge isOverdue={overdue} elapsedHours={elapsedHours} />
                </td>
                <td className="px-lg py-md text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-xs">
                    <Link
                      to={`/rfis/${rfi._id}`}
                      className="px-sm py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-secondary"
                    >
                      View
                    </Link>
                    {canEdit ? (
                      <Link
                        to={`/rfis/${rfi._id}/edit`}
                        className="px-sm py-xs rounded border border-border bg-surface hover:bg-light-blue font-label text-label-md text-primary"
                      >
                        Edit
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title="This RFI can no longer be edited because the inspection process has started."
                        className="px-sm py-xs rounded border border-border bg-draft-bg text-muted-text font-label text-label-md cursor-not-allowed inline-flex items-center gap-xs"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                          lock
                        </span>
                        <span>Locked</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
