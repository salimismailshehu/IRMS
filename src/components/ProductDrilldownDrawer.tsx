import React, { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Download,
  GitCompareArrows,
  X,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  computeIPIScores,
  computeManufacturerMetrics,
  computeOpportunityISPI,
  computeTradeConcentrationMetrics,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNGN,
  formatNumber,
  formatPct,
  formatScoreOrNA,
} from '../services/calculations';
import { exportReportToPDF } from '../services/exportService';
import { PrimaryButton, SecondaryButton, StatusText } from './ui/Primitives';

export function ProductDrilldownDrawer() {
  const {
    state,
    sectors,
    drilldownProductId,
    closeProductDrilldown,
    compareProductIds,
    toggleCompareProduct,
    notify,
  } = useNISMS();
  const navigate = useNavigate();

  useEffect(() => {
    if (!drilldownProductId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeProductDrilldown();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drilldownProductId, closeProductDrilldown]);

  const product = useMemo(
    () => state.products.find((p) => p.id === drilldownProductId) ?? null,
    [state.products, drilldownProductId],
  );

  const concentration = useMemo(
    () => computeTradeConcentrationMetrics(state.products),
    [state.products],
  );

  const ipiAll = useMemo(
    () => computeIPIScores(state.products, state.ipiWeights),
    [state.products, state.ipiWeights],
  );

  if (!product) return null;

  const snap = concentration.snapshots.find((s) => s.productId === product.id);
  const ipi = ipiAll.find((r) => r.productId === product.id);
  const opp = state.opportunities.find((o) => o.productId === product.id);
  const ispi = opp ? computeOpportunityISPI(opp, state.ispiWeights) : null;
  const sector = sectors.find((s) => s.id === product.sectorId);
  const linkedRms = state.rawMaterials.filter((r) => product.linkedRawMaterialIds.includes(r.id));
  const linkedMfrs = state.manufacturers.filter((m) => product.linkedManufacturerIds.includes(m.id));
  const isCompared = compareProductIds.includes(product.id);

  const annualTrend = [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((yr) => {
    const pts = product.monthlySeries.filter((p) => p.year === yr);
    return {
      year: String(yr),
      importsB: Number((pts.reduce((a, x) => a + x.valueNGN, 0) / 1e9).toFixed(2)),
      domesticB: Number((pts.reduce((a, x) => a + x.domesticProductionValueNGN, 0) / 1e9).toFixed(2)),
    };
  });

  const handleExportSingle = () => {
    exportReportToPDF({
      title: `Quick Product Brief: ${product.name}`,
      subtitle: `HS ${product.hsCode} · ${sector?.name ?? ''} · ${product.provenance}`,
      fileName: `IRMS_Drilldown_${product.hsCode}.pdf`,
      summaryItems: [
        { label: 'Import Value', value: formatCompactNGN(product.valueNGN) },
        { label: 'Quantity', value: formatCompactQty(product.quantityKG) },
        { label: 'IPI Rank', value: ipi ? `#${ipi.rank} (${ipi.totalScore.toFixed(1)})` : 'N/A' },
        { label: 'Quadrant', value: snap?.quadrant ?? 'Watchlist' },
      ],
      columns: ['Metric', 'Value'],
      rows: [
        ['Exact Value (NGN)', formatNGN(product.valueNGN, 2)],
        ['Value (USD)', formatCompactUSD(product.valueUSD)],
        ['Clearance Frequency', formatNumber(product.frequency)],
        ['Avg Unit Value', `${formatNGN(snap?.unitValueNGNPerKG ?? 0)} / KG`],
        ['Avg Value per Event', formatCompactNGN(snap?.avgValuePerEventNGN ?? 0)],
        ['YoY Growth (2025 vs 2024)', `${snap?.yoy2025vs2024Pct ?? 0}%`],
        ['ISPI Score', ispi ? `${formatScoreOrNA(ispi.totalScore)}${ispi.totalScore !== null ? ` (${ispi.classification})` : ''}` : 'Not assessed'],
        ['Current / Target Sub. Rate', `${product.currentSubstitutionRate}% / ${product.targetSubstitutionRate2030}%`],
        ['Top Origins', product.primaryOriginCountries.join(', ')],
      ],
    });
    notify(`Exported quick brief for HS ${product.hsCode}`);
  };

  return (
    <div className="group-fade no-print fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`Details for ${product.name}`}>
      <div
        className="flex-1 bg-[#0A1320]/45 backdrop-blur-[1px]"
        onClick={closeProductDrilldown}
      />
      <aside className="drawer-enter flex h-[100svh] w-full max-w-xl flex-col border-l border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-overlay">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
              <span className="font-mono font-semibold text-[var(--accent-ink)]">
                HS {product.hsCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{sector?.name ?? product.category}</span>
              <span aria-hidden="true">·</span>
              <StatusText status={snap?.quadrant ?? 'Watchlist'} />
            </div>
            <h2 className="mt-1 text-lg font-bold text-[var(--ink-primary)]">
              {product.name}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              {product.hsDescription}
            </p>
          </div>
          <button
            type="button"
            onClick={closeProductDrilldown}
            aria-label="Close drill-down drawer"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-5 py-2.5">
          <PrimaryButton
            icon={GitCompareArrows}
            onClick={() => toggleCompareProduct(product.id)}
          >
            {isCompared ? 'Remove from Compare' : 'Add to Compare'}
          </PrimaryButton>
          <SecondaryButton
            icon={ArrowUpRight}
            onClick={() => {
              closeProductDrilldown();
              navigate(`/products/${product.id}`);
            }}
          >
            Full 17-Tab Profile
          </SecondaryButton>
          <SecondaryButton icon={Download} onClick={handleExportSingle}>
            Quick PDF
          </SecondaryButton>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 text-xs">
          {/* Core Metrics */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-md border border-[var(--border-hairline)] p-3">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">Import Value (23–25)</div>
              <div className="mt-1 font-mono text-base font-semibold slashed-zero text-[var(--ink-primary)]">
                {formatCompactNGN(product.valueNGN)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                {formatCompactUSD(product.valueUSD)} · {snap?.shareOfTotalValuePct}% share
              </div>
            </div>
            <div className="rounded-md border border-[var(--border-hairline)] p-3">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">Quantity / Freq.</div>
              <div className="mt-1 font-mono text-base font-semibold slashed-zero text-[var(--ink-primary)]">
                {formatCompactQty(product.quantityKG)}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                {formatNumber(product.frequency)} events
              </div>
            </div>
            <div className="col-span-2 rounded-md border border-[var(--border-hairline)] p-3 sm:col-span-1">
              <div className="text-[11px] font-medium text-[var(--ink-muted)]">YoY / MoM Change</div>
              <div className="mt-1 font-mono text-base font-semibold slashed-zero text-[var(--ink-primary)]">
                {snap ? `${snap.yoy2025vs2024Pct >= 0 ? '+' : ''}${snap.yoy2025vs2024Pct}%` : '—'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                MoM: {snap ? `${snap.momLatestPct >= 0 ? '+' : ''}${snap.momLatestPct}%` : '—'}
              </div>
            </div>
          </div>

          {/* Unit Economics */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 border-y border-[var(--border-hairline)] py-3">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Unit Value</span>
              <span className="font-mono font-medium text-[var(--ink-primary)]">{formatNGN(snap?.unitValueNGNPerKG ?? 0, 0)}/KG</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Avg / Event</span>
              <span className="font-mono font-medium text-[var(--ink-primary)]">{formatCompactNGN(snap?.avgValuePerEventNGN ?? 0)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Customs Office</span>
              <span className="truncate max-w-[140px] font-medium text-[var(--ink-primary)]" title={product.customsOffice}>
                {product.customsOffice.replace(' Command', '')}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ink-muted)]">Provenance</span>
              <span className="font-medium text-[var(--accent-ink)]">
                {product.provenance === 'Supplied Historical Record' ? 'Supplied Ref.' : 'Simulated'}
              </span>
            </div>
          </div>

          {/* Trend Sparkline */}
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <h3 className="text-xs font-semibold text-[var(--ink-primary)]">
                Import vs Domestic Output Trend (₦B)
              </h3>
              <span className="text-[11px] font-medium text-[var(--ink-muted)]">2020–2026</span>
            </div>
            <div className="h-[175px] rounded-md border border-[var(--border-hairline)] p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={annualTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                  <XAxis dataKey="year" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} tickFormatter={(v) => `₦${v}B`} width={48} />
                  <Tooltip />
                  <Line type="monotone" dataKey="importsB" name="Imports (₦B)" stroke="#102A43" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                  <Line type="monotone" dataKey="domesticB" name="Domestic (₦B)" stroke="#006747" strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* IPI & ISPI Breakdown */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-[var(--border-hairline)] p-3.5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-semibold text-[var(--ink-primary)]">Import Priority Index</h3>
                <span className="font-mono text-sm font-bold text-[var(--ink-primary)]">
                  {ipi ? `${ipi.totalScore.toFixed(1)}` : '—'}
                </span>
              </div>
              {ipi && (
                <div className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">
                  Rank #{ipi.rank} of {state.products.length} · <StatusText status={ipi.priorityCategory} />
                </div>
              )}
              {ipi && (
                <div className="mt-3 space-y-2">
                  {([
                    ['Value (V)', ipi.valueScore],
                    ['Frequency (F)', ipi.frequencyScore],
                    ['Quantity (Q)', ipi.quantityScore],
                  ] as const).map(([label, score]) => (
                    <div key={label}>
                      <div className="mb-0.5 flex justify-between text-[11px] font-medium">
                        <span className="text-[var(--ink-muted)]">{label}</span>
                        <span className="font-mono font-semibold text-[var(--ink-primary)]">{score.toFixed(0)}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[var(--border-hairline)]">
                        <div className="h-full rounded-full bg-[#102A43] dark:bg-[#778DA4]" style={{ width: `${Math.min(100, score)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-md border border-[var(--border-hairline)] p-3.5">
              <div className="flex items-baseline justify-between">
                <h3 className="font-semibold text-[var(--ink-primary)]">Substitution Potential</h3>
                <span className="font-mono text-sm font-bold text-[var(--accent-ink)]">
                  {ispi ? formatScoreOrNA(ispi.totalScore) : 'Pending'}
                </span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">
                {ispi ? (
                  ispi.totalScore !== null ? (
                    <StatusText status={`${ispi.classification} Potential`} />
                  ) : (
                    <span>{opp?.compatibilityStatus ?? 'Ineligible for Scoring'}</span>
                  )
                ) : (
                  'No ISPI assessment yet'
                )}
              </div>
              <div className="mt-3 space-y-1.5 text-[11px] font-medium">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">Current Sub. Rate</span>
                  <span className="font-mono font-semibold text-[var(--ink-primary)]">{product.currentSubstitutionRate}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">2030 Target Rate</span>
                  <span className="font-mono font-semibold text-[var(--accent-ink)]">{product.targetSubstitutionRate2030}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">Annual Supply Gap</span>
                  <span className="font-mono font-semibold text-[#B91C1C] dark:text-rose-400">
                    {formatCompactQty(Math.max(0, product.domesticDemandKG - product.domesticSupplyKG))}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Origins */}
          <div>
            <h3 className="mb-1.5 font-semibold text-[var(--ink-primary)]">Primary Countries of Origin</h3>
            <p className="text-[var(--ink-muted)]">
              {product.primaryOriginCountries.join(' · ')}
            </p>
          </div>

          {/* Linked Raw Materials */}
          <div>
            <h3 className="mb-1.5 font-semibold text-[var(--ink-primary)]">Local Raw Material Alternatives ({linkedRms.length})</h3>
            {linkedRms.length === 0 ? (
              <p className="text-[var(--ink-muted)]">No domestic alternatives linked yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {linkedRms.slice(0, 4).map((rm) => (
                  <li key={rm.id} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="min-w-0 truncate">
                      <span className="font-medium text-[var(--ink-primary)]">{rm.name}</span>
                      <span className="ml-1.5 text-[11px] font-medium text-[var(--ink-muted)]">({rm.stateName})</span>
                    </div>
                    <StatusText status={rm.alternativeVerification} />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Linked Manufacturers */}
          <div>
            <h3 className="mb-1.5 font-semibold text-[var(--ink-primary)]">Capable Local Manufacturers ({linkedMfrs.length})</h3>
            {linkedMfrs.length === 0 ? (
              <p className="text-[var(--ink-muted)]">No manufacturers currently mapped.</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {linkedMfrs.slice(0, 4).map((m) => {
                  const met = computeManufacturerMetrics(m);
                  return (
                    <li key={m.id} className="flex items-center justify-between gap-2 py-1.5">
                      <span className="truncate font-medium max-w-[240px] text-[var(--ink-primary)]">{m.name}</span>
                      <span className="font-mono text-[11px] font-medium text-[var(--ink-muted)] shrink-0">
                        {formatPct(met.capacityUtilisationPct)} util.
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
