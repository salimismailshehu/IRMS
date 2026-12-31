import type {
  CompatibilityEvaluation,
  CompatibilityStatus,
  ProductMaterialRelationship,
} from '../../types/compatibility';
import { checkIncompatibilityRules } from './compatibilityRules';
import { validateValueChain } from './valueChainValidator';

export function evaluateCompatibility(
  rel: Pick<
    ProductMaterialRelationship,
    | 'productName'
    | 'hsCode'
    | 'productClassification'
    | 'rawMaterialName'
    | 'substitutionType'
    | 'compatibilityStatus'
    | 'evidenceSource'
    | 'evidenceDescription'
    | 'evidenceQuality'
    | 'requiredMaterialGrade'
    | 'relevantQualityRequirements'
    | 'requiredProcessingStages'
    | 'expertApprovalStatus'
    | 'technicalLimitations'
    | 'validationStatus'
  >,
): CompatibilityEvaluation {
  const vc = validateValueChain(rel.requiredProcessingStages, rel.productName);
  const reasons: string[] = [];
  const outstanding: string[] = [];

  // Step 1: Hard domain incompatibility rules always override everything (including import expenditure!)
  const ruleHit = checkIncompatibilityRules({
    productName: rel.productName,
    hsCode: rel.hsCode,
    productClassification: rel.productClassification,
    rawMaterialName: rel.rawMaterialName,
    substitutionType: rel.substitutionType,
  });

  if (
    rel.substitutionType === 'TYPE_7_INCOMPATIBLE' ||
    rel.compatibilityStatus === 'Incompatible' ||
    ruleHit
  ) {
    return {
      status: 'Incompatible',
      substitutionType: 'TYPE_7_INCOMPATIBLE',
      eligibleForDirectSubstitution: false,
      eligibleForISPI: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      recommendation: 'Technically incompatible',
      reasons: [
        ruleHit?.reason ||
          'No valid technical or industrial substitution relationship established for this application.',
        ...rel.technicalLimitations,
      ],
      outstandingRequirements: [],
      valueChainGaps: vc.gapStages,
      isValueChainValid: false,
      mandatoryChecksPassed: false,
    };
  }

  // Step 2: Check for Research Opportunity (tracked separately — never direct substitution score!)
  if (
    rel.substitutionType === 'TYPE_6_RESEARCH_OPPORTUNITY' ||
    rel.compatibilityStatus === 'Research Required'
  ) {
    outstanding.push(
      'Laboratory validation & pilot production trials required',
      'Commercial technical equivalence and standards certification pending',
    );
    return {
      status: 'Research Required',
      substitutionType: 'TYPE_6_RESEARCH_OPPORTUNITY',
      eligibleForDirectSubstitution: false,
      eligibleForISPI: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      recommendation: 'Refer for research and development',
      reasons: [
        'Relationship is plausible for R&D exploration only and is not established for direct substitution.',
        ...rel.technicalLimitations,
      ],
      outstandingRequirements: outstanding,
      valueChainGaps: vc.gapStages,
      isValueChainValid: vc.isValid,
      mandatoryChecksPassed: false,
    };
  }

  // Step 3: Check for Indirect Value Chain Relationship (no complete finished-product substitution score)
  if (
    rel.substitutionType === 'TYPE_4_INDIRECT' ||
    rel.compatibilityStatus === 'Indirect Relationship'
  ) {
    outstanding.push(
      'Map full multi-stage value chain and attribute savings only to the target component',
    );
    if (vc.missingStageCount > 0) {
      outstanding.push(`Address ${vc.missingStageCount} missing intermediate processing stage(s)`);
    }
    return {
      status: 'Indirect Relationship',
      substitutionType: 'TYPE_4_INDIRECT',
      eligibleForDirectSubstitution: false,
      eligibleForISPI: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      recommendation: 'Assess value chain contribution',
      reasons: [
        'Contributes indirectly through one or more intermediate manufacturing stages rather than replacing the finished product directly.',
        vc.summary,
      ],
      outstandingRequirements: outstanding,
      valueChainGaps: vc.gapStages,
      isValueChainValid: vc.isValid,
      mandatoryChecksPassed: true,
    };
  }

  // Step 4: Check mandatory evidence availability
  const hasEvidence =
    rel.evidenceSource.trim().length > 3 &&
    rel.evidenceDescription.trim().length > 8 &&
    rel.evidenceQuality !== 'None';
  const hasGrade = rel.requiredMaterialGrade.trim().length > 2 && rel.requiredMaterialGrade !== 'N/A';
  const hasQualitySpecs = rel.relevantQualityRequirements.length > 0;

  if (!hasEvidence) outstanding.push('Supporting technical evidence source & description required');
  if (!hasGrade) outstanding.push('Required material grade specification missing');
  if (!hasQualitySpecs) outstanding.push('Quality & performance validation requirements missing');

  if (
    rel.substitutionType === 'TYPE_8_INSUFFICIENT_EVIDENCE' ||
    rel.compatibilityStatus === 'Insufficient Evidence' ||
    !hasEvidence
  ) {
    return {
      status: 'Insufficient Evidence',
      substitutionType: 'TYPE_8_INSUFFICIENT_EVIDENCE',
      eligibleForDirectSubstitution: false,
      eligibleForISPI: false,
      allowPreliminaryAssessment: false,
      allowFinalApproval: false,
      recommendation: 'Technical assessment required',
      reasons: ['Insufficient verified technical evidence to establish compatibility or score substitution potential.'],
      outstandingRequirements: outstanding.length
        ? outstanding
        : ['Submit laboratory assay, grade spec, and engineering evaluation'],
      valueChainGaps: vc.gapStages,
      isValueChainValid: vc.isValid,
      mandatoryChecksPassed: false,
    };
  }

  // Step 5: Conditionally Compatible (preliminary assessment allowed; final approval blocked until conditions met)
  if (
    rel.compatibilityStatus === 'Conditionally Compatible' ||
    !hasGrade ||
    !hasQualitySpecs ||
    vc.missingStageCount > 0 ||
    rel.evidenceQuality === 'Low' ||
    rel.validationStatus === 'Pending Review' ||
    rel.validationStatus === 'Unverified'
  ) {
    if (vc.missingStageCount > 0) {
      outstanding.push(`Resolve ${vc.missingStageCount} missing domestic manufacturing stage(s)`);
    }
    if (rel.evidenceQuality === 'Low') {
      outstanding.push('Upgrade evidence quality from Low to Medium/High via lab or pilot validation');
    }
    if (rel.validationStatus === 'Pending Review' || rel.validationStatus === 'Unverified') {
      outstanding.push('Complete technical review and expert evidence verification');
    }
    const status: CompatibilityStatus = 'Conditionally Compatible';
    return {
      status,
      substitutionType: rel.substitutionType,
      eligibleForDirectSubstitution:
        rel.substitutionType === 'TYPE_1_DIRECT_PRODUCT' ||
        rel.substitutionType === 'TYPE_2_RAW_MATERIAL' ||
        rel.substitutionType === 'TYPE_3_COMPONENT' ||
        rel.substitutionType === 'TYPE_5_FUNCTIONAL',
      eligibleForISPI: true,
      allowPreliminaryAssessment: true,
      allowFinalApproval: false,
      recommendation: 'Eligible for preliminary assessment (conditions outstanding)',
      reasons: [
        'Technically plausible relationship with documented conditions and processing/spec checks required before final approval.',
        ...rel.technicalLimitations,
      ],
      outstandingRequirements: outstanding.length
        ? outstanding
        : ['Complete final technical specification sign-off'],
      valueChainGaps: vc.gapStages,
      isValueChainValid: vc.isValid,
      mandatoryChecksPassed: hasEvidence && hasGrade,
    };
  }

  // Step 6: Verified Compatible — eligible for full ISPI scoring and management review
  const hasExpertApproval =
    rel.expertApprovalStatus === 'Approved' ||
    rel.expertApprovalStatus === 'Simulated Approval (Demo)';

  return {
    status: 'Verified Compatible',
    substitutionType: rel.substitutionType,
    eligibleForDirectSubstitution: true,
    eligibleForISPI: true,
    allowPreliminaryAssessment: true,
    allowFinalApproval: hasEvidence && hasGrade && hasQualitySpecs && hasExpertApproval,
    recommendation: hasExpertApproval
      ? 'Eligible for ISPI scoring & management review'
      : 'Verified compatible — awaiting final expert approval sign-off',
    reasons: [
      'Mandatory technical compatibility, material grade, quality specs, and evidence checks passed.',
    ],
    outstandingRequirements: hasExpertApproval ? [] : ['Record expert approval sign-off before programme conversion'],
    valueChainGaps: vc.gapStages,
    isValueChainValid: vc.isValid,
    mandatoryChecksPassed: true,
  };
}

export const NO_VALID_SUBSTITUTE_MESSAGE = 'No technically validated local substitute identified.';
