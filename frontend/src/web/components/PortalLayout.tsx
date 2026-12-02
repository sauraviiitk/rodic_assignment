import React, { useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { PROJECT_OPTIONS } from '@/config/constants';
import { useAuth } from '@/hooks/useAuth';
import { useRFI } from '@/hooks/useRFI';
import { isOverdue } from '@/utils/honestTime';

interface PortalLayoutProps {
  breadcrumb: string[];
  subtitle: string;
  children: React.ReactNode;
}

export const PortalLayout: React.FC<PortalLayoutProps> = ({
  breadcrumb,
  subtitle,
  children,
}) => {
  const { user, isDemo, logout } = useAuth();
  const { rfis, isOnline, selectedProject, setSelectedProject } = useRFI();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const counts = useMemo(() => {
    let submitted = 0;
    let inspected = 0;
    let approved = 0;
    let rejected = 0;
    let overdue = 0;

    for (const rfi of rfis) {
      if (rfi.status === 'Submitted') submitted += 1;
      if (rfi.status === 'Inspected') inspected += 1;
      if (rfi.status === 'Approved') approved += 1;
      if (rfi.status === 'Rejected' || rfi.status === 'Closed') rejected += 1;
      if (rfi.isOverdue || isOverdue(rfi.submittedAt, rfi.inspectedAt)) overdue += 1;
    }

    return { submitted, inspected, approved, rejected, overdue };
  }, [rfis]);

  const currentSearchStatus = new URLSearchParams(location.search).get('status');

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    navigate(q ? `/rfis?q=${encodeURIComponent(q)}` : '/rfis');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.name || 'VR')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div className="bg-background text-on-background font-body antialiased min-h-screen flex">
      {/* Mobile Drawer Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-deep-navy/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Fixed Left Sidebar */}
      <aside
        id="app-sidebar"
        className={`fixed inset-y-0 left-0 z-40 w-sidebar bg-primary text-on-primary flex flex-col justify-between border-r border-deep-navy transition-transform duration-surface-enter min-h-screen ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col flex-1 overflow-y-auto">
          {/* Brand Header */}
          <div className="bg-deep-navy px-xl py-lg border-b border-secondary flex items-center gap-md">
            <div className="w-9 h-9 rounded bg-surface flex items-center justify-center shrink-0">
              <svg className="w-5 h-5 text-primary" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 20V6L12 3L20 6V20"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 20V12H15V20"
                  stroke="#F47732"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="font-headline text-title-md text-on-primary tracking-tight leading-tight">
                RODIC CONSULTANTS
              </p>
              <p className="font-body text-label-sm text-light-blue">Contractor Portal</p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="px-md py-lg flex flex-col gap-xs">
            <NavLink
              to="/dashboard"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                    : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`material-symbols-outlined text-[20px] ${isActive ? 'text-accent' : ''}`}
                    aria-hidden="true"
                  >
                    dashboard
                  </span>
                  <span>Overview</span>
                </>
              )}
            </NavLink>

            <NavLink
              to="/rfis"
              end
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                  isActive && !currentSearchStatus
                    ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                    : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`material-symbols-outlined text-[20px] ${
                      isActive && !currentSearchStatus ? 'text-accent' : ''
                    }`}
                    aria-hidden="true"
                  >
                    list_alt
                  </span>
                  <span>All RFIs</span>
                </>
              )}
            </NavLink>

            <NavLink
              to="/rfis/new"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                    : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={`material-symbols-outlined text-[20px] ${isActive ? 'text-accent' : ''}`}
                    aria-hidden="true"
                  >
                    add_box
                  </span>
                  <span>Create New RFI</span>
                </>
              )}
            </NavLink>

            <div className="my-xs border-t border-secondary" />

            <Link
              to="/rfis?status=Submitted"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                currentSearchStatus === 'Submitted'
                  ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                  : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
              }`}
            >
              <span className="flex items-center gap-md">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  send
                </span>
                <span>Submitted RFIs</span>
              </span>
              <span className="font-mono text-mono-sm text-light-blue tabular-nums">
                {counts.submitted}
              </span>
            </Link>

            <Link
              to="/rfis?status=Inspected"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                currentSearchStatus === 'Inspected'
                  ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                  : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
              }`}
            >
              <span className="flex items-center gap-md">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  fact_check
                </span>
                <span>Inspected RFIs</span>
              </span>
              <span className="font-mono text-mono-sm text-light-blue tabular-nums">
                {counts.inspected}
              </span>
            </Link>

            <Link
              to="/rfis?status=Approved"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                currentSearchStatus === 'Approved'
                  ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                  : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
              }`}
            >
              <span className="flex items-center gap-md">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  check_circle
                </span>
                <span>Approved RFIs</span>
              </span>
              <span className="font-mono text-mono-sm text-light-blue tabular-nums">
                {counts.approved}
              </span>
            </Link>

            <Link
              to="/rfis?status=Rejected"
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center justify-between gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                currentSearchStatus === 'Rejected'
                  ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                  : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
              }`}
            >
              <span className="flex items-center gap-md">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  cancel
                </span>
                <span>Rejected RFIs</span>
              </span>
              <span className="px-sm py-0.5 rounded-full bg-error text-on-primary font-mono text-mono-sm tabular-nums">
                {counts.rejected}
              </span>
            </Link>

            <NavLink
              to="/overdue"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-md px-md py-sm rounded font-label text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-deep-navy text-on-primary border-l-2 border-accent'
                    : 'text-light-blue hover:bg-deep-navy hover:text-on-primary'
                }`
              }
            >
              <span className="flex items-center gap-md">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  schedule
                </span>
                <span>Overdue RFIs</span>
              </span>
              <span className="px-sm py-0.5 rounded-full bg-accent text-on-accent font-mono text-mono-sm tabular-nums">
                {counts.overdue}
              </span>
            </NavLink>

            <div className="my-xs border-t border-secondary" />

            <Link
              to="/overdue#audit"
              onClick={() => setSidebarOpen(false)}
              className="flex items-center gap-md px-md py-sm rounded text-light-blue hover:bg-deep-navy hover:text-on-primary font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                history
              </span>
              <span>Audit History</span>
            </Link>
          </nav>
        </div>

        {/* Bottom Status & Logout */}
        <div className="p-md border-t border-secondary flex flex-col gap-xs">
          <div className="px-md py-xs flex items-center justify-between text-label-sm text-light-blue">
            <span className="flex items-center gap-xs">
              <span
                className={`w-2 h-2 rounded-full ${isOnline ? 'bg-success' : 'bg-muted-text'}`}
                aria-hidden="true"
              />
              <span>{isOnline ? 'Network Online' : 'Offline Mode'}</span>
            </span>
            {isDemo && (
              <span className="px-xs py-0.5 rounded bg-deep-navy text-accent font-mono text-[10px]">
                DEMO
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-md px-md py-sm rounded text-light-blue hover:bg-deep-navy hover:text-on-primary font-label text-label-lg transition-colors duration-state-change text-left"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              logout
            </span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Shell */}
      <div className="flex-1 lg:pl-sidebar flex flex-col min-w-0 min-h-screen">
        {/* Sticky Top Navigation */}
        <header className="sticky top-0 z-30 h-topbar bg-surface border-b border-border px-xl lg:px-2xl flex items-center justify-between gap-lg">
          <div className="flex items-center gap-md min-w-0">
            <button
              id="mobile-menu-btn"
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded border border-border text-on-surface hover:bg-light-blue"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                menu
              </span>
            </button>
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="flex items-center gap-xs font-body text-label-md text-secondary-text"
              >
                <span>Contractor Portal</span>
                {breadcrumb.map((segment, index) => (
                  <React.Fragment key={segment}>
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                      chevron_right
                    </span>
                    <span
                      className={
                        index === breadcrumb.length - 1 ? 'text-primary font-semibold' : ''
                      }
                    >
                      {segment}
                    </span>
                  </React.Fragment>
                ))}
              </nav>
              <p className="font-title text-title-md text-on-surface truncate">{subtitle}</p>
            </div>
          </div>

          {/* Global Controls */}
          <div className="flex items-center gap-md">
            <form
              onSubmit={handleGlobalSearchSubmit}
              className="hidden md:flex relative items-center w-64"
            >
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px] text-muted-text absolute left-md pointer-events-none"
              >
                search
              </span>
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search RFI ID, package..."
                className="w-full rounded border-border bg-surface-subtle text-on-surface font-body text-body-sm pl-3xl pr-md py-xs focus:border-primary focus:ring-1 focus:ring-primary placeholder:text-muted-text"
              />
            </form>

            <div className="hidden xl:flex items-center gap-xs px-md py-xs rounded border border-border bg-surface-subtle">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                domain
              </span>
              <select
                aria-label="Current project"
                value={selectedProject}
                onChange={(e) => setSelectedProject(e.target.value)}
                className="border-0 bg-transparent p-0 pr-xl font-label text-label-md text-on-surface focus:ring-0"
              >
                {PROJECT_OPTIONS.map((proj) => (
                  <option key={proj.id} value={proj.label}>
                    {proj.label}
                  </option>
                ))}
              </select>
            </div>

            <Link
              to="/overdue"
              aria-label={`Overdue alerts (${counts.overdue})`}
              className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-surface-subtle hover:bg-light-blue text-on-surface-subtle hover:text-primary border border-border transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                notifications
              </span>
              {counts.overdue > 0 && (
                <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-accent text-on-accent font-mono text-label-sm tabular-nums">
                  {counts.overdue}
                </span>
              )}
            </Link>

            <div className="flex items-center gap-sm pl-sm border-l border-border">
              <div className="w-9 h-9 rounded-full bg-primary text-on-primary font-label text-label-md flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="hidden sm:block text-left">
                <p className="font-label text-label-md text-on-surface leading-tight whitespace-nowrap">
                  {user?.name || 'Contractor'}
                </p>
                <p className="font-body text-label-sm text-secondary-text whitespace-nowrap">
                  {user?.company || user?.email || 'APCO Infratech Ltd.'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 px-xl lg:px-2xl py-2xl max-w-[1440px] w-full mx-auto flex flex-col gap-2xl">
          {children}
        </main>
      </div>
    </div>
  );
};
