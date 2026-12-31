import React, { useMemo, useState } from 'react';
import { NIGERIA_STATES } from '../data/nigeriaStates';
import { useNISMS } from '../context/NISMSContext';
import { formatCompactNGN, formatNumber } from '../services/calculations';
import { Map, LayoutGrid } from 'lucide-react';

export function NigeriaMap({
  selectedStateCode,
  onSelectState,
  heightClass = 'h-[400px]',
}: {
  selectedStateCode?: string;
  onSelectState?: (code: string) => void;
  heightClass?: string;
}) {
  const { state } = useNISMS();
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [metric, setMetric] = useState<'materials' | 'manufacturers' | 'projects'>('materials');
  const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');
  const [internalSelected, setInternalSelected] = useState<string>(selectedStateCode || 'KG');

  const activeCode = selectedStateCode || internalSelected;

  const stateStats = useMemo(() => {
    const map: Record<
      string,
      { materials: number; manufacturers: number; projects: number; totalEmp: number }
    > = {};
    NIGERIA_STATES.forEach((s) => {
      map[s.code] = { materials: 0, manufacturers: 0, projects: 0, totalEmp: 0 };
    });
    state.rawMaterials.forEach((rm) => {
      if (map[rm.stateCode]) map[rm.stateCode].materials += 1;
    });
    state.manufacturers.forEach((m) => {
      if (map[m.stateCode]) {
        map[m.stateCode].manufacturers += 1;
        map[m.stateCode].totalEmp += m.employment;
      }
    });
    state.projects.forEach((p) => {
      if (map[p.stateCode]) map[p.stateCode].projects += 1;
    });
    return map;
  }, [state.rawMaterials, state.manufacturers, state.projects]);

  const maxVal = useMemo(() => {
    const vals = Object.values(stateStats).map((s) => s[metric]);
    return Math.max(1, ...vals);
  }, [stateStats, metric]);

  const getFill = (val: number, isActive: boolean, isHovered: boolean) => {
    if (isActive) return '#D4A017';
    if (isHovered) return '#004D36';
    const ratio = val / maxVal;
    if (val === 0) return state.darkMode ? '#16253B' : '#E6EBF1';
    if (ratio < 0.34) return state.darkMode ? '#004D36' : '#A6D9C2';
    if (ratio < 0.67) return state.darkMode ? '#148559' : '#38A377';
    return '#006747';
  };

  const handleSelect = (code: string) => {
    setInternalSelected(code);
    onSelectState?.(code);
  };

  const activeState = NIGERIA_STATES.find((s) => s.code === activeCode) || NIGERIA_STATES[0];
  const activeMaterials = state.rawMaterials.filter((r) => r.stateCode === activeCode);
  const activeManufacturers = state.manufacturers.filter((m) => m.stateCode === activeCode);
  const activeProjects = state.projects.filter((p) => p.stateCode === activeCode);
  const hoveredInfo = hoveredCode ? NIGERIA_STATES.find((s) => s.code === hoveredCode) : null;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md border border-[#DCE4EC] bg-[#F4F6F9] p-0.5 dark:border-[#2E4563] dark:bg-[#16253B]">
          {([
            { id: 'materials', label: 'Raw Materials' },
            { id: 'manufacturers', label: 'Manufacturers' },
            { id: 'projects', label: 'Projects' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMetric(tab.id)}
              className={`h-7 whitespace-nowrap shrink-0 rounded px-2.5 text-xs font-medium ${
                metric === tab.id
                  ? 'bg-[var(--surface-card)] text-[#006747] shadow-surface dark:text-[#70BF9C]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex h-7 items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 text-xs font-medium ${
              viewMode === 'map'
                ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-surface'
                : 'text-[var(--ink-muted)]'
            }`}
          >
            <Map className="h-3.5 w-3.5" /> Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex h-7 items-center gap-1 whitespace-nowrap shrink-0 rounded px-2 text-xs font-medium ${
              viewMode === 'grid'
                ? 'bg-[var(--surface-card)] text-[var(--ink-primary)] shadow-surface'
                : 'text-[var(--ink-muted)]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" /> State Grid
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="relative lg:col-span-7">
          {viewMode === 'map' ? (
            <div className={`relative w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-2 ${heightClass}`}>
              <svg
                viewBox="0 0 760 620"
                className="h-full w-full"
                role="img"
                aria-label="Interactive map of Nigeria showing all 36 states and FCT"
              >
                {NIGERIA_STATES.map((st) => {
                  const stat = stateStats[st.code];
                  const val = stat ? stat[metric] : 0;
                  const isActive = st.code === activeCode;
                  const isHovered = st.code === hoveredCode;
                  return (
                    <g
                      key={st.code}
                      onMouseEnter={() => setHoveredCode(st.code)}
                      onMouseLeave={() => setHoveredCode(null)}
                      onClick={() => handleSelect(st.code)}
                      className="cursor-pointer"
                    >
                      <path
                        d={st.path}
                        fill={getFill(val, isActive, isHovered)}
                        stroke={state.darkMode ? '#0A1320' : '#FFFFFF'}
                        strokeWidth={isActive ? 2.2 : 1.2}
                      />
                      <text
                        x={st.cx}
                        y={st.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fontSize={st.code === 'LA' || st.code === 'FC' ? 9.5 : 10.5}
                        fontWeight={600}
                        fill={isActive ? '#102A43' : val > 0 || isHovered ? '#FFFFFF' : state.darkMode ? '#B9C8D9' : '#374F6B'}
                        className="pointer-events-none select-none"
                      >
                        {st.code}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {hoveredInfo && (
                <div className="group-fade pointer-events-none absolute left-3 top-3 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)]/95 px-3 py-2 text-xs shadow-elevated">
                  <div className="font-semibold text-[var(--ink-primary)]">
                    {hoveredInfo.name} · {hoveredInfo.zone}
                  </div>
                  <div className="mt-0.5 text-[var(--ink-muted)] slashed-zero">
                    {stateStats[hoveredInfo.code]?.materials ?? 0} materials ·{' '}
                    {stateStats[hoveredInfo.code]?.manufacturers ?? 0} manufacturers ·{' '}
                    {stateStats[hoveredInfo.code]?.projects ?? 0} projects
                  </div>
                </div>
              )}

              <div className="absolute bottom-2.5 right-2.5 flex max-w-[calc(100%-1.25rem)] flex-wrap items-center gap-x-1.5 gap-y-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)]/94 px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] shadow-surface">
                <span>Low</span>
                <span className="inline-block h-2.5 w-3 rounded-xs bg-[#E6EBF1] dark:bg-[#16253B]" />
                <span className="inline-block h-2.5 w-3 rounded-xs bg-[#A6D9C2] dark:bg-[#004D36]" />
                <span className="inline-block h-2.5 w-3 rounded-xs bg-[#38A377] dark:bg-[#148559]" />
                <span className="inline-block h-2.5 w-3 rounded-xs bg-[#006747]" />
                <span>High</span>
                <span className="ml-1 inline-block h-2.5 w-3 rounded-xs bg-[#D4A017]" />
                <span>Selected</span>
              </div>
            </div>
          ) : (
            <div className={`overflow-y-auto rounded-md border border-[#DCE4EC] bg-[#F4F6F9] p-3 dark:border-[#21344D] dark:bg-[#0A1320]/70 ${heightClass}`}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {NIGERIA_STATES.map((st) => {
                  const val = stateStats[st.code]?.[metric] ?? 0;
                  const isActive = st.code === activeCode;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => handleSelect(st.code)}
                      className={`flex flex-col rounded border px-2.5 py-2 text-left text-xs ${
                        isActive
                          ? 'border-[#D4A017] bg-[#FAF0D1]/70 dark:bg-[#4A3608]/35'
                          : 'border-[#DCE4EC] bg-white hover:border-[#006747]/50 dark:border-[#21344D] dark:bg-[#101C2E]'
                      }`}
                    >
                      <span className="font-semibold text-[#102A43] truncate dark:text-[#E8EEF5]">
                        {st.name}
                      </span>
                      <span className="mt-0.5 text-[11px] text-[#526A84] tabular-nums dark:text-[#8FA4BC]">
                        {val} {metric === 'materials' ? 'res.' : metric === 'manufacturers' ? 'firms' : 'proj.'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Inspector panel */}
        <div className="flex flex-col justify-between rounded-md border border-[#DCE4EC] bg-[#F4F6F9] p-4 dark:border-[#21344D] dark:bg-[#0A1320]/60 lg:col-span-5">
          <div className="space-y-4">
            <div className="border-b border-[#DCE4EC] pb-3 dark:border-[#21344D]">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-bold text-[#102A43] dark:text-[#E8EEF5]">
                  {activeState.name}
                </h3>
                <span className="font-mono text-xs text-[#526A84] dark:text-[#8FA4BC]">
                  {activeState.code} · {activeState.zone}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#526A84] dark:text-[#8FA4BC]">
                Capital: {activeState.capital} · {activeState.lat.toFixed(2)}°N, {activeState.lng.toFixed(2)}°E
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded border border-[#DCE4EC] bg-white px-2 py-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                <div className="font-mono text-lg font-semibold text-[#006747] tabular-nums dark:text-[#70BF9C]">
                  {activeMaterials.length}
                </div>
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Materials</div>
              </div>
              <div className="rounded border border-[#DCE4EC] bg-white px-2 py-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                <div className="font-mono text-lg font-semibold text-[#102A43] tabular-nums dark:text-[#E8EEF5]">
                  {activeManufacturers.length}
                </div>
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Manufacturers</div>
              </div>
              <div className="rounded border border-[#DCE4EC] bg-white px-2 py-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                <div className="font-mono text-lg font-semibold text-[#996E0B] tabular-nums dark:text-[#EBC85F]">
                  {activeProjects.length}
                </div>
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Projects</div>
              </div>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                Mapped Raw Materials
              </h4>
              {activeMaterials.length === 0 ? (
                <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">
                  No primary deposits indexed in this demo record; additional state surveys pending.
                </p>
              ) : (
                <ul className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
                  {activeMaterials.slice(0, 4).map((rm) => (
                    <li key={rm.id} className="flex items-center justify-between gap-2 py-1.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-[#102A43] dark:text-[#E8EEF5]">
                          {rm.name}
                        </div>
                        <div className="truncate text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                          {rm.category} · {rm.qualityGrade}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-[#006747] tabular-nums shrink-0 dark:text-[#70BF9C]">
                        {formatNumber(rm.annualProduction)} {rm.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-semibold text-[#102A43] dark:text-[#D1DBE6]">
                Active Manufacturers
              </h4>
              {activeManufacturers.length === 0 ? (
                <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">
                  No registered demonstration firms in {activeState.name}.
                </p>
              ) : (
                <ul className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
                  {activeManufacturers.slice(0, 3).map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="truncate font-medium text-[#102A43] dark:text-[#E8EEF5]">
                        {m.name}
                      </span>
                      <span className="font-mono text-[11px] text-[#526A84] tabular-nums shrink-0 dark:text-[#8FA4BC]">
                        {formatNumber(m.employment)} jobs
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {activeProjects.length > 0 && (
            <div className="mt-3 border-t border-[#DCE4EC] pt-2.5 text-xs text-[#526A84] dark:border-[#21344D] dark:text-[#8FA4BC]">
              Total project allocation:{' '}
              <span className="font-mono font-semibold text-[#102A43] tabular-nums dark:text-[#E8EEF5]">
                {formatCompactNGN(activeProjects.reduce((s, p) => s + p.budgetNGN, 0))}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
