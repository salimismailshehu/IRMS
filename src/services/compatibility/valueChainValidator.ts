import type { ProcessingStage, ProductMaterialRelationship } from '../../types/compatibility';

export interface ValueChainValidationResult {
  isValid: boolean;
  hasCircularReference: boolean;
  missingStageCount: number;
  partialStageCount: number;
  gapStages: string[];
  summary: string;
}

export function validateValueChain(
  stages: ProcessingStage[],
  productName?: string,
): ValueChainValidationResult {
  if (!stages || stages.length === 0) {
    return {
      isValid: true,
      hasCircularReference: false,
      missingStageCount: 0,
      partialStageCount: 0,
      gapStages: [],
      summary: 'No multi-stage pathway required or stages not yet mapped.',
    };
  }

  const seen = new Set<string>();
  let hasCircular = false;
  const gapStages: string[] = [];
  let missingCount = 0;
  let partialCount = 0;

  for (const st of stages) {
    const key = st.stageName.toLowerCase().trim();
    if (seen.has(key)) {
      hasCircular = true;
    }
    seen.add(key);

    if (st.domesticCapacityStatus === 'Missing') {
      missingCount++;
      gapStages.push(`${st.stageName} (Missing domestic capacity)`);
    } else if (st.domesticCapacityStatus === 'Partial' && st.isValueChainGap) {
      partialCount++;
      gapStages.push(`${st.stageName} (Partial capacity / bottleneck)`);
    } else if (st.isValueChainGap) {
      gapStages.push(`${st.stageName} (Identified gap)`);
    }
  }

  if (productName && stages.some((s) => s.stageName.toLowerCase() === productName.toLowerCase() && s.order === 1)) {
    hasCircular = true;
  }

  const summary = hasCircular
    ? 'Circular value chain detected — review stage ordering.'
    : missingCount > 0
    ? `${missingCount} missing domestic manufacturing stage(s) flagged as industrial value chain gaps.`
    : partialCount > 0
    ? `${partialCount} stage(s) have partial domestic capacity requiring scale-up.`
    : 'Domestic processing stages mapped without critical missing capacity.';

  return {
    isValid: !hasCircular && missingCount === 0,
    hasCircularReference: hasCircular,
    missingStageCount: missingCount,
    partialStageCount: partialCount,
    gapStages,
    summary,
  };
}

export function getRelationshipGapSummary(rel: ProductMaterialRelationship): string[] {
  return validateValueChain(rel.requiredProcessingStages, rel.productName).gapStages;
}
