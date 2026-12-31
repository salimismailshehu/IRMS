import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  Briefcase,
  CheckCircle2,
  DollarSign,
  Download,
  Factory,
  FileText,
  Filter,
  FolderKanban,
  Layers,
  Package,
  Repeat,
  RotateCcw,
  Scale,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import {
  computeOpportunityISPI,
  computeProductPeriodTotals,
  filterProducts,
  formatCompactNGN,
  formatCompactQty,
  formatCompactUSD,
  formatNumber,
  formatPct,
  formatScoreOrNA,
} from '../services/calculations';
import { exportReportToPDF } from '../services/exportService';
import { PageHeader, PrimaryButton, SecondaryButton, SectionCard, StatCard, StatusText } from '../components/ui/Primitives';
import { NigeriaMap } from '../components/NigeriaMap';
import { NIGERIA_STATES } from '../data/nigeriaStates';

const CHART_COLORS = ['#006747', '#102A43', '#D4A017', '#38A377', '#374F6B', '#70BF9C', '#996E0B'];
const STATUS_COLORS: Record<string, string> = {
  Completed: '#006747',
  Ongoing: '#223A54',
  Delayed: '#D4A017',
  Pending: '#778DA4',
  Suspended: '#B91C1C',
};

export function ExecutiveDashboard() {
  const { state, sectors, updateFilters, resetFilters, notify } = useNISMS();
  const navigate = useNavigate();
  const filters = state.globalFilters;
  const [topMetric, setTopMetric] = useState<'valueNGN' | 'quantityKG' | 'frequency'>('valueNGN');

  const filteredProducts = useMemo(
    () => filterProducts(state.products, filters),
    [state.products, filters],
  );

  const periodTotals = useMemo(() => {
    let valNGN = 0;
    let valUSD = 0;
    let qtyKG = 0;
    let freq = 0;
    let domValNGN = 0;
    let domQty = 0;
    for (const p of filteredProducts) {
      const t = computeProductPeriodTotals(p, filters);
      valNGN += t.valueNGN;
      valUSD += t.valueUSD;
      qtyKG += t.quantityKG;
      freq += t.frequency;
      domValNGN += t.domesticValueNGN;
      domQty += t.domesticQtyKG;
    }
    return { valNGN, valUSD, qtyKG, freq, domValNGN, domQty };
  }, [filteredProducts, filters]);

  const filteredProgrammes = useMemo(() => {
    return state.programmes.filter((prg) => {
      if (filters.sectorId !== 'ALL' && prg.sectorId !== filters.sectorId) return false;
      if (filters.programmeStatus !== 'ALL' && prg.status !== filters.programmeStatus) return false;
      return true;
    });
  }, [state.programmes, filters]);

  const filteredManufacturers = useMemo(() => {
    return state.manufacturers.filter((m) => {
      if (filters.sectorId !== 'ALL' && m.sectorId !== filters.sectorId) return false;
      if (filters.stateCode !== 'ALL' && m.stateCode !== filters.stateCode) return false;
      return true;
    });
  }, [state.manufacturers, filters]);

  const filteredProjects = useMemo(() => {
    return state.projects.filter((p) => {
      if (filters.sectorId !== 'ALL' && p.sectorId !== filters.sectorId) return false;
      if (filters.stateCode !== 'ALL' && p.stateCode !== filters.stateCode) return false;
      if (filters.programmeStatus !== 'ALL' && p.status !== filters.programmeStatus) return false;
      return true;
    });
  }, [state.projects, filters]);

  const totalEstFx = filteredProgrammes.reduce((s, p) => s + p.estimatedFxSavingsUSD, 0);
  const totalVerFx = filteredProgrammes.reduce((s, p) => s + p.verifiedFxSavingsUSD, 0);
  const avgSubRate = filteredProgrammes.length
    ? filteredProgrammes.reduce((s, p) => s + p.actualSubstitutionPct, 0) / filteredProgrammes.length
    : 0;

  // Chart 1: Import Value vs Domestic Production Trend (2020-2026)
  const annualTrendData = useMemo(() => {
    const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
    return years.map((yr) => {
      let impB = 0;
      let domB = 0;
      for (const p of filteredProducts) {
        for (const pt of p.monthlySeries) {
          if (pt.year === yr) {
            impB += pt.valueNGN / 1e9;
            domB += pt.domesticProductionValueNGN / 1e9;
          }
        }
      }
      return {
        year: String(yr),
        importsNGNB: Number(impB.toFixed(1)),
        domesticNGNB: Number(domB.toFixed(1)),
      };
    });
  }, [filteredProducts]);

  // Chart 2: Target vs Actual Substitution Performance (2023-2030)
  const targetVsActualData = useMemo(() => {
    const years = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030];
    return years.map((yr, i) => {
      const target = 12 + i * 6.2;
      const actual = yr <= 2026 ? 11.4 + i * 5.6 + (yr === 2026 ? 0.5 : 0) : null;
      return {
        year: String(yr),
        targetPct: Number(target.toFixed(1)),
        actualPct: actual !== null ? Number(actual.toFixed(1)) : null,
      };
    });
  }, []);

  // Chart 3: Top 10 Imported Products
  const top10Products = useMemo(() => {
    return filteredProducts
      .map((p) => {
        const totals = computeProductPeriodTotals(p, filters);
        return {
          id: p.id,
          hsCode: p.hsCode,
          label: p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name,
          fullName: p.name,
          valueNGN: totals.valueNGN,
          quantityKG: totals.quantityKG,
          frequency: totals.frequency,
        };
      })
      .sort((a, b) => b[topMetric] - a[topMetric])
      .slice(0, 10);
  }, [filteredProducts, filters, topMetric]);

  // Chart 4: Sectoral Import Distribution
  const sectorDistribution = useMemo(() => {
    return sectors
      .map((s) => {
        const sum = filteredProducts
          .filter((p) => p.sectorId === s.id)
          .reduce((acc, p) => acc + computeProductPeriodTotals(p, filters).valueNGN, 0);
        return {
          name: s.name.split(' &')[0].split(',')[0],
          fullName: s.name,
          value: Number((sum / 1e9).toFixed(1)),
        };
      })
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [sectors, filteredProducts, filters]);

  // Chart 5: Top Substitution Opportunities by ISPI (eligible records only)
  const topOpportunities = useMemo(() => {
    return state.opportunities
      .filter((o) => filters.sectorId === 'ALL' || o.sectorId === filters.sectorId)
      .map((o) => ({ opp: o, ispi: computeOpportunityISPI(o, state.ispiWeights) }))
      .filter((x) => x.ispi.eligibleForScoring && x.ispi.totalScore !== null)
      .sort((a, b) => (b.ispi.totalScore ?? -1) - (a.ispi.totalScore ?? -1))
      .slice(0, 6);
  }, [state.opportunities, state.ispiWeights, filters.sectorId]);

  // Chart 7: Import Dependency by Sector
  const dependencyBySector = useMemo(() => {
    return sectors.map((s) => {
      const prods = state.products.filter((p) => p.sectorId === s.id);
      const demand = prods.reduce((acc, p) => acc + p.domesticDemandKG, 0) || 1;
      const supply = prods.reduce((acc, p) => acc + p.domesticSupplyKG, 0);
      const depPct = Math.max(0, Math.min(100, ((demand - supply) / demand) * 100));
      return {
        sector: s.code,
        fullName: s.name,
        importDependencyPct: Number(depPct.toFixed(1)),
        domesticSharePct: Number((100 - depPct).toFixed(1)),
      };
    });
  }, [sectors, state.products]);

  // Chart 8: Programme Implementation Status
  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      Completed: 0,
      Ongoing: 0,
      Delayed: 0,
      Pending: 0,
      Suspended: 0,
    };
    filteredProgrammes.forEach((p) => {
      counts[p.status] = (counts[p.status] || 0) + 1;
    });
    return Object.entries(counts).map(([name, count]) => ({ name, count }));
  }, [filteredProgrammes]);

  // Chart 9: FX Savings Trend (Estimated vs Verified)
  const fxTrendData = useMemo(() => {
    return [2023, 2024, 2025, 2026].map((yr, i) => ({
      year: String(yr),
      estimatedUSDm: Number(((totalEstFx / 1e6) * (0.22 + i * 0.26)).toFixed(1)),
      verifiedUSDm: Number(((totalVerFx / 1e6) * (0.18 + i * 0.27)).toFixed(1)),
    }));
  }, [totalEstFx, totalVerFx]);

  const categories = useMemo(
    () => Array.from(new Set(state.products.map((p) => p.category))).sort(),
    [state.products],
  );

  const selectedSector = sectors.find((s) => s.id === filters.sectorId);

  const handleExportBrief = () => {
    exportReportToPDF({
      title: 'Executive Import Substitution Snapshot',
      subtitle: `RMRDC IRMS · Reporting Filter: ${filters.year === 'ALL' ? '2023–2025 Baseline' : `FY ${filters.year}`} · ${filteredProducts.length} Products Monitored`,
      fileName: 'IRMS_Executive_Dashboard_Brief.pdf',
      summaryItems: [
        { label: 'Total Import Value', value: formatCompactNGN(periodTotals.valNGN) },
        { label: 'Import Frequency', value: formatNumber(periodTotals.freq) },
        { label: 'Est. FX Savings', value: formatCompactUSD(totalEstFx) },
        { label: 'Verified FX Savings', value: formatCompactUSD(totalVerFx) },
      ],
      columns: ['HS Code', 'Product Name', 'Category', 'Value (NGN)', 'Quantity (KG)', 'Frequency'],
      rows: top10Products.map((p) => [
        p.hsCode,
        p.fullName,
        state.products.find((x) => x.id === p.id)?.category ?? '',
        formatCompactNGN(p.valueNGN),
        formatNumber(p.quantityKG),
        formatNumber(p.frequency),
      ]),
    });
    notify('Executive PDF brief downloaded');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Raw Materials Research and Development Council · National Intelligence Overview"
        title="Executive Dashboard"
        description="Centralised view of Nigeria's import expenditure, domestic production capacity, raw material alternatives, and import substitution programme performance."
        actions={
          <>
            <SecondaryButton icon={RotateCcw} onClick={resetFilters}>
              Reset Filters
            </SecondaryButton>
            <SecondaryButton icon={FileText} onClick={() => navigate('/reports/board-pack')}>
              Executive Board Pack
            </SecondaryButton>
            <PrimaryButton icon={Download} onClick={handleExportBrief}>
              Export Executive Brief
            </PrimaryButton>
          </>
        }
      />

      {/* Global Filter Toolbar */}
      <div
        data-tour="dashboard-filters"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 py-3 shadow-surface"
      >
        <Filter className="h-4 w-4 shrink-0 text-[var(--accent-ink)]" />
        <select
          aria-label="Filter year"
          value={filters.year}
          onChange={(e) => updateFilters({ year: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">2023–2025 Combined</option>
          {[2020, 2021, 2022, 2023, 2024, 2025, 2026].map((y) => (
            <option key={y} value={String(y)}>
              FY {y}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter quarter"
          value={filters.quarter}
          onChange={(e) => updateFilters({ quarter: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">All Quarters</option>
          <option value="1">Q1</option>
          <option value="2">Q2</option>
          <option value="3">Q3</option>
          <option value="4">Q4</option>
        </select>

        <select
          aria-label="Filter month"
          value={filters.month}
          onChange={(e) => updateFilters({ month: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">All Months</option>
          {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map(
            (m, i) => (
              <option key={m} value={String(i + 1)}>
                {m}
              </option>
            ),
          )}
        </select>

        <select
          aria-label="Filter sector"
          value={filters.sectorId}
          onChange={(e) => updateFilters({ sectorId: e.target.value, subsectorId: 'ALL' })}
          className="filter-control"
        >
          <option value="ALL">All Sectors</option>
          {sectors.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter subsector"
          value={filters.subsectorId}
          onChange={(e) => updateFilters({ subsectorId: e.target.value })}
          disabled={!selectedSector}
          className="filter-control disabled:opacity-50"
        >
          <option value="ALL">All Subsectors</option>
          {selectedSector?.subsectors.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter category"
          value={filters.category}
          onChange={(e) => updateFilters({ category: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter state"
          value={filters.stateCode}
          onChange={(e) => updateFilters({ stateCode: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">All States (36 + FCT)</option>
          {NIGERIA_STATES.map((st) => (
            <option key={st.code} value={st.code}>
              {st.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter status"
          value={filters.programmeStatus}
          onChange={(e) => updateFilters({ programmeStatus: e.target.value })}
          className="filter-control"
        >
          <option value="ALL">All Statuses</option>
          {['Completed', 'Ongoing', 'Delayed', 'Pending', 'Suspended'].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={filters.hsPrefix}
          onChange={(e) => updateFilters({ hsPrefix: e.target.value })}
          placeholder="HS prefix…"
          aria-label="Filter by HS prefix"
          className="filter-control w-28 font-mono"
        />
      </div>

      {/* 12 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Import Value"
          value={formatCompactNGN(periodTotals.valNGN)}
          delta="+4.2%"
          deltaPositiveGood={false}
          subtext={formatCompactUSD(periodTotals.valUSD)}
          icon={DollarSign}
          tooltip="Combined import expenditure across filtered HS records (includes 6 verbatim supplied 2023–2025 baseline products)."
          sparkline={annualTrendData.map((d) => d.importsNGNB)}
          onClick={() => navigate('/trade/value')}
        />
        <StatCard
          label="Total Import Quantity"
          value={formatCompactQty(periodTotals.qtyKG)}
          delta="-2.1%"
          deltaPositiveGood={false}
          subtext="Metric weight"
          icon={Scale}
          tooltip="Cumulative net import weight converted from kilograms."
          sparkline={[42, 45, 43, 41, 39, 38]}
          onClick={() => navigate('/trade/quantity')}
        />
        <StatCard
          label="Total Products Monitored"
          value={formatNumber(filteredProducts.length)}
          delta={`+${state.products.filter((p) => p.provenance === 'Supplied Historical Record').length} ref`}
          subtext="HS 10-digit items"
          icon={Package}
          tooltip="Active imported product lines monitored under the current filter scope."
          onClick={() => navigate('/products')}
        />
        <StatCard
          label="Total Import Frequency"
          value={formatNumber(periodTotals.freq)}
          delta="+3.6%"
          deltaPositiveGood={false}
          subtext="Clearance events"
          icon={Repeat}
          tooltip="Total recorded import declaration events across the reporting window."
          sparkline={[28, 31, 30, 33, 35, 34]}
          onClick={() => navigate('/trade/frequency')}
        />
        <StatCard
          label="Substitution Opportunities"
          value={formatNumber(state.opportunities.length)}
          delta="+6 new"
          subtext="ISPI scored"
          icon={Target}
          tooltip="Assessed product-to-local-material substitution candidates."
          onClick={() => navigate('/substitution/opportunities')}
        />
        <StatCard
          label="Active Programmes"
          value={formatNumber(filteredProgrammes.filter((p) => p.status === 'Ongoing').length)}
          delta={`${filteredProgrammes.length} total`}
          subtext="Portfolio count"
          icon={Briefcase}
          tooltip="Ongoing national import substitution programmes managed under IRMS."
          onClick={() => navigate('/programmes')}
        />
        <StatCard
          label="Verified Substitution Rate"
          value={formatPct(avgSubRate)}
          delta="+5.8 pts"
          subtext="Avg. across portfolio"
          icon={CheckCircle2}
          tooltip="Mean verified domestic share achieved across filtered programmes (demo data)."
          sparkline={[18, 22, 26, 30, 34, 38]}
          onClick={() => navigate('/monitoring/tracking')}
        />
        <StatCard
          label="Estimated FX Savings"
          value={formatCompactUSD(totalEstFx)}
          delta="+11.4%"
          subtext="Annual target"
          icon={TrendingUp}
          tooltip="Projected annual foreign exchange outflow displaced at target substitution rates."
          onClick={() => navigate('/impact/fx')}
        />
        <StatCard
          label="Verified FX Savings"
          value={formatCompactUSD(totalVerFx)}
          delta="+9.2%"
          subtext="Confirmed demo"
          icon={DollarSign}
          tooltip="Cumulative verified annual FX savings from operational local production."
          sparkline={[12, 18, 25, 33, 41, 48]}
          onClick={() => navigate('/monitoring/verification')}
        />
        <StatCard
          label="Domestic Production Growth"
          value="+14.6%"
          delta="+2.3 pts YoY"
          subtext="2025 vs 2024"
          icon={Activity}
          tooltip="Year-on-year growth in domestic substitute output value across tracked lines."
          sparkline={annualTrendData.map((d) => d.domesticNGNB)}
          onClick={() => navigate('/industrial/domestic')}
        />
        <StatCard
          label="Participating Manufacturers"
          value={formatNumber(filteredManufacturers.length)}
          delta="37 states"
          subtext="Registered plants"
          icon={Factory}
          tooltip="Fictional demonstration manufacturers profiled for capacity and local material sourcing."
          onClick={() => navigate('/industrial/manufacturers')}
        />
        <StatCard
          label="Active Intervention Projects"
          value={formatNumber(filteredProjects.filter((p) => p.status === 'Ongoing').length)}
          delta={`${filteredProjects.filter((p) => p.status === 'Delayed').length} delayed`}
          deltaPositiveGood={false}
          subtext={`${filteredProjects.length} total`}
          icon={FolderKanban}
          tooltip="Ongoing industrial intervention projects across states and sectors."
          onClick={() => navigate('/projects')}
        />
      </div>

      {/* Row 1: Trend Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          className="lg:col-span-7"
          title="Import Value vs Domestic Production Trend"
          subtitle="Annual values in ₦ Billions (2020–2026 simulated series reconciled to 2023–2025 supplied totals)"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={annualTrendData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} tickFormatter={(v) => `₦${v}B`} />
                <Tooltip
                  formatter={(v: unknown) => [`₦${Number(v).toLocaleString()}B`, '']}
                  contentStyle={{ fontSize: 12, borderRadius: 6 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="importsNGNB"
                  name="Imports (₦B)"
                  stroke="#102A43"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="domesticNGNB"
                  name="Domestic Output (₦B)"
                  stroke="#006747"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-5"
          title="Import Substitution Performance"
          subtitle="National Target vs Actual trajectory (%) through 2030"
        >
          <div className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={targetVsActualData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} tickFormatter={(v) => `${v}%`} domain={[0, 70]} />
                <Tooltip formatter={(v: unknown) => [`${v}%`, '']} contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="targetPct"
                  name="Target (%)"
                  stroke="#D4A017"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3 }}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="actualPct"
                  name="Actual (%)"
                  stroke="#148559"
                  strokeWidth={2.4}
                  dot={{ r: 3.5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      {/* Row 2: Top 10 Products & Sectoral Distribution */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          className="lg:col-span-7"
          title="Top 10 Imported Products"
          subtitle="Click any bar to inspect the 360° product profile"
          actions={
            <div className="flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-0.5">
              {([
                { id: 'valueNGN', label: 'Value' },
                { id: 'quantityKG', label: 'Quantity' },
                { id: 'frequency', label: 'Frequency' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setTopMetric(m.id)}
                  className={`inline-flex h-7 items-center rounded px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                    topMetric === m.id
                      ? 'bg-[var(--surface-card)] text-[var(--accent-ink)] shadow-surface'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          }
        >
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={top10Products}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: 'var(--ink-muted)' }}
                  tickFormatter={(v) =>
                    topMetric === 'valueNGN'
                      ? formatCompactNGN(Number(v))
                      : topMetric === 'quantityKG'
                      ? formatCompactQty(Number(v))
                      : formatNumber(Number(v))
                  }
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={155}
                  tick={{ fontSize: 11, fill: 'var(--ink-secondary)' }}
                />
                <Tooltip
                  formatter={(v: unknown) => [
                    topMetric === 'valueNGN'
                      ? formatCompactNGN(Number(v))
                      : topMetric === 'quantityKG'
                      ? `${formatNumber(Number(v))} KG`
                      : `${formatNumber(Number(v))} events`,
                    topMetric === 'valueNGN' ? 'Value' : topMetric === 'quantityKG' ? 'Quantity' : 'Frequency',
                  ]}
                  contentStyle={{ fontSize: 12, borderRadius: 6 }}
                />
                <Bar
                  dataKey={topMetric}
                  fill="#006747"
                  radius={[0, 3, 3, 0]}
                  cursor="pointer"
                  isAnimationActive={false}
                  onClick={(data) => {
                    if (data && data.id) navigate(`/products/${data.id}`);
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-5"
          title="Sectoral Import Distribution"
          subtitle="Share of filtered import expenditure (₦ Billions)"
        >
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={sectorDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={58}
                  outerRadius={92}
                  paddingAngle={2}
                >
                  {sectorDistribution.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: unknown) => [`₦${Number(v).toLocaleString()}B`, 'Imports']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            {sectorDistribution.map((s, idx) => (
              <div key={s.name} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="truncate text-[var(--ink-primary)]">{s.name}</span>
                </span>
                <span className="font-mono text-[var(--ink-muted)] slashed-zero shrink-0">
                  ₦{s.value}B
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Row 3: Nigeria Resource Map */}
      <SectionCard
        title="Nigerian Raw Material Distribution Map"
        subtitle="Interactive state-level intelligence covering all 36 states and FCT Abuja (hover to inspect, click to pin)"
        actions={
          <SecondaryButton icon={Layers} onClick={() => navigate('/raw-materials/map')}>
            Full Map View
          </SecondaryButton>
        }
      >
        <NigeriaMap
          selectedStateCode={filters.stateCode !== 'ALL' ? filters.stateCode : undefined}
          onSelectState={(code) => updateFilters({ stateCode: code })}
        />
      </SectionCard>

      {/* Row 4: Opportunities, Dependency & Programme Status */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          className="lg:col-span-5"
          title="Top Substitution Opportunities"
          subtitle="Ranked by Import Substitution Potential Index (ISPI)"
          actions={
            <button
              type="button"
              onClick={() => navigate('/substitution/opportunities')}
              className="whitespace-nowrap shrink-0 text-xs font-semibold text-[var(--accent-ink)] hover:underline"
            >
              View all
            </button>
          }
        >
          <div className="space-y-3">
            {topOpportunities.map(({ opp, ispi }) => (
              <button
                key={opp.id}
                type="button"
                onClick={() => navigate(`/substitution/ispi?opp=${opp.id}`)}
                className="block w-full text-left group"
              >
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-[var(--ink-primary)] group-hover:text-[var(--accent-ink)]">
                    {opp.productName}
                  </span>
                  <span className="font-mono font-semibold text-[var(--accent-ink)] slashed-zero shrink-0">
                    {formatScoreOrNA(ispi.totalScore)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-medium text-[var(--ink-muted)]">
                  <span className="truncate">via {opp.rawMaterialName}</span>
                  <span className="shrink-0">{ispi.classification}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
                  <div
                    className="h-full rounded-full bg-[#006747] dark:bg-[#38A377]"
                    style={{ width: `${Math.min(100, ispi.totalScore ?? 0)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-4"
          title="Import Dependency by Sector"
          subtitle="Share of domestic demand fulfilled by imports (%)"
        >
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dependencyBySector} margin={{ top: 8, right: 8, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="sector" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} domain={[0, 100]} />
                <Tooltip formatter={(v: unknown) => [`${v}%`, 'Import Dependency']} />
                <Bar dataKey="importDependencyPct" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                  {dependencyBySector.map((entry, idx) => (
                    <Cell
                      key={idx}
                      fill={
                        entry.importDependencyPct >= 82
                          ? '#B91C1C'
                          : entry.importDependencyPct >= 70
                          ? '#D4A017'
                          : '#006747'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-3"
          title="Programme Implementation Status"
          subtitle="Distribution across portfolio"
        >
          <div className="h-[190px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={statusBreakdown} dataKey="count" nameKey="name" innerRadius={42} outerRadius={70} isAnimationActive={false}>
                  {statusBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#526A84'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5 text-xs">
            {statusBreakdown.map((s) => (
              <div key={s.name} className="flex items-center justify-between">
                <StatusText status={s.name} />
                <span className="font-mono font-semibold text-[var(--ink-primary)] slashed-zero">
                  {s.count}
                </span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Row 5: FX Savings Trend & Management Alerts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <SectionCard
          className="lg:col-span-6"
          title="Foreign Exchange Savings Trend"
          subtitle="Estimated vs Verified annual FX savings ($ Millions, demonstration data)"
        >
          <div className="h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fxTrendData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} tickFormatter={(v) => `$${v}M`} />
                <Tooltip formatter={(v: unknown) => [`$${Number(v).toLocaleString()}M`, '']} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="estimatedUSDm" name="Estimated Savings ($M)" fill="#102A43" radius={[3, 3, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="verifiedUSDm" name="Verified Savings ($M)" fill="#006747" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard
          className="lg:col-span-6"
          title="Recent Activities & Management Alerts"
          subtitle="Latest submissions, delays, target achievements, and priority notices"
          actions={
            <button
              type="button"
              onClick={() => navigate('/overview/alerts')}
              className="whitespace-nowrap shrink-0 text-xs font-semibold text-[var(--accent-ink)] hover:underline"
            >
              Open Alerts Centre
            </button>
          }
        >
          <div className="divide-y divide-[var(--border-hairline)]">
            {state.alerts.slice(0, 5).map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => navigate(a.linkTo)}
                className="flex w-full items-start justify-between gap-3 rounded px-2 py-2.5 -mx-2 text-left hover:bg-[var(--surface-subtle)]"
                style={{ width: 'calc(100% + 1rem)' }}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
                    <span className="truncate font-semibold text-[var(--ink-primary)]">
                      {a.title}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 pl-5 text-xs text-[var(--ink-muted)]">
                    {a.message}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0 text-[11px]">
                  <StatusText status={a.severity} />
                  <span className="font-mono font-medium text-[var(--ink-muted)]">{a.date}</span>
                </div>
              </button>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Subtle Provenance Disclaimer Footer */}
      <p className="text-[11px] font-medium text-[var(--ink-muted)]">
        Data Provenance Note: Records for HS 8703332000, 8517620000, 8704212000, 4016930000, 8708990000, and 8504401000 reflect the supplied 2023–2025 combined baseline aggregates preserved verbatim. Additional products, monthly breakdowns, manufacturer profiles, and programme metrics are deterministic synthetic demonstration estimates.
      </p>
    </div>
  );
}
