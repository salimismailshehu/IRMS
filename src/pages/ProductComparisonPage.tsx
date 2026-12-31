import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, FileSpreadsheet, Plus, Trash2, X } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  buildMultiProductAnnualSeries,
  computeIPIScores,
  computeOpportunityISPI,
  computeTradeConcentrationMetrics,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNGN,
  formatNumber,
  formatScoreOrNA,
} from '../services/calculations';
import { exportReportToPDF, exportRowsToExcel } from '../services/exportService';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatusText,
} from '../components/ui/Primitives';

const SERIES_COLORS = ['#006747', '#102A43', '#D4A017', '#2563EB'];

export function ProductComparisonPage() {
  const {
    state,
    sectors,
    compareProductIds,
    toggleCompareProduct,
    setCompareProducts,
    clearCompareProducts,
    openProductDrilldown,
    notify,
  } = useNISMS();
  const navigate = useNavigate();

  const [trendMetric, setTrendMetric] = useState<'valueNGN' | 'domesticValueNGN' | 'quantityKG' | 'frequency'>('valueNGN');
  const [addSelectId, setAddSelectId] = useState<string>(state.products[5]?.id ?? 'prd-006');

  const comparedProducts = useMemo(
    () =>
      compareProductIds
        .map((id) => state.products.find((p) => p.id === id))
        .filter((x): x is NonNullable<typeof x> => !!x),
    [compareProductIds, state.products],
  );

  const concentration = useMemo(
    () => computeTradeConcentrationMetrics(state.products),
    [state.products],
  );
  const ipiAll = useMemo(
    () => computeIPIScores(state.products, state.ipiWeights),
    [state.products, state.ipiWeights],
  );

  const multiTrend = useMemo(
    () => buildMultiProductAnnualSeries(comparedProducts, trendMetric),
    [comparedProducts, trendMetric],
  );

  const radarData = useMemo(() => {
    const dims = [
      { key: 'valueScore', label: 'Import Value' },
      { key: 'frequencyScore', label: 'Frequency' },
      { key: 'quantityScore', label: 'Quantity' },
      { key: 'subRate', label: 'Sub. Rate' },
      { key: 'targetRate', label: '2030 Target' },
    ] as const;

    return dims.map((dim) => {
      const row: Record<string, string | number> = { dimension: dim.label };
      comparedProducts.forEach((p) => {
        const ipi = ipiAll.find((r) => r.productId === p.id);
        if (dim.key === 'valueScore') row[p.hsCode] = ipi?.valueScore ?? 0;
        else if (dim.key === 'frequencyScore') row[p.hsCode] = ipi?.frequencyScore ?? 0;
        else if (dim.key === 'quantityScore') row[p.hsCode] = ipi?.quantityScore ?? 0;
        else if (dim.key === 'subRate') row[p.hsCode] = p.currentSubstitutionRate;
        else row[p.hsCode] = p.targetSubstitutionRate2030;
      });
      return row;
    });
  }, [comparedProducts, ipiAll]);

  const metricRows = useMemo(() => {
    if (comparedProducts.length === 0) return [];
    const details = comparedProducts.map((p) => {
      const snap = concentration.snapshots.find((s) => s.productId === p.id);
      const ipi = ipiAll.find((r) => r.productId === p.id);
      const opp = state.opportunities.find((o) => o.productId === p.id);
      const ispi = opp ? computeOpportunityISPI(opp, state.ispiWeights) : null;
      return { p, snap, ipi, ispi };
    });

    const maxOf = (fn: (d: (typeof details)[number]) => number) =>
      Math.max(...details.map(fn));

    return [
      { label: 'HS Code', values: details.map((d) => ({ text: d.p.hsCode, mono: true, highlight: false })) },
      { label: 'Sector', values: details.map((d) => ({ text: sectors.find((s) => s.id === d.p.sectorId)?.name ?? '', mono: false, highlight: false })) },
      { label: 'Provenance', values: details.map((d) => ({ text: d.p.provenance === 'Supplied Historical Record' ? 'Supplied Ref.' : 'Simulated', mono: false, highlight: d.p.provenance === 'Supplied Historical Record' })) },
      { label: 'Strategic Quadrant', values: details.map((d) => ({ text: d.snap?.quadrant ?? 'Watchlist', mono: false, highlight: d.snap?.quadrant === 'Strategic Hotspot' })) },
      {
        label: 'Import Value (NGN, 2023–25)',
        values: details.map((d) => ({
          text: formatCompactNGN(d.p.valueNGN),
          mono: true,
          highlight: details.length > 1 && d.p.valueNGN === maxOf((x) => x.p.valueNGN),
        })),
      },
      {
        label: 'Import Value (USD)',
        values: details.map((d) => ({
          text: formatCompactUSD(d.p.valueUSD),
          mono: true,
          highlight: details.length > 1 && d.p.valueUSD === maxOf((x) => x.p.valueUSD),
        })),
      },
      {
        label: 'Share of Portfolio Value',
        values: details.map((d) => ({
          text: `${d.snap?.shareOfTotalValuePct ?? 0}%`,
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Import Quantity (KG)',
        values: details.map((d) => ({
          text: formatNumber(d.p.quantityKG),
          mono: true,
          highlight: details.length > 1 && d.p.quantityKG === maxOf((x) => x.p.quantityKG),
        })),
      },
      {
        label: 'Clearance Frequency',
        values: details.map((d) => ({
          text: formatNumber(d.p.frequency),
          mono: true,
          highlight: details.length > 1 && d.p.frequency === maxOf((x) => x.p.frequency),
        })),
      },
      {
        label: 'Avg. Unit Value (₦/KG)',
        values: details.map((d) => ({
          text: formatNGN(d.snap?.unitValueNGNPerKG ?? 0, 0),
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Avg. Value / Event',
        values: details.map((d) => ({
          text: formatCompactNGN(d.snap?.avgValuePerEventNGN ?? 0),
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'YoY Growth (2025 vs 2024)',
        values: details.map((d) => ({
          text: `${(d.snap?.yoy2025vs2024Pct ?? 0) >= 0 ? '+' : ''}${d.snap?.yoy2025vs2024Pct ?? 0}%`,
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'IPI Score & Rank',
        values: details.map((d) => ({
          text: d.ipi ? `${d.ipi.totalScore.toFixed(1)} (#${d.ipi.rank})` : '—',
          mono: true,
          highlight: details.length > 1 && (d.ipi?.totalScore ?? 0) === maxOf((x) => x.ipi?.totalScore ?? 0),
        })),
      },
      {
        label: 'ISPI Score & Class',
        values: details.map((d) => ({
          text: d.ispi
            ? d.ispi.totalScore !== null
              ? `${formatScoreOrNA(d.ispi.totalScore)} (${d.ispi.classification})`
              : 'N/A (Ineligible)'
            : 'Unassessed',
          mono: true,
          highlight:
            details.length > 1 &&
            d.ispi?.totalScore !== null &&
            d.ispi?.totalScore !== undefined &&
            d.ispi.totalScore === maxOf((x) => x.ispi?.totalScore ?? -1) &&
            d.ispi.totalScore > 0,
        })),
      },
      {
        label: 'Current / 2030 Target Sub.',
        values: details.map((d) => ({
          text: `${d.p.currentSubstitutionRate}% → ${d.p.targetSubstitutionRate2030}%`,
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Est. Annual Supply Gap',
        values: details.map((d) => ({
          text: formatCompactQty(Math.max(0, d.p.domesticDemandKG - d.p.domesticSupplyKG)),
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Linked Local Alternatives',
        values: details.map((d) => ({
          text: `${d.p.linkedRawMaterialIds.length} materials`,
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Capable Manufacturers',
        values: details.map((d) => ({
          text: `${d.p.linkedManufacturerIds.length} plants`,
          mono: true,
          highlight: false,
        })),
      },
      {
        label: 'Primary Origins',
        values: details.map((d) => ({
          text: d.p.primaryOriginCountries.slice(0, 3).join(', '),
          mono: false,
          highlight: false,
        })),
      },
    ];
  }, [comparedProducts, concentration, ipiAll, state.opportunities, state.ispiWeights, sectors]);

  const handleExportExcel = () => {
    const rows = metricRows.map((r) => {
      const obj: Record<string, string> = { Metric: r.label };
      comparedProducts.forEach((p, idx) => {
        obj[`${p.hsCode} (${p.name})`] = r.values[idx]?.text ?? '';
      });
      return obj;
    });
    exportRowsToExcel(rows, 'IRMS_Product_Comparison.xlsx');
    notify('Side-by-side comparison exported to Excel');
  };

  const handleExportPDF = () => {
    exportReportToPDF({
      title: 'Side-by-Side Product Comparison Matrix',
      subtitle: `Comparing ${comparedProducts.map((p) => `HS ${p.hsCode}`).join(' vs ')}`,
      fileName: 'IRMS_Product_Comparison.pdf',
      columns: ['Metric', ...comparedProducts.map((p) => `${p.hsCode}\n${p.name.slice(0, 22)}`)],
      rows: metricRows.map((r) => [r.label, ...r.values.map((v) => v.text)]),
    });
    notify('Comparison matrix exported to PDF');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Trade Intelligence · Comparative Benchmarking"
        title="Product Comparison"
        description="Compare up to 4 imported products side-by-side across trade expenditure, frequency, unit economics, IPI/ISPI scores, and local substitution readiness."
        actions={
          <>
            <SecondaryButton icon={FileSpreadsheet} onClick={handleExportExcel} disabled={comparedProducts.length === 0}>
              Export Excel
            </SecondaryButton>
            <PrimaryButton icon={Download} onClick={handleExportPDF} disabled={comparedProducts.length === 0}>
              Export PDF
            </PrimaryButton>
          </>
        }
      />

      {/* Preset & Selection Bar */}
      <SectionCard>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#526A84] dark:text-[#8FA4BC]">Quick Presets:</span>
            <button
              type="button"
              onClick={() => setCompareProducts(['prd-001', 'prd-002', 'prd-003'])}
              className="rounded border border-[#DCE4EC] px-2.5 py-1 font-medium hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563]"
            >
              Top 3 Supplied HS Codes
            </button>
            <button
              type="button"
              onClick={() => setCompareProducts(['prd-004', 'prd-005', 'prd-001'])}
              className="rounded border border-[#DCE4EC] px-2.5 py-1 font-medium hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563]"
            >
              Auto Vehicles & Parts
            </button>
            <button
              type="button"
              onClick={() => setCompareProducts(['prd-007', 'prd-008', 'prd-009', 'prd-010'])}
              className="rounded border border-[#DCE4EC] px-2.5 py-1 font-medium hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563]"
            >
              Industrial Inputs (Starch/CaCO3/Carbon)
            </button>
            {comparedProducts.length > 0 && (
              <button
                type="button"
                onClick={clearCompareProducts}
                className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 font-medium text-[#DC2626] hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950"
              >
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={addSelectId}
              onChange={(e) => setAddSelectId(e.target.value)}
              className="max-w-[260px] rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
            >
              {state.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.hsCode} · {p.name}
                </option>
              ))}
            </select>
            <PrimaryButton
              icon={Plus}
              disabled={comparedProducts.length >= 4 || compareProductIds.includes(addSelectId)}
              onClick={() => toggleCompareProduct(addSelectId)}
            >
              Add Slot
            </PrimaryButton>
          </div>
        </div>
      </SectionCard>

      {comparedProducts.length === 0 ? (
        <SectionCard>
          <div className="py-10 text-center text-sm text-[#526A84] dark:text-[#8FA4BC]">
            Select at least one product above (or pick a quick preset) to start comparing side-by-side.
          </div>
        </SectionCard>
      ) : (
        <>
          {/* Selected Slots Header */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {comparedProducts.map((p, idx) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-lg border border-[#DCE4EC] bg-white p-4 dark:border-[#21344D] dark:bg-[#101C2E]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className="inline-block h-2.5 w-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                    />
                    <span className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                      {p.hsCode}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCompareProduct(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="rounded p-0.5 text-[#526A84] dark:text-[#8FA4BC] hover:text-[#DC2626]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2 font-semibold text-xs text-[#102A43] line-clamp-2 dark:text-[#E8EEF5]">
                  {p.name}
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => openProductDrilldown(p.id)}
                    className="inline-flex items-center gap-1 font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
                  >
                    <Eye className="h-3 w-3" /> Quick Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/products/${p.id}`)}
                    className="text-[#526A84] dark:text-[#8FA4BC] hover:text-[#102A43] dark:hover:text-[#D1DBE6]"
                  >
                    360° Profile
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Comparison Charts */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <SectionCard
              className="lg:col-span-7"
              title="Multi-Product Historical Trend (2020–2026)"
              actions={
                <div className="flex items-center gap-1 rounded border border-[#DCE4EC] bg-[#F4F6F9] p-0.5 dark:border-[#2E4563] dark:bg-[#16253B]">
                  {([
                    { id: 'valueNGN', label: 'Imports (₦B)' },
                    { id: 'domesticValueNGN', label: 'Domestic (₦B)' },
                    { id: 'quantityKG', label: 'Qty (MT)' },
                    { id: 'frequency', label: 'Events' },
                  ] as const).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTrendMetric(m.id)}
                      className={`inline-flex h-7 items-center rounded px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                        trendMetric === m.id
                          ? 'bg-white text-[#006747] shadow-surface dark:bg-[#101C2E] dark:text-[#70BF9C]'
                          : 'text-[#526A84] hover:text-[#102A43] dark:text-[#8FA4BC] dark:hover:text-[#D1DBE6]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={multiTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                    <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#526A84' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#526A84' }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {comparedProducts.map((p, idx) => (
                      <Line
                        key={p.id}
                        type="monotone"
                        dataKey={p.hsCode}
                        name={`${p.hsCode} (${p.name.slice(0, 14)})`}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        strokeWidth={2.2}
                        dot={{ r: 3 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>

            <SectionCard
              className="lg:col-span-5"
              title="Normalized Profile Radar"
              subtitle="Percentile ranks (V/F/Q) & substitution progress (%)"
            >
              <div className="h-[290px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#CBD5E1" />
                    <PolarAngleAxis dataKey="dimension" tick={{ fontSize: 11, fill: '#374F6B' }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    {comparedProducts.map((p, idx) => (
                      <Radar
                        key={p.id}
                        name={p.hsCode}
                        dataKey={p.hsCode}
                        stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        fill={SERIES_COLORS[idx % SERIES_COLORS.length]}
                        fillOpacity={0.14}
                      />
                    ))}
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>

          {/* Side-by-Side Matrix Table */}
          <SectionCard
            title="Comparative Indicator Matrix"
            subtitle="Leading numeric values in each row are highlighted in green"
            noPadding
          >
            <div className="table-scroll">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                  <tr>
                    <th className="min-w-[200px] px-4 py-3 font-semibold text-[#374F6B] dark:text-[#B9C8D9]">
                      Metric / Dimension
                    </th>
                    {comparedProducts.map((p, idx) => (
                      <th key={p.id} className="min-w-[165px] px-4 py-3 font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-2 w-2 rounded-xs shrink-0"
                            style={{ backgroundColor: SERIES_COLORS[idx % SERIES_COLORS.length] }}
                          />
                          <span className="truncate">{p.name.slice(0, 26)}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                  {metricRows.map((row) => (
                    <tr key={row.label} className="hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60">
                      <td className="px-4 py-2.5 font-medium text-[#526A84] dark:text-[#8FA4BC]">
                        {row.label}
                      </td>
                      {row.values.map((v, i) => (
                        <td
                          key={i}
                          className={`px-4 py-2.5 ${v.mono ? 'font-mono tabular-nums' : ''} ${
                            v.highlight
                              ? 'bg-[#ECFDF5] font-semibold text-[#006747] dark:bg-[#00271C]/35 dark:text-[#A6D9C2]'
                              : 'text-[#102A43] dark:text-[#E8EEF5]'
                          }`}
                        >
                          {row.label === 'Strategic Quadrant' ? <StatusText status={v.text} /> : v.text}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </>
      )}
    </div>
  );
}
