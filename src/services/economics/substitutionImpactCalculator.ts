import type { CompatibilityStatus, SubstitutionType } from '../../types/compatibility';

export const INSUFFICIENT_IMPACT_MESSAGE = 'Insufficient evidence to estimate economic impact.';

export interface EconomicImpactInput {
  annualProductImportUSD: number;
  attributableValueSharePct: number; // e.g., 1.2 for rubber seals in a vehicle, 100 for direct gasket replacement
  targetReplacementSharePct: number; // % of that component/product targeted for local replacement
  additionalImportedInputPct?: number; // e.g., imported NBR/additives/enzymes/ICs still needed
  foreignTechCostAnnualUSD?: number;
  otherForeignRequirementsUSD?: number;
  compatibilityStatus: CompatibilityStatus;
  substitutionType: SubstitutionType;
  hasEconomicData: boolean;
}

export interface EconomicImpactResult {
  eligible: boolean;
  grossAttributableReplacementUSD: number | null;
  importedInputDeductionUSD: number | null;
  netForeignExchangeSavingsUSD: number | null;
  maxComponentCapUSD: number | null;
  message: string;
}

export function calculateComponentEconomicImpact(
  input: EconomicImpactInput,
): EconomicImpactResult {
  if (
    !input.hasEconomicData ||
    !Number.isFinite(input.annualProductImportUSD) ||
    input.annualProductImportUSD <= 0 ||
    input.attributableValueSharePct <= 0 ||
    input.compatibilityStatus === 'Incompatible' ||
    input.compatibilityStatus === 'Insufficient Evidence' ||
    input.substitutionType === 'TYPE_7_INCOMPATIBLE' ||
    input.substitutionType === 'TYPE_8_INSUFFICIENT_EVIDENCE' ||
    input.substitutionType === 'TYPE_6_RESEARCH_OPPORTUNITY'
  ) {
    return {
      eligible: false,
      grossAttributableReplacementUSD: null,
      importedInputDeductionUSD: null,
      netForeignExchangeSavingsUSD: null,
      maxComponentCapUSD: null,
      message: INSUFFICIENT_IMPACT_MESSAGE,
    };
  }

  // CRITICAL: Cap replacement value strictly at the attributable component/product share (never full vehicle for a seal!)
  const clampedShare = Math.min(100, Math.max(0, input.attributableValueSharePct)) / 100;
  const clampedTarget = Math.min(100, Math.max(0, input.targetReplacementSharePct)) / 100;
  const maxComponentCapUSD = input.annualProductImportUSD * clampedShare;
  const gross = maxComponentCapUSD * clampedTarget;

  const importedInputPct = Math.min(95, Math.max(0, input.additionalImportedInputPct ?? 18)) / 100;
  const importedInputCost = gross * importedInputPct;
  const techCost = Math.max(0, input.foreignTechCostAnnualUSD ?? 0);
  const otherFX = Math.max(0, input.otherForeignRequirementsUSD ?? 0);
  const totalDeduction = importedInputCost + techCost + otherFX;

  const net = Math.max(0, gross - totalDeduction);

  return {
    eligible: true,
    grossAttributableReplacementUSD: Math.round(gross),
    importedInputDeductionUSD: Math.round(totalDeduction),
    netForeignExchangeSavingsUSD: Math.round(net),
    maxComponentCapUSD: Math.round(maxComponentCapUSD),
    message:
      clampedShare < 1
        ? `Attributed strictly to ${(clampedShare * 100).toFixed(1)}% component/input share — full finished product value excluded.`
        : 'Calculated on direct product replacement basis net of imported production inputs.',
  };
}

export function detectDoubleCounting(
  entries: { productId: string; componentName: string; annualSavingsUSD: number; sourceId: string }[],
): { hasDuplicates: boolean; duplicateKeys: string[]; adjustedTotalUSD: number; rawTotalUSD: number } {
  const byKey = new Map<string, number>();
  let rawTotal = 0;
  const duplicates: string[] = [];

  for (const e of entries) {
    rawTotal += e.annualSavingsUSD;
    const key = `${e.productId}::${e.componentName.toLowerCase().trim()}`;
    const prev = byKey.get(key);
    if (prev !== undefined) {
      duplicates.push(key);
      // Keep max attributable value once rather than summing duplicates
      byKey.set(key, Math.max(prev, e.annualSavingsUSD));
    } else {
      byKey.set(key, e.annualSavingsUSD);
    }
  }

  let adjustedTotal = 0;
  byKey.forEach((v) => {
    adjustedTotal += v;
  });

  return {
    hasDuplicates: duplicates.length > 0,
    duplicateKeys: Array.from(new Set(duplicates)),
    adjustedTotalUSD: Math.round(adjustedTotal),
    rawTotalUSD: Math.round(rawTotal),
  };
}
