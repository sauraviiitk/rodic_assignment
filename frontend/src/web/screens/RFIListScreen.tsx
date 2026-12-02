import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ALL_STATUSES, ENGINEER_DIRECTORY } from '@/config/constants';
import { useRFI } from '@/hooks/useRFI';
import { PortalLayout } from '@/web/components/PortalLayout';
import { RFITable } from '@/web/components/RFITable';
import { useRFIFilter } from '@/web/hooks/useRFIFilter';
import type { RFIStatus } from '@/types';

const PAGE_SIZE = 10;

export const RFIListScreen: React.FC = () => {
  const { rfis, isLoading, error } = useRFI();
  const [searchParams] = useSearchParams();
  const [page, setPage] = useState(1);

  const statusParam = (searchParams.get('status') || '') as RFIStatus | '';
  const queryParam = searchParams.get('q') || '';

  const { filters, setFilters, updateFilter, filteredRFIs } = useRFIFilter(rfis, {
    status: statusParam,
    search: queryParam,
  });

  useEffect(() => {
    setFilters((prev) => ({
      ...prev,
      status: statusParam,
      search: queryParam || prev.search,
    }));
    setPage(1);
  }, [statusParam, queryParam, setFilters]);

  const totalPages = Math.max(1, Math.ceil(filteredRFIs.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const pagedRFIs = filteredRFIs.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <PortalLayout breadcrumb={['All RFIs']} subtitle="RFI Register & Status Tracking">
      {/* Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            All Inspection Requests (RFIs)
          </h1>
          <p className="font-body text-body-md text-secondary-text mt-xs">
            Search, filter, and manage inspection requests. Editing locks automatically once site
            inspection begins.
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

      {/* Editing Lock Rule Banner */}
      <div className="rounded-md bg-light-blue border border-border px-lg py-md flex items-center gap-md text-on-light-blue">
        <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
          info
        </span>
        <p className="font-body text-body-sm">
          <strong>Contractor Editing Policy:</strong> Draft and Submitted RFIs can be edited until
          an engineer begins inspection. Once inspection starts, editing is disabled:{' '}
          <em>
            &ldquo;This RFI can no longer be edited because the inspection process has
            started.&rdquo;
          </em>
        </p>
      </div>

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

      {/* Search & Filter Toolbar */}
      <section className="bg-surface border border-border rounded-md p-lg shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-md">
          <div className="relative flex items-center lg:col-span-2">
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px] text-muted-text absolute left-md pointer-events-none"
            >
              search
            </span>
            <input
              type="search"
              value={filters.search ?? ''}
              onChange={(e) => {
                updateFilter('search', e.target.value);
                setPage(1);
              }}
              placeholder="Search by RFI ID or Package (e.g. RFI-2026-0418, Pkg-02)"
              className="w-full rounded border-border bg-surface text-on-surface font-body text-body-sm pl-3xl pr-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={filters.status ?? ''}
            onChange={(e) => {
              updateFilter('status', e.target.value as RFIStatus | '');
              setPage(1);
            }}
            className="rounded border-border bg-surface text-on-surface font-body text-body-sm px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">All Statuses</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assigned engineer"
            value={filters.engineer ?? ''}
            onChange={(e) => {
              updateFilter('engineer', e.target.value);
              setPage(1);
            }}
            className="rounded border-border bg-surface text-on-surface font-body text-body-sm px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="">All Engineers</option>
            {ENGINEER_DIRECTORY.map((eng) => (
              <option key={eng.id} value={eng.id}>
                {eng.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort by date"
            value={filters.sortOrder ?? 'desc'}
            onChange={(e) => updateFilter('sortOrder', e.target.value as 'asc' | 'desc')}
            className="rounded border-border bg-surface text-on-surface font-body text-body-sm px-md py-sm focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="desc">Submitted Date: Newest</option>
            <option value="asc">Submitted Date: Oldest</option>
          </select>
        </div>
      </section>

      {/* Full Data Table */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        {isLoading && rfis.length === 0 ? (
          <div className="p-3xl text-center text-secondary-text font-body text-body-md">
            Loading inspection requests...
          </div>
        ) : (
          <RFITable rfis={pagedRFIs} />
        )}

        {/* Pagination Footer */}
        <footer className="px-xl py-md bg-surface-subtle border-t border-border flex flex-col sm:flex-row items-center justify-between gap-md">
          <p className="font-body text-body-sm text-secondary-text tabular-nums">
            Showing {filteredRFIs.length === 0 ? 0 : startIdx + 1}–
            {Math.min(startIdx + PAGE_SIZE, filteredRFIs.length)} of {filteredRFIs.length} RFIs
          </p>
          <div className="flex items-center gap-xs">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-md py-xs rounded border border-border bg-surface hover:bg-light-blue text-on-surface font-label text-label-md disabled:bg-draft-bg disabled:text-on-draft-bg disabled:cursor-not-allowed"
            >
              Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setPage(pageNum)}
                className={`px-md py-xs rounded font-label text-label-md tabular-nums ${
                  pageNum === safePage
                    ? 'bg-primary text-on-primary'
                    : 'border border-border bg-surface hover:bg-light-blue text-on-surface'
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-md py-xs rounded border border-border bg-surface hover:bg-light-blue text-on-surface font-label text-label-md disabled:bg-draft-bg disabled:text-on-draft-bg disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </footer>
      </section>
    </PortalLayout>
  );
};
