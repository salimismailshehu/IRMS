import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
  formatCompactNGN,
  formatCompactUSD,
  formatNumber,
  runScenarioSimulation,
} from '../services/calculations';
import {
  calculateComponentEconomicImpact,
  detectDoubleCounting,
} from '../services/economics/substitutionImpactCalculator';
import { calculateLocalContentSummary } from '../services/scoring/localContentCalculator';
import { exportReportToPDF, exportRowsToExcel } from '../services/exportService';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
} from '../components/ui/Primitives';

export function EconomicImpactPage({
  view = 'fx',
}: {
  view?: 'fx' | 'value-addition' | 'employment' | 'investment' | 'simulator';
}) {
  const { state, sectors, notify } = useNISMS();
  const navigate = useNavigate();

  const [simSectorId, setSimSectorId] = useState<string>('ALL');
  const [subRatePct, setSubRatePct] = useState(35);
  const [fxRate, setFxRate] = useState(state.exchangeRateNGNPerUSD);
  const [growthPct, setGrowthPct] = useState(4.5);
  const [capexIntensity, setCapexIntensity] = useState(1.4);
  const [jobsPerM, setJobsPerM] = useState(28);
  const [horizon, setHorizon] = useState(5);

  const baselineAnnualUSD = useMemo(() => {
    const prods =
      simSectorId === 'ALL'
        ? state.products
        : state.products.filter((p) => p.sectorId === simSectorId);
    return prods.reduce((s, p) => s + p.valueUSD, 0) / 3;
  }, [state.products, simSectorId]);

  const sim = useMemo(
    () =>
      runScenarioSimulation(baselineAnnualUSD, {
        substitutionRatePct: subRatePct,
        exchangeRateNGNPerUSD: fxRate,
        demandGrowthAnnualPct: growthPct,
        capexPerMillionUSDImport: capexIntensity,
        jobsPerMillionUSD: jobsPerM,
        horizonYears: horizon,
      }),
    [baselineAnnualUSD, subRatePct, fxRate, growthPct, capexIntensity, jobsPerM, horizon],
  );

  const sectorImpact = useMemo(() => {
    return sectors.map((s) => {
      const prgs = state.programmes.filter((p) => p.sectorId === s.id);
      const opps = state.opportunities.filter((o) => o.sectorId === s.id);
      return {
        code: s.code,
        name: s.name,
        estFxM: Number((prgs.reduce((a, p) => a + p.estimatedFxSavingsUSD, 0) / 1e6).toFixed(1)),
        verFxM: Number((prgs.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0) / 1e6).toFixed(1)),
        jobsTarget: prgs.reduce((a, p) => a + p.jobsTarget, 0),
        jobsActual: prgs.reduce((a, p) => a + p.jobsActual, 0),
        capexM: Number((opps.reduce((a, o) => a + o.estimatedCapexUSD, 0) / 1e6).toFixed(1)),
        valueAddB: Number(((prgs.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0) * state.exchangeRateNGNPerUSD * 1.18) / 1e9).toFixed(1)),
      };
    });
  }, [sectors, state.programmes, state.opportunities, state.exchangeRateNGNPerUSD]);

  // Component-level net FX calculation & double-counting audit across eligible opportunities
  const componentFxAudit = useMemo(() => {
    const rows = state.opportunities
      .filter((o) => o.eligibleForScoring)
      .map((o) => {
        const prod = state.products.find((p) => p.id === o.productId);
        const annualImportUSD = (prod?.valueUSD ?? 0) / 3;
        const sharePct = o.attributableValueSharePct ?? 100;
        const targetPct = prod?.targetSubstitutionRate2030 ?? 50;
        const calc = calculateComponentEconomicImpact({
          annualProductImportUSD: annualImportUSD,
          attributableValueSharePct: sharePct,
          targetReplacementSharePct: targetPct,
          compatibilityStatus: o.compatibilityStatus ?? 'Insufficient Evidence',
          substitutionType: o.substitutionType ?? 'TYPE_8_INSUFFICIENT_EVIDENCE',
          hasEconomicData: annualImportUSD > 0 && sharePct > 0,
        });
        return {
          oppId: o.id,
          productId: o.productId,
          hsCode: o.hsCode,
          productName: o.productName,
          componentName: o.rawMaterialName,
          sharePct,
          annualImportUSD,
          grossUSD: calc.grossAttributableReplacementUSD ?? 0,
          deductionUSD: calc.importedInputDeductionUSD ?? 0,
          netUSD: calc.netForeignExchangeSavingsUSD ?? 0,
          eligible: calc.eligible,
          message: calc.message,
        };
      })
      .filter((r) => r.eligible)
      .sort((a, b) => b.netUSD - a.netUSD);

    const doubleCount = detectDoubleCounting(
      rows.map((r) => ({
        productId: r.productId,
        componentName: r.componentName,
        annualSavingsUSD: r.netUSD,
        sourceId: r.oppId,
      })),
    );

    const totalGrossUSD = rows.reduce((a, r) => a + r.grossUSD, 0);
    const totalDeductionUSD = rows.reduce((a, r) => a + r.deductionUSD, 0);
    const totalNetUSD = doubleCount.adjustedTotalUSD;

    return { rows, doubleCount, totalGrossUSD, totalDeductionUSD, totalNetUSD };
  }, [state.opportunities, state.products]);

  const localContentRows = useMemo(() => {
    const productIds = Array.from(new Set(state.localContentRecords.map((r) => r.productId)));
    return productIds.map((pid) => {
      const prod = state.products.find((p) => p.id === pid);
      const summary = calculateLocalContentSummary(pid, state.localContentRecords);
      const importedPct = Math.max(0, Number((100 - summary.localContentRatioPct).toFixed(1)));
      return {
        ...summary,
        hsCode: prod?.hsCode ?? pid,
        name: prod?.name ?? pid,
        shortName: (prod?.name ?? pid).slice(0, 26),
        importedPct,
      };
    });
  }, [state.localContentRecords, state.products]);

  const avgLocalContentPct = useMemo(() => {
    if (!localContentRows.length) return 0;
    return Number(
      (
        localContentRows.reduce((a, r) => a + r.localContentRatioPct, 0) /
        localContentRows.length
      ).toFixed(1),
    );
  }, [localContentRows]);

  const componentAuditSection = (
    <SectionCard
      title="Realistic Currency Savings (No Double Counting)"
      subtitle="Counts savings only on the part actually made in Nigeria, subtracts imported inputs, and flags overlapping claims."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[#DCE4EC] bg-[#F4F6F9] px-3.5 py-2.5 text-xs dark:border-[#21344D] dark:bg-[#16253B]/55">
        <div className="flex items-center gap-2">
          {componentFxAudit.doubleCount.hasDuplicates ? (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
              <span>
                <strong>Double-counting prevented:</strong> {componentFxAudit.doubleCount.duplicateKeys.length} overlapping claim(s) deduplicated (raw {formatCompactUSD(componentFxAudit.doubleCount.rawTotalUSD)} → adjusted {formatCompactUSD(componentFxAudit.doubleCount.adjustedTotalUSD)}).
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
              <span>
                <strong>Zero double-counting detected</strong> across {componentFxAudit.rows.length} eligible opportunities. Net adjusted annual FX potential: <strong className="font-mono">{formatCompactUSD(componentFxAudit.totalNetUSD)}</strong>.
              </span>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-4 font-mono text-[11px]">
          <span>Gross Attr.: {formatCompactUSD(componentFxAudit.totalGrossUSD)}</span>
          <span className="text-[#DC2626] dark:text-rose-400">Imported Deductions: -{formatCompactUSD(componentFxAudit.totalDeductionUSD)}</span>
          <span className="font-semibold text-[#006747] dark:text-[#70BF9C]">Adjusted Net FX: {formatCompactUSD(componentFxAudit.totalNetUSD)}</span>
        </div>
      </div>

      <div className="table-scroll">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
            <tr>
              <th className="px-3 py-2 font-semibold">Imported Product</th>
              <th className="px-3 py-2 font-semibold">Local Alternative</th>
              <th className="px-3 py-2 text-right font-semibold">Attr. Share</th>
              <th className="px-3 py-2 text-right font-semibold">Gross Attr. FX</th>
              <th className="px-3 py-2 text-right font-semibold">Imported Input Deduction</th>
              <th className="px-3 py-2 text-right font-semibold">Net FX Savings / yr</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
            {componentFxAudit.rows.slice(0, 12).map((r) => (
              <tr key={r.oppId} className="hover:bg-[#F4F6F9]/70 dark:hover:bg-[#16253B]/40">
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/products/${r.productId}?tab=Economic+Impact`)}
                    className="text-left font-medium text-[#006747] hover:underline dark:text-[#70BF9C]"
                  >
                    <div>{r.productName}</div>
                    <div className="font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">HS {r.hsCode}</div>
                  </button>
                </td>
                <td className="px-3 py-2">{r.componentName}</td>
                <td className="px-3 py-2 text-right font-mono">{r.sharePct}%</td>
                <td className="px-3 py-2 text-right font-mono">{formatCompactUSD(r.grossUSD)}</td>
                <td className="px-3 py-2 text-right font-mono text-[#DC2626] dark:text-rose-400">-{formatCompactUSD(r.deductionUSD)}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{formatCompactUSD(r.netUSD)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionCard>
  );

  const localContentSection = localContentRows.length > 0 && (
    <SectionCard
      title="How Much of Each Product Is Made in Nigeria"
      subtitle="Breaks down local raw materials, local parts, and assembly versus imported content."
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[260px] lg:col-span-6">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={localContentRows}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
              <YAxis type="category" dataKey="shortName" width={145} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: unknown) => [`${v}%`, '']} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="rawMaterialSourcingSharePct" stackId="lc" name="Raw Material %" fill="#006747" />
              <Bar dataKey="componentProductionSharePct" stackId="lc" name="Component Prod. %" fill="#16A34A" />
              <Bar dataKey="assemblySharePct" stackId="lc" name="Assembly %" fill="#D4A017" />
              <Bar dataKey="importedPct" stackId="lc" name="Imported Dep. %" fill="#526A84" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="table-scroll lg:col-span-6">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
              <tr>
                <th className="px-3 py-2 font-semibold">Finished Product</th>
                <th className="px-3 py-2 text-right font-semibold">DVA / LC %</th>
                <th className="px-3 py-2 text-right font-semibold">Net DVA</th>
                <th className="px-3 py-2 font-semibold">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
              {localContentRows.map((r) => (
                <tr key={r.productId}>
                  <td className="px-3 py-2">
                    <div className="font-medium text-[#102A43] dark:text-[#E8EEF5]">{r.name}</div>
                    <div className="font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">HS {r.hsCode}</div>
                  </td>
                  <td className="px-3 py-2 text-right font-mono font-bold tabular-nums text-[#006747] dark:text-[#70BF9C]">
                    {r.localContentRatioPct}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums">
                    {formatCompactNGN(r.totalDomesticValueAddedNGN)}
                  </td>
                  <td className="px-3 py-2 text-[11px] text-[#374F6B] dark:text-[#B9C8D9]">
                    {r.classificationLabel}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </SectionCard>
  );

  if (view === 'simulator') {
    const resetSim = () => {
      setSimSectorId('ALL');
      setSubRatePct(35);
      setFxRate(state.exchangeRateNGNPerUSD);
      setGrowthPct(4.5);
      setCapexIntensity(1.4);
      setJobsPerM(28);
      setHorizon(5);
    };

    const exportSimPDF = () => {
      exportReportToPDF({
        title: 'Import Substitution Scenario Simulation',
        subtitle: `Scope: ${simSectorId === 'ALL' ? 'All Sectors' : sectors.find((s) => s.id === simSectorId)?.name ?? ''} · Target ${subRatePct}% · ₦${formatNumber(fxRate)}/USD · ${horizon} yr horizon`,
        fileName: 'IRMS_Scenario_Simulation.pdf',
        summaryItems: [
          { label: 'Cumulative FX Saved', value: formatCompactUSD(sim.cumulativeFxSavedUSD) },
          { label: 'Domestic Value Added', value: formatCompactNGN(sim.cumulativeDomesticValueNGN) },
          { label: 'Required CAPEX', value: formatCompactUSD(sim.requiredCapexUSD) },
          { label: 'Peak Jobs Created', value: formatNumber(sim.peakJobs) },
        ],
        columns: ['Year', 'Remaining Imports ($M)', 'Annual FX Saved ($M)', 'Jobs Created'],
        rows: sim.yearly.map((y) => [
          String(y.year),
          Math.round(y.remainingImportUSD / 1e6),
          Math.round(y.annualSavedUSD / 1e6),
          formatNumber(y.jobs),
        ]),
      });
      notify('Scenario simulation PDF exported');
    };

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Money & Jobs · What-If Tool"
          title="What-If Savings Simulator"
          description="Stress-test Nigeria's import substitution targets, foreign exchange savings, domestic value addition, CAPEX needs, and employment projections."
          actions={
            <>
              <SecondaryButton icon={RotateCcw} onClick={resetSim}>Reset Assumptions</SecondaryButton>
              <SecondaryButton
                icon={Download}
                onClick={() =>
                  exportRowsToExcel(
                    sim.yearly.map((y) => ({
                      Year: y.year,
                      Remaining_Imports_USD: y.remainingImportUSD,
                      Annual_FX_Saved_USD: y.annualSavedUSD,
                      Jobs_Created: y.jobs,
                    })),
                    'IRMS_Scenario_Simulation.xlsx',
                  )
                }
              >
                Export Excel
              </SecondaryButton>
              <PrimaryButton icon={Download} onClick={exportSimPDF}>Export PDF</PrimaryButton>
            </>
          }
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SectionCard className="lg:col-span-4" title="Adjust Your Assumptions" subtitle="Move the sliders to test 3–10 year results">
            <div className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-medium">Industrial Sector Scope</label>
                <select
                  value={simSectorId}
                  onChange={(e) => setSimSectorId(e.target.value)}
                  className="w-full rounded border border-[#DCE4EC] bg-white px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
                >
                  <option value="ALL">All Monitored Sectors ({formatCompactUSD(state.products.reduce((s, p) => s + p.valueUSD, 0) / 3)}/yr)</option>
                  {sectors.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Target Substitution Rate</span>
                  <span className="font-mono font-semibold text-[#006747]">{subRatePct}%</span>
                </div>
                <input type="range" min={5} max={80} value={subRatePct} onChange={(e) => setSubRatePct(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Exchange Rate (₦ / USD)</span>
                  <span className="font-mono font-semibold">₦{formatNumber(fxRate)}</span>
                </div>
                <input type="range" min={800} max={2500} step={20} value={fxRate} onChange={(e) => setFxRate(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Annual Demand Growth</span>
                  <span className="font-mono font-semibold">{growthPct.toFixed(1)}%</span>
                </div>
                <input type="range" min={0} max={12} step={0.5} value={growthPct} onChange={(e) => setGrowthPct(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">CAPEX per $1M Replaced</span>
                  <span className="font-mono font-semibold">${capexIntensity.toFixed(1)}M</span>
                </div>
                <input type="range" min={0.6} max={3.5} step={0.1} value={capexIntensity} onChange={(e) => setCapexIntensity(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Jobs per $1M Output</span>
                  <span className="font-mono font-semibold">{jobsPerM}</span>
                </div>
                <input type="range" min={10} max={80} step={2} value={jobsPerM} onChange={(e) => setJobsPerM(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
              <div>
                <div className="flex justify-between mb-1">
                  <span className="font-medium">Horizon (Years)</span>
                  <span className="font-mono font-semibold">{horizon} yrs</span>
                </div>
                <input type="range" min={3} max={10} value={horizon} onChange={(e) => setHorizon(Number(e.target.value))} className="w-full accent-[#006747]" />
              </div>
            </div>
          </SectionCard>

          <div className="space-y-5 lg:col-span-8">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Cumulative FX Saved" value={formatCompactUSD(sim.cumulativeFxSavedUSD)} subtext={formatCompactNGN(sim.cumulativeFxSavedNGN)} />
              <StatCard label="Domestic Value Added" value={formatCompactNGN(sim.cumulativeDomesticValueNGN)} subtext="Cumulative" />
              <StatCard label="Required CAPEX" value={formatCompactUSD(sim.requiredCapexUSD)} subtext={`${sim.estimatedPaybackYears} yr payback`} />
              <StatCard label="Peak Jobs Created" value={formatNumber(sim.peakJobs)} subtext={`By ${2026 + horizon}`} />
            </div>

            <SectionCard title="Remaining Imports vs Yearly Savings ($M)" subtitle={`Based on ${formatCompactUSD(baselineAnnualUSD)}/yr starting bill`}>
              <div className="h-[310px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sim.yearly.map((y) => ({ year: String(y.year), savedM: Math.round(y.annualSavedUSD / 1e6), importsM: Math.round(y.remainingImportUSD / 1e6) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}M`} />
                    <Tooltip formatter={(v: unknown) => [`$${Number(v).toLocaleString()}M`, '']} />
                    <Legend />
                    <Area type="monotone" dataKey="importsM" stackId="1" name="Remaining Imports ($M)" stroke="#102A43" fill="#102A43" fillOpacity={0.2} />
                    <Area type="monotone" dataKey="savedM" stackId="1" name="FX Saved ($M)" stroke="#006747" fill="#006747" fillOpacity={0.45} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </SectionCard>
          </div>
        </div>
        {componentAuditSection}
        {localContentSection}
      </div>
    );
  }

  const meta = {
    fx: { title: 'Currency Savings (FX)', desc: 'Planned versus confirmed US dollar savings across active programmes.', k1: 'estFxM', k2: 'verFxM', n1: 'Planned ($M)', n2: 'Confirmed ($M)' },
    'value-addition': { title: 'Made-in-Nigeria Value', desc: 'Extra value created inside Nigeria by processing local raw materials instead of importing finished goods.', k1: 'valueAddB', k2: 'verFxM', n1: 'Local Value (₦B)', n2: 'FX Saved ($M)' },
    employment: { title: 'Jobs Created', desc: 'Local jobs created compared against programme goals.', k1: 'jobsTarget', k2: 'jobsActual', n1: 'Goal Jobs', n2: 'Actual Jobs' },
    investment: { title: 'Investment Needed', desc: 'Estimated funding needed to build local production capacity.', k1: 'capexM', k2: 'estFxM', n1: 'Funding Needed ($M)', n2: 'Yearly Savings ($M)' },
  }[view];

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Money & Jobs · Economic Impact"
        title={meta.title}
        description={meta.desc}
        actions={
          <SecondaryButton
            icon={Download}
            onClick={() =>
              exportRowsToExcel(
                sectorImpact.map((s) => ({
                  Sector: s.name,
                  Estimated_FX_USD_M: s.estFxM,
                  Verified_FX_USD_M: s.verFxM,
                  Value_Added_NGN_B: s.valueAddB,
                  Jobs_Target: s.jobsTarget,
                  Jobs_Actual: s.jobsActual,
                  Est_CAPEX_USD_M: s.capexM,
                })),
                `IRMS_${meta.title.replace(/\s+/g, '_')}.xlsx`,
              )
            }
          >
            Export Sector Summary
          </SecondaryButton>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Est. FX Savings" value={formatCompactUSD(state.programmes.reduce((a, p) => a + p.estimatedFxSavingsUSD, 0))} />
        <StatCard label="Total Verified FX Savings" value={formatCompactUSD(state.programmes.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0))} />
        <StatCard label="Total Direct Jobs (Actual)" value={formatNumber(state.programmes.reduce((a, p) => a + p.jobsActual, 0))} />
        <StatCard
          label="Avg. Local Content (DVA)"
          value={`${avgLocalContentPct}%`}
          subtext={`${localContentRows.length} assessed finished goods`}
        />
      </div>
      <SectionCard title={`${meta.title} by Sector`}>
        <div className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sectorImpact}>
              <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
              <XAxis dataKey="code" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey={meta.k1} name={meta.n1} fill="#102A43" />
              <Bar dataKey={meta.k2} name={meta.n2} fill="#006747" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <SectionCard title="Results by Sector" noPadding>
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Sector</th>
                <th className="px-4 py-2.5 text-right font-semibold">Est. FX ($M)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Verified FX ($M)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Value Add (₦B)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Jobs (Act / Tgt)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Est. CAPEX ($M)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
              {sectorImpact.map((s) => (
                <tr key={s.code}>
                  <td className="px-4 py-2.5 font-medium">{s.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono">${s.estFxM.toFixed(1)}M</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">${s.verFxM.toFixed(1)}M</td>
                  <td className="px-4 py-2.5 text-right font-mono">₦{s.valueAddB.toFixed(1)}B</td>
                  <td className="px-4 py-2.5 text-right font-mono">{formatNumber(s.jobsActual)} / {formatNumber(s.jobsTarget)}</td>
                  <td className="px-4 py-2.5 text-right font-mono">${s.capexM.toFixed(1)}M</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      {componentAuditSection}
      {localContentSection}
    </div>
  );
}
