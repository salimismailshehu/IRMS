import type {
  GlobalFilters,
  ImportProduct,
  IPIWeights,
  ISPIClassification,
  ISPICriterionScore,
  Manufacturer,
  PriorityCategory,
  SubstitutionOpportunity,
} from '../types/nisms';

// ===================== Formatting Helpers =====================

export function formatCompactNGN(value: number): string {
  if (!Number.isFinite(value)) return '₦0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}₦${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}₦${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}₦${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}₦${(abs / 1e3).toFixed(1)}K`;
  return `${sign}₦${abs.toFixed(0)}`;
}

export function formatNGN(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '₦0.00';
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactUSD(value: number): string {
  if (!Number.isFinite(value)) return '$0';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(0)}`;
}

export function formatUSD(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactQty(kg: number): string {
  if (!Number.isFinite(kg)) return '0 kg';
  const abs = Math.abs(kg);
  if (abs >= 1e9) return `${(kg / 1e9).toFixed(2)}M MT`;
  if (abs >= 1e6) return `${(kg / 1e6).toFixed(2)}K MT`;
  if (abs >= 1e3) return `${(kg / 1e3).toFixed(1)} MT`;
  return `${kg.toFixed(0)} kg`;
}

export function formatNumber(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return '0';
  return new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatPct(n: number, decimals = 1): string {
  if (!Number.isFinite(n)) return '0.0%';
  return `${n.toFixed(decimals)}%`;
}

// ===================== Percentile Ranking & IPI Engine =====================

export interface IPIScoreResult {
  productId: string;
  hsCode: string;
  productName: string;
  category: string;
  sectorId: string;
  valueScore: number; // 0..100 percentile
  frequencyScore: number; // 0..100 percentile
  quantityScore: number; // 0..100 percentile
  totalScore: number; // weighted 0..100
  priorityCategory: PriorityCategory;
  rank: number;
  valueNGN: number;
  frequency: number;
  quantityKG: number;
}

function percentileRanks(values: number[]): number[] {
  const n = values.length;
  if (n === 0) return [];
  if (n === 1) return [100];
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(n).fill(0);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && indexed[j + 1].v === indexed[i].v) j++;
    const avgPos = (i + j) / 2;
    const pct = (avgPos / (n - 1)) * 100;
    for (let k = i; k <= j; k++) ranks[indexed[k].i] = Number(pct.toFixed(2));
    i = j + 1;
  }
  return ranks;
}

export function classifyPriority(score: number): PriorityCategory {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 40) return 'Moderate';
  if (score >= 20) return 'Low';
  return 'Very Low';
}

export function computeIPIScores(
  products: ImportProduct[],
  weights: IPIWeights,
): IPIScoreResult[] {
  if (products.length === 0) return [];
  const totalW = weights.value + weights.frequency + weights.quantity || 100;
  const wV = weights.value / totalW;
  const wF = weights.frequency / totalW;
  const wQ = weights.quantity / totalW;

  const vRanks = percentileRanks(products.map((p) => p.valueNGN));
  const fRanks = percentileRanks(products.map((p) => p.frequency));
  const qRanks = percentileRanks(products.map((p) => p.quantityKG));

  const scored = products.map((p, i) => {
    const total = Number((vRanks[i] * wV + fRanks[i] * wF + qRanks[i] * wQ).toFixed(2));
    return {
      productId: p.id,
      hsCode: p.hsCode,
      productName: p.name,
      category: p.category,
      sectorId: p.sectorId,
      valueScore: vRanks[i],
      frequencyScore: fRanks[i],
      quantityScore: qRanks[i],
      totalScore: total,
      priorityCategory: classifyPriority(total),
      rank: 0,
      valueNGN: p.valueNGN,
      frequency: p.frequency,
      quantityKG: p.quantityKG,
    };
  });

  scored.sort((a, b) => b.totalScore - a.totalScore);
  scored.forEach((row, idx) => {
    row.rank = idx + 1;
  });
  return scored;
}

// ===================== ISPI Engine (delegated to centralised compatibility-gated service) =====================
import {
  classifyISPIValue,
  calculateDataCompleteness,
  calculateOpportunityISPI,
} from './scoring/substitutionPotentialIndex';
import { formatScoreOrNA } from './scoring/eligibilityRules';

export { formatScoreOrNA };

export function classifyISPI(score: number): ISPIClassification {
  return classifyISPIValue(score);
}

export function computeISPIFromCriteria(
  criteria: ISPICriterionScore[],
  weightOverrides?: Record<string, number>,
): {
  totalScore: number;
  classification: ISPIClassification;
  completenessPct: number;
  breakdown: (ISPICriterionScore & { effectiveWeight: number; contribution: number })[];
} {
  const effectiveWeights = criteria.map((c) =>
    weightOverrides && typeof weightOverrides[c.id] === 'number'
      ? weightOverrides[c.id]
      : c.weight,
  );
  const weightSum = effectiveWeights.reduce((a, b) => a + b, 0) || 100;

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
    classification: classifyISPI(rounded),
    completenessPct: calculateDataCompleteness(criteria),
    breakdown,
  };
}

export function computeOpportunityISPI(
  opp: SubstitutionOpportunity,
  weightOverrides?: Record<string, number>,
) {
  return calculateOpportunityISPI(opp, weightOverrides);
}

// ===================== Industrial Capacity Calculations =====================

export function computeManufacturerMetrics(m: Manufacturer) {
  const capacityUtilisationPct =
    m.installedCapacityTonnes > 0
      ? (m.actualProductionTonnes / m.installedCapacityTonnes) * 100
      : 0;
  const unusedCapacityTonnes = Math.max(0, m.installedCapacityTonnes - m.actualProductionTonnes);
  const totalMatCost = m.localMaterialCostNGN + m.importedMaterialCostNGN;
  const localMaterialUtilPct =
    totalMatCost > 0 ? (m.localMaterialCostNGN / totalMatCost) * 100 : 0;
  return {
    capacityUtilisationPct: Number(capacityUtilisationPct.toFixed(1)),
    unusedCapacityTonnes,
    localMaterialUtilPct: Number(localMaterialUtilPct.toFixed(1)),
    totalMaterialCostNGN: totalMatCost,
  };
}

// ===================== Trade Filtering & Aggregation =====================

export function filterProducts(
  products: ImportProduct[],
  filters: GlobalFilters,
): ImportProduct[] {
  return products.filter((p) => {
    if (filters.sectorId !== 'ALL' && p.sectorId !== filters.sectorId) return false;
    if (filters.subsectorId !== 'ALL' && p.subsectorId !== filters.subsectorId) return false;
    if (filters.category !== 'ALL' && p.category !== filters.category) return false;
    if (filters.programmeStatus !== 'ALL' && p.programmeStatus !== filters.programmeStatus)
      return false;
    if (filters.hsPrefix.trim() && !p.hsCode.startsWith(filters.hsPrefix.trim())) return false;
    return true;
  });
}

export function computeProductPeriodTotals(
  product: ImportProduct,
  filters: GlobalFilters,
): { valueNGN: number; valueUSD: number; quantityKG: number; frequency: number; domesticValueNGN: number; domesticQtyKG: number } {
  // When no time filter is applied, return the exact supplied/base 2023-2025 total to preserve reconciliation!
  if (filters.year === 'ALL' && filters.quarter === 'ALL' && filters.month === 'ALL') {
    const dom2325 = product.monthlySeries.filter((pt) => pt.year >= 2023 && pt.year <= 2025);
    return {
      valueNGN: product.valueNGN,
      valueUSD: product.valueUSD,
      quantityKG: product.quantityKG,
      frequency: product.frequency,
      domesticValueNGN: dom2325.reduce((s, x) => s + x.domesticProductionValueNGN, 0),
      domesticQtyKG: dom2325.reduce((s, x) => s + x.domesticProductionKG, 0),
    };
  }

  let pts = product.monthlySeries;
  if (filters.year !== 'ALL') {
    const yr = Number(filters.year);
    pts = pts.filter((pt) => pt.year === yr);
  } else {
    // default to 2023-2025 baseline window if filtering only quarter/month
    pts = pts.filter((pt) => pt.year >= 2023 && pt.year <= 2025);
  }
  if (filters.quarter !== 'ALL') {
    const q = Number(filters.quarter);
    pts = pts.filter((pt) => pt.quarter === q);
  }
  if (filters.month !== 'ALL') {
    const m = Number(filters.month);
    pts = pts.filter((pt) => pt.month === m);
  }

  return pts.reduce(
    (acc, pt) => ({
      valueNGN: acc.valueNGN + pt.valueNGN,
      valueUSD: acc.valueUSD + pt.valueUSD,
      quantityKG: acc.quantityKG + pt.quantityKG,
      frequency: acc.frequency + pt.frequency,
      domesticValueNGN: acc.domesticValueNGN + pt.domesticProductionValueNGN,
      domesticQtyKG: acc.domesticQtyKG + pt.domesticProductionKG,
    }),
    { valueNGN: 0, valueUSD: 0, quantityKG: 0, frequency: 0, domesticValueNGN: 0, domesticQtyKG: 0 },
  );
}

export function buildParetoSeries(
  products: ImportProduct[],
  metric: 'valueNGN' | 'quantityKG' | 'frequency',
  topN = 15,
) {
  const sorted = [...products].sort((a, b) => b[metric] - a[metric]);
  const grandTotal = sorted.reduce((s, p) => s + p[metric], 0) || 1;
  let running = 0;
  return sorted.slice(0, topN).map((p) => {
    running += p[metric];
    return {
      hsCode: p.hsCode,
      name: p.name.length > 26 ? `${p.name.slice(0, 24)}…` : p.name,
      fullName: p.name,
      value: p[metric],
      sharePct: Number(((p[metric] / grandTotal) * 100).toFixed(2)),
      cumulativePct: Number(((running / grandTotal) * 100).toFixed(2)),
    };
  });
}

export function buildHSHierarchy(products: ImportProduct[], digits: 2 | 4 | 6 | 8 | 10) {
  const map = new Map<
    string,
    {
      prefix: string;
      count: number;
      valueNGN: number;
      valueUSD: number;
      quantityKG: number;
      frequency: number;
      sampleDesc: string;
      children: ImportProduct[];
    }
  >();

  for (const p of products) {
    const prefix = p.hsCode.slice(0, digits);
    const cur = map.get(prefix);
    if (cur) {
      cur.count += 1;
      cur.valueNGN += p.valueNGN;
      cur.valueUSD += p.valueUSD;
      cur.quantityKG += p.quantityKG;
      cur.frequency += p.frequency;
      cur.children.push(p);
    } else {
      map.set(prefix, {
        prefix,
        count: 1,
        valueNGN: p.valueNGN,
        valueUSD: p.valueUSD,
        quantityKG: p.quantityKG,
        frequency: p.frequency,
        sampleDesc: p.name,
        children: [p],
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => b.valueNGN - a.valueNGN);
}

// ===================== Scenario Simulator Engine =====================

export interface ScenarioInputs {
  substitutionRatePct: number; // 0..100
  exchangeRateNGNPerUSD: number;
  demandGrowthAnnualPct: number;
  capexPerMillionUSDImport: number;
  jobsPerMillionUSD: number;
  horizonYears: number;
}

export function runScenarioSimulation(
  baselineAnnualImportUSD: number,
  inputs: ScenarioInputs,
) {
  const results = [];
  let cumulativeFxSavedUSD = 0;
  let cumulativeDomesticValueNGN = 0;

  for (let yr = 1; yr <= inputs.horizonYears; yr++) {
    const year = 2026 + yr;
    const ramp = Math.min(1, yr / Math.max(1, inputs.horizonYears - 1));
    const projectedDemandUSD =
      baselineAnnualImportUSD * Math.pow(1 + inputs.demandGrowthAnnualPct / 100, yr);
    const activeSubPct = inputs.substitutionRatePct * (0.35 + 0.65 * ramp);
    const annualSavedUSD = projectedDemandUSD * (activeSubPct / 100);
    const remainingImportUSD = projectedDemandUSD - annualSavedUSD;
    const domesticValueNGN = annualSavedUSD * inputs.exchangeRateNGNPerUSD * 1.18;
    cumulativeFxSavedUSD += annualSavedUSD;
    cumulativeDomesticValueNGN += domesticValueNGN;
    const jobs = Math.round((annualSavedUSD / 1_000_000) * inputs.jobsPerMillionUSD);
    results.push({
      year,
      projectedDemandUSD: Math.round(projectedDemandUSD),
      annualSavedUSD: Math.round(annualSavedUSD),
      remainingImportUSD: Math.round(remainingImportUSD),
      activeSubPct: Number(activeSubPct.toFixed(1)),
      domesticValueNGN: Math.round(domesticValueNGN),
      jobs,
    });
  }

  const targetAnnualSavedUSD = results[results.length - 1]?.annualSavedUSD ?? 0;
  const requiredCapexUSD =
    (targetAnnualSavedUSD / 1_000_000) * inputs.capexPerMillionUSDImport * 1_000_000;
  const paybackYears =
    targetAnnualSavedUSD > 0 ? requiredCapexUSD / (targetAnnualSavedUSD * 0.28) : 0;

  return {
    yearly: results,
    cumulativeFxSavedUSD: Math.round(cumulativeFxSavedUSD),
    cumulativeFxSavedNGN: Math.round(cumulativeFxSavedUSD * inputs.exchangeRateNGNPerUSD),
    cumulativeDomesticValueNGN: Math.round(cumulativeDomesticValueNGN),
    requiredCapexUSD: Math.round(requiredCapexUSD),
    peakJobs: results[results.length - 1]?.jobs ?? 0,
    estimatedPaybackYears: Number(paybackYears.toFixed(1)),
  };
}

// ===================== Advanced Trade Analytics & Product Comparison =====================

export type QuadrantClass =
  | 'Strategic Hotspot'
  | 'Bulk / High Value'
  | 'High-Freq MRO'
  | 'Watchlist';

export interface ProductAnalyticsSnapshot {
  productId: string;
  hsCode: string;
  name: string;
  category: string;
  valueNGN: number;
  valueUSD: number;
  quantityKG: number;
  frequency: number;
  unitValueNGNPerKG: number;
  avgValuePerEventNGN: number;
  yoy2025vs2024Pct: number;
  yoy2024vs2023Pct: number;
  momLatestPct: number;
  shareOfTotalValuePct: number;
  quadrant: QuadrantClass;
}

export function computeProductAnalytics(product: ImportProduct, totalPortfolioNGN: number): ProductAnalyticsSnapshot {
  const sumYear = (yr: number) =>
    product.monthlySeries
      .filter((p) => p.year === yr)
      .reduce((acc, p) => acc + p.valueNGN, 0);

  const y2023 = sumYear(2023);
  const y2024 = sumYear(2024);
  const y2025 = sumYear(2025);
  const yoy25 = y2024 > 0 ? ((y2025 - y2024) / y2024) * 100 : 0;
  const yoy24 = y2023 > 0 ? ((y2024 - y2023) / y2023) * 100 : 0;

  const actual2026 = product.monthlySeries
    .filter((p) => p.year === 2026 && !p.isProjection)
    .sort((a, b) => a.month - b.month);
  const latest = actual2026[actual2026.length - 1];
  const prev = actual2026[actual2026.length - 2];
  const mom = latest && prev && prev.valueNGN > 0 ? ((latest.valueNGN - prev.valueNGN) / prev.valueNGN) * 100 : 0;

  return {
    productId: product.id,
    hsCode: product.hsCode,
    name: product.name,
    category: product.category,
    valueNGN: product.valueNGN,
    valueUSD: product.valueUSD,
    quantityKG: product.quantityKG,
    frequency: product.frequency,
    unitValueNGNPerKG: product.quantityKG > 0 ? product.valueNGN / product.quantityKG : 0,
    avgValuePerEventNGN: product.frequency > 0 ? product.valueNGN / product.frequency : 0,
    yoy2025vs2024Pct: Number(yoy25.toFixed(1)),
    yoy2024vs2023Pct: Number(yoy24.toFixed(1)),
    momLatestPct: Number(mom.toFixed(1)),
    shareOfTotalValuePct: totalPortfolioNGN > 0 ? Number(((product.valueNGN / totalPortfolioNGN) * 100).toFixed(2)) : 0,
    quadrant: 'Watchlist', // filled by computeTradeConcentrationMetrics
  };
}

export function computeTradeConcentrationMetrics(products: ImportProduct[]) {
  const totalValue = products.reduce((s, p) => s + p.valueNGN, 0) || 1;
  const sorted = [...products].sort((a, b) => b.valueNGN - a.valueNGN);

  const top5SharePct = Number(
    ((sorted.slice(0, 5).reduce((s, p) => s + p.valueNGN, 0) / totalValue) * 100).toFixed(1),
  );
  const top10SharePct = Number(
    ((sorted.slice(0, 10).reduce((s, p) => s + p.valueNGN, 0) / totalValue) * 100).toFixed(1),
  );
  const top20SharePct = Number(
    ((sorted.slice(0, 20).reduce((s, p) => s + p.valueNGN, 0) / totalValue) * 100).toFixed(1),
  );

  // Herfindahl-Hirschman Index (0..10000 scale)
  const hhiProduct = Math.round(
    products.reduce((s, p) => {
      const sharePct = (p.valueNGN / totalValue) * 100;
      return s + sharePct * sharePct;
    }, 0),
  );

  // Median thresholds for strategic quadrant classification
  const valSorted = products.map((p) => p.valueNGN).sort((a, b) => a - b);
  const freqSorted = products.map((p) => p.frequency).sort((a, b) => a - b);
  const valueThreshold = valSorted[Math.floor(valSorted.length * 0.72)] ?? 0;
  const freqThreshold = freqSorted[Math.floor(freqSorted.length * 0.72)] ?? 0;

  const snapshots: ProductAnalyticsSnapshot[] = products.map((p) => {
    const snap = computeProductAnalytics(p, totalValue);
    const highVal = p.valueNGN >= valueThreshold;
    const highFreq = p.frequency >= freqThreshold;
    snap.quadrant =
      highVal && highFreq
        ? 'Strategic Hotspot'
        : highVal
        ? 'Bulk / High Value'
        : highFreq
        ? 'High-Freq MRO'
        : 'Watchlist';
    return snap;
  });

  // Portfolio YoY (2025 vs 2024)
  const sumAllYear = (yr: number) =>
    products.reduce(
      (s, p) => s + p.monthlySeries.filter((pt) => pt.year === yr).reduce((a, x) => a + x.valueNGN, 0),
      0,
    );
  const total2024 = sumAllYear(2024) || 1;
  const total2025 = sumAllYear(2025);
  const portfolioYoYPct = Number((((total2025 - total2024) / total2024) * 100).toFixed(1));

  // Country concentration
  const countryMap = new Map<string, { country: string; valueNGN: number; products: number; topProduct: string; topVal: number }>();
  products.forEach((p) => {
    const shareVal = p.valueNGN / Math.max(1, p.primaryOriginCountries.length);
    p.primaryOriginCountries.forEach((c) => {
      const existing = countryMap.get(c);
      if (existing) {
        existing.valueNGN += shareVal;
        existing.products += 1;
        if (shareVal > existing.topVal) {
          existing.topVal = shareVal;
          existing.topProduct = p.name;
        }
      } else {
        countryMap.set(c, {
          country: c,
          valueNGN: shareVal,
          products: 1,
          topProduct: p.name,
          topVal: shareVal,
        });
      }
    });
  });

  const countryBreakdown = Array.from(countryMap.values())
    .sort((a, b) => b.valueNGN - a.valueNGN)
    .map((c) => ({
      ...c,
      sharePct: Number(((c.valueNGN / totalValue) * 100).toFixed(1)),
    }));

  const hhiCountry = Math.round(
    countryBreakdown.reduce((s, c) => s + c.sharePct * c.sharePct, 0),
  );

  return {
    totalValue,
    top5SharePct,
    top10SharePct,
    top20SharePct,
    hhiProduct,
    hhiCountry,
    concentrationLabel:
      hhiProduct >= 2500
        ? 'Highly Concentrated'
        : hhiProduct >= 1500
        ? 'Moderately Concentrated'
        : 'Diversified Base',
    portfolioYoYPct,
    valueThreshold,
    freqThreshold,
    snapshots,
    countryBreakdown,
  };
}

export function buildMultiProductAnnualSeries(
  products: ImportProduct[],
  metric: 'valueNGN' | 'quantityKG' | 'frequency' | 'domesticValueNGN' = 'valueNGN',
) {
  const years = [2020, 2021, 2022, 2023, 2024, 2025, 2026];
  return years.map((yr) => {
    const row: Record<string, string | number> = { year: String(yr) };
    products.forEach((p) => {
      const pts = p.monthlySeries.filter((x) => x.year === yr);
      let val = 0;
      if (metric === 'valueNGN') val = Number((pts.reduce((a, x) => a + x.valueNGN, 0) / 1e9).toFixed(2));
      else if (metric === 'domesticValueNGN')
        val = Number((pts.reduce((a, x) => a + x.domesticProductionValueNGN, 0) / 1e9).toFixed(2));
      else if (metric === 'quantityKG') val = Math.round(pts.reduce((a, x) => a + x.quantityKG, 0) / 1000);
      else val = pts.reduce((a, x) => a + x.frequency, 0);
      row[p.hsCode] = val;
    });
    return row;
  });
}
