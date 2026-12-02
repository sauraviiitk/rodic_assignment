import React from 'react';

interface MonthSeries {
  label: string;
  submitted: number;
  inspected: number;
  approved: number;
  rejected: number;
}

const DEFAULT_MONTHLY_SERIES: MonthSeries[] = [
  { label: 'Jun', submitted: 22, inspected: 18, approved: 16, rejected: 3 },
  { label: 'Jul', submitted: 26, inspected: 21, approved: 19, rejected: 4 },
  { label: 'Aug', submitted: 29, inspected: 25, approved: 22, rejected: 5 },
  { label: 'Sep', submitted: 24, inspected: 21, approved: 18, rejected: 3 },
  { label: 'Oct', submitted: 32, inspected: 28, approved: 24, rejected: 4 },
  { label: 'Nov', submitted: 35, inspected: 30, approved: 26, rejected: 5 },
];

export const MonthlyActivityChart: React.FC<{ series?: MonthSeries[] }> = ({
  series = DEFAULT_MONTHLY_SERIES,
}) => {
  const maxVal = 40;
  const chartHeight = 160;
  const baselineY = 180;

  const toHeight = (val: number) => Math.max(4, Math.round((val / maxVal) * chartHeight));

  return (
    <article className="lg:col-span-7 bg-surface border border-border rounded-md p-2xl shadow-sm flex flex-col justify-between gap-lg h-full">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm">
        <div>
          <h2 className="font-title text-title-lg text-on-surface">Monthly Inspection Activity</h2>
          <p className="font-body text-body-sm text-secondary-text">
            RFIs submitted, inspections completed, approvals, and rejections (Jun – Nov 2026)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-md font-body text-label-sm text-secondary-text">
          <span className="flex items-center gap-xs">
            <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
            Submitted
          </span>
          <span className="flex items-center gap-xs">
            <span className="w-2.5 h-2.5 rounded-sm bg-secondary" />
            Inspected
          </span>
          <span className="flex items-center gap-xs">
            <span className="w-2.5 h-2.5 rounded-sm bg-success" />
            Approved
          </span>
          <span className="flex items-center gap-xs">
            <span className="w-2.5 h-2.5 rounded-sm bg-error" />
            Rejected
          </span>
        </div>
      </header>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox="0 0 600 210"
          className="w-full min-w-[460px] h-52"
          role="img"
          aria-label="Monthly Inspection Activity Bar Chart"
        >
          {[20, 60, 100, 140].map((y) => (
            <line
              key={y}
              x1="40"
              y1={y}
              x2="585"
              y2={y}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
            />
          ))}
          <line x1="40" y1="180" x2="585" y2="180" stroke="#CBD5E1" />

          {[
            { y: 24, label: '40' },
            { y: 64, label: '30' },
            { y: 104, label: '20' },
            { y: 144, label: '10' },
            { y: 184, label: '0' },
          ].map((tick) => (
            <text
              key={tick.label}
              x="32"
              y={tick.y}
              textAnchor="end"
              fill="#718096"
              fontSize="11"
              fontFamily="Inter, sans-serif"
            >
              {tick.label}
            </text>
          ))}

          {series.map((month, idx) => {
            const xOffset = 65 + idx * 87;
            const bars = [
              { x: 0, h: toHeight(month.submitted), fill: '#073B73' },
              { x: 14, h: toHeight(month.inspected), fill: '#1B5C96' },
              { x: 28, h: toHeight(month.approved), fill: '#219653' },
              { x: 42, h: toHeight(month.rejected), fill: '#D64545' },
            ];
            return (
              <g key={month.label} transform={`translate(${xOffset}, 0)`}>
                {bars.map((bar) => (
                  <rect
                    key={bar.x}
                    x={bar.x}
                    y={baselineY - bar.h}
                    width="12"
                    height={bar.h}
                    rx="2"
                    fill={bar.fill}
                  />
                ))}
                <text
                  x="27"
                  y="198"
                  textAnchor="middle"
                  fill="#5A6B7C"
                  fontSize="11"
                  fontFamily="Inter, sans-serif"
                >
                  {month.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </article>
  );
};
