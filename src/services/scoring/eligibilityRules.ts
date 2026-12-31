import type { CompatibilityStatus, SubstitutionType } from '../../types/compatibility';

export interface EligibilityDecision {
  substitutionPotentialAllowed: boolean;
  directSubstitutionAllowed: boolean;
  allowPreliminaryAssessment: boolean;
  allowFinalApproval: boolean;
  displayValue: 'SCORE' | 'N/A';
  recommendation: string;
}

export function resolveScoringEligibility(params: {
  compatibilityStatus: CompatibilityStatus;
  substitutionType: SubstitutionType;
  hasMandatoryEvidence: boolean;
}): EligibilityDecision {
  const { compatibilityStatus, substitutionType, hasMandatoryEvidence } = params;

  if (compatibilityStatus === 'Incompatible' || substitutionType === 'TYPE_7_INCOMPATIBLE') {
    return {
      substitutionPotentialAllowed: false,
      directSubstitutionAllowed: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      displayValue: 'N/A',
      recommendation: 'Technically incompatible',
    };
  }

  if (
    compatibilityStatus === 'Insufficient Evidence' ||
    substitutionType === 'TYPE_8_INSUFFICIENT_EVIDENCE'
  ) {
    return {
      substitutionPotentialAllowed: false,
      directSubstitutionAllowed: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      displayValue: 'N/A',
      recommendation: 'Technical assessment required',
    };
  }

  if (
    substitutionType === 'TYPE_6_RESEARCH_OPPORTUNITY' ||
    compatibilityStatus === 'Research Required'
  ) {
    return {
      substitutionPotentialAllowed: false,
      directSubstitutionAllowed: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      displayValue: 'N/A',
      recommendation: 'Refer for research and development',
    };
  }

  if (
    substitutionType === 'TYPE_4_INDIRECT' ||
    compatibilityStatus === 'Indirect Relationship'
  ) {
    return {
      substitutionPotentialAllowed: false,
      directSubstitutionAllowed: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      displayValue: 'N/A',
      recommendation: 'Assess value chain contribution',
    };
  }

  if (compatibilityStatus === 'Conditionally Compatible') {
    return {
      substitutionPotentialAllowed: true,
      directSubstitutionAllowed: true,
      allowPreliminaryAssessment: true,
      allowFinalApproval: false,
      displayValue: 'SCORE',
      recommendation: 'Preliminary assessment only — conditions outstanding',
    };
  }

  // Verified Compatible
  return {
    substitutionPotentialAllowed: true,
    directSubstitutionAllowed: true,
    allowPreliminaryAssessment: true,
    allowFinalApproval: hasMandatoryEvidence,
    displayValue: 'SCORE',
    recommendation: hasMandatoryEvidence
      ? 'Eligible for ISPI scoring & management review'
      : 'Final approval blocked — mandatory evidence missing',
  };
}

export function formatScoreOrNA(score: number | null | undefined, suffix = ''): string {
  if (score === null || score === undefined || !Number.isFinite(score)) {
    return 'N/A';
  }
  return `${score.toFixed(1)}${suffix}`;
}
