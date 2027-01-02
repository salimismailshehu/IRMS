import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Compass,
  HelpCircle,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useNISMS } from '../../context/NISMSContext';
import { findBreadcrumb, NAV_GROUPS } from './navigation';
import { ProductDrilldownDrawer } from '../ProductDrilldownDrawer';
import type { UserRole } from '../../types/nisms';

const ROLES: UserRole[] = [
  'Director-General',
  'Director (Planning & Research)',
  'Industrial Economist',
  'Research Officer',
  'Data Analyst',
  'System Administrator',
];

function RMRDCLogoMark({ collapsed }: { collapsed: boolean }) {
  return (
    <Link to="/" title="Return to IRMS landing page" className="flex items-center gap-2.5 overflow-hidden">
      <svg
        width="32"
        height="32"
        viewBox="0 0 36 36"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="6" fill="#006747" />
        <path
          d="M18 6 L28 11.5 L28 24.5 L18 30 L8 24.5 L8 11.5 Z"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <path d="M18 11 L23 18 L18 25 L13 18 Z" fill="#D4A017" />
      </svg>
      {!collapsed && (
        <div className="min-w-0 leading-tight">
          <div className="font-display text-sm font-bold tracking-tight text-white">
            IRMS
          </div>
          <div className="truncate text-[11px] font-medium text-[#D2ECE0]">
            RMRDC · Nigeria
          </div>
        </div>
      )}
    </Link>
  );
}

export function AppLayout({
  children,
  onOpenTour,
  onOpenHelp,
}: {
  children: React.ReactNode;
  onOpenTour?: (startStep?: number, screen?: 'welcome' | 'step') => void;
  onOpenHelp?: () => void;
}) {
  const {
    state,
    globalSearch,
    setGlobalSearch,
    toggleDarkMode,
    setRole,
    updateFilters,
    markAlertRead,
    resetDemoData,
    toasts,
    dismissToast,
  } = useNISMS();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    trade: true,
    products: false,
    'raw-materials': false,
    industrial: false,
    research: false,
    substitution: true,
    programmes: false,
    projects: false,
    monitoring: false,
    impact: false,
    data: false,
    reports: false,
    admin: false,
  });
  const [showAlerts, setShowAlerts] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const unreadCount = state.alerts.filter((a) => !a.read).length;
  const crumb = findBreadcrumb(location.pathname);

  useEffect(() => {
    document.title = `${crumb.item} — IRMS | RMRDC Nigeria`;
  }, [crumb.item]);

  const searchResults = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (q.length < 2) return { products: [], materials: [], manufacturers: [] };
    return {
      products: state.products
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.hsCode.includes(q) ||
            p.hsDescription.toLowerCase().includes(q),
        )
        .slice(0, 5),
      materials: state.rawMaterials
        .filter((r) => r.name.toLowerCase().includes(q) || r.stateName.toLowerCase().includes(q))
        .slice(0, 3),
      manufacturers: state.manufacturers
        .filter((m) => m.name.toLowerCase().includes(q) || m.stateName.toLowerCase().includes(q))
        .slice(0, 3),
    };
  }, [globalSearch, state.products, state.rawMaterials, state.manufacturers]);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const anyGroupOpen = NAV_GROUPS.some((g) => openGroups[g.id]);

  const setAllGroups = (open: boolean) => {
    const next: Record<string, boolean> = {};
    NAV_GROUPS.forEach((g) => {
      next[g.id] = open;
    });
    setOpenGroups(next);
  };

  const sidebarContent = (
      <div className="flex h-full flex-col bg-[#102A43] text-[#D1DBE6]">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <RMRDCLogoMark collapsed={collapsed} />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#D1DBE6] hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        {!collapsed && (
          <div className="mb-1.5 flex items-center justify-between px-2.5 pb-1.5 border-b border-white/10">
            <span className="text-[11px] font-semibold tracking-wide text-[#AABAC9]">
              Navigation
            </span>
            <button
              type="button"
              onClick={() => setAllGroups(!anyGroupOpen)}
              className="inline-flex h-6 items-center gap-1 whitespace-nowrap shrink-0 rounded px-1.5 text-[11px] font-medium text-[#A6D9C2] hover:bg-white/10 hover:text-white"
              title={anyGroupOpen ? 'Collapse all navigation sections' : 'Expand all navigation sections'}
            >
              {anyGroupOpen ? (
                <>
                  <ChevronsDownUp className="h-3 w-3 shrink-0" />
                  Collapse All
                </>
              ) : (
                <>
                  <ChevronsUpDown className="h-3 w-3 shrink-0" />
                  Expand All
                </>
              )}
            </button>
          </div>
        )}
        {NAV_GROUPS.map((group) => {
          const Icon = group.icon;
          const isOpen = openGroups[group.id] ?? false;
          const hasActive = group.items.some((i) => location.pathname === i.path);
          return (
            <div key={group.id}>
              <button
                type="button"
                onClick={() => {
                  if (collapsed) {
                    setCollapsed(false);
                    setOpenGroups((prev) => ({ ...prev, [group.id]: true }));
                  } else {
                    toggleGroup(group.id);
                  }
                }}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-[11px] font-semibold tracking-wide ${
                  hasActive
                    ? 'bg-white/10 text-white'
                    : 'text-[#D1DBE6] hover:bg-white/5 hover:text-white'
                }`}
                title={collapsed ? group.label : undefined}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0 text-[#70BF9C]" />
                  {!collapsed && <span className="truncate">{group.label}</span>}
                </span>
                {!collapsed &&
                  (isOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                  ))}
              </button>

              {!collapsed && isOpen && (
                <div className="mt-0.5 space-y-0.5 pl-6">
                  {group.items.map((item) => {
                    const active = location.pathname === item.path;
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileOpen(false)}
                        className={`block truncate rounded-md px-2.5 py-1.5 text-xs ${
                          active
                            ? 'bg-[#006747] font-semibold text-white shadow-emerald'
                            : 'font-medium text-[#D1DBE6] hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Bottom Profile & Collapse */}
      <div className="border-t border-white/10 p-3">
        {!collapsed && (
          <div className="mb-2.5 rounded-md bg-white/5 px-2.5 py-2">
            <div className="truncate text-xs font-semibold text-white">
              {state.users.find((u) => u.role === state.currentRole)?.name ?? 'RMRDC Officer'}
            </div>
            <div className="truncate text-[11px] font-medium text-[#A6D9C2]">
              {state.currentRole}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          {!collapsed && (
            <div className="flex items-center gap-1.5">
              <Link
                to="/"
                className="inline-flex h-7 items-center rounded-md px-2 text-[11px] font-medium text-[#A6D9C2] whitespace-nowrap shrink-0 hover:bg-white/10 hover:text-white"
                title="Return to IRMS landing page"
              >
                Home
              </Link>
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[11px] font-medium text-[#D1DBE6] whitespace-nowrap shrink-0 hover:bg-white/10 hover:text-white"
                title="Reset demonstration dataset"
              >
                <RotateCcw className="h-3 w-3 shrink-0" />
                Reset Demo
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden h-8 w-8 items-center justify-center rounded-md text-[#D1DBE6] hover:bg-white/10 hover:text-white lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100svh] w-full overflow-hidden bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 lg:block ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="group-fade fixed inset-0 z-50 flex h-[100svh] lg:hidden">
          <div className="h-full w-68 max-w-[82vw]">{sidebarContent}</div>
          <div
            className="flex-1 bg-[#0A1320]/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 truncate text-xs text-[var(--ink-muted)]">
              <span className="hidden sm:inline">{crumb.group}</span>
              <span className="mx-1.5 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-[var(--ink-primary)]">
                {crumb.item}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Global Search */}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={globalSearch}
                onFocus={() => setShowSearchResults(true)}
                onBlur={() => setTimeout(() => setShowSearchResults(false), 180)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setShowSearchResults(true);
                }}
                placeholder="Search HS code, product, material…"
                className="h-8 w-44 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-8 pr-3 text-xs font-medium text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[#006747] focus:bg-[var(--surface-card)] lg:w-60"
              />
              {showSearchResults && globalSearch.trim().length >= 2 && (
                <div className="group-fade absolute right-0 z-40 mt-1.5 w-80 max-w-[90vw] rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-2 shadow-elevated">
                  {searchResults.products.length === 0 &&
                  searchResults.materials.length === 0 &&
                  searchResults.manufacturers.length === 0 ? (
                    <div className="px-2 py-3 text-xs text-[var(--ink-muted)]">No matches found.</div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.products.length > 0 && (
                        <div>
                          <div className="px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                            Imported Products
                          </div>
                          {searchResults.products.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={() => navigate(`/products/${p.id}`)}
                              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                            >
                              <span className="truncate font-medium text-[var(--ink-primary)]">
                                {p.name}
                              </span>
                              <span className="font-mono text-[11px] text-[#006747] shrink-0 dark:text-[#70BF9C]">
                                {p.hsCode}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.materials.length > 0 && (
                        <div>
                          <div className="px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                            Raw Materials
                          </div>
                          {searchResults.materials.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onMouseDown={() => navigate('/raw-materials')}
                              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                            >
                              <span className="truncate font-medium text-[var(--ink-primary)]">
                                {r.name}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--ink-muted)] shrink-0">{r.stateName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.manufacturers.length > 0 && (
                        <div>
                          <div className="px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                            Manufacturers
                          </div>
                          {searchResults.manufacturers.map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onMouseDown={() => navigate('/industrial/manufacturers')}
                              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left hover:bg-[var(--surface-subtle)]"
                            >
                              <span className="truncate font-medium text-[var(--ink-primary)]">
                                {m.name}
                              </span>
                              <span className="text-[11px] font-medium text-[var(--ink-muted)] shrink-0">{m.stateName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Reporting Period */}
            <select
              aria-label="Reporting period"
              value={state.globalFilters.year}
              onChange={(e) => updateFilters({ year: e.target.value })}
              className="filter-control hidden sm:block"
            >
              <option value="ALL">2023–2025 Baseline</option>
              <option value="2020">FY 2020</option>
              <option value="2021">FY 2021</option>
              <option value="2022">FY 2022</option>
              <option value="2023">FY 2023</option>
              <option value="2024">FY 2024</option>
              <option value="2025">FY 2025</option>
              <option value="2026">FY 2026</option>
            </select>

            {/* Role Selector */}
            <select
              aria-label="Active demonstration role"
              value={state.currentRole}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="filter-control hidden max-w-[170px] xl:block"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowAlerts((s) => !s)}
                aria-label={`View notifications (${unreadCount} unread requiring review)`}
                className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B91C1C] px-1 text-[11px] font-bold leading-none text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>
              {showAlerts && (
                <div className="group-fade absolute right-0 z-40 mt-1.5 w-80 max-w-[90vw] rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-2 shadow-elevated">
                  <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-2 py-1.5">
                    <span className="text-xs font-semibold text-[var(--ink-primary)]">
                      {unreadCount > 0 ? `${unreadCount} unread · Review needed` : 'All alerts reviewed'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAlerts(false);
                        navigate('/overview/alerts');
                      }}
                      className="whitespace-nowrap text-[11px] font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
                    >
                      View all
                    </button>
                  </div>
                  <div className="max-h-64 divide-y divide-[var(--border-hairline)] overflow-y-auto">
                    {state.alerts.slice(0, 5).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          markAlertRead(a.id);
                          setShowAlerts(false);
                          navigate(a.linkTo);
                        }}
                        className={`block w-full rounded px-2 py-2 text-left text-xs hover:bg-[var(--surface-subtle)] ${
                          a.read ? 'opacity-75' : ''
                        }`}
                      >
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {a.title}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[11px] font-medium text-[var(--ink-muted)]">
                          {a.message}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Explanations, Tips & Glossary Trigger */}
            <button
              type="button"
              onClick={() => onOpenHelp?.()}
              aria-label="Open explanations, tips and glossary"
              title="Plain-language explanations, tips and glossary for this page"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-2 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)] sm:px-2.5"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
              <span className="hidden md:inline">Tips</span>
            </button>

            {/* Guided Leadership Demo Tour Trigger */}
            <button
              type="button"
              data-tour="tour-trigger"
              onClick={() => onOpenTour?.(0, 'welcome')}
              aria-label="Start interactive Demo Tour"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-2 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap shrink-0 hover:bg-[#D2ECE0]/70 sm:px-2.5 dark:hover:bg-[#38A377]/25"
              title="Start interactive guided tour for RMRDC leadership"
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Demo Tour</span>
            </button>

            {/* Dark/Light toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[var(--border-hairline)] text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
            >
              {state.darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <span className="hidden whitespace-nowrap border-l border-[var(--border-hairline)] pl-2.5 text-[11px] font-semibold tracking-wide text-[var(--gold-ink)] sm:inline">
              Demo Mode
            </span>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="min-w-0 flex-1 overflow-x-clip overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div key={location.pathname} className="group-fade mx-auto max-w-[1440px]">
            {children}
          </div>
        </main>
      </div>

      {/* Global Product Quick Drill-Down Drawer */}
      <ProductDrilldownDrawer />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`group-fade flex items-center justify-between gap-3 rounded-md border px-4 py-2.5 text-xs font-medium shadow-elevated ${
                t.kind === 'error'
                  ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
                  : t.kind === 'warning'
                  ? 'border-[#EBC85F] bg-[#FAF0D1] text-[#664907] dark:border-[#996E0B] dark:bg-[#2F2305] dark:text-[#FAF0D1]'
                  : t.kind === 'info'
                  ? 'border-[#AABAC9] bg-[#E6EBF1] text-[#102A43] dark:border-[#374F6B] dark:bg-[#16253B] dark:text-[#E8EEF5]'
                  : 'border-[#A6D9C2] bg-[#ECF7F2] text-[#004D36] dark:border-[#148559] dark:bg-[#00271C] dark:text-[#D2ECE0]'
              }`}
            >
              <span>{t.title}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="opacity-70 hover:opacity-100"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
