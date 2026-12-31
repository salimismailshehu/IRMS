import type { CompatibilityStatus, SubstitutionType } from '../../types/compatibility';
import type { ISPIClassification, ISPICriterionScore, SubstitutionOpportunity } from '../../types/nisms';
import { resolveScoringEligibility } from './eligibilityRules';

export const UPDATED_ISPI_CRITERIA_DEFS: {
  id: string;
  name: string;
  description: string;
  defaultWeight: number;
}[] = [
  {
    id: 'raw_material',
    name: 'Local Raw Material Availability',
    description: 'Proven commercial reserves, quality grade, and year-round domestic supply stability.',
    defaultWeight: 15,
  },
  {
    id: 'domestic_capacity',
    name: 'Domestic Production Capacity',
    description: 'Existing installed factory capacity and brownfield expansion readiness.',
    defaultWeight: 15,
  },
  {
    id: 'tech_availability',
    name: 'Technology Availability',
    description: 'Accessibility of licensable, adapted, or indigenous manufacturing processes.',
    defaultWeight: 15,
  },
  {
    id: 'cost_competitiveness',
    name: 'Production Cost Competitiveness',
    description: 'Landed unit cost parity relative to imported equivalents excluding temporary tariffs.',
    defaultWeight: 15,
  },
  {
    id: 'import_spend',
    name: 'Annual Import Expenditure',
    description: 'Magnitude of annual foreign exchange outflow attributable to the target scope.',
    defaultWeight: 10,
  },
  {
    id: 'research_readiness',
    name: 'Research and Development Readiness',
    description: 'Strength of local R&D validation, pilot trials, and TRL maturity (TRL 1–9).',
    defaultWeight: 10,
  },
  {
    id: 'infrastructure_readiness',
    name: 'Infrastructure Readiness',
    description: 'Adequacy of power, gas, water, rail/road corridors, and industrial park access.',
    defaultWeight: 5,
  },
  {
    id: 'market_demand',
    name: 'Domestic Market Demand',
    description: 'Depth and reliability of local B2B and consumer off-take markets.',
    defaultWeight: 5,
  },
  {
    id: 'strategic_importance',
    name: 'Strategic National Importance',
    description: 'Contribution to industrial sovereignty, security, and downstream value chains.',
    defaultWeight: 5,
  },
  {
    id: 'employment_potential',
    name: 'Employment Generation Potential',
    description: 'Direct and indirect skilled and semi-skilled jobs created per $1M invested.',
    defaultWeight: 5,
  },
];

export const UPDATED_ISPI_DEFAULT_WEIGHTS: Record<string, number> = Object.fromEntries(
  UPDATED_ISPI_CRITERIA_DEFS.map((c) => [c.id, c.defaultWeight]),
);

export function classifyISPIValue(score: number): ISPIClassification {
  if (score >= 85) return 'Very High';
  if (score >= 70) return 'High';
  if (score >= 55) return 'Moderate';
  if (score >= 40) return 'Low';
  return 'Very Low';
}

export function calculateDataCompleteness(criteria: ISPICriterionScore[]): number {
  if (!criteria || criteria.length === 0) return 0;
  const complete = criteria.filter(
    (c) =>
      c.evidenceSource.trim().length > 3 &&
      c.notes.trim().length > 5 &&
      Number.isFinite(c.score) &&
      c.score > 0,
  ).length;
  return Math.round((complete / criteria.length) * 100);
}

export interface GatedISPIResult {
  totalScore: number | null; // null when ineligible (render as N/A, never 0%)
  classification: ISPIClassification | 'Ineligible' | 'Pending Assessment';
  completenessPct: number;
  eligibleForScoring: boolean;
  allowFinalApproval: boolean;
  recommendation: string;
  breakdown: (ISPICriterionScore & { effectiveWeight: number; contribution: number | null })[];
}

export function calculateGatedISPI(
  criteria: ISPICriterionScore[],
  eligibilityContext: {
    compatibilityStatus?: CompatibilityStatus;
    substitutionType?: SubstitutionType;
    hasMandatoryEvidence?: boolean;
  },
  weightOverrides?: Record<string, number>,
): GatedISPIResult {
  const completenessPct = calculateDataCompleteness(criteria);
  const status = eligibilityContext.compatibilityStatus ?? 'Insufficient Evidence';
  const subType = eligibilityContext.substitutionType ?? 'TYPE_8_INSUFFICIENT_EVIDENCE';
  const hasMandatory =
    eligibilityContext.hasMandatoryEvidence ?? (completenessPct >= 80 && criteria.length >= 10);

  const decision = resolveScoringEligibility({
    compatibilityStatus: status,
    substitutionType: subType,
    hasMandatoryEvidence: hasMandatory,
  });

  const effectiveWeights = criteria.map((c) =>
    weightOverrides && typeof weightOverrides[c.id] === 'number'
      ? weightOverrides[c.id]
      : c.weight,
  );
  const weightSum = effectiveWeights.reduce((a, b) => a + b, 0) || 100;

  if (!decision.substitutionPotentialAllowed) {
    return {
      totalScore: null,
      classification:
        status === 'Incompatible' ? 'Ineligible' : 'Pending Assessment',
      completenessPct,
      eligibleForScoring: false,
      allowFinalApproval: false,
      recommendation: decision.recommendation,
      breakdown: criteria.map((c, idx) => ({
        ...c,
        effectiveWeight: effectiveWeights[idx],
        contribution: null,
      })),
    };
  }

  let total = 0;
  const breakdown = criteria.map((c, idx) => {
    const w = effectiveWeights[idx];
    const frac = w / weightSum;
    const contrib = Number((c.score * frac).toFixed(2));
    total += contrib;
    return {
      ...c,
      effectiveWeight: w,
      contribution: contrib,
    };
  });

  const rounded = Number(total.toFixed(2));
  return {
    totalScore: rounded,
    classification: classifyISPIValue(rounded),
    completenessPct,
    eligibleForScoring: true,
    allowFinalApproval: decision.allowFinalApproval && completenessPct >= 80,
    recommendation: decision.recommendation,
    breakdown,
  };
}

export function calculateOpportunityISPI(
  opp: SubstitutionOpportunity,
  weightOverrides?: Record<string, number>,
): GatedISPIResult {
  return calculateGatedISPI(
    opp.criteria,
    {
      compatibilityStatus: opp.compatibilityStatus,
      substitutionType: opp.substitutionType,
      hasMandatoryEvidence: opp.allowFinalApproval,
    },
    weightOverrides,
  );
}
