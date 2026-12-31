import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowRight, CheckCircle2, RotateCcw, Save, ShieldAlert } from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import { DEFAULT_ISPI_CRITERIA_DEFS } from '../data/seedGenerator';
import {
  computeOpportunityISPI,
  formatCompactUSD,
  formatNumber,
  formatScoreOrNA,
} from '../services/calculations';
import { getCompatibilityColor } from '../components/LocalAlternativesPanel';
import { INSUFFICIENT_IMPACT_MESSAGE } from '../services/economics/substitutionImpactCalculator';
import { exportRowsToExcel } from '../services/exportService';
import type { ISPICriterionScore } from '../types/nisms';
import {
  DataTable,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusText,
} from '../components/ui/Primitives';

export function ImportSubstitutionPage({
  view = 'opportunities',
}: {
  view?: 'opportunities' | 'ispi' | 'feasibility' | 'priority' | 'config';
}) {
  const {
    state,
    updateOpportunity,
    convertOpportunityToProgramme,
    updateISPIWeights,
    resetISPIWeights,
    notify,
  } = useNISMS();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialOppId = searchParams.get('opp') || state.opportunities[0]?.id;

  const [selectedOppId, setSelectedOppId] = useState<string>(initialOppId);
  const selectedOpp =
    state.opportunities.find((o) => o.id === selectedOppId) || state.opportunities[0];

  const [draftCriteria, setDraftCriteria] = useState<ISPICriterionScore[]>(
    selectedOpp?.criteria ?? [],
  );
  const [draftWeights, setDraftWeights] = useState<Record<string, number>>({
    ...state.ispiWeights,
  });

  const switchOpportunity = (id: string) => {
    setSelectedOppId(id);
    const next = state.opportunities.find((o) => o.id === id);
    if (next) setDraftCriteria(next.criteria.map((c) => ({ ...c })));
  };

  const scoredList = useMemo(() => {
    return state.opportunities
      .map((o) => ({ opp: o, ispi: computeOpportunityISPI(o, state.ispiWeights) }))
      .sort((a, b) => (b.ispi.totalScore ?? -1) - (a.ispi.totalScore ?? -1));
  }, [state.opportunities, state.ispiWeights]);

  type ScoredRow = (typeof scoredList)[number];
  const columns = useMemo<ColumnDef<ScoredRow, unknown>[]>(
    () => [
      {
        id: 'hsCode',
        header: 'HS Code',
        accessorFn: (r) => r.opp.hsCode,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.opp.productId}`)}
            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            {row.original.opp.hsCode}
          </button>
        ),
      },
      {
        id: 'productName',
        header: 'Product',
        accessorFn: (r) => r.opp.productName,
        cell: ({ row }) => <span className="font-medium">{row.original.opp.productName}</span>,
      },
      { id: 'rawMaterial', header: 'Local Alternative', accessorFn: (r) => r.opp.rawMaterialName },
      {
        id: 'compatibility',
        header: 'Compatibility',
        accessorFn: (r) => r.opp.compatibilityStatus ?? 'Insufficient Evidence',
        cell: ({ row }) => {
          const st = row.original.opp.compatibilityStatus ?? 'Insufficient Evidence';
          return <span className={`font-semibold text-[11px] ${getCompatibilityColor(st)}`}>{st}</span>;
        },
      },
      {
        id: 'score',
        header: 'ISPI Score',
        meta: { align: 'right' },
        accessorFn: (r) => r.ispi.totalScore ?? -1,
        cell: ({ row }) => {
          const sc = row.original.ispi.totalScore;
          return (
            <span
              className={`font-mono font-bold ${
                sc === null
                  ? 'text-[#526A84] dark:text-[#8FA4BC]'
                  : 'text-[#006747] dark:text-[#70BF9C]'
              }`}
            >
              {formatScoreOrNA(sc)}
            </span>
          );
        },
      },
      {
        id: 'completeness',
        header: 'Completeness',
        meta: { align: 'right' },
        accessorFn: (r) => r.ispi.completenessPct,
        cell: ({ row }) => (
          <span className="font-mono text-[#526A84] dark:text-[#8FA4BC]">{row.original.ispi.completenessPct}%</span>
        ),
      },
      {
        id: 'fxSavings',
        header: 'Net FX Savings/yr',
        meta: { align: 'right' },
        accessorFn: (r) => r.opp.netAnnualFxSavingsUSD ?? r.opp.estimatedAnnualFxSavingsUSD ?? -1,
        cell: ({ row }) => {
          const val = row.original.opp.netAnnualFxSavingsUSD ?? row.original.opp.estimatedAnnualFxSavingsUSD;
          return (
            <span className="font-mono">
              {val === null || val === undefined ? 'N/A' : formatCompactUSD(val)}
            </span>
          );
        },
      },
      {
        id: 'approval',
        header: 'Status',
        accessorFn: (r) => r.opp.approvalStatus,
        cell: ({ row }) => <StatusText status={row.original.opp.approvalStatus} />,
      },
      {
        id: 'action',
        header: 'Action',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/substitution/ispi?opp=${row.original.opp.id}`)}
            className="text-xs font-semibold text-[#006747] hover:underline whitespace-nowrap dark:text-[#70BF9C]"
          >
            Review
          </button>
        ),
      },
    ],
    [navigate],
  );

  // ============== View: Assessment Configuration ==============
  if (view === 'config') {
    const totalW = Object.values(draftWeights).reduce((a, b) => a + b, 0);
    const valid = Math.abs(totalW - 100) < 0.01;
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Import Substitution · Assessment Governance"
          title="Assessment Configuration (ISPI Criteria Weights)"
          description="Updated default weights (15/15/15/15/10/10/5/5/5/5) ensure technical readiness and cost competitiveness take precedence over raw import value."
          actions={
            <SecondaryButton
              icon={RotateCcw}
              onClick={() => {
                resetISPIWeights();
                setDraftWeights(
                  Object.fromEntries(DEFAULT_ISPI_CRITERIA_DEFS.map((c) => [c.id, c.defaultWeight])),
                );
              }}
            >
              Reset Defaults
            </SecondaryButton>
          }
        />

        <SectionCard>
          <div className="space-y-4">
            {DEFAULT_ISPI_CRITERIA_DEFS.map((def) => (
              <div key={def.id} className="grid grid-cols-1 items-center gap-3 border-b border-[#DCE4EC] pb-3 sm:grid-cols-12 dark:border-[#21344D]">
                <div className="sm:col-span-5">
                  <div className="text-xs font-semibold">{def.name}</div>
                  <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">{def.description}</div>
                </div>
                <div className="sm:col-span-5">
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={1}
                    value={draftWeights[def.id] ?? def.defaultWeight}
                    onChange={(e) =>
                      setDraftWeights((prev) => ({ ...prev, [def.id]: Number(e.target.value) }))
                    }
                    className="w-full accent-[#006747]"
                  />
                </div>
                <div className="text-right font-mono text-sm font-semibold text-[#006747] sm:col-span-2 dark:text-[#70BF9C]">
                  {draftWeights[def.id] ?? def.defaultWeight}%
                </div>
              </div>
            ))}

            <div className="flex items-center justify-between pt-2 text-xs">
              <span>
                Sum of Weights:{' '}
                <strong className={`font-mono text-sm ${valid ? 'text-[#006747]' : 'text-[#DC2626]'}`}>
                  {totalW}%
                </strong>
                {!valid && ' (Adjust sliders to equal 100%)'}
              </span>
              <PrimaryButton disabled={!valid} onClick={() => updateISPIWeights(draftWeights)}>
                Save ISPI Weights
              </PrimaryButton>
            </div>
          </div>
        </SectionCard>
      </div>
    );
  }

  // ============== View: Interactive ISPI Engine ==============
  if ((view === 'ispi' || view === 'feasibility') && selectedOpp) {
    const activeResult = computeOpportunityISPI(
      { ...selectedOpp, criteria: draftCriteria },
      state.ispiWeights,
    );
    const radarData = activeResult.breakdown.map((b) => ({
      criterion: b.name.split(' ').slice(0, 2).join(' '),
      score: activeResult.eligibleForScoring ? b.score : 0,
    }));
    const canApprove = activeResult.eligibleForScoring && activeResult.allowFinalApproval && activeResult.completenessPct >= 80;
    const fxVal = selectedOpp.netAnnualFxSavingsUSD ?? selectedOpp.estimatedAnnualFxSavingsUSD;

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Import Substitution · Compatibility-Gated ISPI Engine"
          title="Import Substitution Potential Index (ISPI)"
          description="Technical compatibility runs strictly before ISPI scoring. Incompatible, indirect, research, and insufficient-evidence records show N/A."
          actions={
            <select
              value={selectedOpp.id}
              onChange={(e) => switchOpportunity(e.target.value)}
              className="max-w-xs rounded-md border border-[#DCE4EC] bg-white px-3 py-2 text-xs font-semibold text-[#102A43] dark:border-[#2E4563] dark:bg-[#16253B] dark:text-[#E8EEF5]"
            >
              {state.opportunities.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.productName} ({o.compatibilityStatus ?? 'Pending'})
                </option>
              ))}
            </select>
          }
        />

        {!activeResult.eligibleForScoring && (
          <div className="flex items-start gap-2.5 rounded-md border border-[#E6C56B] bg-[#FAF0D1]/60 p-3.5 text-xs text-[#7A5608] dark:border-[#78590C] dark:bg-[#4A3608]/35 dark:text-[#FAF0D1]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>ISPI Scoring Withheld ({selectedOpp.compatibilityStatus}):</strong> {activeResult.recommendation}. Unverified, indirect, research, or incompatible relationships display <strong>N/A</strong> instead of 0% and cannot be approved for direct substitution programmes.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard
            label="Total ISPI Score"
            value={formatScoreOrNA(activeResult.totalScore)}
            subtext={activeResult.classification}
          />
          <StatCard
            label="Data Completeness"
            value={`${activeResult.completenessPct}%`}
            subtext={canApprove ? 'Approval ready' : 'Separate from ISPI'}
          />
          <StatCard
            label="Net Annual FX Savings"
            value={fxVal === null || fxVal === undefined ? 'N/A' : formatCompactUSD(fxVal)}
            subtext={
              fxVal === null || fxVal === undefined
                ? INSUFFICIENT_IMPACT_MESSAGE
                : `Attr. share: ${selectedOpp.attributableValueSharePct ?? 100}%`
            }
          />
          <StatCard
            label="Est. CAPEX / Payback"
            value={formatCompactUSD(selectedOpp.estimatedCapexUSD)}
            subtext={selectedOpp.paybackYears ? `${selectedOpp.paybackYears} yrs` : 'N/A'}
          />
          <StatCard
            label="Compatibility"
            value={selectedOpp.compatibilityStatus ?? 'Pending'}
            subtext={`Status: ${selectedOpp.approvalStatus}`}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SectionCard
            className="lg:col-span-5"
            title="Multi-Criterion Radar Profile"
            subtitle={selectedOpp.title}
          >
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="#CBD5E1" />
                  <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 11, fill: '#374F6B' }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9 }} />
                  <Radar
                    name="ISPI Score"
                    dataKey="score"
                    stroke={activeResult.eligibleForScoring ? '#006747' : '#526A84'}
                    fill={activeResult.eligibleForScoring ? '#006747' : '#526A84'}
                    fillOpacity={0.28}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 space-y-2 border-t border-[#DCE4EC] pt-3 text-xs dark:border-[#21344D]">
              <div>
                <div className="font-semibold text-[#004D36] dark:text-[#70BF9C]">Strengths</div>
                <ul className="mt-0.5 list-disc pl-4 text-[#526A84] dark:text-[#8FA4BC]">
                  {selectedOpp.strengths.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-[#996E0B] dark:text-[#EBC85F]">Weaknesses / Conditions</div>
                <ul className="mt-0.5 list-disc pl-4 text-[#526A84] dark:text-[#8FA4BC]">
                  {selectedOpp.weaknesses.map((w) => <li key={w}>{w}</li>)}
                </ul>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <SecondaryButton
                icon={Save}
                onClick={() => updateOpportunity(selectedOpp.id, { criteria: draftCriteria })}
              >
                Save Draft Scores
              </SecondaryButton>
              <PrimaryButton
                icon={CheckCircle2}
                disabled={!canApprove || selectedOpp.approvalStatus === 'Converted'}
                onClick={() => {
                  if (!canApprove) {
                    notify('Final approval blocked: verify technical compatibility and ≥80% evidence completeness', 'warning');
                    return;
                  }
                  updateOpportunity(selectedOpp.id, {
                    criteria: draftCriteria,
                    approvalStatus: 'Approved',
                  });
                }}
              >
                Approve Opportunity
              </PrimaryButton>
              {(selectedOpp.approvalStatus === 'Approved' || selectedOpp.approvalStatus === 'Converted') && activeResult.eligibleForScoring && (
                <PrimaryButton
                  icon={ArrowRight}
                  onClick={() => {
                    const prg = convertOpportunityToProgramme(selectedOpp.id);
                    if (prg) navigate('/programmes');
                  }}
                >
                  {selectedOpp.programmeId ? 'Open Programme' : 'Convert to Programme'}
                </PrimaryButton>
              )}
            </div>
          </SectionCard>

          <SectionCard
            className="lg:col-span-7"
            title="Criterion Scoring Matrix (0–100)"
            subtitle="Scores apply strictly when technical compatibility is Verified or Conditionally Compatible"
          >
            <div className="space-y-3.5 max-h-[600px] overflow-y-auto pr-1">
              {draftCriteria.map((c, idx) => {
                const effW = state.ispiWeights[c.id] ?? c.weight;
                const contrib = activeResult.eligibleForScoring ? (c.score * effW) / 100 : null;
                return (
                  <div
                    key={c.id}
                    className="rounded-md border border-[#DCE4EC] bg-[#F4F6F9]/60 p-3 text-xs dark:border-[#21344D] dark:bg-[#16253B]/55"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <span className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">{c.name}</span>
                        <span className="ml-2 font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Weight: {effW}%</span>
                      </div>
                      <div className="font-mono text-xs">
                        Score: <strong>{activeResult.eligibleForScoring ? c.score : 'N/A'}</strong> · Weighted:{' '}
                        <strong className="text-[#006747] dark:text-[#70BF9C]">
                          {contrib === null ? 'N/A' : contrib.toFixed(2)}
                        </strong>
                      </div>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#526A84] dark:text-[#8FA4BC]">{c.description}</p>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      disabled={!activeResult.eligibleForScoring}
                      value={c.score}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setDraftCriteria((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, score: val } : item)),
                        );
                      }}
                      className="mt-2 w-full accent-[#006747] disabled:opacity-40"
                    />
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={c.evidenceSource}
                        placeholder="Evidence source (required)"
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraftCriteria((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, evidenceSource: v } : item)),
                          );
                        }}
                        className="rounded border border-[#DCE4EC] bg-white px-2.5 py-1 text-[11px] dark:border-[#2E4563] dark:bg-[#101C2E]"
                      />
                      <input
                        type="text"
                        value={c.notes}
                        placeholder="Assessment notes"
                        onChange={(e) => {
                          const v = e.target.value;
                          setDraftCriteria((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, notes: v } : item)),
                          );
                        }}
                        className="rounded border border-[#DCE4EC] bg-white px-2.5 py-1 text-[11px] dark:border-[#2E4563] dark:bg-[#101C2E]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </div>
      </div>
    );
  }

  // ============== View: Opportunities / Priority Shortlist ==============
  const displayList =
    view === 'priority'
      ? scoredList.filter((r) => r.ispi.totalScore !== null && r.ispi.totalScore >= 65)
      : scoredList;

  const eligibleSavingsSum = displayList.reduce(
    (a, x) => a + (x.opp.netAnnualFxSavingsUSD ?? x.opp.estimatedAnnualFxSavingsUSD ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Import Substitution · Curated & Compatibility-Gated Portfolio"
        title={view === 'priority' ? 'Priority Opportunities' : 'Opportunity Assessment'}
        description="Opportunities are generated strictly from validated knowledge-base relationships. Non-eligible items show N/A and exclude full finished-product values."
        actions={
          <>
            <SecondaryButton onClick={() => navigate('/substitution/review')}>Technical Review</SecondaryButton>
            <SecondaryButton onClick={() => navigate('/substitution/config')}>Configure Weights</SecondaryButton>
            <PrimaryButton onClick={() => navigate('/substitution/ispi')}>Open ISPI Scoring</PrimaryButton>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Opportunities Tracked" value={String(displayList.length)} />
        <StatCard
          label="High / Very High ISPI"
          value={String(displayList.filter((x) => x.ispi.totalScore !== null && x.ispi.totalScore >= 70).length)}
          subtext="Verified/Conditional only"
        />
        <StatCard
          label="Converted to Programmes"
          value={String(state.opportunities.filter((o) => o.approvalStatus === 'Converted').length)}
        />
        <StatCard
          label="Net Attributable FX Savings"
          value={formatCompactUSD(eligibleSavingsSum)}
          subtext={`${formatNumber(displayList.filter((x) => x.ispi.eligibleForScoring).reduce((a, x) => a + x.opp.estimatedJobsCreated, 0))} est. jobs`}
        />
      </div>

      <DataTable
        data={displayList}
        columns={columns}
        searchPlaceholder="Search HS code, product, local alternative…"
        onExportExcel={() =>
          exportRowsToExcel(
            displayList.map((r) => ({
              HS_Code: r.opp.hsCode,
              Product: r.opp.productName,
              Alternative: r.opp.rawMaterialName,
              Compatibility: r.opp.compatibilityStatus ?? 'Insufficient Evidence',
              ISPI_Score: r.ispi.totalScore ?? 'N/A',
              Data_Completeness_Pct: r.ispi.completenessPct,
              Net_FX_Savings_USD: r.opp.netAnnualFxSavingsUSD ?? r.opp.estimatedAnnualFxSavingsUSD ?? 'N/A',
              Approval_Status: r.opp.approvalStatus,
            })),
            'IRMS_Substitution_Opportunities_v2.xlsx',
          )
        }
      />
    </div>
  );
}
