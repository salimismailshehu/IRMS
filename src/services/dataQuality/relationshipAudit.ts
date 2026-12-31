import type {
  DataQualityIssue,
  DataQualitySummary,
  ProductMaterialRelationship,
} from '../../types/compatibility';
import type { ImportProduct, RawMaterial, SubstitutionOpportunity } from '../../types/nisms';
import { evaluateCompatibility } from '../compatibility/technicalCompatibilityEngine';
import { validateValueChain } from '../compatibility/valueChainValidator';

export interface AuditReport {
  summary: DataQualitySummary;
  issues: DataQualityIssue[];
}

export function runFullRelationshipAudit(params: {
  products: ImportProduct[];
  rawMaterials: RawMaterial[];
  relationships: ProductMaterialRelationship[];
  opportunities: SubstitutionOpportunity[];
}): AuditReport {
  const { products, rawMaterials, relationships, opportunities } = params;
  const issues: DataQualityIssue[] = [];
  const stamp = new Date().toISOString().slice(0, 10);

  let verifiedCompatibleCount = 0;
  let conditionallyCompatibleCount = 0;
  let indirectCount = 0;
  let researchCount = 0;
  let incompatibleCount = 0;
  let awaitingVerificationCount = 0;
  let duplicateRelationshipsCount = 0;
  let invalidScoresCount = 0;

  const seenPairs = new Set<string>();
  const productsWithValidOrPending = new Set<string>();

  for (const rel of relationships) {
    const evalRes = evaluateCompatibility(rel);

    if (evalRes.status === 'Verified Compatible') verifiedCompatibleCount++;
    else if (evalRes.status === 'Conditionally Compatible') conditionallyCompatibleCount++;
    else if (evalRes.status === 'Indirect Relationship') indirectCount++;
    else if (evalRes.status === 'Research Required') researchCount++;
    else if (evalRes.status === 'Incompatible') incompatibleCount++;
    else awaitingVerificationCount++;

    if (rel.validationStatus === 'Pending Review' || rel.validationStatus === 'Unverified') {
      if (evalRes.status !== 'Incompatible') awaitingVerificationCount++;
    }

    if (evalRes.status !== 'Incompatible') {
      productsWithValidOrPending.add(rel.productId);
    }

    // Duplicate relationship detection
    const pairKey = `${rel.productId}::${(rel.rawMaterialId || rel.proposedLocalProduct).toLowerCase().trim()}::${rel.substitutionType}`;
    if (seenPairs.has(pairKey)) {
      duplicateRelationshipsCount++;
      issues.push({
        id: `dqi-dup-${rel.id}`,
        productId: rel.productId,
        hsCode: rel.hsCode,
        productName: rel.productName,
        relationshipId: rel.id,
        proposedSubstitute: rel.proposedLocalProduct,
        issueType: 'Duplicate Relationship',
        severity: 'Medium',
        reasonForRejection: 'Duplicate product-to-material relationship detected with identical substitution type.',
        recommendedCorrection: 'Merge duplicate entries and retain the record with strongest technical evidence.',
        assignedOfficer: rel.assessmentOfficer || 'Statistical Intelligence Desk',
        resolutionStatus: 'Open',
        detectedAt: stamp,
      });
    } else {
      seenPairs.add(pairKey);
    }

    // Incompatible relationship flagged for audit visibility
    if (evalRes.status === 'Incompatible') {
      issues.push({
        id: `dqi-inc-${rel.id}`,
        productId: rel.productId,
        hsCode: rel.hsCode,
        productName: rel.productName,
        relationshipId: rel.id,
        proposedSubstitute: rel.proposedLocalProduct,
        issueType: 'Incompatible Match',
        severity: 'Critical',
        reasonForRejection: rel.rejectionReason || evalRes.reasons[0] || 'Technically incompatible match.',
        recommendedCorrection: 'Exclude from substitution scoring and keep in Rejected Relationships tab for audit traceability.',
        assignedOfficer: rel.assessmentOfficer || 'Technical Review Board',
        resolutionStatus: 'Resolved',
        detectedAt: stamp,
      });
    }

    // Unverified or insufficient evidence
    if (evalRes.status === 'Insufficient Evidence') {
      issues.push({
        id: `dqi-ev-${rel.id}`,
        productId: rel.productId,
        hsCode: rel.hsCode,
        productName: rel.productName,
        relationshipId: rel.id,
        proposedSubstitute: rel.proposedLocalProduct,
        issueType: 'Unverified Evidence',
        severity: 'High',
        reasonForRejection: 'Supporting laboratory assay, material grade, or engineering evidence is missing.',
        recommendedCorrection: 'Attach verifiable evidence dossier before enabling ISPI scoring.',
        assignedOfficer: rel.assessmentOfficer || 'Research Officer',
        resolutionStatus: 'In Review',
        detectedAt: stamp,
      });
    }

    // Value chain gap detection
    const vc = validateValueChain(rel.requiredProcessingStages, rel.productName);
    if (vc.missingStageCount > 0 && evalRes.status !== 'Incompatible') {
      issues.push({
        id: `dqi-vc-${rel.id}`,
        productId: rel.productId,
        hsCode: rel.hsCode,
        productName: rel.productName,
        relationshipId: rel.id,
        proposedSubstitute: rel.proposedLocalProduct,
        issueType: 'Value Chain Gap',
        severity: 'Medium',
        reasonForRejection: vc.summary,
        recommendedCorrection: `Target industrial investment towards: ${vc.gapStages.slice(0, 2).join('; ')}.`,
        assignedOfficer: rel.assessmentOfficer || 'Industrial Development Dept.',
        resolutionStatus: 'Open',
        detectedAt: stamp,
      });
    }
  }

  // Audit opportunities for invalid scores or overstated economic impact
  for (const opp of opportunities) {
    const isIneligible =
      opp.compatibilityStatus === 'Incompatible' ||
      opp.compatibilityStatus === 'Insufficient Evidence' ||
      opp.substitutionType === 'TYPE_7_INCOMPATIBLE' ||
      opp.substitutionType === 'TYPE_6_RESEARCH_OPPORTUNITY' ||
      opp.substitutionType === 'TYPE_4_INDIRECT';

    if (isIneligible && opp.eligibleForScoring) {
      invalidScoresCount++;
      issues.push({
        id: `dqi-scr-${opp.id}`,
        productId: opp.productId,
        hsCode: opp.hsCode,
        productName: opp.productName,
        relationshipId: opp.relationshipId,
        proposedSubstitute: opp.rawMaterialName,
        issueType: 'Invalid Score',
        severity: 'Critical',
        reasonForRejection: `ISPI score permitted on ineligible compatibility status (${opp.compatibilityStatus}).`,
        recommendedCorrection: 'Set ISPI score to null (N/A) and block programme conversion.',
        assignedOfficer: opp.officer,
        resolutionStatus: 'Open',
        detectedAt: stamp,
      });
    }
  }

  // Audit products for missing classification, incomplete profiles, or no validated substitute
  let incompleteProfilesCount = 0;
  let productsWithoutSubstitutesCount = 0;
  let completenessAccumulator = 0;

  for (const p of products) {
    const fieldsPresent = [
      Boolean(p.hsCode),
      Boolean(p.classification && p.classification !== 'RM10'),
      Boolean(p.sectorId && p.subsectorId),
      p.valueNGN > 0,
      p.quantityKG > 0,
      p.frequency > 0,
      p.primaryOriginCountries.length > 0,
    ];
    const pct = (fieldsPresent.filter(Boolean).length / fieldsPresent.length) * 100;
    completenessAccumulator += pct;

    if (!p.classification || p.classification === 'RM10') {
      incompleteProfilesCount++;
      issues.push({
        id: `dqi-cls-${p.id}`,
        productId: p.id,
        hsCode: p.hsCode,
        productName: p.name,
        proposedSubstitute: 'N/A',
        issueType: 'Missing Mandatory Classification',
        severity: 'High',
        reasonForRejection: 'Product lacks an expert-confirmed RM01–RM09 classification.',
        recommendedCorrection: 'Assign RM01–RM09 classification before running substitution assessment.',
        assignedOfficer: 'Statistical Intelligence Desk',
        resolutionStatus: 'Open',
        detectedAt: stamp,
      });
    } else if (pct < 100) {
      incompleteProfilesCount++;
    }

    if (!productsWithValidOrPending.has(p.id)) {
      productsWithoutSubstitutesCount++;
    }
  }

  const overallDataCompletenessPct =
    products.length > 0 ? Number((completenessAccumulator / products.length).toFixed(1)) : 0;

  return {
    summary: {
      totalProducts: products.length,
      totalRawMaterials: rawMaterials.length,
      totalRelationships: relationships.length,
      verifiedCompatibleCount,
      conditionallyCompatibleCount,
      indirectCount,
      researchCount,
      incompatibleCount,
      awaitingVerificationCount,
      productsWithoutSubstitutesCount,
      incompleteProfilesCount,
      duplicateRelationshipsCount,
      invalidScoresCount,
      overallDataCompletenessPct,
    },
    issues,
  };
}
