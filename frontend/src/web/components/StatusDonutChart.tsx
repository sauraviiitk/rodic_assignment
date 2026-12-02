import React from 'react';
import type { RFI } from '@/types';

interface StatusDonutChartProps {
  rfis: RFI[];
}

const CIRCUMFERENCE = 2 * Math.PI * 46; // ~289.027

export const StatusDonutChart: React.FC<StatusDonutChartProps> = ({ rfis }) => {
  const total = rfis.length;
  const counts = {
    Approved: rfis.filter((r) => r.status === 'Approved').length,
    Submitted: rfis.filter((r) => r.status === 'Submitted').length,
    Inspected: rfis.filter((r) => r.status === 'Inspected').length,
    Draft: rfis.filter((r) => r.status === 'Draft').length,
    Rejected: rfis.filter((r) => r.status === 'Rejected' || r.status === 'Closed').length,
  };

  const segments = [
    { key: 'Approved', label: 'Approved', count: counts.Approved, stroke: '#219653', dot: 'bg-success' },
    { key: 'Submitted', label: 'Submitted', count: counts.Submitted, stroke: '#1B5C96', dot: 'bg-secondary' },
    { key: 'Inspected', label: 'Inspected', count: counts.Inspected, stroke: '#6B21A8', dot: 'bg-inspected' },
    { key: 'Draft', label: 'Draft', count: counts.Draft, stroke: '#94A3B8', dot: 'bg-draft' },
    { key: 'Rejected', label: 'Rejected', count: counts.Rejected, stroke: '#D64545', dot: 'bg-error' },
  ];

  let cumulativeOffset = 0;
  const arcs = segments.map((seg) => {
    const length = total > 0 ? (seg.count / total) * CIRCUMFERENCE : 0;
    const offset = -cumulativeOffset;
    cumulativeOffset += length;
    return { ...seg, length, offset };
  });

  return (
    <article className="lg:col-span-5 bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col justify-between gap-xl h-full">
      <header className="flex items-start justify-between gap-md">
        <div>
          <h2 className="font-title text-title-lg text-on-surface">RFI Status Distribution</h2>
          <p className="font-body text-body-sm text-secondary-text">
            Breakdown of {total} total inspection requests
          </p>
        </div>
        <span className="font-mono text-mono-sm text-primary bg-light-blue px-md py-xs rounded-full">
          Live Sync
        </span>
      </header>

      <div className="flex flex-col sm:flex-row items-center gap-2xl">
        <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="w-full h-full -rotate-90"
            role="img"
            aria-label="RFI Status Distribution Donut Chart"
          >
            <circle cx="60" cy="60" r="46" fill="none" stroke="#E2E8F0" strokeWidth="14" />
            {arcs.map(
              (arc) =>
                arc.length > 0 && (
                  <circle
                    key={arc.key}
                    cx="60"
                    cy="60"
                    r="46"
                    fill="none"
                    stroke={arc.stroke}
                    strokeWidth="14"
                    strokeDasharray={`${arc.length.toFixed(1)} ${CIRCUMFERENCE.toFixed(1)}`}
                    strokeDashoffset={arc.offset.toFixed(1)}
                  />
                )
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {total}
            </span>
            <span className="font-body text-label-sm text-secondary-text">Total RFIs</span>
          </div>
        </div>

        <ul className="flex-1 w-full min-w-0 flex flex-col gap-sm">
          {segments.map((seg) => {
            const pct = total > 0 ? ((seg.count / total) * 100).toFixed(1) : '0.0';
            return (
              <li key={seg.key} className="flex items-center justify-between text-body-sm">
                <span className="flex items-center gap-sm text-on-surface">
                  <span className={`w-2.5 h-2.5 rounded-full ${seg.dot}`} />
                  {seg.label}
                </span>
                <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                  {seg.count} ({pct}%)
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </article>
  );
};
