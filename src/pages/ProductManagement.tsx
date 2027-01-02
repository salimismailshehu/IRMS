import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ChevronDown, ChevronRight, Download, Edit3, Eye, GitCompareArrows, Link2 } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  buildHSHierarchy,
  computeIPIScores,
  computeManufacturerMetrics,
  computeOpportunityISPI,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNGN,
  formatNumber,
  formatScoreOrNA,
} from '../services/calculations';
import { getClassificationMeta } from '../services/compatibility/productClassificationEngine';
import { calculateComponentEconomicImpact } from '../services/economics/substitutionImpactCalculator';
import { LocalAlternativesPanel } from '../components/LocalAlternativesPanel';
import { exportReportToPDF, exportRowsToExcel } from '../services/exportService';
import type { ImportProduct } from '../types/nisms';
import {
  DataTable,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusText,
} from '../components/ui/Primitives';

export function ProductDirectoryPage({
  view = 'directory',
}: {
  view?: 'directory' | 'hs' | 'sectors' | 'categories';
}) {
  const { state, sectors, openProductDrilldown, compareProductIds, toggleCompareProduct } = useNISMS();
  const navigate = useNavigate();
  const [hsDigits, setHsDigits] = useState<2 | 4 | 6 | 8 | 10>(4);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ '8703': true, '8517': true });

  const columns = useMemo<ColumnDef<ImportProduct, unknown>[]>(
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
            className="font-medium text-[#102A43] hover:text-[#006747] text-left dark:text-[#E8EEF5]"
          >
            {row.original.name}
          </button>
        ),
      },
      { accessorKey: 'category', header: 'Category' },
      {
        accessorKey: 'valueNGN',
        header: 'Import Spend',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatCompactNGN(row.original.valueNGN)}</span>,
      },
      {
        accessorKey: 'frequency',
        header: 'Frequency',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.frequency)}</span>,
      },
      {
        accessorKey: 'currentSubstitutionRate',
        header: 'Sub. Rate',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{row.original.currentSubstitutionRate}%</span>,
      },
      {
        accessorKey: 'assessmentStatus',
        header: 'Assessment',
        cell: ({ row }) => <StatusText status={row.original.assessmentStatus} />,
      },
      {
        accessorKey: 'programmeStatus',
        header: 'Programme',
        cell: ({ row }) => <StatusText status={row.original.programmeStatus} />,
      },
      {
        id: 'quick',
        header: 'Inspect / Compare',
        cell: ({ row }) => {
          const id = row.original.id;
          const isCmp = compareProductIds.includes(id);
          return (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => openProductDrilldown(id)}
                title="Open drill-down drawer"
                className="rounded border border-[#DCE4EC] p-1 text-[#102A43] hover:border-[#006747] hover:text-[#006747] dark:border-[#2E4563] dark:text-[#D1DBE6]"
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => toggleCompareProduct(id)}
                title={isCmp ? 'Remove from comparison' : 'Add to side-by-side comparison'}
                className={`rounded border p-1 ${
                  isCmp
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
    [navigate, compareProductIds, openProductDrilldown, toggleCompareProduct],
  );

  if (view === 'hs') {
    const groups = buildHSHierarchy(state.products, hsDigits);
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Products · Customs Grouping"
          title="Product Codes (HS List)"
          description="Browse imported products grouped from broad chapters down to specific 10-digit customs codes."
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {([2, 4, 6, 8, 10] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setHsDigits(d)}
              className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
                hsDigits === d
                  ? 'border-[#006747] bg-[#006747] text-white'
                  : 'border-[#DCE4EC] bg-white text-[#102A43] dark:border-[#2E4563] dark:bg-[#101C2E] dark:text-[#D1DBE6]'
              }`}
            >
              HS {d}-digit
            </button>
          ))}
        </div>

        <SectionCard noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">HS Group</th>
                  <th className="px-4 py-2.5 font-semibold">Representative Description</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Products</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total Value</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Quantity (KG)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Frequency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {groups.map((g) => {
                  const isOpen = !!expanded[g.prefix];
                  return (
                    <React.Fragment key={g.prefix}>
                      <tr
                        onClick={() => setExpanded((p) => ({ ...p, [g.prefix]: !p[g.prefix] }))}
                        className="cursor-pointer bg-[#F4F6F9]/50 font-medium hover:bg-[#E6EBF1] dark:bg-[#16253B]/20 dark:hover:bg-[#16253B]/60"
                      >
                        <td className="px-4 py-2.5 font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                          <span className="inline-flex items-center gap-1.5">
                            {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            {g.prefix}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">{g.sampleDesc}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{g.count}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatCompactNGN(g.valueNGN)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatNumber(g.quantityKG)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatNumber(g.frequency)}</td>
                      </tr>
                      {isOpen &&
                        g.children.map((ch) => (
                          <tr key={ch.id} className="hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/60">
                            <td className="pl-10 pr-4 py-2 font-mono">
                              <button
                                type="button"
                                onClick={() => navigate(`/products/${ch.id}`)}
                                className="text-[#006747] hover:underline dark:text-[#70BF9C]"
                              >
                                {ch.hsCode}
                              </button>
                            </td>
                            <td className="px-4 py-2">{ch.name}</td>
                            <td className="px-4 py-2 text-right font-mono">1</td>
                            <td className="px-4 py-2 text-right font-mono">{formatCompactNGN(ch.valueNGN)}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatNumber(ch.quantityKG)}</td>
                            <td className="px-4 py-2 text-right font-mono">{formatNumber(ch.frequency)}</td>
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'sectors') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Product Management · Industrial Structure"
          title="Sectors and Subsectors"
          description="Configurable industrial sectors mapped to monitored import products, active manufacturers, and substitution programmes."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sectors.map((s) => {
            const prods = state.products.filter((p) => p.sectorId === s.id);
            const spend = prods.reduce((a, p) => a + p.valueNGN, 0);
            return (
              <SectionCard key={s.id} title={`${s.name} (${s.code})`} subtitle={s.description}>
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="text-[#526A84] dark:text-[#8FA4BC]">{prods.length} monitored products</span>
                  <span className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                    {formatCompactNGN(spend)}
                  </span>
                </div>
                <div className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
                  {s.subsectors.map((sub) => {
                    const c = prods.filter((p) => p.subsectorId === sub.id).length;
                    return (
                      <div key={sub.id} className="flex items-center justify-between py-1.5">
                        <span>{sub.name}</span>
                        <span className="font-mono text-[#526A84] dark:text-[#8FA4BC]">{c} products</span>
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === 'categories') {
    const cats = Array.from(new Set(state.products.map((p) => p.category))).sort().map((cat) => {
      const items = state.products.filter((p) => p.category === cat);
      return {
        category: cat,
        count: items.length,
        valueNGN: items.reduce((a, p) => a + p.valueNGN, 0),
        qtyKG: items.reduce((a, p) => a + p.quantityKG, 0),
        freq: items.reduce((a, p) => a + p.frequency, 0),
      };
    });
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Product Management · Category Grouping"
          title="Product Categories"
          description="Summary of import categories enabling like-for-like priority and substitution assessment."
        />
        <SectionCard noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Products</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total Value</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Quantity</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Frequency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {cats.map((c) => (
                  <tr key={c.category}>
                    <td className="px-4 py-2.5 font-medium">{c.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{c.count}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatCompactNGN(c.valueNGN)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatCompactQty(c.qtyKG)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(c.freq)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Product Management · Master Catalog"
        title="Product Directory"
        description="Click any HS Code or product name to open its 360-degree profile, or use the quick icons for the drill-down drawer and side-by-side comparison."
        actions={
          <SecondaryButton icon={GitCompareArrows} onClick={() => navigate('/trade/compare')}>
            Compare ({compareProductIds.length})
          </SecondaryButton>
        }
      />
      <DataTable
        data={state.products}
        columns={columns}
        searchPlaceholder="Search HS code, name, category…"
        onExportExcel={() => exportRowsToExcel(state.products.map((p) => ({ HS: p.hsCode, Name: p.name, Category: p.category, Value_NGN: p.valueNGN, Qty_KG: p.quantityKG, Frequency: p.frequency })), 'IRMS_Product_Directory.xlsx')}
      />
    </div>
  );
}

const PROFILE_TABS = [
  'Overview',
  'Historical Imports',
  'Import Frequency',
  'Local Alternatives',
  'Raw Material Availability',
  'Manufacturers',
  'Domestic Production',
  'Research & Development',
  'Technology & Machinery',
  'Value Chain',
  'Feasibility Assessment',
  'Substitution Targets',
  'Projects & Interventions',
  'Performance Tracking',
  'Economic Impact',
  'Supporting Documents',
  'Activity History',
] as const;

export function ProductProfilePage() {
  const { productId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, sectors, updateProduct, addProductRawMaterialLink, addProductManufacturerLink, notify } = useNISMS();
  const requestedTab = searchParams.get('tab');
  const initialTab = PROFILE_TABS.find((t) => t === requestedTab) ?? 'Overview';
  const [activeTab, setActiveTab] = useState<(typeof PROFILE_TABS)[number]>(initialTab);

  useEffect(() => {
    const matched = PROFILE_TABS.find((t) => t === searchParams.get('tab'));
    if (matched) setActiveTab(matched);
  }, [searchParams, productId]);
  const [showEdit, setShowEdit] = useState(false);
  const [showLinkRm, setShowLinkRm] = useState(false);
  const [showLinkMfr, setShowLinkMfr] = useState(false);
  const [selectedRm, setSelectedRm] = useState(state.rawMaterials[0]?.id ?? '');
  const [selectedMfr, setSelectedMfr] = useState(state.manufacturers[0]?.id ?? '');

  const product = state.products.find((p) => p.id === productId) || state.products[0];
  const sector = sectors.find((s) => s.id === product.sectorId);
  const subsector = sector?.subsectors.find((s) => s.id === product.subsectorId);

  const [editTarget, setEditTarget] = useState(product.targetSubstitutionRate2030);
  const [editNotes, setEditNotes] = useState(product.notes);

  const ipi = useMemo(
    () => computeIPIScores(state.products, state.ipiWeights).find((r) => r.productId === product.id),
    [state.products, state.ipiWeights, product.id],
  );
  const opp = state.opportunities.find((o) => o.productId === product.id);
  const ispi = opp ? computeOpportunityISPI(opp, state.ispiWeights) : null;
  const classMeta = getClassificationMeta(product.classification);
  const productRelCount = state.relationships.filter((r) => r.productId === product.id && r.compatibilityStatus !== 'Incompatible').length;
  const opportunityScoreByRelId = useMemo(() => {
    const map: Record<string, number | null> = {};
    state.opportunities
      .filter((o) => o.productId === product.id)
      .forEach((o) => {
        if (o.relationshipId) {
          map[o.relationshipId] = computeOpportunityISPI(o, state.ispiWeights).totalScore;
        }
      });
    return map;
  }, [state.opportunities, state.ispiWeights, product.id]);
  const linkedRms = state.rawMaterials.filter((r) => product.linkedRawMaterialIds.includes(r.id));
  const linkedMfrs = state.manufacturers.filter((m) => product.linkedManufacturerIds.includes(m.id));
  const linkedRnd = state.researchProjects.filter((r) => product.linkedResearchIds.includes(r.id) || r.linkedProductId === product.id);
  const linkedTech = state.technologies.filter((t) => t.sectorId === product.sectorId).slice(0, 4);
  const linkedMach = state.machinery.filter((m) => m.sectorId === product.sectorId).slice(0, 4);
  const linkedPrgs = state.programmes.filter((p) => p.productIds.includes(product.id));
  const linkedPrjs = state.projects.filter((p) => linkedPrgs.some((pg) => pg.id === p.programmeId));

  const annualSeries = useMemo(() => {
    const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
    return years.map((yr) => {
      const pts = product.monthlySeries.filter((p) => p.year === yr);
      return {
        year: String(yr),
        importsNGNB: Number((pts.reduce((a, x) => a + x.valueNGN, 0) / 1e9).toFixed(2)),
        domesticNGNB: Number((pts.reduce((a, x) => a + x.domesticProductionValueNGN, 0) / 1e9).toFixed(2)),
        frequency: pts.reduce((a, x) => a + x.frequency, 0),
        qtyMT: Math.round(pts.reduce((a, x) => a + x.quantityKG, 0) / 1000),
      };
    });
  }, [product]);

  const handleExportProfile = () => {
    exportReportToPDF({
      title: `Product Intelligence Profile: ${product.name}`,
      subtitle: `HS Code ${product.hsCode} · ${classMeta.code} (${classMeta.label}) · ${sector?.name ?? ''}`,
      fileName: `IRMS_Profile_${product.hsCode}.pdf`,
      summaryItems: [
        { label: 'Import Value', value: formatCompactNGN(product.valueNGN) },
        { label: 'Quantity', value: formatCompactQty(product.quantityKG) },
        { label: 'IPI Score', value: ipi ? `${ipi.totalScore.toFixed(1)} (${ipi.priorityCategory})` : 'N/A' },
        { label: 'ISPI Score', value: ispi && ispi.totalScore !== null ? `${ispi.totalScore.toFixed(1)} (${ispi.classification})` : 'N/A' },
      ],
      columns: ['Year', 'Imports (₦B)', 'Domestic Output (₦B)', 'Qty (MT)', 'Frequency'],
      rows: annualSeries.map((r) => [r.year, r.importsNGNB, r.domesticNGNB, formatNumber(r.qtyMT), formatNumber(r.frequency)]),
    });
    notify(`Exported intelligence report for HS ${product.hsCode}`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        meta={`HS ${product.hsCode} · ${classMeta.code}: ${classMeta.label} · ${sector?.name ?? ''} / ${subsector?.name ?? ''}`}
        title={product.name}
        description={product.hsDescription}
        actions={
          <>
            <SecondaryButton icon={Edit3} onClick={() => setShowEdit(true)}>Edit Product</SecondaryButton>
            <SecondaryButton icon={Link2} onClick={() => navigate('/substitution/review')}>Propose Alternative</SecondaryButton>
            <SecondaryButton icon={Link2} onClick={() => setShowLinkMfr(true)}>Link Manufacturer</SecondaryButton>
            <PrimaryButton icon={Download} onClick={handleExportProfile}>Generate Report</PrimaryButton>
          </>
        }
      />

      {/* KPI Header */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Import Value (23–25)" value={formatCompactNGN(product.valueNGN)} subtext={formatCompactUSD(product.valueUSD)} />
        <StatCard label="Import Quantity" value={formatCompactQty(product.quantityKG)} subtext={`${formatNumber(product.frequency)} events`} />
        <StatCard label="IPI Score" value={ipi ? ipi.totalScore.toFixed(1) : 'N/A'} subtext={ipi?.priorityCategory} />
        <StatCard
          label="ISPI Score"
          value={ispi ? formatScoreOrNA(ispi.totalScore) : 'N/A'}
          subtext={ispi ? ispi.classification : 'Not assessed'}
        />
        <StatCard label="Classification" value={classMeta.code} subtext={classMeta.shortLabel} />
        <StatCard label="Validated Links" value={String(productRelCount)} subtext={product.programmeStatus} />
      </div>

      {/* Horizontal Tab Bar */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#DCE4EC] pb-1 dark:border-[#21344D]">
        {PROFILE_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setActiveTab(t)}
            className={`whitespace-nowrap shrink-0 rounded-t px-3 py-2 text-xs font-medium ${
              activeTab === t
                ? 'border-b-2 border-[#006747] text-[#006747] font-semibold dark:border-emerald-400 dark:text-[#70BF9C]'
                : 'text-[#526A84] hover:text-[#102A43] dark:text-[#8FA4BC] dark:hover:text-[#E8EEF5]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'Overview' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SectionCard className="lg:col-span-7" title="Trade & Provenance Summary">
            <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              {[
                ['HS Code (Exact String)', product.hsCode],
                ['Data Provenance', product.provenance],
                ['Exact Total Value (NGN)', formatNGN(product.valueNGN, 2)],
                ['CIF / FOB Value (USD)', `${formatCompactUSD(product.cifValueUSD)} / ${formatCompactUSD(product.fobValueUSD)}`],
                ['Customs Command', product.customsOffice],
                ['Primary Origin Countries', product.primaryOriginCountries.join(', ')],
                ['Domestic Demand (Annual est.)', formatCompactQty(product.domesticDemandKG)],
                ['Domestic Supply (Annual est.)', formatCompactQty(product.domesticSupplyKG)],
                ['Avg. Import Unit Cost', `${formatNGN(product.importPricePerKG)} / kg`],
                ['Est. Local Unit Cost', `${formatNGN(product.localPricePerKG)} / kg`],
              ].map(([k, v]) => (
                <div key={k} className="border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
                  <dt className="text-[#526A84] dark:text-[#8FA4BC]">{k}</dt>
                  <dd className="mt-0.5 font-medium font-mono text-[#102A43] dark:text-[#E8EEF5]">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-[#526A84] dark:text-[#8FA4BC]">{product.notes}</p>
          </SectionCard>
          <SectionCard className="lg:col-span-5" title="Linked Assets Summary">
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
                <span>Local Raw Material Alternatives</span>
                <span className="font-mono font-semibold">{linkedRms.length}</span>
              </div>
              <div className="flex justify-between border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
                <span>Participating Manufacturers</span>
                <span className="font-mono font-semibold">{linkedMfrs.length}</span>
              </div>
              <div className="flex justify-between border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
                <span>Linked R&D Outputs</span>
                <span className="font-mono font-semibold">{linkedRnd.length}</span>
              </div>
              <div className="flex justify-between border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
                <span>Active Programmes</span>
                <span className="font-mono font-semibold">{linkedPrgs.length}</span>
              </div>
              <div className="pt-2 flex flex-wrap gap-2">
                <PrimaryButton onClick={() => navigate(opp ? `/substitution/ispi?opp=${opp.id}` : '/substitution/opportunities')}>
                  Open ISPI Feasibility
                </PrimaryButton>
                <SecondaryButton onClick={() => navigate('/raw-materials/value-chain')}>
                  Explore Value Chain
                </SecondaryButton>
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      {(activeTab === 'Historical Imports' || activeTab === 'Domestic Production' || activeTab === 'Performance Tracking') && (
        <SectionCard title="Annual Import Expenditure vs Domestic Substitute Output (₦B)" subtitle="2020–2026 series reconciled to 2023–2025 total">
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={annualSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="importsNGNB" name="Imports (₦B)" stroke="#102A43" strokeWidth={2.2} />
                <Line type="monotone" dataKey="domesticNGNB" name="Domestic Output (₦B)" stroke="#006747" strokeWidth={2.2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      )}

      {activeTab === 'Import Frequency' && (
        <SectionCard title="Annual Clearance Event Frequency">
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={annualSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="frequency" name="Clearance Events" fill="#D4A017" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      )}

      {activeTab === 'Local Alternatives' && (
        <SectionCard
          title="Local Alternatives & Technical Compatibility"
          subtitle="Structured by substitution type. Incompatible, indirect, research, and unverified records never receive direct substitution scores."
        >
          <LocalAlternativesPanel
            productId={product.id}
            productName={product.name}
            classification={product.classification}
            relationships={state.relationships}
            localContentItems={state.localContentRecords}
            opportunityScoreByRelId={opportunityScoreByRelId}
          />
        </SectionCard>
      )}

      {activeTab === 'Raw Material Availability' && (
        <SectionCard title="Linked Local Raw Materials" subtitle="Only non-incompatible curated or reviewed relationships appear below">
          <div className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
            {linkedRms.length === 0 ? (
              <p className="py-4 text-[#526A84] dark:text-[#8FA4BC]">No technically validated local raw materials linked to this product yet.</p>
            ) : (
              linkedRms.map((rm) => (
                <div key={rm.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <div className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">{rm.name} ({rm.scientificName})</div>
                    <div className="text-[#526A84] dark:text-[#8FA4BC]">{rm.stateName} · {rm.lga} · Grade: {rm.qualityGrade}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                      {formatNumber(rm.commerciallyAvailableQty)} {rm.unit} available
                    </div>
                    <StatusText status={rm.alternativeVerification} />
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === 'Manufacturers' && (
        <SectionCard title="Capable Domestic Manufacturers">
          <div className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
            {linkedMfrs.length === 0 ? (
              <p className="py-4 text-[#526A84] dark:text-[#8FA4BC]">No manufacturers linked yet. Use "Link Manufacturer" above.</p>
            ) : (
              linkedMfrs.map((m) => {
                const metrics = computeManufacturerMetrics(m);
                return (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <div className="font-semibold">{m.name}</div>
                      <div className="text-[#526A84] dark:text-[#8FA4BC]">{m.stateName} · {m.employment} staff · {m.registrationRef}</div>
                    </div>
                    <div className="text-right font-mono">
                      <div>Util.: {metrics.capacityUtilisationPct}% ({formatNumber(m.actualProductionTonnes)} / {formatNumber(m.installedCapacityTonnes)} MT)</div>
                      <div className="text-[#006747] dark:text-[#70BF9C]">Local Sourcing: {metrics.localMaterialUtilPct}%</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === 'Research & Development' && (
        <SectionCard title="Associated R&D Projects">
          <div className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
            {linkedRnd.length === 0 ? (
              <p className="py-4 text-[#526A84] dark:text-[#8FA4BC]">No direct R&D outputs linked to HS {product.hsCode} yet.</p>
            ) : (
              linkedRnd.map((r) => (
                <div key={r.id} className="py-3">
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold">{r.title}</span>
                    <span className="font-mono font-semibold text-[#006747]">TRL {r.trl}/9</span>
                  </div>
                  <div className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">{r.institution} · PI: {r.principalInvestigator} · {r.commercialisationStatus}</div>
                  <p className="mt-1 text-[#374F6B] dark:text-[#B9C8D9]">{r.findings}</p>
                </div>
              ))
            )}
          </div>
        </SectionCard>
      )}

      {activeTab === 'Technology & Machinery' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SectionCard title="Applicable Technologies">
            <ul className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
              {linkedTech.map((t) => (
                <li key={t.id} className="py-2">
                  <div className="font-semibold">{t.name}</div>
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">{t.origin} · TRL {t.trl} · {formatCompactUSD(t.estimatedCostUSD)}</div>
                </li>
              ))}
            </ul>
          </SectionCard>
          <SectionCard title="Required Machinery">
            <ul className="divide-y divide-[#DCE4EC] text-xs dark:divide-[#21344D]">
              {linkedMach.map((m) => (
                <li key={m.id} className="py-2">
                  <div className="font-semibold">{m.name}</div>
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">{m.capacityRange} · {m.localFabricationAvailable ? `Local fab: ${m.localFabricator}` : 'Imported OEM'}</div>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      )}

      {(activeTab === 'Value Chain' || activeTab === 'Feasibility Assessment' || activeTab === 'Substitution Targets' || activeTab === 'Projects & Interventions' || activeTab === 'Economic Impact' || activeTab === 'Supporting Documents' || activeTab === 'Activity History') && (
        <SectionCard title={activeTab} subtitle={`HS ${product.hsCode} · ${product.name}`}>
          <div className="space-y-3 text-xs">
            {activeTab === 'Value Chain' && (
              <>
                <p className="text-[#526A84] dark:text-[#8FA4BC]">Inspect node-by-node processing stages, domestic capabilities, and missing links in the interactive React Flow Value Chain Explorer.</p>
                <PrimaryButton onClick={() => navigate('/raw-materials/value-chain')}>Launch Value Chain Explorer</PrimaryButton>
              </>
            )}
            {activeTab === 'Feasibility Assessment' && (
              <>
                <p>
                  {ispi && ispi.totalScore !== null
                    ? `Current ISPI Score: ${ispi.totalScore.toFixed(2)} (${ispi.classification}) — ${ispi.completenessPct}% data completeness.`
                    : ispi
                    ? `ISPI Score: N/A (${ispi.recommendation}). Data completeness: ${ispi.completenessPct}%.`
                    : 'No technically eligible ISPI assessment recorded yet.'}
                </p>
                <PrimaryButton onClick={() => navigate(opp ? `/substitution/ispi?opp=${opp.id}` : '/substitution/review')}>
                  {opp ? 'Open ISPI Assessment Engine' : 'Open Technical Compatibility Review'}
                </PrimaryButton>
              </>
            )}
            {activeTab === 'Substitution Targets' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatCard label="Current Domestic Share" value={`${product.currentSubstitutionRate}%`} />
                <StatCard label="2030 Target Share" value={`${product.targetSubstitutionRate2030}%`} />
                <StatCard label="Remaining Gap" value={`${Math.max(0, product.targetSubstitutionRate2030 - product.currentSubstitutionRate)} pts`} />
              </div>
            )}
            {activeTab === 'Projects & Interventions' && (
              linkedPrjs.length === 0 ? (
                <p className="text-[#526A84] dark:text-[#8FA4BC]">No intervention projects currently linked to this HS line.</p>
              ) : (
                <ul className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                  {linkedPrjs.map((pj) => (
                    <li key={pj.id} className="flex justify-between py-2">
                      <span><strong>{pj.code}</strong> · {pj.title}</span>
                      <StatusText status={`${pj.status} (${pj.progressPct}%)`} />
                    </li>
                  ))}
                </ul>
              )
            )}
            {activeTab === 'Economic Impact' && (() => {
              const impact = opp
                ? calculateComponentEconomicImpact({
                    annualProductImportUSD: product.valueUSD / 3,
                    attributableValueSharePct: opp.attributableValueSharePct ?? 100,
                    targetReplacementSharePct: product.targetSubstitutionRate2030,
                    compatibilityStatus: opp.compatibilityStatus ?? 'Insufficient Evidence',
                    substitutionType: opp.substitutionType ?? 'TYPE_8_INSUFFICIENT_EVIDENCE',
                    hasEconomicData: product.valueUSD > 0,
                  })
                : null;
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <StatCard label="Annual Import Outflow" value={formatCompactUSD(product.valueUSD / 3)} />
                    <StatCard
                      label="Gross Attributable Cap"
                      value={impact?.grossAttributableReplacementUSD != null ? formatCompactUSD(impact.grossAttributableReplacementUSD) : 'N/A'}
                      subtext={opp?.attributableValueSharePct ? `${opp.attributableValueSharePct}% share` : 'Unassessed'}
                    />
                    <StatCard
                      label="Imported Input Deduction"
                      value={impact?.importedInputDeductionUSD != null ? `-${formatCompactUSD(impact.importedInputDeductionUSD)}` : 'N/A'}
                      subtext="Residual foreign inputs"
                    />
                    <StatCard
                      label="Net FX Savings / yr"
                      value={impact?.netForeignExchangeSavingsUSD != null ? formatCompactUSD(impact.netForeignExchangeSavingsUSD) : 'N/A'}
                      subtext={impact ? impact.message : 'Insufficient evidence to estimate economic impact.'}
                    />
                  </div>
                  <p className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                    Economic impact estimates strictly cap savings at the attributable component or product share and deduct residual imported input dependencies.
                  </p>
                </div>
              );
            })()}
            {activeTab === 'Supporting Documents' && (
              <ul className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                <li className="py-2 flex justify-between"><span>{`HS_${product.hsCode}_Baseline_Reconciliation.xlsx`}</span><span className="text-[#526A84] dark:text-[#8FA4BC]">Supplied / Demo</span></li>
                <li className="py-2 flex justify-between"><span>{`IRMS_Technical_Brief_${product.hsCode}.pdf`}</span><span className="text-[#526A84] dark:text-[#8FA4BC]">Generated via Export</span></li>
              </ul>
            )}
            {activeTab === 'Activity History' && (() => {
              const matching = state.auditLogs.filter(
                (l) =>
                  l.details.includes(product.hsCode) ||
                  l.details.toLowerCase().includes(product.name.toLowerCase().slice(0, 18)),
              );
              const list = matching.length > 0 ? matching.slice(0, 10) : state.auditLogs.slice(0, 6);
              return (
                <div className="space-y-2">
                  {matching.length === 0 && (
                    <p className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                      No product-specific edits logged yet for HS {product.hsCode}. Showing recent workspace audit entries.
                    </p>
                  )}
                  <ul className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                    {list.map((l) => (
                      <li key={l.id} className="py-2 flex justify-between gap-2">
                        <span><strong>{l.action}</strong> — {l.details}</span>
                        <span className="font-mono text-[#526A84] dark:text-[#8FA4BC] shrink-0">{l.timestamp}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })()}
          </div>
        </SectionCard>
      )}

      {/* Modals */}
      <Modal open={showEdit} onClose={() => setShowEdit(false)} title="Edit Product Profile">
        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-semibold">2030 Target Substitution Rate (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={editTarget}
              onChange={(e) => setEditTarget(Number(e.target.value))}
              className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Analyst Notes</label>
            <textarea
              rows={3}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setShowEdit(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              onClick={() => {
                updateProduct(product.id, { targetSubstitutionRate2030: editTarget, notes: editNotes });
                setShowEdit(false);
              }}
            >
              Save Changes
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      <Modal open={showLinkRm} onClose={() => setShowLinkRm(false)} title="Link Local Raw Material Alternative">
        <div className="space-y-4 text-xs">
          <select
            value={selectedRm}
            onChange={(e) => setSelectedRm(e.target.value)}
            className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
          >
            {state.rawMaterials.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.stateName} · {r.category})</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setShowLinkRm(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              onClick={() => {
                addProductRawMaterialLink(product.id, selectedRm);
                setShowLinkRm(false);
              }}
            >
              Link Alternative
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      <Modal open={showLinkMfr} onClose={() => setShowLinkMfr(false)} title="Link Capable Manufacturer">
        <div className="space-y-4 text-xs">
          <select
            value={selectedMfr}
            onChange={(e) => setSelectedMfr(e.target.value)}
            className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
          >
            {state.manufacturers.map((m) => (
              <option key={m.id} value={m.id}>{m.name} ({m.stateName})</option>
            ))}
          </select>
          <div className="flex justify-end gap-2">
            <SecondaryButton onClick={() => setShowLinkMfr(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              onClick={() => {
                addProductManufacturerLink(product.id, selectedMfr);
                setShowLinkMfr(false);
              }}
            >
              Link Manufacturer
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
