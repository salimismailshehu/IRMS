import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Download,
  Factory,
  Filter,
  FolderKanban,
  Layers,
  MapPin,
  Target,
  X,
} from 'lucide-react';
import { NIGERIA_STATES } from '../data/nigeriaStates';
import { useNISMS } from '../context/NISMSContext';
import {
  computeManufacturerMetrics,
  computeOpportunityISPI,
  formatCompactNGN,
  formatNumber,
  formatPct,
  formatScoreOrNA,
} from '../services/calculations';
import { exportReportToPDF } from '../services/exportService';
import { PrimaryButton, SecondaryButton, StatusText } from './ui/Primitives';

type DrawerTab = 'overview' | 'materials' | 'manufacturers' | 'projects' | 'opportunities';

export function StateProfileDrawer({
  stateCode,
  onClose,
}: {
  stateCode: string | null;
  onClose: () => void;
}) {
  const { state, sectors, updateFilters, notify } = useNISMS();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<DrawerTab>('overview');

  useEffect(() => {
    if (!stateCode) return;
    setActiveTab('overview');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stateCode, onClose]);

  const st = useMemo(
    () => (stateCode ? NIGERIA_STATES.find((s) => s.code === stateCode) ?? null : null),
    [stateCode],
  );

  const materials = useMemo(
    () => (stateCode ? state.rawMaterials.filter((r) => r.stateCode === stateCode) : []),
    [state.rawMaterials, stateCode],
  );

  const manufacturers = useMemo(
    () => (stateCode ? state.manufacturers.filter((m) => m.stateCode === stateCode) : []),
    [state.manufacturers, stateCode],
  );

  const projects = useMemo(
    () => (stateCode ? state.projects.filter((p) => p.stateCode === stateCode) : []),
    [state.projects, stateCode],
  );

  const opportunities = useMemo(() => {
    if (!stateCode || materials.length === 0) return [];
    const rmIds = new Set(materials.map((m) => m.id));
    return state.opportunities
      .filter((o) => rmIds.has(o.rawMaterialId))
      .map((opp) => ({ opp, ispi: computeOpportunityISPI(opp, state.ispiWeights) }))
      .sort((a, b) => (b.ispi.totalScore ?? -1) - (a.ispi.totalScore ?? -1));
  }, [stateCode, materials, state.opportunities, state.ispiWeights]);

  const metrics = useMemo(() => {
    const totalJobs = manufacturers.reduce((s, m) => s + m.employment, 0);
    const totalBudgetNGN = projects.reduce((s, p) => s + p.budgetNGN, 0);
    const totalExpNGN = projects.reduce((s, p) => s + p.expenditureNGN, 0);
    const delayedProjects = projects.filter((p) => p.status === 'Delayed').length;
    const avgCapUtil = manufacturers.length
      ? manufacturers.reduce((s, m) => s + computeManufacturerMetrics(m).capacityUtilisationPct, 0) /
        manufacturers.length
      : null;
    const avgLocalUtil = manufacturers.length
      ? manufacturers.reduce(
          (s, m) => s + computeManufacturerMetrics(m).localMaterialUtilPct,
          0,
        ) / manufacturers.length
      : null;
    const verifiedMaterials = materials.filter(
      (m) =>
        m.alternativeVerification === 'Commercially Proven' ||
        m.alternativeVerification === 'Pilot Verified' ||
        m.alternativeVerification === 'Lab Validated',
    ).length;
    return {
      totalJobs,
      totalBudgetNGN,
      totalExpNGN,
      delayedProjects,
      avgCapUtil,
      avgLocalUtil,
      verifiedMaterials,
    };
  }, [manufacturers, projects, materials]);

  if (!st) return null;

  const isFilteredToState = state.globalFilters.stateCode === st.code;

  const handleFilterByState = () => {
    updateFilters({ stateCode: st.code });
    notify(`Dashboard filtered to ${st.name} State`, 'info');
    onClose();
    navigate('/');
  };

  const handleExportStatePdf = () => {
    const rows: (string | number)[][] = [
      ...materials.map((rm) => [
        'Raw Material',
        rm.name,
        `${rm.category} (${rm.qualityGrade})`,
        `${formatNumber(rm.annualProduction)} ${rm.unit}/yr`,
        rm.alternativeVerification,
      ]),
      ...manufacturers.map((m) => {
        const mm = computeManufacturerMetrics(m);
        return [
          'Manufacturer',
          m.name,
          m.lga,
          `${formatPct(mm.capacityUtilisationPct)} cap. util.`,
          `${formatNumber(m.employment)} jobs`,
        ];
      }),
      ...projects.map((p) => [
        'Project',
        p.title,
        p.code,
        `${formatCompactNGN(p.budgetNGN)} (${p.progressPct}%)`,
        p.status,
      ]),
    ];

    exportReportToPDF({
      title: `State Resource & Industrial Briefing: ${st.name}`,
      subtitle: `${st.zone} · Capital: ${st.capital} · Coordinates: ${st.lat.toFixed(2)}°N, ${st.lng.toFixed(2)}°E · IRMS Demo Snapshot`,
      fileName: `IRMS_State_Briefing_${st.code}_${st.name.replace(/\s+/g, '_')}.pdf`,
      summaryItems: [
        { label: 'Raw Materials', value: String(materials.length) },
        { label: 'Manufacturers', value: String(manufacturers.length) },
        { label: 'Direct Jobs', value: formatNumber(metrics.totalJobs) },
        { label: 'Project Budget', value: formatCompactNGN(metrics.totalBudgetNGN) },
      ],
      columns: ['Category', 'Name / Title', 'Classification / Ref', 'Key Metric', 'Status'],
      rows: rows.length
        ? rows
        : [['Notice', `No indexed deposits, plants, or projects in ${st.name}`, st.zone, '—', 'Survey Pending']],
      footnote:
        'Note: State-level raw material deposits, manufacturer records, and project figures are synthetic demonstration records compiled for RMRDC executive review.',
    });
    notify(`Exported ${st.name} State Briefing PDF`);
  };

  const tabs: { id: DrawerTab; label: string; count?: number }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'materials', label: 'Materials', count: materials.length },
    { id: 'manufacturers', label: 'Manufacturers', count: manufacturers.length },
    { id: 'projects', label: 'Projects', count: projects.length },
    { id: 'opportunities', label: 'Opportunities', count: opportunities.length },
  ];

  return (
    <div
      className="group-fade no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`State profile for ${st.name}`}
    >
      <div
        className="flex-1 bg-[#0A1320]/50 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <aside className="drawer-enter flex h-[100svh] w-full max-w-2xl flex-col border-l border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-overlay">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
              <span className="font-mono font-semibold text-[var(--accent-ink)]">
                {st.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>{st.zone}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {st.capital}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
              {st.name} {st.code === 'FC' ? 'Profile' : 'State Profile'}
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
              {st.lat.toFixed(2)}°N, {st.lng.toFixed(2)}°E · Executive State Resource & Industrial Dossier
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close state profile drawer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2.5">
          <PrimaryButton icon={Filter} onClick={handleFilterByState}>
            {isFilteredToState ? 'Dashboard Filtered Here' : 'Filter Dashboard by State'}
          </PrimaryButton>
          <SecondaryButton icon={Download} onClick={handleExportStatePdf}>
            Export State Briefing PDF
          </SecondaryButton>
          <SecondaryButton
            icon={Layers}
            onClick={() => {
              onClose();
              navigate('/raw-materials/value-chain');
            }}
          >
            Value Chains
          </SecondaryButton>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5 sm:grid-cols-4">
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-2.5">
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">Raw Materials</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[var(--accent-ink)] slashed-zero">
              {materials.length}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {metrics.verifiedMaterials} validated
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-2.5">
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">Manufacturers</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[var(--ink-primary)] slashed-zero">
              {manufacturers.length}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] slashed-zero">
              {formatNumber(metrics.totalJobs)} jobs
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-2.5">
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">Active Projects</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[var(--gold-ink)] slashed-zero">
              {projects.length}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {metrics.delayedProjects > 0 ? `${metrics.delayedProjects} delayed` : 'On track'}
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 p-2.5">
            <div className="text-[11px] font-medium text-[var(--ink-muted)]">Project Budget</div>
            <div className="mt-0.5 font-mono text-lg font-semibold text-[var(--ink-primary)] slashed-zero">
              {formatCompactNGN(metrics.totalBudgetNGN)}
            </div>
            <div className="text-[11px] text-[var(--ink-muted)]">
              {metrics.avgCapUtil !== null
                ? `${formatPct(metrics.avgCapUtil)} avg cap.`
                : 'No plants'}
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-hairline)] px-5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative shrink-0 whitespace-nowrap border-b-2 px-3 py-2.5 text-xs font-semibold ${
                  active
                    ? 'border-[var(--accent-primary)] text-[var(--accent-ink)]'
                    : 'border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {tab.label}
                {tab.count !== undefined && (
                  <span className="ml-1.5 font-mono text-[11px] opacity-80">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 text-xs">
          {activeTab === 'overview' && (
            <div className="space-y-5">
              {/* Executive narrative strip */}
              <div className="rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--accent-ink)]">
                  Executive State Snapshot
                </div>
                <p className="mt-1 leading-relaxed text-[var(--ink-primary)]">
                  {materials.length === 0 && manufacturers.length === 0 && projects.length === 0
                    ? `${st.name} currently has no primary raw material deposits, manufacturers, or intervention projects indexed in the demonstration dataset. Field verification and state resource mapping surveys are recommended.`
                    : `${st.name} (${st.zone}) hosts ${materials.length} mapped raw material deposit${materials.length === 1 ? '' : 's'}, ${manufacturers.length} registered manufacturing plant${manufacturers.length === 1 ? '' : 's'} supporting ${formatNumber(metrics.totalJobs)} direct jobs, and ${projects.length} intervention project${projects.length === 1 ? '' : 's'} totaling ${formatCompactNGN(metrics.totalBudgetNGN)}${metrics.delayedProjects > 0 ? ` (${metrics.delayedProjects} flagged as delayed)` : ''}.`}
                </p>
              </div>

              {metrics.avgCapUtil !== null && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-[var(--border-hairline)] p-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-medium text-[var(--ink-secondary)]">Avg. Capacity Utilisation</span>
                      <span className="font-mono font-semibold text-[var(--ink-primary)]">
                        {formatPct(metrics.avgCapUtil)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent-primary)]"
                        style={{ width: `${Math.min(100, metrics.avgCapUtil)}%` }}
                      />
                    </div>
                  </div>
                  <div className="rounded-md border border-[var(--border-hairline)] p-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-medium text-[var(--ink-secondary)]">Avg. Local Input Share</span>
                      <span className="font-mono font-semibold text-[var(--accent-ink)]">
                        {formatPct(metrics.avgLocalUtil ?? 0)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                      <div
                        className="h-full rounded-full bg-[#D4A017]"
                        style={{ width: `${Math.min(100, metrics.avgLocalUtil ?? 0)}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Quick preview lists */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-[var(--ink-primary)]">
                    Key Raw Materials ({materials.length})
                  </h3>
                  {materials.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('materials')}
                      className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline"
                    >
                      View all
                    </button>
                  )}
                </div>
                {materials.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No indexed deposits in this demo snapshot.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                    {materials.slice(0, 4).map((rm) => (
                      <li key={rm.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[var(--ink-primary)]">{rm.name}</div>
                          <div className="truncate text-[11px] text-[var(--ink-muted)]">
                            {rm.category} · {rm.lga} LGA · {rm.qualityGrade}
                          </div>
                        </div>
                        <StatusText status={rm.alternativeVerification} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-[var(--ink-primary)]">
                    Linked Manufacturers ({manufacturers.length})
                  </h3>
                  {manufacturers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('manufacturers')}
                      className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline"
                    >
                      View all
                    </button>
                  )}
                </div>
                {manufacturers.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No registered plants in {st.name}.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                    {manufacturers.slice(0, 3).map((m) => {
                      const mm = computeManufacturerMetrics(m);
                      return (
                        <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--ink-primary)]">{m.name}</div>
                            <div className="truncate text-[11px] text-[var(--ink-muted)]">
                              {m.lga} · {formatNumber(m.employment)} jobs
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
                            {formatPct(mm.capacityUtilisationPct)} cap.
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="font-semibold text-[var(--ink-primary)]">
                    Intervention Projects ({projects.length})
                  </h3>
                  {projects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('projects')}
                      className="text-[11px] font-semibold text-[var(--accent-ink)] hover:underline"
                    >
                      View all
                    </button>
                  )}
                </div>
                {projects.length === 0 ? (
                  <p className="text-[var(--ink-muted)]">No active projects currently sited in {st.name}.</p>
                ) : (
                  <ul className="divide-y divide-[var(--border-hairline)] rounded-md border border-[var(--border-hairline)]">
                    {projects.slice(0, 3).map((p) => (
                      <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <div className="truncate font-medium text-[var(--ink-primary)]">{p.title}</div>
                          <div className="font-mono text-[11px] text-[var(--ink-muted)]">
                            {p.code} · {formatCompactNGN(p.budgetNGN)} · {p.progressPct}%
                          </div>
                        </div>
                        <StatusText status={p.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {activeTab === 'materials' && (
            <div className="space-y-3">
              {materials.length === 0 ? (
                <div className="rounded-md border border-[var(--border-hairline)] p-6 text-center text-[var(--ink-muted)]">
                  No raw material deposits indexed for {st.name} yet.
                </div>
              ) : (
                materials.map((rm) => (
                  <div
                    key={rm.id}
                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-[var(--ink-primary)]">{rm.name}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {rm.scientificName} · {rm.category} · {rm.lga} LGA
                        </div>
                      </div>
                      <StatusText status={rm.alternativeVerification} />
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2.5 sm:grid-cols-3">
                      <div>
                        <span className="text-[11px] text-[var(--ink-muted)]">Annual Production</span>
                        <div className="font-mono font-semibold text-[var(--ink-primary)]">
                          {formatNumber(rm.annualProduction)} {rm.unit}
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--ink-muted)]">Commercially Avail.</span>
                        <div className="font-mono font-semibold text-[var(--accent-ink)]">
                          {formatNumber(rm.commerciallyAvailableQty)} {rm.unit}
                        </div>
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--ink-muted)]">Grade</span>
                        <div className="font-medium text-[var(--ink-primary)]">{rm.qualityGrade}</div>
                      </div>
                    </div>
                    <div className="mt-2 text-[11px] text-[var(--ink-muted)]">
                      Applications: {rm.industrialApplications.join(', ')}
                    </div>
                  </div>
                ))
              )}
              <SecondaryButton
                icon={ArrowUpRight}
                onClick={() => {
                  onClose();
                  navigate('/raw-materials');
                }}
              >
                Open Raw Material Directory
              </SecondaryButton>
            </div>
          )}

          {activeTab === 'manufacturers' && (
            <div className="space-y-3">
              {manufacturers.length === 0 ? (
                <div className="rounded-md border border-[var(--border-hairline)] p-6 text-center text-[var(--ink-muted)]">
                  No demonstration manufacturers registered in {st.name}.
                </div>
              ) : (
                manufacturers.map((m) => {
                  const mm = computeManufacturerMetrics(m);
                  const sector = sectors.find((s) => s.id === m.sectorId);
                  return (
                    <div
                      key={m.id}
                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                            <Factory className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
                            <span className="truncate">{m.name}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                            {sector?.name ?? 'Industrial'} · {m.lga} · {m.registrationRef}
                          </div>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-[var(--ink-secondary)]">
                          {formatNumber(m.employment)} jobs
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--border-hairline)] pt-2.5 sm:grid-cols-3">
                        <div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Capacity Util.</div>
                          <div className="font-mono font-semibold text-[var(--ink-primary)]">
                            {formatPct(mm.capacityUtilisationPct)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Local Input Share</div>
                          <div className="font-mono font-semibold text-[var(--accent-ink)]">
                            {formatPct(mm.localMaterialUtilPct)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[var(--ink-muted)]">Unused Capacity</div>
                          <div className="font-mono font-semibold text-[var(--gold-ink)]">
                            {formatNumber(mm.unusedCapacityTonnes)} t
                          </div>
                        </div>
                      </div>
                      {m.productsManufactured.length > 0 && (
                        <div className="mt-2 text-[11px] text-[var(--ink-muted)]">
                          Outputs: {m.productsManufactured.join(', ')}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <SecondaryButton
                icon={ArrowUpRight}
                onClick={() => {
                  onClose();
                  navigate('/industrial/manufacturers');
                }}
              >
                Open Manufacturer Directory
              </SecondaryButton>
            </div>
          )}

          {activeTab === 'projects' && (
            <div className="space-y-3">
              {projects.length === 0 ? (
                <div className="rounded-md border border-[var(--border-hairline)] p-6 text-center text-[var(--ink-muted)]">
                  No intervention projects currently assigned to {st.name}.
                </div>
              ) : (
                projects.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                          <FolderKanban className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
                          <span>{p.title}</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                          {p.code} · Lead: {p.owner} · Risk: {p.riskLevel}
                        </div>
                      </div>
                      <StatusText status={p.status} />
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between text-[11px]">
                        <span className="text-[var(--ink-muted)]">Completion Progress</span>
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">
                          {p.progressPct}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                        <div
                          className="h-full rounded-full bg-[var(--accent-primary)]"
                          style={{ width: `${Math.min(100, p.progressPct)}%` }}
                        />
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap justify-between gap-2 border-t border-[var(--border-hairline)] pt-2 text-[11px] text-[var(--ink-muted)]">
                      <span>
                        Budget:{' '}
                        <strong className="font-mono text-[var(--ink-primary)]">
                          {formatCompactNGN(p.budgetNGN)}
                        </strong>
                      </span>
                      <span>
                        Spent:{' '}
                        <strong className="font-mono text-[var(--ink-primary)]">
                          {formatCompactNGN(p.expenditureNGN)}
                        </strong>
                      </span>
                      <span>
                        Timeline: {p.startDate} → {p.endDate}
                      </span>
                    </div>
                  </div>
                ))
              )}
              <SecondaryButton
                icon={ArrowUpRight}
                onClick={() => {
                  onClose();
                  navigate('/projects');
                }}
              >
                Open Project Portfolio
              </SecondaryButton>
            </div>
          )}

          {activeTab === 'opportunities' && (
            <div className="space-y-3">
              {opportunities.length === 0 ? (
                <div className="rounded-md border border-[var(--border-hairline)] p-6 text-center text-[var(--ink-muted)]">
                  No substitution opportunities are currently linked to raw materials in {st.name}.
                </div>
              ) : (
                opportunities.map(({ opp, ispi }) => (
                  <button
                    key={opp.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/substitution/ispi?opp=${opp.id}`);
                    }}
                    className="block w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5 text-left hover:border-[var(--accent-primary)]"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
                          <Target className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
                          <span className="truncate">{opp.productName}</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                          HS <span className="font-mono">{opp.hsCode}</span> · via {opp.rawMaterialName}
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-[var(--accent-ink)]">
                        {formatScoreOrNA(ispi.totalScore)}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px]">
                      <StatusText status={ispi.totalScore !== null ? `${ispi.classification} Potential` : opp.compatibilityStatus ?? 'Pending Review'} />
                      <span className="font-medium text-[var(--ink-muted)]">Open ISPI assessment →</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
