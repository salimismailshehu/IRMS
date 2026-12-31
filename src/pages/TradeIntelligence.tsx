import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { RotateCcw, SlidersHorizontal, ArrowRightLeft, Eye, GitCompareArrows } from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  LineChart,
  ScatterChart,
  Scatter,
  ZAxis,
  ReferenceLine,
  Cell,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  buildParetoSeries,
  computeIPIScores,
  computeTradeConcentrationMetrics,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNGN,
  formatNumber,
  formatPct,
  type IPIScoreResult,
  type QuadrantClass,
} from '../services/calculations';
import { exportReportToPDF, exportRowsToCSV, exportRowsToExcel } from '../services/exportService';
import type { ImportProduct, ImportTransaction } from '../types/nisms';
import {
  DataTable,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusText,
} from '../components/ui/Primitives';

const QUADRANT_COLORS: Record<QuadrantClass, string> = {
  'Strategic Hotspot': '#DC2626',
  'Bulk / High Value': '#102A43',
  'High-Freq MRO': '#D4A017',
  Watchlist: '#526A84',
};

export type TradeViewMode =
  | 'overview'
  | 'records'
  | 'frequency'
  | 'value'
  | 'quantity'
  | 'trends'
  | 'ipi'
  | 'dependency';

export function TradeIntelligencePage({ mode }: { mode: TradeViewMode }) {
  const {
    state,
    sectors,
    updateIPIWeights,
    resetIPIWeights,
    addOpportunity,
    openProductDrilldown,
    compareProductIds,
    toggleCompareProduct,
    notify,
  } = useNISMS();
  const navigate = useNavigate();

  const [recordScope, setRecordScope] = useState<'aggregate' | 'transactions'>('aggregate');
  const [provenanceFilter, setProvenanceFilter] = useState<string>('ALL');
  const [quadrantFilter, setQuadrantFilter] = useState<string>('ALL');
  const [ipiSectorFilter, setIpiSectorFilter] = useState<string>('ALL');
  const [ipiCategoryFilter, setIpiCategoryFilter] = useState<string>('ALL');
  const [draftWeights, setDraftWeights] = useState(state.ipiWeights);
  const [compareIds, setCompareIds] = useState<string[]>(['prd-001', 'prd-002']);

  const totalWeight = draftWeights.value + draftWeights.frequency + draftWeights.quantity;
  const weightValid = Math.abs(totalWeight - 100) < 0.01;

  const totalNGN = useMemo(() => state.products.reduce((s, p) => s + p.valueNGN, 0), [state.products]);
  const totalUSD = useMemo(() => state.products.reduce((s, p) => s + p.valueUSD, 0), [state.products]);
  const totalQty = useMemo(() => state.products.reduce((s, p) => s + p.quantityKG, 0), [state.products]);
  const totalFreq = useMemo(() => state.products.reduce((s, p) => s + p.frequency, 0), [state.products]);

  const concentration = useMemo(
    () => computeTradeConcentrationMetrics(state.products),
    [state.products],
  );

  const snapshotMap = useMemo(
    () => new Map(concentration.snapshots.map((s) => [s.productId, s])),
    [concentration.snapshots],
  );

  const scatterData = useMemo(
    () =>
      concentration.snapshots.map((s) => ({
        productId: s.productId,
        hsCode: s.hsCode,
        name: s.name,
        frequency: s.frequency,
        valueB: Number((s.valueNGN / 1e9).toFixed(2)),
        qtyMT: Math.max(10, Math.round(s.quantityKG / 1000)),
        quadrant: s.quadrant,
        yoy: s.yoy2025vs2024Pct,
      })),
    [concentration.snapshots],
  );

  const quadrantCounts = useMemo(() => {
    const counts: Record<QuadrantClass, number> = {
      'Strategic Hotspot': 0,
      'Bulk / High Value': 0,
      'High-Freq MRO': 0,
      Watchlist: 0,
    };
    concentration.snapshots.forEach((s) => {
      counts[s.quadrant] += 1;
    });
    return counts;
  }, [concentration.snapshots]);

  const originConcentration = useMemo(
    () =>
      concentration.countryBreakdown.slice(0, 10).map((c) => ({
        country: c.country,
        valueB: Number((c.valueNGN / 1e9).toFixed(1)),
      })),
    [concentration.countryBreakdown],
  );

  const monthlySeriesAll = useMemo(() => {
    const map = new Map<string, { label: string; valueB: number; domB: number; qtyMT: number; freq: number }>();
    state.products.forEach((p) => {
      p.monthlySeries.forEach((pt) => {
        if (pt.year < 2023) return;
        const key = `${pt.year}-${String(pt.month).padStart(2, '0')}`;
        const cur = map.get(key) || { label: key, valueB: 0, domB: 0, qtyMT: 0, freq: 0 };
        cur.valueB += pt.valueNGN / 1e9;
        cur.domB += pt.domesticProductionValueNGN / 1e9;
        cur.qtyMT += pt.quantityKG / 1000;
        cur.freq += pt.frequency;
        map.set(key, cur);
      });
    });
    return Array.from(map.values()).map((r) => ({
      ...r,
      valueB: Number(r.valueB.toFixed(1)),
      domB: Number(r.domB.toFixed(1)),
      qtyMT: Math.round(r.qtyMT),
    }));
  }, [state.products]);

  const ipiScopeProducts = useMemo(() => {
    return state.products.filter((p) => {
      if (ipiSectorFilter !== 'ALL' && p.sectorId !== ipiSectorFilter) return false;
      if (ipiCategoryFilter !== 'ALL' && p.category !== ipiCategoryFilter) return false;
      return true;
    });
  }, [state.products, ipiSectorFilter, ipiCategoryFilter]);

  const ipiResults = useMemo(
    () => computeIPIScores(ipiScopeProducts, weightValid ? draftWeights : state.ipiWeights),
    [ipiScopeProducts, draftWeights, state.ipiWeights, weightValid],
  );

  const categories = useMemo(
    () => Array.from(new Set(state.products.map((p) => p.category))).sort(),
    [state.products],
  );

  const aggregateColumns = useMemo<ColumnDef<ImportProduct, unknown>[]>(
    () => [
      {
        accessorKey: 'hsCode',
        header: 'HS Code',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.id}`)}
            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            {row.original.hsCode}
          </button>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Product Name',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.id}`)}
            className="max-w-[230px] truncate text-left font-medium text-[#102A43] hover:text-[#006747] dark:text-[#E8EEF5]"
            title={row.original.hsDescription}
          >
            {row.original.name}
          </button>
        ),
      },
      { accessorKey: 'category', header: 'Category' },
      {
        accessorKey: 'valueNGN',
        header: 'Import Value (NGN)',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="font-mono" title={formatNGN(row.original.valueNGN)}>
            {formatCompactNGN(row.original.valueNGN)}
          </span>
        ),
      },
      {
        accessorKey: 'valueUSD',
        header: 'Value (USD)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatCompactUSD(row.original.valueUSD)}</span>,
      },
      {
        accessorKey: 'quantityKG',
        header: 'Quantity (KG)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.quantityKG)}</span>,
      },
      {
        accessorKey: 'frequency',
        header: 'Frequency',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.frequency)}</span>,
      },
      {
        id: 'unitVal',
        header: 'Avg Unit (₦/KG)',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="font-mono">
            {formatNumber(row.original.valueNGN / Math.max(1, row.original.quantityKG), 0)}
          </span>
        ),
      },
      {
        id: 'yoy25',
        header: 'YoY (25/24)',
        meta: { align: 'right' },
        cell: ({ row }) => {
          const yoy = snapshotMap.get(row.original.id)?.yoy2025vs2024Pct ?? 0;
          return (
            <span
              className={`font-mono font-medium ${
                yoy > 0
                  ? 'text-[#DC2626] dark:text-rose-400'
                  : yoy < 0
                  ? 'text-[#006747] dark:text-[#70BF9C]'
                  : 'text-[#526A84] dark:text-[#8FA4BC]'
              }`}
            >
              {yoy > 0 ? '+' : ''}
              {yoy.toFixed(1)}%
            </span>
          );
        },
      },
      {
        id: 'quadrant',
        header: 'Quadrant',
        cell: ({ row }) => {
          const q = snapshotMap.get(row.original.id)?.quadrant ?? 'Watchlist';
          return <StatusText status={q} />;
        },
      },
      {
        accessorKey: 'provenance',
        header: 'Source',
        cell: ({ row }) => (
          <span
            className={`text-xs font-medium ${
              row.original.provenance === 'Supplied Historical Record'
                ? 'text-[#006747] font-semibold dark:text-[#70BF9C]'
                : 'text-[#526A84] dark:text-[#8FA4BC]'
            }`}
          >
            {row.original.provenance === 'Supplied Historical Record' ? 'Supplied' : 'Simulated'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Inspect / Compare',
        cell: ({ row }) => {
          const id = row.original.id;
          const isCompared = compareProductIds.includes(id);
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openProductDrilldown(id)}
                title="Open quick drill-down drawer"
                className="rounded border border-[#DCE4EC] p-1 text-[#102A43] hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563] dark:text-[#D1DBE6] dark:hover:border-emerald-500"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleCompareProduct(id)}
                title={isCompared ? 'Remove from comparison' : 'Add to side-by-side comparison'}
                className={`rounded border p-1 ${
                  isCompared
                    ? 'border-[#006747] bg-[#006747] text-white'
                    : 'border-[#DCE4EC] text-[#526A84] hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563] dark:text-[#B9C8D9]'
                }`}
              >
                <GitCompareArrows className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        },
      },
    ],
    [navigate, snapshotMap, compareProductIds, openProductDrilldown, toggleCompareProduct],
  );

  const transactionColumns = useMemo<ColumnDef<ImportTransaction, unknown>[]>(
    () => [
      { accessorKey: 'reference', header: 'Declaration Ref', cell: ({ row }) => <span className="font-mono">{row.original.reference}</span> },
      {
        accessorKey: 'hsCode',
        header: 'HS Code',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.productId}`)}
            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            {row.original.hsCode}
          </button>
        ),
      },
      { accessorKey: 'productName', header: 'Product' },
      { accessorKey: 'countryOfOrigin', header: 'Origin' },
      { accessorKey: 'customsOffice', header: 'Customs Office' },
      {
        id: 'period',
        header: 'Period',
        cell: ({ row }) => (
          <span className="font-mono">{`${row.original.year}-${String(row.original.month).padStart(2, '0')}`}</span>
        ),
      },
      {
        accessorKey: 'quantityKG',
        header: 'Qty (KG)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.quantityKG)}</span>,
      },
      {
        accessorKey: 'valueNGN',
        header: 'Value (NGN)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatCompactNGN(row.original.valueNGN)}</span>,
      },
      {
        accessorKey: 'verificationStatus',
        header: 'Status',
        cell: ({ row }) => <StatusText status={row.original.verificationStatus} />,
      },
    ],
    [navigate],
  );

  const ipiColumns = useMemo<ColumnDef<IPIScoreResult, unknown>[]>(
    () => [
      { accessorKey: 'rank', header: '#', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono font-semibold">{row.original.rank}</span> },
      {
        accessorKey: 'hsCode',
        header: 'HS Code',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.productId}`)}
            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            {row.original.hsCode}
          </button>
        ),
      },
      { accessorKey: 'productName', header: 'Product Name' },
      { accessorKey: 'category', header: 'Category' },
      {
        accessorKey: 'valueScore',
        header: 'Value (V)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{row.original.valueScore.toFixed(1)}</span>,
      },
      {
        accessorKey: 'frequencyScore',
        header: 'Freq (F)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{row.original.frequencyScore.toFixed(1)}</span>,
      },
      {
        accessorKey: 'quantityScore',
        header: 'Qty (Q)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{row.original.quantityScore.toFixed(1)}</span>,
      },
      {
        accessorKey: 'totalScore',
        header: 'IPI Score',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="font-mono font-bold text-[#102A43] dark:text-[#E8EEF5]">
            {row.original.totalScore.toFixed(2)}
          </span>
        ),
      },
      {
        id: 'quadrant',
        header: 'Quadrant',
        cell: ({ row }) => {
          const q = snapshotMap.get(row.original.productId)?.quadrant ?? 'Watchlist';
          return <StatusText status={q} />;
        },
      },
      {
        accessorKey: 'priorityCategory',
        header: 'Priority',
        cell: ({ row }) => <StatusText status={row.original.priorityCategory} />,
      },
      {
        id: 'action',
        header: 'Actions',
        cell: ({ row }) => {
          const id = row.original.productId;
          const isCompared = compareProductIds.includes(id);
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openProductDrilldown(id)}
                title="Open drill-down drawer"
                className="rounded border border-[#DCE4EC] p-1 text-[#102A43] hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563] dark:text-[#D1DBE6]"
              >
                <Eye className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => toggleCompareProduct(id)}
                title={isCompared ? 'Remove from comparison' : 'Add to comparison'}
                className={`rounded border p-1 ${
                  isCompared
                    ? 'border-[#006747] bg-[#006747] text-white'
                    : 'border-[#DCE4EC] text-[#526A84] hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563] dark:text-[#B9C8D9]'
                }`}
              >
                <GitCompareArrows className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const prod = state.products.find((p) => p.id === id);
                  if (!prod) return;
                  const existing = state.opportunities.find((o) => o.productId === prod.id);
                  if (existing) {
                    navigate(`/substitution/ispi?opp=${existing.id}`);
                    return;
                  }
                  const eligibleRel = (state.relationships ?? []).find(
                    (r) =>
                      r.productId === prod.id &&
                      (r.compatibilityStatus === 'Verified Compatible' ||
                        r.compatibilityStatus === 'Conditionally Compatible'),
                  );
                  if (!eligibleRel) {
                    navigate(`/substitution/review?productId=${prod.id}`);
                    return;
                  }
                  const rm = eligibleRel.rawMaterialId
                    ? state.rawMaterials.find((r) => r.id === eligibleRel.rawMaterialId)
                    : undefined;
                  const baseCriteria = state.opportunities[0]?.criteria ?? [];
                  const outstanding = [
                    ...(eligibleRel.requiredProcessingStages
                      .filter((s) => s.isValueChainGap)
                      .map((s) => `Address missing stage: ${s.stageName}`)),
                    ...eligibleRel.technicalLimitations,
                  ];
                  addOpportunity({
                    productId: prod.id,
                    hsCode: prod.hsCode,
                    productName: prod.name,
                    sectorId: prod.sectorId,
                    subsectorId: prod.subsectorId,
                    rawMaterialId: rm?.id ?? eligibleRel.rawMaterialId ?? '',
                    rawMaterialName: rm?.name ?? eligibleRel.rawMaterialName,
                    relationshipId: eligibleRel.id,
                    substitutionType: eligibleRel.substitutionType,
                    compatibilityStatus: eligibleRel.compatibilityStatus,
                    eligibleForScoring: true,
                    allowFinalApproval: false,
                    dataCompletenessPct: eligibleRel.evidenceQuality === 'High' ? 80 : 45,
                    outstandingRequirements: outstanding,
                    attributableValueSharePct: eligibleRel.attributableValueSharePct || undefined,
                    title: `Local Substitution Assessment: ${prod.name} via ${rm?.name ?? eligibleRel.proposedLocalProduct}`,
                    summary: `Initiated from IPI screening (Rank #${row.original.rank}, score ${row.original.totalScore.toFixed(1)}). Economic impact withheld until component value share and evidence are verified.`,
                    criteria: baseCriteria.map((c) => ({
                      ...c,
                      score: 50,
                      notes: 'Initial baseline pending technical review and evidence upload.',
                    })),
                    estimatedCapexUSD: 0,
                    estimatedAnnualFxSavingsUSD: null,
                    importedInputDeductionUSD: undefined,
                    netAnnualFxSavingsUSD: null,
                    estimatedJobsCreated: 0,
                    paybackYears: null,
                    strengths: ['High import priority signal from IPI ranking'],
                    weaknesses: ['Full technical feasibility review and component impact verification pending'],
                    recommendedInterventions: outstanding.length
                      ? outstanding
                      : ['Complete 10-criterion ISPI field verification'],
                    approvalStatus: 'Blocked (Missing Evidence)',
                    officer: state.currentRole,
                    lastUpdated: new Date().toISOString().slice(0, 10),
                    provenance: 'Demonstration Estimate',
                  });
                  navigate('/substitution/opportunities');
                }}
                className="ml-1 text-xs font-semibold text-[#006747] hover:underline whitespace-nowrap dark:text-[#70BF9C]"
              >
                Assess ISPI
              </button>
            </div>
          );
        },
      },
    ],
    [
      navigate,
      state.products,
      state.opportunities,
      state.rawMaterials,
      state.currentRole,
      addOpportunity,
      snapshotMap,
      compareProductIds,
      openProductDrilldown,
      toggleCompareProduct,
    ],
  );

  // ============== Render Mode: IPI ==============
  if (mode === 'ipi') {
    const compared = ipiResults.filter((r) => compareIds.includes(r.productId));
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Trade Intelligence · Priority Screening (Separate from ISPI)"
          title="Import Priority Index (IPI)"
          description="Percentile-ranked screening index identifying high-significance imports based on expenditure (V), transaction frequency (F), and net weight (Q)."
          actions={
            <SecondaryButton
              icon={RotateCcw}
              onClick={() => {
                setDraftWeights({ value: 45, frequency: 35, quantity: 20 });
                resetIPIWeights();
              }}
            >
              Reset Default Weights (45/35/20)
            </SecondaryButton>
          }
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SectionCard
            className="lg:col-span-5"
            title="Configurable Weighting Model"
            subtitle="IPI = (wV × V) + (wF × F) + (wQ × Q) · Weights must equal 100%"
            actions={<SlidersHorizontal className="h-4 w-4 text-[#006747]" />}
          >
            <div className="space-y-4">
              {([
                { key: 'value', label: 'Import Value (V)' },
                { key: 'frequency', label: 'Import Frequency (F)' },
                { key: 'quantity', label: 'Import Quantity (Q)' },
              ] as const).map((item) => (
                <div key={item.key}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#102A43] dark:text-[#D1DBE6]">{item.label}</span>
                    <span className="font-mono font-semibold text-[#006747] tabular-nums dark:text-[#70BF9C]">
                      {draftWeights[item.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={draftWeights[item.key]}
                    onChange={(e) =>
                      setDraftWeights((prev) => ({ ...prev, [item.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-[#006747]"
                  />
                </div>
              ))}

              <div className="flex items-center justify-between border-t border-[#DCE4EC] pt-3 text-xs dark:border-[#21344D]">
                <span>
                  Total Weight:{' '}
                  <strong className={`font-mono ${weightValid ? 'text-[#006747]' : 'text-[#DC2626]'}`}>
                    {totalWeight}%
                  </strong>
                  {!weightValid && ' (Must total 100%)'}
                </span>
                <PrimaryButton
                  disabled={!weightValid}
                  onClick={() => updateIPIWeights(draftWeights)}
                >
                  Save Weights
                </PrimaryButton>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            className="lg:col-span-7"
            title="Priority Band Distribution & Product Comparison"
            subtitle="Assess within comparable product categories to avoid weight-based distortion"
            actions={
              <div className="flex items-center gap-2">
                <select
                  value={ipiSectorFilter}
                  onChange={(e) => setIpiSectorFilter(e.target.value)}
                  className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2 py-1 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
                >
                  <option value="ALL">All Sectors</option>
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <select
                  value={ipiCategoryFilter}
                  onChange={(e) => setIpiCategoryFilter(e.target.value)}
                  className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2 py-1 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            }
          >
            <div className="mb-4 grid grid-cols-5 gap-2 text-center text-xs">
              {(['Critical', 'High', 'Moderate', 'Low', 'Very Low'] as const).map((band) => {
                const count = ipiResults.filter((r) => r.priorityCategory === band).length;
                return (
                  <div key={band} className="rounded border border-[#DCE4EC] bg-[#F4F6F9] p-2 dark:border-[#21344D] dark:bg-[#16253B]/50">
                    <div className="font-mono text-lg font-semibold tabular-nums">{count}</div>
                    <StatusText status={band} />
                  </div>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#526A84] dark:text-[#8FA4BC]">
                <span>Quick Compare (top 2 vs selected)</span>
                <div className="flex items-center gap-2">
                  <select
                    value={compareIds[0]}
                    onChange={(e) => setCompareIds([e.target.value, compareIds[1]])}
                    className="max-w-[150px] rounded border border-[#DCE4EC] bg-white px-2 py-1 text-[11px] dark:border-[#2E4563] dark:bg-[#16253B]"
                  >
                    {ipiScopeProducts.slice(0, 40).map((p) => (
                      <option key={p.id} value={p.id}>{p.hsCode} · {p.name.slice(0, 18)}</option>
                    ))}
                  </select>
                  <ArrowRightLeft className="h-3 w-3" />
                  <select
                    value={compareIds[1]}
                    onChange={(e) => setCompareIds([compareIds[0], e.target.value])}
                    className="max-w-[150px] rounded border border-[#DCE4EC] bg-white px-2 py-1 text-[11px] dark:border-[#2E4563] dark:bg-[#16253B]"
                  >
                    {ipiScopeProducts.slice(0, 40).map((p) => (
                      <option key={p.id} value={p.id}>{p.hsCode} · {p.name.slice(0, 18)}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {compared.map((c) => (
                  <div key={c.productId} className="rounded border border-[#DCE4EC] px-3 py-2 text-xs dark:border-[#21344D]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{c.productName}</span>
                      <span className="font-mono font-bold text-[#006747] dark:text-[#70BF9C]">{c.totalScore.toFixed(1)}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#526A84] dark:text-[#8FA4BC] tabular-nums">
                      V: {c.valueScore.toFixed(0)} · F: {c.frequencyScore.toFixed(0)} · Q: {c.quantityScore.toFixed(0)} · Rank #{c.rank}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </SectionCard>
        </div>

        <DataTable
          data={ipiResults}
          columns={ipiColumns}
          searchPlaceholder="Search HS code or product…"
          onExportExcel={() => { exportRowsToExcel(ipiResults as unknown as Record<string, unknown>[], 'IRMS_IPI_Rankings.xlsx'); notify('IPI rankings exported to Excel'); }}
          onExportCSV={() => { exportRowsToCSV(ipiResults as unknown as Record<string, unknown>[], 'IRMS_IPI_Rankings.csv'); notify('IPI rankings exported to CSV'); }}
          onExportPDF={() => {
            exportReportToPDF({
              title: 'Import Priority Index (IPI) Rankings',
              subtitle: `Weights: Value ${draftWeights.value}% / Frequency ${draftWeights.frequency}% / Quantity ${draftWeights.quantity}%`,
              fileName: 'IRMS_IPI_Rankings.pdf',
              columns: ['Rank', 'HS Code', 'Product', 'Value Score', 'Freq Score', 'Qty Score', 'IPI Total', 'Category'],
              rows: ipiResults.slice(0, 40).map((r) => [r.rank, r.hsCode, r.productName, r.valueScore, r.frequencyScore, r.quantityScore, r.totalScore, r.priorityCategory]),
            });
            notify('IPI PDF report exported');
          }}
        />
      </div>
    );
  }

  // ============== Render Mode: Records ==============
  if (mode === 'records') {
    const filteredAgg = state.products.filter((p) => {
      if (provenanceFilter !== 'ALL' && p.provenance !== provenanceFilter) return false;
      if (quadrantFilter !== 'ALL' && snapshotMap.get(p.id)?.quadrant !== quadrantFilter) return false;
      return true;
    });
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Trade Intelligence · Aggregate & Transaction Explorer"
          title="Import Records"
          description="Explore both aggregated 2023–2025 HS product records and individual customs declarations separately to prevent double counting."
          actions={
            <>
              <SecondaryButton icon={GitCompareArrows} onClick={() => navigate('/trade/compare')}>
                Compare ({compareProductIds.length})
              </SecondaryButton>
              <PrimaryButton onClick={() => navigate('/data/upload')}>
                Upload Import Batch
              </PrimaryButton>
            </>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#DCE4EC] bg-[#F4F6F9] px-4 py-2.5 text-xs dark:border-[#21344D] dark:bg-[#101C2E]">
          <div className="flex items-center gap-1 rounded border border-[#DCE4EC] bg-white p-0.5 dark:border-[#2E4563] dark:bg-[#16253B]">
            <button
              type="button"
              onClick={() => setRecordScope('aggregate')}
              className={`rounded px-3 py-1 font-semibold ${
                recordScope === 'aggregate'
                  ? 'bg-[#006747] text-white'
                  : 'text-[#526A84] hover:text-[#102A43] dark:text-[#B9C8D9]'
              }`}
            >
              Aggregated Products ({state.products.length})
            </button>
            <button
              type="button"
              onClick={() => setRecordScope('transactions')}
              className={`rounded px-3 py-1 font-semibold ${
                recordScope === 'transactions'
                  ? 'bg-[#006747] text-white'
                  : 'text-[#526A84] hover:text-[#102A43] dark:text-[#B9C8D9]'
              }`}
            >
              Sample Transactions ({state.transactions.length})
            </button>
          </div>
          <span className="text-[#526A84] dark:text-[#8FA4BC]">
            Anti-double-counting rule active: aggregate totals and transaction declarations are never summed together.
          </span>
        </div>

        {recordScope === 'aggregate' ? (
          <DataTable
            data={filteredAgg}
            columns={aggregateColumns}
            searchPlaceholder="Search HS code, description, category…"
            toolbarExtra={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={provenanceFilter}
                  onChange={(e) => setProvenanceFilter(e.target.value)}
                  className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
                >
                  <option value="ALL">All Provenance</option>
                  <option value="Supplied Historical Record">Supplied Historical Only (6)</option>
                  <option value="Simulated Historical Record">Simulated Catalog</option>
                </select>
                <select
                  value={quadrantFilter}
                  onChange={(e) => setQuadrantFilter(e.target.value)}
                  className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
                >
                  <option value="ALL">All Quadrants</option>
                  <option value="Strategic Hotspot">Strategic Hotspot ({quadrantCounts['Strategic Hotspot']})</option>
                  <option value="Bulk / High Value">Bulk / High Value ({quadrantCounts['Bulk / High Value']})</option>
                  <option value="High-Freq MRO">High-Freq MRO ({quadrantCounts['High-Freq MRO']})</option>
                  <option value="Watchlist">Watchlist ({quadrantCounts.Watchlist})</option>
                </select>
              </div>
            }
            onExportExcel={() => {
              exportRowsToExcel(
                filteredAgg.map((p) => ({
                  HS_Code: p.hsCode,
                  Product: p.name,
                  Description: p.hsDescription,
                  Category: p.category,
                  Value_NGN: p.valueNGN,
                  Value_USD: p.valueUSD,
                  Quantity_KG: p.quantityKG,
                  Frequency: p.frequency,
                  Provenance: p.provenance,
                })),
                'IRMS_Import_Records.xlsx',
              );
              notify('Exported to Excel');
            }}
            onExportCSV={() => {
              exportRowsToCSV(
                filteredAgg.map((p) => ({
                  HS_Code: p.hsCode,
                  Product: p.name,
                  Value_NGN: p.valueNGN,
                  Quantity_KG: p.quantityKG,
                  Frequency: p.frequency,
                })),
                'IRMS_Import_Records.csv',
              );
              notify('Exported to CSV');
            }}
            onExportPDF={() => {
              exportReportToPDF({
                title: 'Nigeria Import Records (Aggregated Baseline)',
                subtitle: `${filteredAgg.length} HS 10-digit product records`,
                fileName: 'IRMS_Import_Records.pdf',
                columns: ['HS Code', 'Product', 'Category', 'Value (NGN)', 'Qty (KG)', 'Frequency', 'Source'],
                rows: filteredAgg.slice(0, 45).map((p) => [
                  p.hsCode, p.name, p.category, formatCompactNGN(p.valueNGN), formatNumber(p.quantityKG), formatNumber(p.frequency), p.provenance === 'Supplied Historical Record' ? 'Supplied' : 'Simulated',
                ]),
              });
              notify('Exported PDF report');
            }}
          />
        ) : (
          <DataTable
            data={state.transactions}
            columns={transactionColumns}
            searchPlaceholder="Search declaration ref, HS code, port…"
            onExportExcel={() => {
              exportRowsToExcel(state.transactions as unknown as Record<string, unknown>[], 'IRMS_Sample_Transactions.xlsx');
              notify('Transactions exported to Excel');
            }}
          />
        )}
      </div>
    );
  }

  // ============== Render Mode: Frequency / Value / Quantity Pareto Analytics ==============
  if (mode === 'frequency' || mode === 'value' || mode === 'quantity') {
    const metricKey =
      mode === 'frequency' ? 'frequency' : mode === 'value' ? 'valueNGN' : 'quantityKG';
    const pareto = buildParetoSeries(state.products, metricKey, 15);
    const labelMap = {
      frequency: { title: 'Import Frequency Analysis', unit: 'Clearance Events', fmt: (v: number) => formatNumber(v) },
      value: { title: 'Import Value Analysis', unit: 'NGN Expenditure', fmt: (v: number) => formatCompactNGN(v) },
      quantity: { title: 'Import Quantity Analysis', unit: 'Net Weight (KG)', fmt: (v: number) => formatCompactQty(v) },
    }[mode];

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Trade Intelligence · Pareto & Concentration Ranking"
          title={labelMap.title}
          description={`Ranking of top imported HS products by ${labelMap.unit.toLowerCase()} with cumulative Pareto share curve.`}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Combined Portfolio Total" value={mode === 'value' ? formatCompactNGN(totalNGN) : mode === 'quantity' ? formatCompactQty(totalQty) : formatNumber(totalFreq)} />
          <StatCard label="Top 15 Concentration Share" value={formatPct(pareto[pareto.length - 1]?.cumulativePct ?? 0)} subtext="Pareto cumulative" />
          <StatCard label="Highest Single Record" value={labelMap.fmt(pareto[0]?.value ?? 0)} subtext={pareto[0]?.hsCode} />
        </div>

        {(mode === 'frequency' || mode === 'value') && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(['Strategic Hotspot', 'Bulk / High Value', 'High-Freq MRO', 'Watchlist'] as QuadrantClass[]).map((q) => (
              <StatCard
                key={q}
                label={q}
                value={String(quadrantCounts[q])}
                subtext={
                  q === 'Strategic Hotspot'
                    ? 'High value & high frequency'
                    : q === 'Bulk / High Value'
                    ? 'Capital / bulk shipments'
                    : q === 'High-Freq MRO'
                    ? 'Recurring spare parts / inputs'
                    : 'Below 72nd percentile'
                }
              />
            ))}
          </div>
        )}

        <SectionCard title={`Top 15 Products — Pareto Chart (${labelMap.unit})`} subtitle="Bars show absolute magnitude; gold line tracks cumulative percentage share">
          <div className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={pareto} margin={{ top: 10, right: 20, left: 10, bottom: 52 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="hsCode" angle={-35} textAnchor="end" height={60} tick={{ fontSize: 11, fill: '#526A84' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#526A84' }} tickFormatter={(v) => labelMap.fmt(Number(v))} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 11, fill: '#D4A017' }} tickFormatter={(v) => `${v}%`} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar yAxisId="left" dataKey="value" name={labelMap.unit} fill="#006747" radius={[3, 3, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cumulativePct" name="Cumulative Share (%)" stroke="#D4A017" strokeWidth={2.2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        {(mode === 'frequency' || mode === 'value') && (
          <SectionCard
            title="Value vs Frequency Strategic Quadrant Matrix"
            subtitle={`Thresholds at 72nd percentile (₦${(concentration.valueThreshold / 1e9).toFixed(1)}B · ${formatNumber(concentration.freqThreshold)} events) · Click any dot to open drill-down drawer`}
          >
            <div className="h-[340px]">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 14, right: 20, bottom: 14, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                  <XAxis
                    type="number"
                    dataKey="frequency"
                    name="Frequency"
                    tick={{ fontSize: 11, fill: '#526A84' }}
                    label={{ value: 'Clearance Events', position: 'insideBottom', offset: -6, fontSize: 11, fill: '#526A84' }}
                  />
                  <YAxis
                    type="number"
                    dataKey="valueB"
                    name="Value (₦B)"
                    tick={{ fontSize: 11, fill: '#526A84' }}
                    tickFormatter={(v) => `₦${v}B`}
                  />
                  <ZAxis type="number" dataKey="qtyMT" range={[36, 260]} name="Qty (MT)" />
                  <ReferenceLine x={concentration.freqThreshold} stroke="#526A84" strokeDasharray="4 4" />
                  <ReferenceLine y={Number((concentration.valueThreshold / 1e9).toFixed(2))} stroke="#526A84" strokeDasharray="4 4" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    formatter={(val: unknown, name: unknown) => {
                      const label = String(name);
                      if (label.includes('Value')) return [`₦${val}B`, label];
                      return [formatNumber(Number(val)), label];
                    }}
                    labelFormatter={(_, payload) => {
                      const d = payload?.[0]?.payload as { hsCode?: string; name?: string; quadrant?: string } | undefined;
                      return d ? `HS ${d.hsCode} · ${d.name} (${d.quadrant})` : '';
                    }}
                  />
                  <Scatter
                    data={scatterData}
                    onClick={(point: unknown) => {
                      const p = point as { productId?: string; payload?: { productId?: string } };
                      const id = p?.productId || p?.payload?.productId;
                      if (id) openProductDrilldown(id);
                    }}
                    className="cursor-pointer"
                  >
                    {scatterData.map((entry) => (
                      <Cell key={entry.productId} fill={QUADRANT_COLORS[entry.quadrant]} fillOpacity={0.82} />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        )}

        <SectionCard title="Top Ranked Breakdown" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Rank</th>
                  <th className="px-4 py-2.5 font-semibold">HS Code</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 text-right font-semibold">{labelMap.unit}</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Share %</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Cumulative %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {pareto.map((row, idx) => (
                  <tr key={row.hsCode} className="hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60">
                    <td className="px-4 py-2 font-mono">{idx + 1}</td>
                    <td className="px-4 py-2 font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                      <button
                        type="button"
                        onClick={() => {
                          const prod = state.products.find((p) => p.hsCode === row.hsCode);
                          if (prod) openProductDrilldown(prod.id);
                        }}
                        className="hover:underline"
                      >
                        {row.hsCode}
                      </button>
                    </td>
                    <td className="px-4 py-2">{row.fullName}</td>
                    <td className="px-4 py-2 text-right font-mono">{labelMap.fmt(row.value)}</td>
                    <td className="px-4 py-2 text-right font-mono">{row.sharePct.toFixed(2)}%</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">{row.cumulativePct.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  // ============== Render Mode: Trends ==============
  if (mode === 'trends') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Trade Intelligence · Time-Series Analytics"
          title="Import Trends"
          description="Monthly import expenditure versus domestic output value across 2023–2026, reconciled to supplied aggregate totals."
        />
        <SectionCard title="Monthly Import Expenditure vs Domestic Substitute Value (₦ Billions)" subtitle="2023–2026 time series across all 150 monitored HS lines">
          <div className="h-[360px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlySeriesAll}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526A84' }} interval={3} />
                <YAxis tick={{ fontSize: 11, fill: '#526A84' }} tickFormatter={(v) => `₦${v}B`} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="valueB" name="Imports (₦B)" stroke="#102A43" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="domB" name="Domestic Output (₦B)" stroke="#006747" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>
    );
  }

  // ============== Render Mode: Dependency ==============
  if (mode === 'dependency') {
    const depRows = sectors.map((s) => {
      const prods = state.products.filter((p) => p.sectorId === s.id);
      const demand = prods.reduce((a, p) => a + p.domesticDemandKG, 0) || 1;
      const supply = prods.reduce((a, p) => a + p.domesticSupplyKG, 0);
      const dep = ((demand - supply) / demand) * 100;
      return {
        sector: s.name,
        code: s.code,
        importSpend: prods.reduce((a, p) => a + p.valueNGN, 0),
        domesticSupplyMT: Math.round(supply / 1000),
        gapMT: Math.round((demand - supply) / 1000),
        dependencyPct: Number(dep.toFixed(1)),
      };
    });

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Trade Intelligence · Vulnerability Matrix"
          title="Import Dependency Analysis"
          description="Concentration by origin country (HHI) and sector-level share of domestic demand satisfied through imports."
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            label="Country Origin HHI"
            value={formatNumber(concentration.hhiCountry)}
            subtext={
              concentration.hhiCountry >= 2500
                ? 'Highly concentrated origin risk'
                : concentration.hhiCountry >= 1500
                ? 'Moderate origin concentration'
                : 'Diversified sourcing base'
            }
          />
          <StatCard
            label="Top Origin Share"
            value={formatPct(concentration.countryBreakdown[0]?.sharePct ?? 0)}
            subtext={concentration.countryBreakdown[0]?.country ?? '—'}
          />
          <StatCard
            label="Active Origin Markets"
            value={String(concentration.countryBreakdown.length)}
            subtext="Countries supplying top 150 HS lines"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <SectionCard title="Top 10 Countries of Origin (₦B)">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={originConcentration} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#526A84' }} />
                  <YAxis type="category" dataKey="country" width={95} tick={{ fontSize: 11, fill: '#223A54' }} />
                  <Tooltip formatter={(v: unknown) => [`₦${v}B`, 'Estimated Share']} />
                  <Bar dataKey="valueB" fill="#102A43" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
          <SectionCard title="Sectoral Import Dependency (%)">
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={depRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#526A84' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#526A84' }} />
                  <Tooltip />
                  <Bar dataKey="dependencyPct" name="Dependency %" fill="#DC2626" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </SectionCard>
        </div>

        <SectionCard title="Country Concentration & Origin Breakdown" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Origin Country</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Estimated Spend</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Share %</th>
                  <th className="px-4 py-2.5 text-right font-semibold">HS Lines</th>
                  <th className="px-4 py-2.5 font-semibold">Top Supplied Product</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {concentration.countryBreakdown.slice(0, 12).map((c) => (
                  <tr key={c.country} className="hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60">
                    <td className="px-4 py-2 font-medium">{c.country}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatCompactNGN(c.valueNGN)}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">{formatPct(c.sharePct)}</td>
                    <td className="px-4 py-2 text-right font-mono">{c.products}</td>
                    <td className="max-w-[240px] truncate px-4 py-2 text-[#526A84] dark:text-[#8FA4BC]" title={c.topProduct}>
                      {c.topProduct}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard title="Sectoral Supply Gap & Dependency Summary" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Sector</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Import Spend</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Local Supply (MT)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Supply Gap (MT)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Import Dependency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {depRows.map((d) => (
                  <tr key={d.code}>
                    <td className="px-4 py-2.5 font-medium">{d.sector}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatCompactNGN(d.importSpend)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(d.domesticSupplyMT)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(d.gapMT)}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#DC2626] dark:text-rose-400">
                      {formatPct(d.dependencyPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  // ============== Default: Overview ==============
  return (
    <div className="space-y-6">
      <PageHeader
        meta="Trade Intelligence · National Import Overview"
        title="Import Overview"
        description="Aggregate intelligence, HHI concentration, and strategic Value vs Frequency screening across Nigeria's top 150 monitored HS lines (2023–2025 baseline)."
        actions={
          <>
            <SecondaryButton icon={GitCompareArrows} onClick={() => navigate('/trade/compare')}>
              Compare ({compareProductIds.length})
            </SecondaryButton>
            <SecondaryButton onClick={() => navigate('/trade/ipi')}>Open IPI Engine</SecondaryButton>
            <PrimaryButton onClick={() => navigate('/trade/records')}>Browse All Records</PrimaryButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Import Expenditure" value={formatCompactNGN(totalNGN)} subtext={formatCompactUSD(totalUSD)} />
        <StatCard label="Total Import Weight" value={formatCompactQty(totalQty)} subtext="2023–2025 baseline" />
        <StatCard label="Total Clearance Frequency" value={formatNumber(totalFreq)} subtext="Recorded events" />
        <StatCard label="Avg. Value per Event" value={formatCompactNGN(totalNGN / Math.max(1, totalFreq))} subtext="Portfolio mean" />
      </div>

      {/* Concentration & Momentum KPIs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Product HHI Index"
          value={formatNumber(concentration.hhiProduct)}
          subtext={concentration.concentrationLabel}
        />
        <StatCard
          label="Top 10 Product Share"
          value={formatPct(concentration.top10SharePct)}
          subtext={`Top 5: ${concentration.top5SharePct}% · Top 20: ${concentration.top20SharePct}%`}
        />
        <StatCard
          label="Portfolio YoY (2025 vs 2024)"
          value={`${concentration.portfolioYoYPct > 0 ? '+' : ''}${concentration.portfolioYoYPct.toFixed(1)}%`}
          subtext="Annual NGN spend momentum"
        />
        <StatCard
          label="Country Origin HHI"
          value={formatNumber(concentration.hhiCountry)}
          subtext={`${concentration.countryBreakdown.length} origin markets`}
        />
      </div>

      {/* Strategic Quadrant Matrix */}
      <SectionCard
        title="Value vs Frequency Strategic Quadrant Matrix"
        subtitle={`72nd-percentile thresholds (₦${(concentration.valueThreshold / 1e9).toFixed(1)}B · ${formatNumber(concentration.freqThreshold)} events) · Click any dot to open the product drill-down drawer`}
        actions={
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium">
            {(['Strategic Hotspot', 'Bulk / High Value', 'High-Freq MRO', 'Watchlist'] as QuadrantClass[]).map((q) => (
              <span key={q} className="inline-flex items-center gap-1.5 text-[#374F6B] dark:text-[#B9C8D9]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: QUADRANT_COLORS[q] }} />
                {q} ({quadrantCounts[q]})
              </span>
            ))}
          </div>
        }
      >
        <div className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 14, right: 24, bottom: 18, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
              <XAxis
                type="number"
                dataKey="frequency"
                name="Frequency"
                tick={{ fontSize: 11, fill: '#526A84' }}
                label={{ value: 'Clearance Frequency (events)', position: 'insideBottom', offset: -8, fontSize: 11, fill: '#526A84' }}
              />
              <YAxis
                type="number"
                dataKey="valueB"
                name="Value (₦B)"
                tick={{ fontSize: 11, fill: '#526A84' }}
                tickFormatter={(v) => `₦${v}B`}
              />
              <ZAxis type="number" dataKey="qtyMT" range={[36, 280]} name="Qty (MT)" />
              <ReferenceLine x={concentration.freqThreshold} stroke="#526A84" strokeDasharray="4 4" />
              <ReferenceLine y={Number((concentration.valueThreshold / 1e9).toFixed(2))} stroke="#526A84" strokeDasharray="4 4" />
              <Tooltip
                cursor={{ strokeDasharray: '3 3' }}
                formatter={(val: unknown, name: unknown) => {
                  const label = String(name);
                  if (label.includes('Value')) return [`₦${val}B`, label];
                  return [formatNumber(Number(val)), label];
                }}
                labelFormatter={(_, payload) => {
                  const d = payload?.[0]?.payload as { hsCode?: string; name?: string; quadrant?: string; yoy?: number } | undefined;
                  return d ? `HS ${d.hsCode} · ${d.name} · ${d.quadrant} (${(d.yoy ?? 0) > 0 ? '+' : ''}${d.yoy}% YoY)` : '';
                }}
              />
              <Scatter
                data={scatterData}
                onClick={(point: unknown) => {
                  const p = point as { productId?: string; payload?: { productId?: string } };
                  const id = p?.productId || p?.payload?.productId;
                  if (id) openProductDrilldown(id);
                }}
                className="cursor-pointer"
              >
                {scatterData.map((entry) => (
                  <Cell key={entry.productId} fill={QUADRANT_COLORS[entry.quadrant]} fillOpacity={0.82} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard className="lg:col-span-7" title="6 Supplied Reference Historical Records (Verbatim Totals)" subtitle="Reconciled exactly in monthly/annual breakdowns">
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-3 py-2 font-semibold">HS Code</th>
                  <th className="px-3 py-2 font-semibold">Description</th>
                  <th className="px-3 py-2 text-right font-semibold">Value (NGN)</th>
                  <th className="px-3 py-2 text-right font-semibold">Qty (KG)</th>
                  <th className="px-3 py-2 text-right font-semibold">Frequency</th>
                  <th className="px-3 py-2 text-right font-semibold">Quick</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {state.products
                  .filter((p) => p.provenance === 'Supplied Historical Record')
                  .map((p) => {
                    const isCmp = compareProductIds.includes(p.id);
                    return (
                      <tr key={p.id} className="hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60">
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => navigate(`/products/${p.id}`)}
                            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
                          >
                            {p.hsCode}
                          </button>
                        </td>
                        <td className="max-w-[190px] truncate px-3 py-2" title={p.hsDescription}>{p.hsDescription}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNGN(p.valueNGN, 2)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNumber(p.quantityKG)}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNumber(p.frequency)}</td>
                        <td className="px-3 py-2 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openProductDrilldown(p.id)}
                              title="Inspect in drawer"
                              className="rounded border border-[#DCE4EC] p-1 hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563]"
                            >
                              <Eye className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCompareProduct(p.id)}
                              title={isCmp ? 'Remove from comparison' : 'Add to comparison'}
                              className={`rounded border p-1 ${
                                isCmp
                                  ? 'border-[#006747] bg-[#006747] text-white'
                                  : 'border-[#DCE4EC] text-[#526A84] dark:text-[#8FA4BC] hover:border-[#006747] dark:border-[#2E4563]'
                              }`}
                            >
                              <GitCompareArrows className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <SectionCard className="lg:col-span-5" title="Top Origin Countries (₦ Billions)">
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={originConcentration.slice(0, 7)} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#526A84' }} />
                <YAxis type="category" dataKey="country" width={88} tick={{ fontSize: 11, fill: '#223A54' }} />
                <Tooltip formatter={(v: unknown) => [`₦${v}B`, 'Share']} />
                <Bar dataKey="valueB" fill="#006747" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
