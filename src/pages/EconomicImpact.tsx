import React, { useMemo, useState } from 'react';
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
import { calculateLocalContentSummary } from '../services/scoring/localContentCalculator';
import { PageHeader, SectionCard, StatCard } from '../components/ui/Primitives';

export function EconomicImpactPage({
  view = 'fx',
}: {
  view?: 'fx' | 'value-addition' | 'employment' | 'investment' | 'simulator';
}) {
  const { state, sectors } = useNISMS();

  const [subRatePct, setSubRatePct] = useState(35);
  const [fxRate, setFxRate] = useState(state.exchangeRateNGNPerUSD);
  const [growthPct, setGrowthPct] = useState(4.5);
  const [capexIntensity, setCapexIntensity] = useState(1.4);
  const [jobsPerM, setJobsPerM] = useState(28);
  const [horizon, setHorizon] = useState(5);

  const baselineAnnualUSD = useMemo(
    () => state.products.reduce((s, p) => s + p.valueUSD, 0) / 3,
    [state.products],
  );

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

  const localContentSection = localContentRows.length > 0 && (
    <SectionCard
      title="Local Content Assessment Scores (Assessed Finished Products)"
      subtitle="Distinguishes local raw-material sourcing, component production, and local assembly from imported input dependency to avoid overstating FX savings."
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
              <Bar dataKey="componentProductionSharePct" stackId="lc" name="Component Prod. %" fill="#006747" />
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
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Economic Impact · Policy Modelling"
          title="Scenario Simulator"
          description="Stress-test Nigeria's import substitution targets, foreign exchange savings, domestic value addition, CAPEX needs, and employment projections."
        />

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SectionCard className="lg:col-span-4" title="Simulation Assumptions" subtitle="Adjust levers to recalculate 5–8 year outcomes">
            <div className="space-y-4 text-xs">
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

            <SectionCard title="Projected Remaining Imports vs Annual FX Saved ($M)" subtitle="Modelled from current annual baseline portfolio">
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
        {localContentSection}
      </div>
    );
  }

  const meta = {
    fx: { title: 'Foreign Exchange Savings', desc: 'Estimated versus verified FX savings generated across substitution programmes.', k1: 'estFxM', k2: 'verFxM', n1: 'Estimated FX ($M)', n2: 'Verified FX ($M)' },
    'value-addition': { title: 'Domestic Value Addition', desc: 'In-country industrial GDP value generated by processing local raw materials instead of importing finished goods.', k1: 'valueAddB', k2: 'verFxM', n1: 'Value Added (₦B)', n2: 'FX Saved ($M)' },
    employment: { title: 'Employment Generation', desc: 'Direct skilled and semi-skilled jobs created versus programme targets.', k1: 'jobsTarget', k2: 'jobsActual', n1: 'Target Jobs', n2: 'Actual Jobs' },
    investment: { title: 'Investment Analysis', desc: 'Estimated capital expenditure required to unlock assessed substitution opportunities.', k1: 'capexM', k2: 'estFxM', n1: 'Est. CAPEX ($M)', n2: 'Annual FX Savings ($M)' },
  }[view];

  return (
    <div className="space-y-6">
      <PageHeader meta="Economic Impact · Macroeconomic Analytics" title={meta.title} description={meta.desc} />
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
      {localContentSection}
    </div>
  );
}
