import { NIGERIA_STATES } from './nigeriaStates';
import { CURATED_MAPPING_RULES, getProcessStages } from './knowledgeBase/productMaterialMappings';
import { classifyProductByHS } from '../services/compatibility/productClassificationEngine';
import { evaluateCompatibility } from '../services/compatibility/technicalCompatibilityEngine';
import { calculateComponentEconomicImpact } from '../services/economics/substitutionImpactCalculator';
import { UPDATED_ISPI_CRITERIA_DEFS, UPDATED_ISPI_DEFAULT_WEIGHTS } from '../services/scoring/substitutionPotentialIndex';
import { runFullRelationshipAudit } from '../services/dataQuality/relationshipAudit';
import type { LocalContentItem, ProductMaterialRelationship } from '../types/compatibility';
import type {
  AlertItem,
  AuditLogEntry,
  DataSubmission,
  ImportProduct,
  ImportTransaction,
  InterventionProject,
  ISPICriterionScore,
  MachineryRecord,
  Manufacturer,
  MonthlyTradePoint,
  NISMSState,
  PolicyBrief,
  ProgrammeMilestone,
  ProgrammeStatus,
  RawMaterial,
  RawMaterialCategory,
  ResearchProject,
  SectorDef,
  SubstitutionOpportunity,
  SubstitutionProgramme,
  Supplier,
  TechnologyRecord,
  UploadHistoryItem,
  UserAccount,
} from '../types/nisms';

export const DEMO_DATA_VERSION = 2;

// Deterministic Mulberry32 PRNG — guarantees stable data across renders & reloads
function createRng(seed: number) {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function pickMany<T>(arr: readonly T[], count: number, rng: () => number): T[] {
  const pool = [...arr];
  const out: T[] = [];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const idx = Math.floor(rng() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

export const SECTORS: SectorDef[] = [
  {
    id: 'sec-auto',
    name: 'Automotive & Transport',
    code: 'AUTO',
    description: 'Motor vehicles, spare parts, elastomers, tyres, and transport assemblies.',
    subsectors: [
      { id: 'sub-auto-veh', name: 'Commercial & Passenger Vehicles' },
      { id: 'sub-auto-parts', name: 'Vehicle Parts & Components' },
      { id: 'sub-auto-rubber', name: 'Rubber Seals & Tyres' },
    ],
  },
  {
    id: 'sec-ict',
    name: 'Electrical, ICT & Power',
    code: 'ELCT',
    description: 'Telecom hardware, UPS/power electronics, transformers, solar components, and cables.',
    subsectors: [
      { id: 'sub-ict-net', name: 'Telecom & Data Equipment' },
      { id: 'sub-ict-pwr', name: 'Power Backup & Switchgear' },
      { id: 'sub-ict-cab', name: 'Cables, Conductors & Batteries' },
    ],
  },
  {
    id: 'sec-agro',
    name: 'Agro-Processing & Food',
    code: 'AGRO',
    description: 'Starch, refined oils, grains, dairy ingredients, sugar, and food packaging.',
    subsectors: [
      { id: 'sub-agro-starch', name: 'Starches & Sweeteners' },
      { id: 'sub-agro-oils', name: 'Edible & Industrial Oils' },
      { id: 'sub-agro-grain', name: 'Grains, Flours & Malt' },
    ],
  },
  {
    id: 'sec-chem',
    name: 'Chemicals & Pharmaceuticals',
    code: 'CHEM',
    description: 'Industrial reagents, APIs, activated carbon, paints, coatings, and resins.',
    subsectors: [
      { id: 'sub-chem-api', name: 'Pharmaceutical APIs & Excipients' },
      { id: 'sub-chem-ind', name: 'Industrial Chemicals & Solvents' },
      { id: 'sub-chem-poly', name: 'Resins, Paints & Polymers' },
    ],
  },
  {
    id: 'sec-min',
    name: 'Non-Metallic Minerals & Construction',
    code: 'NMET',
    description: 'Glass, ceramics, calcium carbonate, kaolin fillers, cement additives, and tiles.',
    subsectors: [
      { id: 'sub-min-glass', name: 'Glass & Packaging Containers' },
      { id: 'sub-min-fill', name: 'Industrial Mineral Fillers' },
      { id: 'sub-min-cer', name: 'Ceramics & Refractories' },
    ],
  },
  {
    id: 'sec-met',
    name: 'Metals & Fabrication',
    code: 'METL',
    description: 'Cold-rolled steel, aluminium profiles, fasteners, valves, and industrial machinery.',
    subsectors: [
      { id: 'sub-met-steel', name: 'Steel Sheets, Coils & Rods' },
      { id: 'sub-met-alu', name: 'Aluminium & Non-Ferrous Alloys' },
      { id: 'sub-met-fast', name: 'Fasteners, Pipes & Valves' },
    ],
  },
  {
    id: 'sec-text',
    name: 'Textiles, Leather & Pulp',
    code: 'TEXT',
    description: 'Cotton yarns, industrial fabrics, paper pulp, kraft packaging, and footwear inputs.',
    subsectors: [
      { id: 'sub-text-fab', name: 'Yarns, Fabrics & Dyes' },
      { id: 'sub-text-pulp', name: 'Paper Pulp & Packaging Board' },
      { id: 'sub-text-lth', name: 'Tanned Leather & Footwear Inputs' },
    ],
  },
];

export const DEFAULT_IPI_WEIGHTS = {
  value: 45,
  frequency: 35,
  quantity: 20,
};

export const DEFAULT_ISPI_CRITERIA_DEFS = UPDATED_ISPI_CRITERIA_DEFS;

export const DEFAULT_ISPI_WEIGHTS: Record<string, number> = { ...UPDATED_ISPI_DEFAULT_WEIGHTS };

// Historical reference NGN/USD rates (illustrative annual averages for simulated historical series)
const YEAR_FX_RATE: Record<number, number> = {
  2020: 382,
  2021: 412,
  2022: 438,
  2023: 745,
  2024: 1480,
  2025: 1545,
  2026: 1580,
};

// Reconcile 36 monthly points (2023–2025) so their sums EXACTLY equal the supplied aggregate totals!
function buildExactReconciledSeries(
  totalValueNGN: number,
  totalQuantityKG: number,
  totalFrequency: number,
  baseSubstitutionRate: number,
  rng: () => number,
): MonthlyTradePoint[] {
  const weights2325: number[] = [];
  for (let m = 0; m < 36; m++) {
    const yearIdx = Math.floor(m / 12); // 0=2023, 1=2024, 2=2025
    const seasonality = 0.88 + 0.16 * Math.sin(((m % 12) / 12) * Math.PI * 2) + rng() * 0.14;
    const trendFactor = yearIdx === 0 ? 0.82 : yearIdx === 1 ? 1.04 : 1.14;
    weights2325.push(seasonality * trendFactor);
  }
  const wSum = weights2325.reduce((a, b) => a + b, 0);

  // Allocate exact cents for NGN, exact integers for KG & frequency
  const totalCents = Math.round(totalValueNGN * 100);
  const allocCents: number[] = [];
  const allocQty: number[] = [];
  const allocFreq: number[] = [];
  let sumCents = 0;
  let sumQty = 0;
  let sumFreq = 0;

  for (let i = 0; i < 36; i++) {
    const share = weights2325[i] / wSum;
    if (i < 35) {
      const c = Math.floor(totalCents * share);
      const q = Math.floor(totalQuantityKG * share);
      const f = Math.floor(totalFrequency * share);
      allocCents.push(c);
      allocQty.push(q);
      allocFreq.push(f);
      sumCents += c;
      sumQty += q;
      sumFreq += f;
    } else {
      allocCents.push(totalCents - sumCents);
      allocQty.push(totalQuantityKG - sumQty);
      allocFreq.push(totalFrequency - sumFreq);
    }
  }

  const series: MonthlyTradePoint[] = [];
  const avg2325MonthlyVal = totalValueNGN / 36;
  const avg2325MonthlyQty = totalQuantityKG / 36;
  const avg2325MonthlyFreq = totalFrequency / 36;

  // Build 2020..2022 (simulated historical)
  for (let year = 2020; year <= 2022; year++) {
    const yrScale = year === 2020 ? 0.42 : year === 2021 ? 0.54 : 0.67;
    const fx = YEAR_FX_RATE[year];
    for (let month = 1; month <= 12; month++) {
      const seas = 0.85 + 0.15 * Math.sin((month / 12) * Math.PI * 2) + rng() * 0.1;
      const valNGN = Number((avg2325MonthlyVal * yrScale * seas).toFixed(2));
      const qtyKG = Math.round(avg2325MonthlyQty * (yrScale * 1.15) * seas);
      const freq = Math.max(1, Math.round(avg2325MonthlyFreq * yrScale * seas));
      const subShare = Math.max(0.02, baseSubstitutionRate * (0.55 + (year - 2020) * 0.1));
      const domQty = Math.round(qtyKG * subShare);
      const domVal = Number((valNGN * subShare * 0.88).toFixed(2));
      series.push({
        year,
        month,
        quarter: Math.ceil(month / 3),
        valueNGN: valNGN,
        valueUSD: Number((valNGN / fx).toFixed(2)),
        quantityKG: qtyKG,
        frequency: freq,
        domesticProductionKG: domQty,
        domesticProductionValueNGN: domVal,
        exchangeRate: fx,
        isProjection: false,
      });
    }
  }

  // Build 2023..2025 (exact reconciled to supplied total!)
  for (let i = 0; i < 36; i++) {
    const year = 2023 + Math.floor(i / 12);
    const month = (i % 12) + 1;
    const fx = YEAR_FX_RATE[year];
    const valNGN = allocCents[i] / 100;
    const qtyKG = allocQty[i];
    const freq = allocFreq[i];
    const subShare = Math.max(0.03, baseSubstitutionRate * (0.85 + (i / 36) * 0.25));
    const domQty = Math.round(qtyKG * subShare);
    const domVal = Number((valNGN * subShare * 0.9).toFixed(2));
    series.push({
      year,
      month,
      quarter: Math.ceil(month / 3),
      valueNGN: valNGN,
      valueUSD: Number((valNGN / fx).toFixed(2)),
      quantityKG: qtyKG,
      frequency: freq,
      domesticProductionKG: domQty,
      domesticProductionValueNGN: domVal,
      exchangeRate: fx,
      isProjection: false,
    });
  }

  // Build 2026 (current/latest simulated year with slight substitution momentum)
  for (let month = 1; month <= 12; month++) {
    const seas = 0.87 + 0.14 * Math.sin((month / 12) * Math.PI * 2) + rng() * 0.08;
    const fx = YEAR_FX_RATE[2026];
    const valNGN = Number((avg2325MonthlyVal * 1.12 * seas).toFixed(2));
    const qtyKG = Math.round(avg2325MonthlyQty * 0.96 * seas);
    const freq = Math.max(1, Math.round(avg2325MonthlyFreq * 1.02 * seas));
    const subShare = Math.min(0.65, baseSubstitutionRate * 1.28);
    const domQty = Math.round(qtyKG * subShare);
    const domVal = Number((valNGN * subShare * 0.92).toFixed(2));
    series.push({
      year: 2026,
      month,
      quarter: Math.ceil(month / 3),
      valueNGN: valNGN,
      valueUSD: Number((valNGN / fx).toFixed(2)),
      quantityKG: qtyKG,
      frequency: freq,
      domesticProductionKG: domQty,
      domesticProductionValueNGN: domVal,
      exchangeRate: fx,
      isProjection: month > 10,
    });
  }

  return series;
}

const SUPPLIED_RECORDS = [
  {
    hsCode: '8703332000',
    hsDescription: 'Used diesel vehicles above 2500cc',
    name: 'Used Diesel Vehicles (>2500cc)',
    category: 'Vehicles & Transport',
    sectorId: 'sec-auto',
    subsectorId: 'sub-auto-veh',
    quantityKG: 291192057,
    valueNGN: 1154882014001.99,
    frequency: 123262,
    unit: 'KG / Units',
    origin: ['United States', 'Belgium', 'Germany', 'Japan'],
    customsOffice: 'Tin Can Island Command',
    subRate: 0.08,
  },
  {
    hsCode: '8517620000',
    hsDescription: 'Machines for reception, conversion and transmission of voice, images or data',
    name: 'Telecom & Data Transmission Equipment',
    category: 'ICT & Networking',
    sectorId: 'sec-ict',
    subsectorId: 'sub-ict-net',
    quantityKG: 9614070,
    valueNGN: 979060194241.99,
    frequency: 36264,
    unit: 'KG / Units',
    origin: ['China', 'Netherlands', 'United States', 'South Korea'],
    customsOffice: 'Murtala Muhammed Airport Command',
    subRate: 0.05,
  },
  {
    hsCode: '8704212000',
    hsDescription: 'Used goods transport vehicles',
    name: 'Used Goods Transport Vehicles',
    category: 'Vehicles & Transport',
    sectorId: 'sec-auto',
    subsectorId: 'sub-auto-veh',
    quantityKG: 192390428,
    valueNGN: 160648094210,
    frequency: 35030,
    unit: 'KG / Units',
    origin: ['Belgium', 'Germany', 'United States', 'United Kingdom'],
    customsOffice: 'Apapa Area Command',
    subRate: 0.14,
  },
  {
    hsCode: '4016930000',
    hsDescription: 'Gaskets, washers and other seals',
    name: 'Rubber Gaskets, Washers & Seals',
    category: 'Rubber & Elastomers',
    sectorId: 'sec-auto',
    subsectorId: 'sub-auto-rubber',
    quantityKG: 4004622,
    valueNGN: 54836427831,
    frequency: 34960,
    unit: 'KG',
    origin: ['China', 'India', 'Germany', 'Italy'],
    customsOffice: 'Apapa Area Command',
    subRate: 0.18,
  },
  {
    hsCode: '8708990000',
    hsDescription: 'Other motor vehicle parts',
    name: 'Motor Vehicle Parts & Assemblies',
    category: 'Vehicle Components',
    sectorId: 'sec-auto',
    subsectorId: 'sub-auto-parts',
    quantityKG: 225236673,
    valueNGN: 110742213748,
    frequency: 32386,
    unit: 'KG',
    origin: ['China', 'Japan', 'India', 'South Korea'],
    customsOffice: 'Tin Can Island Command',
    subRate: 0.16,
  },
  {
    hsCode: '8504401000',
    hsDescription: 'Uninterruptible power supply (UPS)',
    name: 'Uninterruptible Power Supply (UPS)',
    category: 'Power Electronics',
    sectorId: 'sec-ict',
    subsectorId: 'sub-ict-pwr',
    quantityKG: 17761475,
    valueNGN: 104972666164,
    frequency: 4681,
    unit: 'KG / Units',
    origin: ['China', 'France', 'India', 'Italy'],
    customsOffice: 'Murtala Muhammed Airport Command',
    subRate: 0.12,
  },
];

// Additional curated Nigerian industrial import catalog (used with deterministic generator to reach 150 total products)
const CATALOG_TEMPLATES: {
  hs: string;
  name: string;
  desc: string;
  cat: string;
  sec: string;
  sub: string;
  baseValNGN: number;
  baseQtyKG: number;
  baseFreq: number;
}[] = [
  { hs: '1108140000', name: 'Manioc (Cassava) Starch', desc: 'Industrial & food-grade cassava starch', cat: 'Starches', sec: 'sec-agro', sub: 'sub-agro-starch', baseValNGN: 48500000000, baseQtyKG: 44000000, baseFreq: 1840 },
  { hs: '3505100000', name: 'Modified Industrial Starch & Dextrins', desc: 'Chemically modified starches for paper & adhesives', cat: 'Starches', sec: 'sec-agro', sub: 'sub-agro-starch', baseValNGN: 92400000000, baseQtyKG: 62000000, baseFreq: 2450 },
  { hs: '2836500000', name: 'Calcium Carbonate (Precipitated)', desc: 'Ultra-fine coated calcium carbonate filler', cat: 'Mineral Fillers', sec: 'sec-min', sub: 'sub-min-fill', baseValNGN: 61200000000, baseQtyKG: 98000000, baseFreq: 3120 },
  { hs: '3802100000', name: 'Activated Carbon', desc: 'Granular & powdered activated carbon for filtration', cat: 'Industrial Chemicals', sec: 'sec-chem', sub: 'sub-chem-ind', baseValNGN: 34800000000, baseQtyKG: 12800000, baseFreq: 2680 },
  { hs: '2507001000', name: 'Kaolinic Clays (Refined)', desc: 'Calcined & washed kaolin for ceramics/paints', cat: 'Mineral Fillers', sec: 'sec-min', sub: 'sub-min-fill', baseValNGN: 26400000000, baseQtyKG: 54000000, baseFreq: 1490 },
  { hs: '7010900000', name: 'Glass Bottles & Pharmaceutical Vials', desc: 'Carboys, bottles, flasks and flint vials', cat: 'Glassware', sec: 'sec-min', sub: 'sub-min-glass', baseValNGN: 71800000000, baseQtyKG: 66000000, baseFreq: 4210 },
  { hs: '1511900000', name: 'Refined Palm Oil & Fractions', desc: 'RBD palm oil, olein and industrial stearin', cat: 'Industrial Oils', sec: 'sec-agro', sub: 'sub-agro-oils', baseValNGN: 348000000000, baseQtyKG: 285000000, baseFreq: 5120 },
  { hs: '4703290000', name: 'Semi-Bleached Chemical Wood Pulp', desc: 'Non-coniferous kraft pulp for paper mills', cat: 'Paper & Pulp', sec: 'sec-text', sub: 'sub-text-pulp', baseValNGN: 83400000000, baseQtyKG: 71000000, baseFreq: 2150 },
  { hs: '4804110000', name: 'Unbleached Kraftliner Paper', desc: 'Corrugating medium & kraft linerboard', cat: 'Paper & Pulp', sec: 'sec-text', sub: 'sub-text-pulp', baseValNGN: 128500000000, baseQtyKG: 118000000, baseFreq: 3890 },
  { hs: '1001990000', name: 'Durum & Bread Wheat Grains', desc: 'Raw wheat grain for flour milling', cat: 'Grains & Flours', sec: 'sec-agro', sub: 'sub-agro-grain', baseValNGN: 892000000000, baseQtyKG: 2150000000, baseFreq: 1940 },
  { hs: '1701140000', name: 'Raw Cane Sugar (For Refining)', desc: 'Bulk raw cane sugar without flavouring', cat: 'Sweeteners', sec: 'sec-agro', sub: 'sub-agro-starch', baseValNGN: 412000000000, baseQtyKG: 980000000, baseFreq: 2210 },
  { hs: '1107100000', name: 'Unroasted Brewing Malt', desc: 'Barley malt for beverage industry', cat: 'Grains & Flours', sec: 'sec-agro', sub: 'sub-agro-grain', baseValNGN: 114000000000, baseQtyKG: 142000000, baseFreq: 1620 },
  { hs: '3004909000', name: 'Essential Generic Medicaments', desc: 'Packaged finished dosage pharmaceuticals', cat: 'Pharmaceuticals', sec: 'sec-chem', sub: 'sub-chem-api', baseValNGN: 512000000000, baseQtyKG: 38000000, baseFreq: 19420 },
  { hs: '2941900000', name: 'Antibiotic APIs & Bulk Actives', desc: 'Active pharmaceutical ingredients for local formulation', cat: 'APIs', sec: 'sec-chem', sub: 'sub-chem-api', baseValNGN: 96000000000, baseQtyKG: 4200000, baseFreq: 3420 },
  { hs: '3901200000', name: 'High-Density Polyethylene (HDPE)', desc: 'Polymer resins for blow-moulding & pipes', cat: 'Polymers', sec: 'sec-chem', sub: 'sub-chem-poly', baseValNGN: 268000000000, baseQtyKG: 195000000, baseFreq: 6840 },
  { hs: '3904100000', name: 'Polyvinyl Chloride (PVC) Resin', desc: 'Suspension grade PVC resin for extrusion', cat: 'Polymers', sec: 'sec-chem', sub: 'sub-chem-poly', baseValNGN: 184000000000, baseQtyKG: 142000000, baseFreq: 4910 },
  { hs: '3206110000', name: 'Titanium Dioxide Pigments', desc: 'High-opacity rutile TiO2 for paints/plastics', cat: 'Coatings', sec: 'sec-chem', sub: 'sub-chem-poly', baseValNGN: 74200000000, baseQtyKG: 24000000, baseFreq: 2810 },
  { hs: '2815110000', name: 'Caustic Soda (Sodium Hydroxide)', desc: 'Solid caustic soda flakes for soap/alumina', cat: 'Industrial Chemicals', sec: 'sec-chem', sub: 'sub-chem-ind', baseValNGN: 58900000000, baseQtyKG: 68000000, baseFreq: 3150 },
  { hs: '2836200000', name: 'Disodium Carbonate (Soda Ash)', desc: 'Dense & light soda ash for glass & detergents', cat: 'Industrial Chemicals', sec: 'sec-chem', sub: 'sub-chem-ind', baseValNGN: 81400000000, baseQtyKG: 148000000, baseFreq: 2760 },
  { hs: '7209160000', name: 'Cold-Rolled Steel Coils', desc: 'Flat-rolled iron/non-alloy steel coils', cat: 'Steel Products', sec: 'sec-met', sub: 'sub-met-steel', baseValNGN: 326000000000, baseQtyKG: 340000000, baseFreq: 5410 },
  { hs: '7210490000', name: 'Galvanised Coated Steel Sheets', desc: 'Zinc-coated flat steel sheets for roofing/auto', cat: 'Steel Products', sec: 'sec-met', sub: 'sub-met-steel', baseValNGN: 248000000000, baseQtyKG: 220000000, baseFreq: 4980 },
  { hs: '7606120000', name: 'Aluminium Alloy Sheets & Plates', desc: 'Rolled aluminium sheets for cans & panels', cat: 'Aluminium', sec: 'sec-met', sub: 'sub-met-alu', baseValNGN: 108000000000, baseQtyKG: 38000000, baseFreq: 2940 },
  { hs: '7318150000', name: 'Threaded Steel Bolts, Nuts & Screws', desc: 'Industrial fasteners and anchors', cat: 'Fasteners', sec: 'sec-met', sub: 'sub-met-fast', baseValNGN: 46800000000, baseQtyKG: 19500000, baseFreq: 14820 },
  { hs: '8481800000', name: 'Industrial Valves & Flow Taps', desc: 'Pressure-reducing & gate valves for piping', cat: 'Valves & Pipes', sec: 'sec-met', sub: 'sub-met-fast', baseValNGN: 92400000000, baseQtyKG: 14200000, baseFreq: 11250 },
  { hs: '8504230000', name: 'Power Transformers (>10,000 kVA)', desc: 'High-voltage dielectric power transformers', cat: 'Power Electronics', sec: 'sec-ict', sub: 'sub-ict-pwr', baseValNGN: 164000000000, baseQtyKG: 26500000, baseFreq: 1420 },
  { hs: '8541430000', name: 'Solar Photovoltaic Modules', desc: 'Assembled monocrystalline PV panels', cat: 'Power Electronics', sec: 'sec-ict', sub: 'sub-ict-pwr', baseValNGN: 214000000000, baseQtyKG: 52000000, baseFreq: 7650 },
  { hs: '8507600000', name: 'Lithium-Ion Storage Batteries', desc: 'Rechargeable Li-ion battery packs for solar/telecom', cat: 'Batteries & Cables', sec: 'sec-ict', sub: 'sub-ict-cab', baseValNGN: 142000000000, baseQtyKG: 21000000, baseFreq: 8420 },
  { hs: '8544490000', name: 'Insulated Electric Conductors & Cables', desc: 'Low & medium voltage insulated copper/alu cables', cat: 'Batteries & Cables', sec: 'sec-ict', sub: 'sub-ict-cab', baseValNGN: 88200000000, baseQtyKG: 24500000, baseFreq: 9640 },
  { hs: '4011200000', name: 'Commercial Truck & Bus Tyres', desc: 'New pneumatic rubber tyres for heavy duty', cat: 'Rubber & Elastomers', sec: 'sec-auto', sub: 'sub-auto-rubber', baseValNGN: 194000000000, baseQtyKG: 68000000, baseFreq: 12460 },
  { hs: '8708300000', name: 'Brakes & Servo-Brakes for Vehicles', desc: 'Disc pads, linings and brake assemblies', cat: 'Vehicle Components', sec: 'sec-auto', sub: 'sub-auto-parts', baseValNGN: 68400000000, baseQtyKG: 22400000, baseFreq: 16840 },
  { hs: '5209420000', name: 'Woven Denim & Cotton Fabrics', desc: 'Heavyweight cotton fabrics (>200g/m2)', cat: 'Textiles', sec: 'sec-text', sub: 'sub-text-fab', baseValNGN: 108000000000, baseQtyKG: 32000000, baseFreq: 6820 },
  { hs: '5407610000', name: 'Non-Textured Polyester Filament Fabrics', desc: 'Synthetic woven fabrics for apparel', cat: 'Textiles', sec: 'sec-text', sub: 'sub-text-fab', baseValNGN: 136000000000, baseQtyKG: 46000000, baseFreq: 7490 },
  { hs: '6907210000', name: 'Glazed Ceramic Floor & Wall Tiles', desc: 'Porcelain & vitrified building tiles', cat: 'Ceramics', sec: 'sec-min', sub: 'sub-min-cer', baseValNGN: 62800000000, baseQtyKG: 128000000, baseFreq: 4820 },
  { hs: '2523290000', name: 'Portland Cement Clinker & Special Cements', desc: 'White & sulphate-resistant specialty cement', cat: 'Ceramics', sec: 'sec-min', sub: 'sub-min-cer', baseValNGN: 54000000000, baseQtyKG: 210000000, baseFreq: 2190 },
  { hs: '0402210000', name: 'Whole Milk Powder (Industrial Bulk)', desc: 'Unsweetened milk powder >1.5% fat', cat: 'Dairy Ingredients', sec: 'sec-agro', sub: 'sub-agro-grain', baseValNGN: 192000000000, baseQtyKG: 58000000, baseFreq: 3180 },
  { hs: '3105200000', name: 'NPK Compound Mineral Fertilisers', desc: 'Blended nitrogen-phosphorus-potassium fertilisers', cat: 'Industrial Chemicals', sec: 'sec-chem', sub: 'sub-chem-ind', baseValNGN: 286000000000, baseQtyKG: 640000000, baseFreq: 2480 },
];

const EXTRA_PRODUCT_NAMES: { prefix: string; names: string[]; sec: string; sub: string; cat: string }[] = [
  { prefix: '8421', names: ['Oil & Fuel Filters', 'Hydraulic Return Filters', 'Air Intake Filter Cartridges', 'Water Purification Membranes', 'Industrial Baghouse Filters', 'Centrifugal Slurry Separators'], sec: 'sec-auto', sub: 'sub-auto-parts', cat: 'Vehicle Components' },
  { prefix: '8708', names: ['Clutch Disc Assemblies', 'Radiator Cooling Cores', 'Suspension Shock Absorbers', 'Steering Rack Units', 'Axle Bearings & Hubs', 'Wheel Rims (Steel & Alloy)', 'Exhaust Silencers & Pipes', 'Dashboard Moulded Panels'], sec: 'sec-auto', sub: 'sub-auto-parts', cat: 'Vehicle Components' },
  { prefix: '4016', names: ['Engine Mount Vibration Dampers', 'Industrial Conveyor Belts', 'Hydraulic Rubber Hoses', 'O-Ring Assortment Kits', 'Elastomer Pipe Couplings'], sec: 'sec-auto', sub: 'sub-auto-rubber', cat: 'Rubber & Elastomers' },
  { prefix: '8537', names: ['Low-Voltage Switchgear Boards', 'Motor Control Centres', 'Automated Distribution Panels', 'PLC Industrial Controllers', 'Circuit Breaker Enclosures', 'Surge Protection Modules'], sec: 'sec-ict', sub: 'sub-ict-pwr', cat: 'Power Electronics' },
  { prefix: '8517', names: ['Fibre Optic Patch Panels', 'Enterprise Network Routers', 'Base Station Transceivers', 'Microwave Radio Links', 'Smart Metering Gateways', 'VoIP Terminal Handsets'], sec: 'sec-ict', sub: 'sub-ict-net', cat: 'ICT & Networking' },
  { prefix: '1515', names: ['Refined Soybean Industrial Oil', 'Crude Cottonseed Oil', 'Sesame Seed Cold-Pressed Oil', 'Hydrogenated Vegetable Shortening', 'Shea Butter Industrial Fractions', 'Groundnut Industrial Oil'], sec: 'sec-agro', sub: 'sub-agro-oils', cat: 'Industrial Oils' },
  { prefix: '1102', names: ['Maize Starch Grits', 'Sorghum Brewing Adjuncts', 'Rice Flour (Food Grade)', 'Potato Starch Flakes', 'Soy Protein Isolate', 'Wheat Gluten Vital Powder', 'Guar Gum Thickener', 'Glucose Syrup (42 DE)'], sec: 'sec-agro', sub: 'sub-agro-starch', cat: 'Starches' },
  { prefix: '2915', names: ['Glacial Acetic Acid', 'Citric Acid Monohydrate', 'Industrial Ethanol (96%)', 'Sodium Benzoate Preservative', 'Isopropyl Alcohol Solvent', 'Glycerol Refined USP', 'Formaldehyde Aqueous Solution', 'Formic Acid (85%)'], sec: 'sec-chem', sub: 'sub-chem-ind', cat: 'Industrial Chemicals' },
  { prefix: '3003', names: ['Paracetamol Bulk API', 'Amoxicillin Trihydrate API', 'Oral Rehydration Salts Mix', 'IV Dextrose Sterile Excipients', 'Empty Hard Gelatin Capsules', 'Microcrystalline Cellulose Binder', 'Pharmaceutical Magnesium Stearate', 'Menthol Crystals USP'], sec: 'sec-chem', sub: 'sub-chem-api', cat: 'APIs' },
  { prefix: '3907', names: ['Bottle-Grade PET Resin', 'Alkyd Paint Resin Binder', 'Polyurethane Foam Prepolymer', 'Polypropylene Homopolymer', 'Masterbatch Colour Concentrates', 'Unsaturated Polyester Resin', 'Epoxy Floor Coating Resin', 'Acrylic Emulsion Latex'], sec: 'sec-chem', sub: 'sub-chem-poly', cat: 'Polymers' },
  { prefix: '7005', names: ['Clear Architectural Float Glass', 'Tinted Solar Control Glass', 'Laminated Safety Windscreens', 'Borosilicate Lab Glass Tubing', 'Insulated Fibreglass Wool'], sec: 'sec-min', sub: 'sub-min-glass', cat: 'Glassware' },
  { prefix: '2508', names: ['Bentonite Drilling Mud Clay', 'Refined Industrial Talc', 'Calcined Gypsum Board Powder', 'Dolomite Fluxing Aggregate', 'Barytes Weighting Agent', 'Feldspar Ceramic Grade', 'Silica Flour (325 Mesh)', 'Mica Insulation Flakes'], sec: 'sec-min', sub: 'sub-min-fill', cat: 'Mineral Fillers' },
  { prefix: '6902', names: ['Alumina Refractory Firebricks', 'Ceramic Electrical Insulators', 'Sanitaryware Porcelain Basins', 'Grinding Media Alumina Balls'], sec: 'sec-min', sub: 'sub-min-cer', cat: 'Ceramics' },
  { prefix: '7214', names: ['High-Tensile Steel Rebar', 'Seamless Carbon Steel Pipes', 'Stainless Steel Food Sheets', 'Wire Rod (Low Carbon)', 'Tinplate Cansheet Coils', 'Angle Iron & Structural Beams', 'Steel Grinding Balls'], sec: 'sec-met', sub: 'sub-met-steel', cat: 'Steel Products' },
  { prefix: '7604', names: ['Aluminium Extruded Window Profiles', 'Aluminium Foil (Packaging Grade)', 'Aluminium Conductor Alloy Rod', 'Copper Cathode Busbars', 'Brass Forging Fittings', 'Zinc Ingots (Galvanising Grade)'], sec: 'sec-met', sub: 'sub-met-alu', cat: 'Aluminium' },
  { prefix: '7326', names: ['Heavy Flange Pipe Couplings', 'High-Pressure Hydraulic Fittings', 'Industrial Wire Mesh Screens', 'Steel Welding Electrodes', 'Pressed Steel Manhole Covers'], sec: 'sec-met', sub: 'sub-met-fast', cat: 'Fasteners' },
  { prefix: '5205', names: ['Combed Cotton Weaving Yarn', 'Viscose Staple Fibre', 'Dyed Twill Workwear Cloth', 'Reactive Textile Dyes', 'Non-Woven Geotextile Rolls', 'Polyester Sewing Thread'], sec: 'sec-text', sub: 'sub-text-fab', cat: 'Textiles' },
  { prefix: '4819', names: ['Duplex Coated Packaging Board', 'Multi-Wall Cement Sack Kraft', 'Tissue Jumbo Parent Rolls', 'Food-Grade Greaseproof Paper', 'Aseptic Liquid Packaging Board'], sec: 'sec-text', sub: 'sub-text-pulp', cat: 'Paper & Pulp' },
  { prefix: '4107', names: ['Wet-Blue Bovine Finished Leather', 'Synthetic Shoe Upper Microfibre', 'Thermoplastic Rubber Shoe Soles', 'Shoe Lasts & Adhesives'], sec: 'sec-text', sub: 'sub-text-lth', cat: 'Leather' },
];

const RAW_MATERIAL_SEED: {
  name: string;
  sci: string;
  cat: RawMaterialCategory;
  state: string;
  lga: string;
  reserves: number;
  prod: number;
  unit: string;
  grade: string;
  price: number;
  apps: string[];
  altVer: RawMaterial['alternativeVerification'];
}[] = [
  { name: 'Cassava Tubers', sci: 'Manihot esculenta', cat: 'Agricultural', state: 'BE', lga: 'Gboko', reserves: 62000000, prod: 59000000, unit: 'Tonnes', grade: 'High-Starch (24–27%)', price: 135000, apps: ['Industrial starch', 'Modified starch', 'Glucose syrup', 'Ethanol'], altVer: 'Commercially Proven' },
  { name: 'Limestone', sci: 'Calcium carbonate (CaCO3)', cat: 'Non-Metallic Minerals', state: 'KG', lga: 'Obajana', reserves: 2300000000, prod: 42000000, unit: 'Tonnes', grade: '96.4% CaCO3', price: 18500, apps: ['Calcium carbonate filler', 'Cement', 'Glass batch', 'Agriculture lime'], altVer: 'Commercially Proven' },
  { name: 'Coconut Shells', sci: 'Cocos nucifera endocarp', cat: 'Industrial Waste', state: 'LA', lga: 'Badagry', reserves: 145000, prod: 112000, unit: 'Tonnes', grade: 'High Fixed Carbon (78%)', price: 95000, apps: ['Activated carbon', 'Biochar', 'Water filtration media'], altVer: 'Pilot Verified' },
  { name: 'Silica Sand', sci: 'Silicon dioxide (SiO2)', cat: 'Non-Metallic Minerals', state: 'ON', lga: 'Igbokoda', reserves: 185000000, prod: 4800000, unit: 'Tonnes', grade: '98.2% SiO2, Low Fe', price: 14500, apps: ['Float glass', 'Container glass', 'Foundry moulds', 'Silica flour'], altVer: 'Commercially Proven' },
  { name: 'Kaolin Clay', sci: 'Al2Si2O5(OH)4', cat: 'Non-Metallic Minerals', state: 'BA', lga: 'Alkaleri', reserves: 300000000, prod: 620000, unit: 'Tonnes', grade: 'Washed >82% brightness', price: 62000, apps: ['Paint extenders', 'Ceramics', 'Paper coating', 'Pharma filler'], altVer: 'Pilot Verified' },
  { name: 'Natural Rubber Latex', sci: 'Hevea brasiliensis', cat: 'Agricultural', state: 'ED', lga: 'Ovia North-East', reserves: 220000, prod: 142000, unit: 'Tonnes', grade: 'TSR-10 / TSR-20', price: 1250000, apps: ['Gaskets & seals', 'Tyres', 'Conveyor belts', 'Auto mounts'], altVer: 'Lab Validated' },
  { name: 'Bamboo Culms', sci: 'Bambusa vulgaris', cat: 'Forest Resources', state: 'CR', lga: 'Ikom', reserves: 1900000, prod: 480000, unit: 'Tonnes', grade: 'Long-fibre structural', price: 48000, apps: ['Paper pulp', 'Packaging board', 'Panel boards', 'Furniture'], altVer: 'Lab Validated' },
  { name: 'Oil Palm Mesocarp & Kernel', sci: 'Elaeis guineensis', cat: 'Agricultural', state: 'AK', lga: 'Uyo', reserves: 15500000, prod: 13800000, unit: 'Tonnes', grade: 'Tenera hybrid FFB', price: 210000, apps: ['Industrial oils', 'Oleochemicals', 'Soap noodles', 'Bio-lubricants'], altVer: 'Commercially Proven' },
  { name: 'Bentonite Clay', sci: 'Montmorillonite', cat: 'Non-Metallic Minerals', state: 'ED', lga: 'Auchi', reserves: 700000000, prod: 180000, unit: 'Tonnes', grade: 'Swelling Index >20', price: 88000, apps: ['Drilling mud', 'Bleaching earth', 'Foundry sand binder'], altVer: 'Lab Validated' },
  { name: 'Barytes', sci: 'Barium sulphate (BaSO4)', cat: 'Non-Metallic Minerals', state: 'NA', lga: 'Azara', reserves: 21000000, prod: 245000, unit: 'Tonnes', grade: 'SG 4.25 API Grade', price: 195000, apps: ['Oilfield drilling', 'Paint pigment', 'Radiation shielding'], altVer: 'Commercially Proven' },
  { name: 'Gypsum', sci: 'CaSO4·2H2O', cat: 'Non-Metallic Minerals', state: 'YO', lga: 'Fika', reserves: 150000000, prod: 390000, unit: 'Tonnes', grade: '88–92% purity', price: 54000, apps: ['Cement retarder', 'Plasterboard', 'Chalk & moulds'], altVer: 'Pilot Verified' },
  { name: 'Feldspar', sci: 'KAlSi3O8', cat: 'Non-Metallic Minerals', state: 'KG', lga: 'Okene', reserves: 120000000, prod: 290000, unit: 'Tonnes', grade: 'Potash Grade', price: 46000, apps: ['Ceramic tiles', 'Glass flux', 'Electrical insulators'], altVer: 'Commercially Proven' },
  { name: 'Dolomite', sci: 'CaMg(CO3)2', cat: 'Non-Metallic Minerals', state: 'OS', lga: 'Oke-Ila', reserves: 95000000, prod: 220000, unit: 'Tonnes', grade: 'MgO 19.5%', price: 32000, apps: ['Steel flux', 'Glassware', 'Refractory lining'], altVer: 'Pilot Verified' },
  { name: 'Talc', sci: 'Mg3Si4O10(OH)2', cat: 'Non-Metallic Minerals', state: 'NI', lga: 'Kagara', reserves: 40000000, prod: 48000, unit: 'Tonnes', grade: 'Industrial Grade', price: 112000, apps: ['Coatings', 'Plastics', 'Ceramics', 'Cosmetics'], altVer: 'Lab Validated' },
  { name: 'Iron Ore', sci: 'Haematite / Magnetite', cat: 'Metallic Minerals', state: 'KG', lga: 'Itakpe', reserves: 3000000000, prod: 1450000, unit: 'Tonnes', grade: '36–63% Fe', price: 78000, apps: ['Steel sheets', 'Rebar', 'Structural beams', 'Castings'], altVer: 'Pilot Verified' },
  { name: 'Tin Ore (Cassiterite)', sci: 'SnO2', cat: 'Metallic Minerals', state: 'PL', lga: 'Jos South', reserves: 180000, prod: 14500, unit: 'Tonnes', grade: '65% Sn concentrate', price: 8200000, apps: ['Tinplate coating', 'Electronic solder', 'Alloys'], altVer: 'Commercially Proven' },
  { name: 'Lead-Zinc Ore', sci: 'Galena / Sphalerite', cat: 'Metallic Minerals', state: 'EB', lga: 'Enyigba', reserves: 14000000, prod: 185000, unit: 'Tonnes', grade: '58% Zn+Pb', price: 1150000, apps: ['Galvanising zinc', 'Batteries', 'Industrial alloys'], altVer: 'Pilot Verified' },
  { name: 'Lithium (Spodumene/Lepidolite)', sci: 'LiAl(SiO3)2', cat: 'Metallic Minerals', state: 'NA', lga: 'Nasarawa Eggon', reserves: 8500000, prod: 64000, unit: 'Tonnes', grade: '2.8–4.5% Li2O', price: 2450000, apps: ['Li-ion battery cells', 'Glass ceramics', 'Lubricants'], altVer: 'Technically Unverified' },
  { name: 'Copper Ore', sci: 'Malachite / Chalcopyrite', cat: 'Metallic Minerals', state: 'BA', lga: 'Toro', reserves: 4200000, prod: 22000, unit: 'Tonnes', grade: '12–18% Cu conc.', price: 2800000, apps: ['Electric cables', 'Transformer windings', 'Busbars'], altVer: 'Technically Unverified' },
  { name: 'Manganese Ore', sci: 'Pyrolusite (MnO2)', cat: 'Metallic Minerals', state: 'KT', lga: 'Kankara', reserves: 6500000, prod: 38000, unit: 'Tonnes', grade: '42% Mn', price: 320000, apps: ['Steel alloying', 'Dry cell batteries', 'Ferrites'], altVer: 'Lab Validated' },
  { name: 'Sorghum Grain', sci: 'Sorghum bicolor', cat: 'Agricultural', state: 'KN', lga: 'Bichi', reserves: 7200000, prod: 6850000, unit: 'Tonnes', grade: 'Red/White Malt Grade', price: 540000, apps: ['Brewing malt', 'Gluten-free flour', 'Syrups'], altVer: 'Commercially Proven' },
  { name: 'Maize Grain', sci: 'Zea mays', cat: 'Agricultural', state: 'KD', lga: 'Zaria', reserves: 12800000, prod: 12200000, unit: 'Tonnes', grade: 'Yellow/White Dry', price: 580000, apps: ['Maize starch', 'Animal feed', 'Glucose syrup'], altVer: 'Commercially Proven' },
  { name: 'Soybean', sci: 'Glycine max', cat: 'Agricultural', state: 'BE', lga: 'Makurdi', reserves: 1400000, prod: 1280000, unit: 'Tonnes', grade: 'Protein >38%', price: 790000, apps: ['Soy protein isolate', 'Industrial oil', 'Alkyd resin'], altVer: 'Commercially Proven' },
  { name: 'Cotton Lint & Seed', sci: 'Gossypium hirsutum', cat: 'Agricultural', state: 'KT', lga: 'Funtua', reserves: 380000, prod: 192000, unit: 'Tonnes', grade: 'Medium Staple', price: 1680000, apps: ['Spinning yarn', 'Denim fabrics', 'Cottonseed oil'], altVer: 'Commercially Proven' },
  { name: 'Sugarcane', sci: 'Saccharum officinarum', cat: 'Agricultural', state: 'KW', lga: 'Bacita', reserves: 2600000, prod: 1750000, unit: 'Tonnes', grade: 'Brix 18–21%', price: 112000, apps: ['Raw sugar', 'Molasses ethanol', 'Bagasse paper'], altVer: 'Pilot Verified' },
  { name: 'Cocoa Beans', sci: 'Theobroma cacao (fermented seed)', cat: 'Agricultural', state: 'ON', lga: 'Idanre', reserves: 410000, prod: 340000, unit: 'Tonnes', grade: 'Grade 1 Fermented Bean', price: 8200000, apps: ['Cocoa butter pressing', 'Cocoa powder', 'Confectionery liquor'], altVer: 'Commercially Proven' },
  { name: 'Cocoa Butter', sci: 'Theobroma cacao lipid fraction', cat: 'Agricultural', state: 'ON', lga: 'Ondo West', reserves: 145000, prod: 52000, unit: 'Tonnes', grade: 'Food / Cosmetic / USP Lipid', price: 14500000, apps: ['Cosmetics & personal care', 'Confectionery', 'Selected topical/suppository pharma excipients'], altVer: 'Commercially Proven' },
  { name: 'Cocoa Powder', sci: 'Theobroma cacao defatted solid', cat: 'Agricultural', state: 'CR', lga: 'Ikom', reserves: 120000, prod: 44000, unit: 'Tonnes', grade: 'Natural / Alkalised Food Grade', price: 6900000, apps: ['Beverages', 'Bakery', 'Confectionery'], altVer: 'Commercially Proven' },
  { name: 'Cocoa Bean Shells', sci: 'Theobroma cacao testa residue', cat: 'Industrial Waste', state: 'ON', lga: 'Akure South', reserves: 65000, prod: 42000, unit: 'Tonnes', grade: 'Dry Lignocellulosic Residue', price: 145000, apps: ['Biomass fuel', 'Mulch & soil amendment', 'Exploratory biochar R&D'], altVer: 'Technically Unverified' },
  { name: 'Cocoa Pod Husks', sci: 'Theobroma cacao pericarp residue', cat: 'Industrial Waste', state: 'OS', lga: 'Ife East', reserves: 380000, prod: 245000, unit: 'Tonnes', grade: 'Dry Agricultural Residue (K-rich)', price: 48000, apps: ['Soil amendments', 'Biomass & potash ash', 'Exploratory composite/carbon R&D'], altVer: 'Lab Validated' },
  { name: 'Shea Nuts', sci: 'Vitellaria paradoxa', cat: 'Forest Resources', state: 'NI', lga: 'Bida', reserves: 620000, prod: 360000, unit: 'Tonnes', grade: 'Fat 48–52%', price: 980000, apps: ['Cosmetics', 'Pharma ointments', 'Food fats'], altVer: 'Commercially Proven' },
  { name: 'Gum Arabic', sci: 'Senegalia senegal', cat: 'Forest Resources', state: 'BO', lga: 'Maiduguri', reserves: 45000, prod: 24000, unit: 'Tonnes', grade: 'Grade 1 Kordofan-eq', price: 2450000, apps: ['Beverage emulsifier', 'Printing inks', 'Pharma binder'], altVer: 'Commercially Proven' },
  { name: 'Hides & Skins (Bovine/Caprine)', sci: 'Animal dermis', cat: 'Agricultural', state: 'KN', lga: 'Challawa', reserves: 125000, prod: 96000, unit: 'Tonnes', grade: 'Wet-blue tannery grade', price: 1920000, apps: ['Finished leather', 'Footwear uppers', 'Auto upholstery'], altVer: 'Commercially Proven' },
  { name: 'Natural Gas Condensate', sci: 'C1–C4 Hydrocarbons', cat: 'Petrochemical Resources', state: 'RI', lga: 'Eleme', reserves: 206000000000, prod: 48000000, unit: 'MCF', grade: 'Sweet Associated Gas', price: 4200, apps: ['Ethylene', 'Polyethylene', 'Fertiliser urea', 'Methanol'], altVer: 'Commercially Proven' },
  { name: 'Bitumen / Tar Sands', sci: 'Heavy hydrocarbon asphalt', cat: 'Petrochemical Resources', state: 'ON', lga: 'Okitipupa', reserves: 42000000000, prod: 120000, unit: 'Tonnes', grade: 'Oil-sand 10–14%', price: 410000, apps: ['Road asphalt', 'Roofing felt', 'Sealants'], altVer: 'Lab Validated' },
  { name: 'Rice Husks', sci: 'Oryza sativa residue', cat: 'Industrial Waste', state: 'KE', lga: 'Argungu', reserves: 3400000, prod: 2900000, unit: 'Tonnes', grade: 'High Silica Ash (90%)', price: 32000, apps: ['Biogenic silica', 'Moulded packaging', 'Biomass fuel'], altVer: 'Lab Validated' },
  { name: 'Sugarcane Bagasse', sci: 'Lignocellulosic fibre', cat: 'Industrial Waste', state: 'AD', lga: 'Numan', reserves: 1150000, prod: 640000, unit: 'Tonnes', grade: 'Moisture <48%', price: 28000, apps: ['Paper pulp', 'Eco-packaging', 'Cogeneration'], altVer: 'Pilot Verified' },
  { name: 'Palm Empty Fruit Bunches', sci: 'EFB biomass', cat: 'Industrial Waste', state: 'IM', lga: 'Ohaji', reserves: 2400000, prod: 1850000, unit: 'Tonnes', grade: 'Cellulose 44%', price: 26000, apps: ['Kraft packaging', 'Fibreboard', 'Organic compost'], altVer: 'Technically Unverified' },
  { name: 'Recycled PET Bottles', sci: 'rPET flakes', cat: 'Recyclable Materials', state: 'LA', lga: 'Ikorodu', reserves: 520000, prod: 215000, unit: 'Tonnes', grade: 'Hot-washed clear flake', price: 640000, apps: ['Polyester yarn', 'Strapping tape', 'rPET bottles'], altVer: 'Commercially Proven' },
  { name: 'Recycled Glass Cullet', sci: 'Mixed / Flint cullet', cat: 'Recyclable Materials', state: 'OG', lga: 'Agbara', reserves: 380000, prod: 145000, unit: 'Tonnes', grade: 'Sorted Flint/Amber', price: 118000, apps: ['Container glass', 'Glass wool', 'Ceramic glaze'], altVer: 'Commercially Proven' },
  { name: 'Scrap Steel & Ferrous Metal', sci: 'Heavy Melting Steel', cat: 'Recyclable Materials', state: 'DE', lga: 'Warri', reserves: 4200000, prod: 1650000, unit: 'Tonnes', grade: 'HMS 1 & 2', price: 495000, apps: ['Reinforcement bars', 'Billets', 'Castings'], altVer: 'Commercially Proven' },
  { name: 'Used Lead-Acid Batteries', sci: 'Recycled Pb grid', cat: 'Recyclable Materials', state: 'OG', lga: 'Ota', reserves: 180000, prod: 88000, unit: 'Tonnes', grade: 'Refined Pb 99.97%', price: 2450000, apps: ['Secondary lead ingots', 'Solar batteries'], altVer: 'Commercially Proven' },
  { name: 'Recycled Aluminium Scrap', sci: 'UBC / Extrusion scrap', cat: 'Recyclable Materials', state: 'AN', lga: 'Nnewi', reserves: 260000, prod: 118000, unit: 'Tonnes', grade: '6063 / 3003 series', price: 2680000, apps: ['Aluminium billets', 'Roofing sheets', 'Cable rod'], altVer: 'Commercially Proven' },
  { name: 'Refractory Fireclay', sci: 'Al2O3·2SiO2', cat: 'Non-Metallic Minerals', state: 'EN', lga: 'Enugu North', reserves: 65000000, prod: 145000, unit: 'Tonnes', grade: 'Al2O3 >32%', price: 72000, apps: ['Kiln bricks', 'Foundry crucibles', 'Furnace linings'], altVer: 'Lab Validated' },
  { name: 'Phosphate Rock', sci: 'Apatite Ca5(PO4)3', cat: 'Non-Metallic Minerals', state: 'SO', lga: 'Dange-Shuni', reserves: 12000000, prod: 95000, unit: 'Tonnes', grade: '28–32% P2O5', price: 96000, apps: ['NPK fertiliser', 'Phosphoric acid', 'Animal feed'], altVer: 'Pilot Verified' },
  { name: 'Titanium Heavy Sands (Ilmenite)', sci: 'FeTiO3', cat: 'Metallic Minerals', state: 'PL', lga: 'Barkin Ladi', reserves: 5400000, prod: 18000, unit: 'Tonnes', grade: '46% TiO2', price: 680000, apps: ['TiO2 paint pigment', 'Welding rods'], altVer: 'Technically Unverified' },
  { name: 'Diatomaceous Earth', sci: 'Biogenic amorphous SiO2', cat: 'Non-Metallic Minerals', state: 'BO', lga: 'Biu', reserves: 38000000, prod: 24000, unit: 'Tonnes', grade: 'High porosity filter', price: 148000, apps: ['Brewery filtration', 'Absorbents', 'Fillers'], altVer: 'Lab Validated' },
  { name: 'Kenaf Bast Fibre', sci: 'Hibiscus cannabinus', cat: 'Agricultural', state: 'OY', lga: 'Ibadan North', reserves: 290000, prod: 48000, unit: 'Tonnes', grade: 'Long bast fibre', price: 620000, apps: ['Jute-eq sacks', 'Paper pulp', 'Auto interior panels'], altVer: 'Pilot Verified' },
  { name: 'Ginger Rhizomes', sci: 'Zingiber officinale', cat: 'Agricultural', state: 'KD', lga: 'Kachia', reserves: 780000, prod: 560000, unit: 'Tonnes', grade: 'Dry split oil >2.5%', price: 1850000, apps: ['Oleoresin extracts', 'Pharma excipients', 'Flavourings'], altVer: 'Commercially Proven' },
  { name: 'Mica Muscovite', sci: 'KAl2(AlSi3O10)(OH)2', cat: 'Non-Metallic Minerals', state: 'EK', lga: 'Ijero', reserves: 1800000, prod: 12000, unit: 'Tonnes', grade: 'Flake grade', price: 240000, apps: ['Electrical insulation', 'Drilling fluid', 'Pearlescent paint'], altVer: 'Technically Unverified' },
  { name: 'Sesame Seed', sci: 'Sesamum indicum', cat: 'Agricultural', state: 'JI', lga: 'Kazaure', reserves: 610000, prod: 495000, unit: 'Tonnes', grade: 'White Export Grade', price: 2150000, apps: ['Specialty oils', 'Cosmetic emollients', 'Bakery'], altVer: 'Commercially Proven' },
  { name: 'Timber Sawdust & Shavings', sci: 'Mixed tropical hardwood', cat: 'Industrial Waste', state: 'ON', lga: 'Ore', reserves: 1650000, prod: 920000, unit: 'Tonnes', grade: 'Dry wood fibre', price: 22000, apps: ['MDF boards', 'Pellets', 'Packaging pulp'], altVer: 'Pilot Verified' },
  { name: 'Zircon Sand', sci: 'ZrSiO4', cat: 'Metallic Minerals', state: 'PL', lga: 'Riyom', reserves: 1250000, prod: 14000, unit: 'Tonnes', grade: '62% ZrO2', price: 1650000, apps: ['Ceramic opacifier', 'Refractory nozzles'], altVer: 'Technically Unverified' },
  { name: 'Castor Oil Seeds', sci: 'Ricinus communis', cat: 'Agricultural', state: 'TA', lga: 'Wukari', reserves: 160000, prod: 42000, unit: 'Tonnes', grade: 'Ricinoleic 85%', price: 1180000, apps: ['Bio-lubricants', 'Polyurethane resins', 'Pharma'], altVer: 'Lab Validated' },
  { name: 'Soda Trona (Kanwa)', sci: 'Na3(CO3)(HCO3)·2H2O', cat: 'Non-Metallic Minerals', state: 'BO', lga: 'Monguno', reserves: 24000000, prod: 62000, unit: 'Tonnes', grade: 'Natural sodium sesquicarbonate', price: 185000, apps: ['Soda ash precursor', 'Glass batch', 'Soap'], altVer: 'Lab Validated' },
  { name: 'Industrial Coal (Sub-bituminous)', sci: 'Carbonaceous mineral', cat: 'Petrochemical Resources', state: 'EN', lga: 'Oji River', reserves: 2700000000, prod: 320000, unit: 'Tonnes', grade: 'Low sulphur <0.6%', price: 68000, apps: ['Process steam', 'Calcination kilns', 'Cement'], altVer: 'Commercially Proven' },
];

const MANUFACTURER_PREFIXES = [
  'Savannah', 'Atlantic', 'Niger', 'Arewa', 'Zaria', 'Benue', 'Lagos', 'Agbara', 'Nnewi', 'Aba',
  'Kaduna', 'Kano', 'Confluence', 'Delta', 'Cross River', 'Ogun', 'Oyo', 'Ilorin', 'Jos', 'Calabar',
  'Maiduguri', 'Bauchi', 'Sokoto', 'Akure', 'Benin', 'Warri', 'Ewekoro', 'Enugu', 'Abakaliki', 'Owerri',
];
const MANUFACTURER_SUFFIXES = [
  'Industrial Works Ltd', 'Agro-Allied Mills PLC', 'Manufacturing Co.', 'Polymers & Chemicals Ltd',
  'Foundry & Fabrication Ltd', 'Components Group', 'Mineral Processing Ltd', 'Packaging Solutions PLC',
  'Power Systems Ltd', 'Pharma Industries Ltd', 'Elastomers & Rubber Ltd', 'Textiles & Fibre PLC',
];

const RESEARCH_INSTITUTIONS = [
  'RMRDC Pilot Plant Division',
  'Federal Institute of Industrial Research, Oshodi (FIIRO)',
  'National Metallurgical Development Centre (NMDC), Jos',
  'Projects Development Institute (PRODA), Enugu',
  'Ahmadu Bello University, Zaria',
  'University of Lagos (Chemical Engineering)',
  'Federal University of Technology, Akure',
  'National Research Institute for Chemical Technology (NARICT)',
  'University of Nigeria, Nsukka',
  'National Agency for Science and Engineering Infrastructure (NASENI)',
];

const INVESTIGATORS = [
  'Dr. Amina Bello', 'Prof. Chinedu Okafor', 'Dr. Tunde Adeyemi', 'Dr. Fatima Usman',
  'Engr. Emeka Nwosu', 'Dr. Zainab Musa', 'Prof. Biodun Ogunleye', 'Dr. Ikenna Eze',
  'Dr. Hauwa Abdullahi', 'Engr. Samuel Danjuma', 'Dr. Ngozi Okoro', 'Dr. Yusuf Garba',
];

const CHALLENGE_POOL = [
  'High diesel/grid power cost',
  'Working capital interest rates',
  'FX volatility on spare parts',
  'Inconsistent raw material grading',
  'Port congestion & haulage delay',
  'Limited laboratory testing certification',
  'Skilled technician shortages',
  'Competition from low-tariff finished imports',
];

const ORIGINS = ['China', 'India', 'Germany', 'United States', 'Belgium', 'Italy', 'South Korea', 'Turkey', 'Netherlands', 'United Kingdom', 'Brazil', 'UAE'];
const CUSTOMS_OFFICES = [
  'Apapa Area Command',
  'Tin Can Island Command',
  'Murtala Muhammed Airport Command',
  'Onne Area II Command',
  'Port Harcourt Area I',
  'Kano/Jigawa Command',
  'Seme Border Command',
];

const PROGRAMME_STATUSES: ProgrammeStatus[] = ['Completed', 'Ongoing', 'Delayed', 'Pending', 'Suspended'];

export const INITIAL_USERS: UserAccount[] = [
  { id: 'usr-1', name: 'Prof. Ibrahim Danladi', email: 'i.danladi@rmrdc-demo.gov.ng', department: 'Office of the Director-General', role: 'Director-General', stateOffice: 'FCT Abuja HQ', active: true, lastActive: '2026-12-25 09:10' },
  { id: 'usr-2', name: 'Dr. Grace Okonkwo', email: 'g.okonkwo@rmrdc-demo.gov.ng', department: 'Planning & Policy Analysis', role: 'Director (Planning & Research)', stateOffice: 'FCT Abuja HQ', active: true, lastActive: '2026-12-25 08:42' },
  { id: 'usr-3', name: 'Mal. Kabir Suleiman', email: 'k.suleiman@rmrdc-demo.gov.ng', department: 'Industrial Economics Unit', role: 'Industrial Economist', stateOffice: 'FCT Abuja HQ', active: true, lastActive: '2026-12-24 16:30' },
  { id: 'usr-4', name: 'Dr. Ngozi Ekechukwu', email: 'n.ekechukwu@rmrdc-demo.gov.ng', department: 'Raw Materials Development', role: 'Research Officer', stateOffice: 'Lagos Zonal Office', active: true, lastActive: '2026-12-24 15:18' },
  { id: 'usr-5', name: 'Mr. Segun Balogun', email: 's.balogun@rmrdc-demo.gov.ng', department: 'Statistical Intelligence', role: 'Data Analyst', stateOffice: 'FCT Abuja HQ', active: true, lastActive: '2026-12-25 07:55' },
  { id: 'usr-6', name: 'Engr. Musa Yakubu', email: 'm.yakubu@rmrdc-demo.gov.ng', department: 'ICT & Systems', role: 'System Administrator', stateOffice: 'FCT Abuja HQ', active: true, lastActive: '2026-12-25 09:05' },
  { id: 'usr-7', name: 'Mrs. Halima Abdulkadir', email: 'h.abdulkadir@rmrdc-demo.gov.ng', department: 'Kano State Coordination', role: 'Research Officer', stateOffice: 'Kano Office', active: true, lastActive: '2026-12-22 14:12' },
  { id: 'usr-8', name: 'Dr. Ovie Oghogho', email: 'o.oghogho@rmrdc-demo.gov.ng', department: 'South-South Mineral Desk', role: 'Industrial Economist', stateOffice: 'Rivers Office', active: false, lastActive: '2026-12-10 11:20' },
];

export function generateSeedState(): NISMSState {
  const rng = createRng(20261225);

  // 1. Suppliers (22)
  const suppliers: Supplier[] = Array.from({ length: 22 }).map((_, i) => {
    const st = NIGERIA_STATES[(i * 3 + 2) % NIGERIA_STATES.length];
    return {
      id: `sup-${i + 1}`,
      name: `${MANUFACTURER_PREFIXES[i % MANUFACTURER_PREFIXES.length]} Resources Supply Ltd`,
      stateCode: st.code,
      stateName: st.name,
      lga: `${st.capital} Central`,
      materialIds: [],
      annualCapacityTonnes: Math.round(5000 + rng() * 95000),
      contactEmail: `supply@resource-${i + 1}.demo.ng`,
      phone: `+234 80${(i % 9) + 1} ${100 + i} ${4000 + i * 17}`,
      verified: rng() > 0.25,
    };
  });

  // 2. Raw Materials (52 records, covering all 7 categories)
  const rawMaterials: RawMaterial[] = RAW_MATERIAL_SEED.map((rm, idx) => {
    const st = NIGERIA_STATES.find((s) => s.code === rm.state) || NIGERIA_STATES[0];
    const supIds = pickMany(suppliers, 1 + Math.floor(rng() * 3), rng).map((s) => s.id);
    const id = `rm-${String(idx + 1).padStart(3, '0')}`;
    supIds.forEach((sid) => {
      const sup = suppliers.find((s) => s.id === sid);
      if (sup) sup.materialIds.push(id);
    });
    return {
      id,
      name: rm.name,
      scientificName: rm.sci,
      category: rm.cat,
      description: `Commercially mapped Nigerian ${rm.name.toLowerCase()} resource located primarily in ${st.name} State (${rm.lga} axis) with industrial applications in ${rm.apps.slice(0, 2).join(' and ')}.`,
      stateCode: st.code,
      stateName: st.name,
      lga: rm.lga,
      latitude: Number((st.lat + (rng() - 0.5) * 0.4).toFixed(4)),
      longitude: Number((st.lng + (rng() - 0.5) * 0.4).toFixed(4)),
      estimatedReserves: rm.reserves,
      annualProduction: rm.prod,
      commerciallyAvailableQty: Math.round(rm.prod * (0.45 + rng() * 0.35)),
      unit: rm.unit,
      qualityGrade: rm.grade,
      physicalProperties: rm.cat === 'Agricultural' ? 'Moisture 8–12%, bulk density 0.55–0.78 g/cm³' : 'Specific gravity 2.1–4.2, granular/crystalline morphology',
      chemicalProperties: `Standard RMRDC assay specification (${rm.grade})`,
      seasonality: rm.cat === 'Agricultural' || rm.cat === 'Forest Resources' ? 'Peak harvest Q3–Q1 (seasonal)' : 'Year-round extraction',
      processingRequirements: rm.cat === 'Non-Metallic Minerals' ? 'Crushing, washing, magnetic beneficiation, micronisation' : rm.cat === 'Agricultural' ? 'Drying, milling, grading, controlled storage' : 'Sorting, thermal/chemical refining',
      localMarketPriceNGN: rm.price,
      industrialApplications: rm.apps,
      supplierIds: supIds,
      linkedProductIds: [],
      alternativeVerification: rm.altVer,
      dataSource: 'RMRDC Raw Materials Audit (Demonstration Dataset)',
      verificationDate: `202${4 + Math.floor(rng() * 2)}-0${1 + Math.floor(rng() * 9)}-15`,
      verificationStatus: rm.altVer === 'Technically Unverified' ? 'Unverified' : rng() > 0.2 ? 'Verified' : 'Pending Review',
    };
  });

  // 3. Imported Products (150 total: 6 exact supplied + 36 curated + 108 generated)
  const products: ImportProduct[] = [];

  // Exact 6 Supplied Records first
  SUPPLIED_RECORDS.forEach((rec, i) => {
    const id = `prd-${String(i + 1).padStart(3, '0')}`;
    const series = buildExactReconciledSeries(
      rec.valueNGN,
      rec.quantityKG,
      rec.frequency,
      rec.subRate,
      rng,
    );
    const totalUSD = series
      .filter((p) => p.year >= 2023 && p.year <= 2025)
      .reduce((acc, p) => acc + p.valueUSD, 0);
    const effectiveFx = totalUSD > 0 ? rec.valueNGN / totalUSD : 1250;
    const cifUSD = totalUSD;
    const fobUSD = totalUSD * 0.91;
    const domDemand = Math.round(rec.quantityKG / 3 / (1 - rec.subRate));
    const domSupply = Math.round(domDemand * rec.subRate);

    products.push({
      id,
      hsCode: rec.hsCode,
      hsDescription: rec.hsDescription,
      hsVersion: 'CET 2022 (10-digit)',
      name: rec.name,
      category: rec.category,
      sectorId: rec.sectorId,
      subsectorId: rec.subsectorId,
      unit: rec.unit,
      quantityKG: rec.quantityKG,
      supplementaryQuantity: Math.round(rec.quantityKG / (rec.hsCode.startsWith('8703') ? 1650 : 12)),
      valueNGN: rec.valueNGN,
      valueUSD: Number(totalUSD.toFixed(2)),
      cifValueUSD: Number(cifUSD.toFixed(2)),
      fobValueUSD: Number(fobUSD.toFixed(2)),
      frequency: rec.frequency,
      exchangeRate: Number(effectiveFx.toFixed(2)),
      primaryOriginCountries: rec.origin,
      topImporters: [
        'Metro Commerce Logistics Ltd',
        'West Coast Industrial Imports',
        'Apex Trade & Distribution Co.',
      ],
      customsOffice: rec.customsOffice,
      dataSource: 'Nigeria Top 150 Most Frequently Imported Products (2023–2025 Supplied Aggregate)',
      provenance: 'Supplied Historical Record',
      verificationStatus: 'Verified',
      assessmentStatus: i === 3 || i === 4 ? 'Approved' : 'Assessed',
      programmeStatus: i === 3 ? 'Ongoing' : i === 4 ? 'Ongoing' : 'Pending',
      domesticDemandKG: domDemand,
      domesticSupplyKG: domSupply,
      localPricePerKG: Number(((rec.valueNGN / rec.quantityKG) * 0.92).toFixed(2)),
      importPricePerKG: Number((rec.valueNGN / rec.quantityKG).toFixed(2)),
      linkedRawMaterialIds: [],
      linkedManufacturerIds: [],
      linkedResearchIds: [],
      targetSubstitutionRate2030: Math.round((rec.subRate + 0.25 + rng() * 0.18) * 100),
      currentSubstitutionRate: Math.round(rec.subRate * 100),
      monthlySeries: series,
      notes: 'Supplied aggregate 2023–2025 reference figure preserved verbatim. Monthly/annual splits are simulated and reconciled exactly to the supplied aggregate.',
    });
  });

  // Curated 36 strategic industrial products
  CATALOG_TEMPLATES.forEach((tpl, i) => {
    const id = `prd-${String(7 + i).padStart(3, '0')}`;
    const subRate = 0.06 + rng() * 0.28;
    const series = buildExactReconciledSeries(
      tpl.baseValNGN,
      tpl.baseQtyKG,
      tpl.baseFreq,
      subRate,
      rng,
    );
    const totalUSD = series
      .filter((p) => p.year >= 2023 && p.year <= 2025)
      .reduce((acc, p) => acc + p.valueUSD, 0);
    const effectiveFx = tpl.baseValNGN / totalUSD;
    const domDemand = Math.round(tpl.baseQtyKG / 3 / (1 - subRate));
    const domSupply = Math.round(domDemand * subRate);

    products.push({
      id,
      hsCode: tpl.hs,
      hsDescription: tpl.desc,
      hsVersion: 'CET 2022 (10-digit)',
      name: tpl.name,
      category: tpl.cat,
      sectorId: tpl.sec,
      subsectorId: tpl.sub,
      unit: 'KG',
      quantityKG: tpl.baseQtyKG,
      supplementaryQuantity: Math.round(tpl.baseQtyKG / 1000),
      valueNGN: tpl.baseValNGN,
      valueUSD: Number(totalUSD.toFixed(2)),
      cifValueUSD: Number(totalUSD.toFixed(2)),
      fobValueUSD: Number((totalUSD * 0.915).toFixed(2)),
      frequency: tpl.baseFreq,
      exchangeRate: Number(effectiveFx.toFixed(2)),
      primaryOriginCountries: pickMany(ORIGINS, 3, rng),
      topImporters: [
        `${pick(MANUFACTURER_PREFIXES, rng)} Trading Ltd`,
        `${pick(MANUFACTURER_PREFIXES, rng)} Imports Co.`,
      ],
      customsOffice: pick(CUSTOMS_OFFICES, rng),
      dataSource: 'IRMS Synthetic Demonstration Catalog (2023–2025)',
      provenance: 'Simulated Historical Record',
      verificationStatus: rng() > 0.2 ? 'Verified' : 'Pending Review',
      assessmentStatus: i < 20 ? 'Approved' : i < 30 ? 'Assessed' : 'In Progress',
      programmeStatus: i < 12 ? pick(['Ongoing', 'Completed', 'Delayed'], rng) : 'None',
      domesticDemandKG: domDemand,
      domesticSupplyKG: domSupply,
      localPricePerKG: Number(((tpl.baseValNGN / tpl.baseQtyKG) * (0.86 + rng() * 0.2)).toFixed(2)),
      importPricePerKG: Number((tpl.baseValNGN / tpl.baseQtyKG).toFixed(2)),
      linkedRawMaterialIds: [],
      linkedManufacturerIds: [],
      linkedResearchIds: [],
      targetSubstitutionRate2030: Math.min(90, Math.round((subRate + 0.3 + rng() * 0.2) * 100)),
      currentSubstitutionRate: Math.round(subRate * 100),
      monthlySeries: series,
      notes: 'Synthetic demonstration record constructed for industrial substitution portfolio analysis.',
    });
  });

  // Remaining 108 products to reach exact 150
  let extraCounter = 0;
  for (const group of EXTRA_PRODUCT_NAMES) {
    for (const itemName of group.names) {
      if (products.length >= 150) break;
      extraCounter++;
      const idx = products.length + 1;
      const hsSuffix = String(100000 + extraCounter * 1379).slice(-6);
      const hsCode = `${group.prefix}${hsSuffix}`;
      const valNGN = Number((6_000_000_000 + Math.pow(rng(), 1.6) * 95_000_000_000).toFixed(2));
      const qtyKG = Math.round(250_000 + Math.pow(rng(), 1.5) * 48_000_000);
      const freq = Math.round(280 + Math.pow(rng(), 1.4) * 8500);
      const subRate = 0.04 + rng() * 0.32;
      const series = buildExactReconciledSeries(valNGN, qtyKG, freq, subRate, rng);
      const totalUSD = series
        .filter((p) => p.year >= 2023 && p.year <= 2025)
        .reduce((acc, p) => acc + p.valueUSD, 0);
      const effectiveFx = valNGN / totalUSD;
      const domDemand = Math.round(qtyKG / 3 / (1 - subRate));

      products.push({
        id: `prd-${String(idx).padStart(3, '0')}`,
        hsCode,
        hsDescription: `${itemName} — industrial & commercial grade`,
        hsVersion: 'CET 2022 (10-digit)',
        name: itemName,
        category: group.cat,
        sectorId: group.sec,
        subsectorId: group.sub,
        unit: 'KG',
        quantityKG: qtyKG,
        supplementaryQuantity: Math.round(qtyKG / 1000),
        valueNGN: valNGN,
        valueUSD: Number(totalUSD.toFixed(2)),
        cifValueUSD: Number(totalUSD.toFixed(2)),
        fobValueUSD: Number((totalUSD * 0.92).toFixed(2)),
        frequency: freq,
        exchangeRate: Number(effectiveFx.toFixed(2)),
        primaryOriginCountries: pickMany(ORIGINS, 3, rng),
        topImporters: [`${pick(MANUFACTURER_PREFIXES, rng)} Distribution Ltd`],
        customsOffice: pick(CUSTOMS_OFFICES, rng),
        dataSource: 'IRMS Synthetic Demonstration Catalog (2023–2025)',
        provenance: 'Simulated Historical Record',
        verificationStatus: rng() > 0.3 ? 'Verified' : rng() > 0.5 ? 'Pending Review' : 'Unverified',
        assessmentStatus: rng() > 0.65 ? 'Assessed' : rng() > 0.4 ? 'In Progress' : 'Not Assessed',
        programmeStatus: 'None',
        domesticDemandKG: domDemand,
        domesticSupplyKG: Math.round(domDemand * subRate),
        localPricePerKG: Number(((valNGN / qtyKG) * (0.88 + rng() * 0.22)).toFixed(2)),
        importPricePerKG: Number((valNGN / qtyKG).toFixed(2)),
        linkedRawMaterialIds: [],
        linkedManufacturerIds: [],
        linkedResearchIds: [],
        targetSubstitutionRate2030: Math.min(85, Math.round((subRate + 0.22 + rng() * 0.22) * 100)),
        currentSubstitutionRate: Math.round(subRate * 100),
        monthlySeries: series,
        notes: 'Synthetic demonstration record for trade concentration and priority screening.',
      });
    }
  }

  // Classify every imported product (RM01–RM10) using HS hierarchy & curated knowledge base
  products.forEach((p) => {
    const cls = classifyProductByHS(p.hsCode);
    p.classification = cls.code;
    p.secondaryApplications = cls.secondaryApplications;
    p.requiresClassificationReview = cls.requiresReview;
  });

  // Build Product–Material Relationships strictly from Curated Knowledge Base (zero random pairing!)
  const relationships: ProductMaterialRelationship[] = [];
  let relCounter = 0;

  for (const prod of products) {
    for (const rule of CURATED_MAPPING_RULES) {
      const exactMatch = rule.hsCode && prod.hsCode === rule.hsCode;
      const prefixMatch =
        rule.hsPrefixes && rule.hsPrefixes.some((pref) => prod.hsCode.startsWith(pref));
      if (!exactMatch && !prefixMatch) continue;

      const rm = rule.rawMaterialNameMatch
        ? rawMaterials.find((r) =>
            r.name.toLowerCase().includes(rule.rawMaterialNameMatch!.toLowerCase()),
          )
        : undefined;

      relCounter++;
      const stages = getProcessStages(rule.processChainKey);
      const evalRes = evaluateCompatibility({
        productName: prod.name,
        hsCode: prod.hsCode,
        productClassification: prod.classification ?? 'RM10',
        rawMaterialName: rm?.name ?? rule.proposedLocalProduct,
        substitutionType: rule.substitutionType,
        compatibilityStatus: rule.compatibilityStatus,
        evidenceSource: rule.evidenceSource,
        evidenceDescription: rule.evidenceDescription,
        evidenceQuality: rule.evidenceQuality,
        requiredMaterialGrade: rule.requiredMaterialGrade,
        relevantQualityRequirements: rule.relevantQualityRequirements,
        requiredProcessingStages: stages,
        expertApprovalStatus:
          rule.compatibilityStatus === 'Verified Compatible'
            ? 'Simulated Approval (Demo)'
            : rule.compatibilityStatus === 'Incompatible'
            ? 'Rejected'
            : 'Pending',
        technicalLimitations: rule.technicalLimitations,
        validationStatus:
          rule.compatibilityStatus === 'Verified Compatible'
            ? 'Verified'
            : rule.compatibilityStatus === 'Incompatible'
            ? 'Rejected'
            : 'Pending Review',
      });

      const relId = `rel-${String(relCounter).padStart(3, '0')}`;
      const rel: ProductMaterialRelationship = {
        id: relId,
        productId: prod.id,
        hsCode: prod.hsCode,
        productName: prod.name,
        productClassification: prod.classification ?? 'RM10',
        sectorId: prod.sectorId,
        subsectorId: prod.subsectorId,
        proposedLocalProduct: rule.proposedLocalProduct,
        rawMaterialId: rm?.id ?? null,
        rawMaterialName: rm?.name ?? rule.proposedLocalProduct,
        substitutionType: evalRes.substitutionType,
        targetComponent: rule.targetComponent,
        materialFunction: rule.materialFunction,
        manufacturingProcess: rule.manufacturingProcess,
        requiredProcessingStages: stages,
        intermediateProducts: rule.intermediateProducts,
        expectedFinalProduct: rule.expectedFinalProduct,
        requiredTechnology: rule.requiredTechnology,
        requiredMachinery: rule.requiredMachinery,
        requiredMaterialGrade: rule.requiredMaterialGrade,
        relevantQualityRequirements: rule.relevantQualityRequirements,
        applicableStandards: rule.applicableStandards,
        industrialApplications: rule.industrialApplications,
        technicalLimitations: rule.technicalLimitations,
        compatibilityStatus: evalRes.status,
        commercialReadiness: rule.commercialReadiness,
        trl: rule.trl,
        evidenceSource: rule.evidenceSource,
        evidenceDescription: rule.evidenceDescription,
        evidenceQuality: rule.evidenceQuality,
        validationStatus:
          evalRes.status === 'Verified Compatible'
            ? 'Verified'
            : evalRes.status === 'Incompatible'
            ? 'Rejected'
            : 'Pending Review',
        workflowStatus:
          evalRes.status === 'Verified Compatible'
            ? 'Eligible Assessment'
            : evalRes.status === 'Incompatible'
            ? 'Rejected'
            : evalRes.status === 'Research Required'
            ? 'Technical Review'
            : 'Evidence Verification',
        assessmentOfficer: INVESTIGATORS[relCounter % INVESTIGATORS.length],
        assessmentDate: '2026-12-20',
        expertApprovalStatus:
          evalRes.status === 'Verified Compatible'
            ? 'Simulated Approval (Demo)'
            : evalRes.status === 'Incompatible'
            ? 'Rejected'
            : 'Pending',
        rejectionReason: rule.rejectionReason,
        linkedResearchIds: [],
        linkedManufacturerIds: [],
        attributableValueSharePct: rule.attributableValueSharePct,
        sourceOrigin: 'Curated Knowledge Base',
        workflowHistory: [
          {
            id: `wh-${relId}-1`,
            timestamp: '2026-12-20 09:00',
            actor: 'IRMS Knowledge Base Engine v2',
            fromStatus: 'New',
            toStatus:
              evalRes.status === 'Verified Compatible'
                ? 'Eligible Assessment'
                : evalRes.status === 'Incompatible'
                ? 'Rejected'
                : 'Technical Review',
            comment: evalRes.recommendation,
          },
        ],
        notes: rule.notes || rule.evidenceDescription,
      };

      relationships.push(rel);

      // Populate bidirectional links ONLY for non-incompatible curated relationships
      if (rm && evalRes.status !== 'Incompatible') {
        if (!prod.linkedRawMaterialIds.includes(rm.id)) prod.linkedRawMaterialIds.push(rm.id);
        if (!rm.linkedProductIds.includes(prod.id)) rm.linkedProductIds.push(prod.id);
      }
    }
  }

  // 4. Manufacturers (60 fictional companies)
  const manufacturers: Manufacturer[] = Array.from({ length: 60 }).map((_, i) => {
    const st = NIGERIA_STATES[(i * 2 + (i % 5)) % NIGERIA_STATES.length];
    const sec = SECTORS[i % SECTORS.length];
    const sub = pick(sec.subsectors, rng);
    const secProducts = products.filter((p) => p.sectorId === sec.id);
    const linked = pickMany(secProducts.length ? secProducts : products, 2 + Math.floor(rng() * 2), rng);
    const installed = Math.round(4500 + rng() * 145000);
    const utilRatio = 0.34 + rng() * 0.56;
    const actual = Math.round(installed * utilRatio);
    const localShare = 0.22 + rng() * 0.62;
    const totalMatTonnes = Math.round(actual * 1.15);
    const localMatTonnes = Math.round(totalMatTonnes * localShare);
    const impMatTonnes = totalMatTonnes - localMatTonnes;
    const localCost = Math.round(localMatTonnes * (280000 + rng() * 620000));
    const impCost = Math.round(impMatTonnes * (540000 + rng() * 980000));

    const id = `mfr-${String(i + 1).padStart(3, '0')}`;
    linked.forEach((lp) => {
      if (!lp.linkedManufacturerIds.includes(id)) lp.linkedManufacturerIds.push(id);
    });

    const hist = [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((yr, yi) => ({
      year: yr,
      capacityTonnes: Math.round(installed * (0.85 + yi * 0.025)),
      productionTonnes: Math.round(actual * (0.68 + yi * 0.055 + (rng() - 0.5) * 0.08)),
    }));

    return {
      id,
      name: `${MANUFACTURER_PREFIXES[i % MANUFACTURER_PREFIXES.length]} ${MANUFACTURER_SUFFIXES[(i * 3) % MANUFACTURER_SUFFIXES.length]}`,
      registrationRef: `RC-${120400 + i * 731}`,
      stateCode: st.code,
      stateName: st.name,
      lga: `${st.capital} Industrial Area`,
      factoryLocation: `Plot ${12 + (i % 45)}, ${st.capital} Industrial Estate`,
      sectorId: sec.id,
      subsectorId: sub.id,
      productsManufactured: linked.map((l) => l.name),
      linkedProductIds: linked.map((l) => l.id),
      installedCapacityTonnes: installed,
      actualProductionTonnes: actual,
      importedMaterialConsumptionTonnes: impMatTonnes,
      localMaterialConsumptionTonnes: localMatTonnes,
      localMaterialCostNGN: localCost,
      importedMaterialCostNGN: impCost,
      machinery: [
        `${sec.code} Primary Processing Line`,
        'Automated Quality Testing Rig',
        'Captive Gas/Solar Hybrid Generator',
      ],
      employment: Math.round(85 + rng() * 1450),
      productionCostNGN: Math.round((localCost + impCost) * 1.38),
      expansionRequirements: pick([
        'Dedicated gas pipeline tie-in & working capital facility',
        'Upgraded drying & moisture control unit',
        'Precision mould & die workshop installation',
        'Additional automated packaging & QC laboratory',
      ], rng),
      operationalChallenges: pickMany(CHALLENGE_POOL, 2 + Math.floor(rng() * 2), rng),
      reportingPeriod: 'FY 2025–2026',
      historicalProduction: hist,
      dataProvenance: 'Demonstration Estimate',
    };
  });

  // 5. Research Projects (linked strictly to validated/indirect/research curated relationships — zero modulo random pairings!)
  const rndCandidates = relationships.filter(
    (r) =>
      r.compatibilityStatus === 'Verified Compatible' ||
      r.compatibilityStatus === 'Conditionally Compatible' ||
      r.compatibilityStatus === 'Research Required' ||
      r.compatibilityStatus === 'Indirect Relationship',
  );
  const researchProjects: ResearchProject[] = rndCandidates.slice(0, 30).map((rel, i) => {
    const prod = products.find((p) => p.id === rel.productId)!;
    const trl = rel.trl ?? 3 + (i % 5);
    const id = `rnd-${String(i + 1).padStart(3, '0')}`;
    if (!prod.linkedResearchIds.includes(id)) prod.linkedResearchIds.push(id);
    rel.linkedResearchIds.push(id);

    const commStatus: ResearchProject['commercialisationStatus'] =
      trl >= 9 ? 'Commercialised' : trl >= 7 ? 'Licensing' : trl >= 5 ? 'Pilot Stage' : trl >= 3 ? 'Lab Prototype' : 'Concept';

    return {
      id,
      title: `Technical Assessment of ${rel.proposedLocalProduct} for ${rel.targetComponent || prod.name}`,
      institution: RESEARCH_INSTITUTIONS[i % RESEARCH_INSTITUTIONS.length],
      principalInvestigator: INVESTIGATORS[i % INVESTIGATORS.length],
      linkedProductId: prod.id,
      hsCode: prod.hsCode,
      proposedLocalSubstitute: rel.proposedLocalProduct,
      findings: `${rel.evidenceDescription} Target specification: ${rel.requiredMaterialGrade}.`,
      budgetNGN: Math.round(45_000_000 + rng() * 240_000_000),
      labValidationStatus: trl >= 8 ? 'Peer Reviewed' : trl >= 6 ? 'Validated' : trl >= 4 ? 'In Progress' : 'Not Started',
      trl,
      pilotPlantAvailable: trl >= 6,
      industrialPartner: manufacturers.find((m) => m.sectorId === prod.sectorId)?.name || manufacturers[i % manufacturers.length].name,
      ipStatus: trl >= 8 ? 'Patented' : trl >= 5 ? 'Pending Patent' : 'Open Public Domain',
      commercialisationStatus: commStatus,
      documents: [`Technical_Dossier_${id}.pdf`, `Spec_Verification_${id}.pdf`],
      yearStarted: 2021 + (i % 5),
    };
  });

  // 6. Technologies (25)
  const technologies: TechnologyRecord[] = Array.from({ length: 25 }).map((_, i) => {
    const sec = SECTORS[i % SECTORS.length];
    const linked = pickMany(products.filter((p) => p.sectorId === sec.id), 2, rng).map((p) => p.id);
    return {
      id: `tech-${String(i + 1).padStart(2, '0')}`,
      name: `${[
        'Hydro-Cyclone Wet Milling',
        'Enzymatic Starch Modification',
        'Continuous Steam Activation',
        'Wet Magnetic Beneficiation',
        'Hot-Mould Elastomer Vulcanisation',
        'Twin-Screw PVC Extrusion',
        'Vacuum Physical Oil Refining',
        'Precision Die & Tooling CNC',
        'Solar Inverter PCB SMT Line',
        'Fibre Pulping Digester',
        'Spray Drying & Encapsulation',
        'Sub-Micron Air Classification',
        'Carbonation PCC Precipitation',
        'Automated Quality Spectrometry',
        'Pyrolysis Biochar Retort',
        'High-Shear Adhesive Blending',
        'Batch Glass Cullet Melting',
        'Centrifugal Decanter Dewatering',
        'Membrane Ultrafiltration',
        'Continuous Fat Splitting',
        'Induction Steel Billet Casting',
        'Battery Pack Laser Welding',
        'Catalytic Esterification Reactor',
        'Leather Chrome-Free Tanning',
        'Smart Metering Firmware Stack',
      ][i]} System`,
      category: sec.name,
      sectorId: sec.id,
      description: `Modular industrial process package enabling domestic manufacturing transition within ${sec.name.toLowerCase()}.`,
      trl: 5 + (i % 5),
      origin: pick(['Indigenous', 'Adapted', 'Imported', 'Hybrid'], rng),
      estimatedCostUSD: Math.round(180000 + rng() * 4800000),
      energyRequirement: `${Math.round(120 + rng() * 2400)} kW continuous`,
      linkedProductIds: linked,
      acquisitionRequirements: pick([
        'Turnkey installation + 12-month operator training',
        'Technology licence agreement + local fabrication drawings',
        'Joint venture equity & spare parts kit',
      ], rng),
      licensor: i % 3 === 0 ? 'NASENI / Local Engineering Consortium' : 'Global Industrial OEM Partner',
    };
  });

  // 7. Machinery Records (30)
  const machinery: MachineryRecord[] = Array.from({ length: 30 }).map((_, i) => {
    const sec = SECTORS[i % SECTORS.length];
    const st = NIGERIA_STATES[(i * 4) % NIGERIA_STATES.length];
    const localFab = rng() > 0.42;
    return {
      id: `mch-${String(i + 1).padStart(2, '0')}`,
      name: `${[
        'Industrial Flash Dryer', 'Raymond Roller Mill', 'Hydraulic Compression Press', 'Banbury Internal Mixer',
        'High-Speed Disperser', 'Rotary Activation Kiln', 'Stainless Jacketed Reactor', 'Magnetic Ore Separator',
        'Twin-Screw Extruder', 'Centrifugal Decanter', 'IS Glass Forming Machine', 'Precision CNC Milling Rig',
        'Automated Corrugator Line', 'Screw Oil Expeller', 'Vacuum Deodoriser Column', 'Ball Mill Classifier',
        'Induction Melting Furnace', 'Spray Dryer Tower', 'Rotary Drum Calciner', 'Baghouse Dust Collector',
        'Tablet Compression Press', 'Fibre Pulp Hydrapulper', 'Air Jet Sieve Analyser', 'Baling Press (Heavy)',
        'Power Winding Machine', 'PCB Reflow Oven', 'Ultrasonic Leak Tester', 'Steam Boiler (10 TPH)',
        'Plate & Frame Filter Press', 'Polymer Blow-Moulding Unit',
      ][i]}`,
      type: `${sec.code} Equipment`,
      sectorId: sec.id,
      capacityRange: `${Math.round(2 + rng() * 18)}–${Math.round(22 + rng() * 45)} tonnes/day`,
      estimatedCostNGN: Math.round(32_000_000 + rng() * 720_000_000),
      localFabricator: localFab ? `${MANUFACTURER_PREFIXES[i % MANUFACTURER_PREFIXES.length]} Machine Tools Ltd` : 'Imported OEM (No local fabricator yet)',
      localFabricationAvailable: localFab,
      stateCode: st.code,
      powerRatingKW: Math.round(35 + rng() * 650),
      leadTimeMonths: localFab ? 3 + (i % 4) : 6 + (i % 8),
      linkedProductIds: pickMany(products.filter((p) => p.sectorId === sec.id), 2, rng).map((p) => p.id),
    };
  });

  // 7b. Local Content Assessments for Finished Products (RM07 / RM08)
  const localContentRecords: LocalContentItem[] = [
    // Used Diesel Vehicles (8703332000) — Illustrative NGN 30M reference unit breakdown
    { id: 'lc-v1', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Engine & Drivetrain Powertrain', componentFunction: 'Propulsion & transmission', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 12500000, importedComponentValueNGN: 12500000, domesticValueAddedNGN: 0, importedMaterialDependencyPct: 100, manufacturingStatus: 'Imported Only', domesticSupplier: 'None (CKD Imported)', countryOfOrigin: 'Japan / Germany', technologyAvailability: 'Not Available', localisationOpportunity: 'Low', containsImportedInputs: true, notes: 'Powertrain & precision machining not yet localised in Nigeria.' },
    { id: 'lc-v2', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Stamped Body Shell & Chassis', componentFunction: 'Structural cabin & frame', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 7200000, importedComponentValueNGN: 6100000, domesticValueAddedNGN: 1100000, importedMaterialDependencyPct: 85, manufacturingStatus: 'Local Assembly', domesticSupplier: 'Domestic CKD Assembly Plants', countryOfOrigin: 'Nigeria / Belgium', technologyAvailability: 'Partial', localisationOpportunity: 'Medium', containsImportedInputs: true, notes: 'SKD/CKD welding & painting locally; flat steel sheets remain imported.' },
    { id: 'lc-v3', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Rubber Seals, Gaskets & Hoses', componentFunction: 'Fluid containment & NVH damping', quantityPerUnit: 1, unit: 'Kit', componentCostNGN: 360000, importedComponentValueNGN: 180000, domesticValueAddedNGN: 180000, importedMaterialDependencyPct: 50, manufacturingStatus: 'Local Component Production', domesticSupplier: 'Edo/Delta Elastomer Processors', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'High', containsImportedInputs: true, notes: 'Attributable share ~1.2% of vehicle value. Synthetic NBR/EPDM additives still imported.' },
    { id: 'lc-v4', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Laminated Windscreens & Glazing', componentFunction: 'Safety glazing', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 600000, importedComponentValueNGN: 600000, domesticValueAddedNGN: 0, importedMaterialDependencyPct: 100, manufacturingStatus: 'Imported Only', domesticSupplier: 'None (Float glass missing)', countryOfOrigin: 'China / Belgium', technologyAvailability: 'Not Available', localisationOpportunity: 'Medium', containsImportedInputs: true, notes: 'Requires domestic float glass & PVB lamination line.' },
    { id: 'lc-v5', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Interior Seating & Leather Trim', componentFunction: 'Cabin comfort & upholstery', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 1450000, importedComponentValueNGN: 720000, domesticValueAddedNGN: 730000, importedMaterialDependencyPct: 50, manufacturingStatus: 'Local Component Production', domesticSupplier: 'Kano/Lagos Trim Cluster', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'High', containsImportedInputs: true, notes: 'Foam & selected leather/fabric trims addressable locally.' },
    { id: 'lc-v6', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Final Vehicle Assembly, QA & Painting', componentFunction: 'SKD/CKD integration', quantityPerUnit: 1, unit: 'Job', componentCostNGN: 4500000, importedComponentValueNGN: 1500000, domesticValueAddedNGN: 3000000, importedMaterialDependencyPct: 33, manufacturingStatus: 'Local Assembly', domesticSupplier: 'NAIDP Licensed Assemblers', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'Medium', containsImportedInputs: true, notes: 'Assembly value-add does NOT make vehicle 100% locally manufactured.' },
    { id: 'lc-v7', productId: 'prd-001', hsCode: '8703332000', productName: 'Used Diesel Vehicles (>2500cc)', componentName: 'Electronics, Wiring & Sensors', componentFunction: 'ECU, safety & electrical distribution', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 3390000, importedComponentValueNGN: 2990000, domesticValueAddedNGN: 400000, importedMaterialDependencyPct: 88, manufacturingStatus: 'Imported Only', domesticSupplier: 'Partial harness assembly', countryOfOrigin: 'Germany / China', technologyAvailability: 'Partial', localisationOpportunity: 'Medium', containsImportedInputs: true, notes: 'ECUs & sensors remain imported.' },
    // UPS (8504401000)
    { id: 'lc-u1', productId: 'prd-006', hsCode: '8504401000', productName: 'Uninterruptible Power Supply (UPS)', componentName: 'Power Electronics PCB & Semiconductors', componentFunction: 'AC/DC conversion & control', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 1850000, importedComponentValueNGN: 1850000, domesticValueAddedNGN: 0, importedMaterialDependencyPct: 100, manufacturingStatus: 'Imported Only', domesticSupplier: 'None (ICs imported)', countryOfOrigin: 'China / Italy', technologyAvailability: 'Not Available', localisationOpportunity: 'Low', containsImportedInputs: true, notes: 'Core IGBTs, MOSFETs & microcontrollers fully imported.' },
    { id: 'lc-u2', productId: 'prd-006', hsCode: '8504401000', productName: 'Uninterruptible Power Supply (UPS)', componentName: 'Battery Energy Storage Pack', componentFunction: 'Backup DC storage', quantityPerUnit: 1, unit: 'Bank', componentCostNGN: 1400000, importedComponentValueNGN: 1120000, domesticValueAddedNGN: 280000, importedMaterialDependencyPct: 80, manufacturingStatus: 'Local Assembly', domesticSupplier: 'Lagos/Ogun Pack Assemblers', countryOfOrigin: 'China / Nigeria', technologyAvailability: 'Partial', localisationOpportunity: 'Medium', containsImportedInputs: true, notes: 'Cells imported; pack assembly & enclosures emerging locally.' },
    { id: 'lc-u3', productId: 'prd-006', hsCode: '8504401000', productName: 'Uninterruptible Power Supply (UPS)', componentName: 'Powder-Coated Steel Enclosure', componentFunction: 'Cabinet protection & earthing', quantityPerUnit: 1, unit: 'Unit', componentCostNGN: 360000, importedComponentValueNGN: 140000, domesticValueAddedNGN: 220000, importedMaterialDependencyPct: 39, manufacturingStatus: 'Local Component Production', domesticSupplier: 'Domestic Sheet Metal Fabricators', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'High', containsImportedInputs: true, notes: 'Fabrication & powder coating local; flat cold-rolled steel imported.' },
    { id: 'lc-u4', productId: 'prd-006', hsCode: '8504401000', productName: 'Uninterruptible Power Supply (UPS)', componentName: 'Copper Transformer Windings', componentFunction: 'Voltage regulation & isolation', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 540000, importedComponentValueNGN: 360000, domesticValueAddedNGN: 180000, importedMaterialDependencyPct: 67, manufacturingStatus: 'Local Component Production', domesticSupplier: 'Nigerian Coil Winders', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'High', containsImportedInputs: true, notes: 'Winding performed locally using imported electrolytic copper wire.' },
    { id: 'lc-u5', productId: 'prd-006', hsCode: '8504401000', productName: 'Uninterruptible Power Supply (UPS)', componentName: 'Integration, Burn-In & QA Testing', componentFunction: 'Final assembly & IEC test', quantityPerUnit: 1, unit: 'Job', componentCostNGN: 350000, importedComponentValueNGN: 50000, domesticValueAddedNGN: 300000, importedMaterialDependencyPct: 14, manufacturingStatus: 'Local Assembly', domesticSupplier: 'Domestic Power Assemblers', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'Completed', containsImportedInputs: false, notes: 'Final SKD assembly & load bank testing.' },
    // Telecom Equipment (8517620000)
    { id: 'lc-t1', productId: 'prd-002', hsCode: '8517620000', productName: 'Telecom & Data Transmission Equipment', componentName: 'RF Modules, SoCs & Optical Transceivers', componentFunction: 'Core signal processing', quantityPerUnit: 1, unit: 'Set', componentCostNGN: 3600000, importedComponentValueNGN: 3600000, domesticValueAddedNGN: 0, importedMaterialDependencyPct: 100, manufacturingStatus: 'Imported Only', domesticSupplier: 'None', countryOfOrigin: 'China / South Korea', technologyAvailability: 'Not Available', localisationOpportunity: 'Low', containsImportedInputs: true, notes: 'Core semiconductor fabrication absent locally.' },
    { id: 'lc-t2', productId: 'prd-002', hsCode: '8517620000', productName: 'Telecom & Data Transmission Equipment', componentName: 'Aluminium Extruded Chassis & Heat Sink', componentFunction: 'Thermal dissipation & IP65 shell', quantityPerUnit: 1, unit: 'Unit', componentCostNGN: 380000, importedComponentValueNGN: 150000, domesticValueAddedNGN: 230000, importedMaterialDependencyPct: 39, manufacturingStatus: 'Local Component Production', domesticSupplier: 'Anambra/Lagos Extrusion Plants', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'High', containsImportedInputs: true, notes: 'High local secondary aluminium potential.' },
    { id: 'lc-t3', productId: 'prd-002', hsCode: '8517620000', productName: 'Telecom & Data Transmission Equipment', componentName: 'Firmware Load, Integration & QA', componentFunction: 'Final SKD integration', quantityPerUnit: 1, unit: 'Job', componentCostNGN: 520000, importedComponentValueNGN: 120000, domesticValueAddedNGN: 400000, importedMaterialDependencyPct: 23, manufacturingStatus: 'Local Assembly', domesticSupplier: 'Lagos/Abuja ICT OEMs', countryOfOrigin: 'Nigeria', technologyAvailability: 'Available', localisationOpportunity: 'Medium', containsImportedInputs: false, notes: 'Final SKD assembly only.' },
  ];

  // 8. Substitution Opportunities (STRICTLY from eligible curated relationships — zero incompatible or random pairs!)
  const eligibleForISPI = relationships.filter(
    (r) =>
      r.compatibilityStatus === 'Verified Compatible' ||
      r.compatibilityStatus === 'Conditionally Compatible',
  );

  // Also include a small explicit set of non-eligible / indirect / research records strictly with null scores so dashboards & filters prove gating works
  const trackedNonEligible = relationships
    .filter(
      (r) =>
        r.compatibilityStatus === 'Indirect Relationship' ||
        r.compatibilityStatus === 'Research Required',
    )
    .slice(0, 6);

  const opportunities: SubstitutionOpportunity[] = [...eligibleForISPI, ...trackedNonEligible].map((rel, i) => {
    const prod = products.find((p) => p.id === rel.productId)!;
    const isVerified = rel.compatibilityStatus === 'Verified Compatible';
    const isConditional = rel.compatibilityStatus === 'Conditionally Compatible';
    const isScoringEligible = isVerified || isConditional;
    const trlBase = rel.trl ?? 5;
    const clampScore = (n: number) => Math.max(25, Math.min(95, Math.round(n)));

    const criteria: ISPICriterionScore[] = DEFAULT_ISPI_CRITERIA_DEFS.map((def, ci) => {
      // Evidence-anchored deterministic scores instead of random/arbitrary import-only scores
      let s = 60;
      if (def.id === 'raw_material') s = rel.rawMaterialId ? (isVerified ? 84 : 72) : 52;
      else if (def.id === 'domestic_capacity') s = rel.commercialReadiness === 'Commercially Proven' ? 82 : rel.commercialReadiness === 'Pilot Validated' ? 62 : 42;
      else if (def.id === 'tech_availability') s = rel.requiredTechnology.length ? (trlBase >= 8 ? 78 : 60) : 45;
      else if (def.id === 'cost_competitiveness') s = isVerified ? 74 : 58;
      else if (def.id === 'import_spend') s = Math.min(92, Math.max(40, Math.round(45 + Math.log10(Math.max(1e6, prod.valueUSD)) * 5)));
      else if (def.id === 'research_readiness') s = Math.min(95, trlBase * 10);
      else if (def.id === 'infrastructure_readiness') s = 54 + (i % 14);
      else if (def.id === 'market_demand') s = 72 + (i % 16);
      else if (def.id === 'strategic_importance') s = prod.provenance === 'Supplied Historical Record' ? 86 : 68 + (i % 15);
      else if (def.id === 'employment_potential') s = 64 + (i % 18);

      return {
        id: def.id,
        name: def.name,
        description: def.description,
        weight: def.defaultWeight,
        score: clampScore(s),
        evidenceSource: isScoringEligible ? rel.evidenceSource : '',
        notes: isScoringEligible
          ? `Scoped strictly to ${rel.targetComponent || prod.name} (${rel.attributableValueSharePct}% attributable share).`
          : 'Pending technical eligibility — scoring withheld.',
        officer: rel.assessmentOfficer,
        dateAssessed: rel.assessmentDate,
      };
    });

    const impact = calculateComponentEconomicImpact({
      annualProductImportUSD: prod.valueUSD / 3,
      attributableValueSharePct: rel.attributableValueSharePct,
      targetReplacementSharePct: isVerified ? 45 : 30,
      additionalImportedInputPct: rel.substitutionType === 'TYPE_1_DIRECT_PRODUCT' ? 28 : 18,
      compatibilityStatus: rel.compatibilityStatus,
      substitutionType: rel.substitutionType,
      hasEconomicData: isScoringEligible,
    });

    const approvalStatus: SubstitutionOpportunity['approvalStatus'] = isVerified
      ? i < 10
        ? 'Converted'
        : 'Approved'
      : isConditional
      ? 'Submitted'
      : 'Draft';

    return {
      id: `opp-${String(i + 1).padStart(3, '0')}`,
      productId: prod.id,
      hsCode: prod.hsCode,
      productName: prod.name,
      sectorId: prod.sectorId,
      subsectorId: prod.subsectorId,
      rawMaterialId: rel.rawMaterialId || 'DIRECT-LOCAL',
      rawMaterialName: rel.rawMaterialName,
      relationshipId: rel.id,
      substitutionType: rel.substitutionType,
      compatibilityStatus: rel.compatibilityStatus,
      eligibleForScoring: isScoringEligible,
      allowFinalApproval: isVerified && rel.expertApprovalStatus !== 'Pending',
      dataCompletenessPct: isVerified ? 100 : isConditional ? 80 : 40,
      outstandingRequirements: isVerified ? [] : rel.technicalLimitations,
      attributableValueSharePct: rel.attributableValueSharePct,
      title: `${rel.proposedLocalProduct} → ${rel.targetComponent || prod.name}`,
      summary: `${rel.materialFunction} Scope capped at ${rel.attributableValueSharePct}% attributable product/component value.`,
      criteria,
      estimatedCapexUSD: Math.round(
        Math.max(2_500_000, ((prod.valueUSD / 3) * (rel.attributableValueSharePct / 100)) * 0.45),
      ),
      estimatedAnnualFxSavingsUSD: impact.grossAttributableReplacementUSD,
      importedInputDeductionUSD: impact.importedInputDeductionUSD ?? 0,
      netAnnualFxSavingsUSD: impact.netForeignExchangeSavingsUSD,
      estimatedJobsCreated: Math.round(180 + Math.min(2800, rel.attributableValueSharePct * 24)),
      paybackYears: impact.netForeignExchangeSavingsUSD ? Number((2.6 + (i % 6) * 0.45).toFixed(1)) : null,
      strengths: [
        rel.evidenceDescription,
        `Scoped accurately (${rel.substitutionType.replace(/_/g, ' ')})`,
      ],
      weaknesses: rel.technicalLimitations.length
        ? rel.technicalLimitations
        : ['Elevated captive energy and finance costs'],
      recommendedInterventions: [
        'Validate application-specific standards & batch QC certification',
        'Close missing domestic intermediate processing capacity gaps',
        'Deploy targeted concessional credit tied to verified domestic value added',
      ],
      approvalStatus,
      officer: rel.assessmentOfficer,
      lastUpdated: rel.assessmentDate,
      provenance: 'Demonstration Estimate',
    };
  });

  // Reset product programmeStatus before mapping verified programmes
  products.forEach((p) => {
    p.programmeStatus = 'None';
  });

  // 9. Substitution Programmes (created strictly from Verified / Conditionally Compatible opportunities — zero incompatible vehicle programmes!)
  const prgEligible = opportunities.filter((o) => o.eligibleForScoring && o.estimatedAnnualFxSavingsUSD !== null);
  const programmes: SubstitutionProgramme[] = prgEligible.slice(0, 15).map((opp, i) => {
    const prod = products.find((p) => p.id === opp.productId)!;
    const status = i < 3 ? 'Completed' : i < 10 ? 'Ongoing' : i < 13 ? 'Delayed' : i === 13 ? 'Pending' : 'Suspended';
    // Component-level baseline USD prevents inflating finished goods savings!
    const attributableShare = (opp.attributableValueSharePct ?? 100) / 100;
    const baselineUSD = Math.round((prod.valueUSD / 3) * attributableShare);
    const baselinePct = prod.currentSubstitutionRate;
    const targetPct = Math.min(85, baselinePct + 20 + (i % 15));
    const progressFactor = status === 'Completed' ? 1.0 : status === 'Ongoing' ? 0.56 + rng() * 0.25 : status === 'Delayed' ? 0.28 + rng() * 0.16 : 0.12;
    const actualPct = Math.min(targetPct + 2, Math.round(baselinePct + (targetPct - baselinePct) * progressFactor));
    const budgetNGN = Math.round(950_000_000 + rng() * 4_200_000_000);
    const expNGN = Math.round(budgetNGN * Math.min(0.98, progressFactor * (0.85 + rng() * 0.18)));
    const estFx = opp.netAnnualFxSavingsUSD ?? Math.round(baselineUSD * ((targetPct - baselinePct) / 100) * 0.78);
    const verFx = Math.round(estFx * progressFactor * (status === 'Completed' ? 0.92 : 0.68));
    const pMfrs = manufacturers.filter((m) => m.sectorId === prod.sectorId).slice(0, 4).map((m) => m.id);
    const id = `prg-${String(i + 1).padStart(2, '0')}`;
    opp.programmeId = id;
    opp.approvalStatus = 'Converted';
    prod.programmeStatus = status;

    return {
      id,
      code: `IRMS-PRG-${String(2024 + (i % 2))}-${String(i + 1).padStart(2, '0')}`,
      name: `National ${opp.rawMaterialName.split('(')[0].trim()} → ${prod.name.split('(')[0].trim()} Programme`,
      sectorId: prod.sectorId,
      productIds: [prod.id],
      leadDepartment: pick([
        'Raw Materials Development Dept.',
        'Industrial Development & Extension',
        'Technology Development & Innovation',
        'Planning & Policy Analysis',
      ], rng),
      manager: opp.officer,
      status,
      approvalStatus: status === 'Pending' ? 'Pending Approval' : 'Approved',
      startYear: 2023 + (i % 2),
      endYear: 2028 + (i % 3),
      baselineImportUSD: baselineUSD,
      baselineSubstitutionPct: baselinePct,
      targetSubstitutionPct: targetPct,
      actualSubstitutionPct: actualPct,
      budgetNGN,
      expenditureNGN: expNGN,
      estimatedFxSavingsUSD: estFx,
      verifiedFxSavingsUSD: verFx,
      participatingManufacturerIds: pMfrs,
      jobsTarget: opp.estimatedJobsCreated,
      jobsActual: Math.round(opp.estimatedJobsCreated * progressFactor),
      provenance: 'Verified Demonstration Outcome',
      description: `Component-scoped substitution programme attributing ${(attributableShare * 100).toFixed(0)}% of HS ${prod.hsCode} import value to ${opp.rawMaterialName}.`,
      evidenceNotes: 'Net FX savings deduct estimated imported production inputs and exclude unrelated finished product value.',
    };
  });

  // 10. Intervention Projects (30 projects across programmes)
  const projects: InterventionProject[] = Array.from({ length: 30 }).map((_, i) => {
    const prg = programmes[i % programmes.length];
    const st = NIGERIA_STATES[(i * 3) % NIGERIA_STATES.length];
    const status = i < 6 ? 'Completed' : i < 20 ? 'Ongoing' : i < 25 ? 'Delayed' : i < 28 ? 'Pending' : 'Suspended';
    const progress = status === 'Completed' ? 100 : status === 'Ongoing' ? 40 + Math.round(rng() * 50) : status === 'Delayed' ? 18 + Math.round(rng() * 32) : 10;
    const budget = Math.round(280_000_000 + rng() * 1_850_000_000);
    const id = `prj-${String(i + 1).padStart(2, '0')}`;

    const actionType = [
      'Pilot Processing Line Upgrade',
      'Raw Material Aggregation Hub',
      'Testing & QA Laboratory Commissioning',
      'Local Machinery Fabrication Grant',
      'Manufacturer Energy Efficiency Retrofit',
      'Industrial Skills & Tooling Bootcamp',
    ][i % 6];

    return {
      id,
      code: `INT-${String(i + 1).padStart(3, '0')}`,
      programmeId: prg.id,
      title: `${st.name} ${actionType}`,
      sectorId: prg.sectorId,
      stateCode: st.code,
      owner: INVESTIGATORS[(i * 2) % INVESTIGATORS.length],
      status,
      priority: i < 8 ? 'Critical' : i < 18 ? 'High' : i < 26 ? 'Medium' : 'Low',
      startDate: `2024-0${1 + (i % 9)}-01`,
      endDate: `202${6 + (i % 2)}-1${i % 2}-15`,
      progressPct: progress,
      budgetNGN: budget,
      expenditureNGN: Math.round(budget * (progress / 100) * (0.88 + rng() * 0.18)),
      riskLevel: status === 'Delayed' || status === 'Suspended' ? 'High' : rng() > 0.55 ? 'Medium' : 'Low',
      riskSummary: status === 'Delayed'
        ? 'Equipment customs clearance and captive power tie-in delayed by 4 months.'
        : 'Routine procurement and FX pricing risks under active mitigation.',
      tasks: [
        { id: `${id}-t1`, title: 'Baseline technical audit & BoQ', assignee: INVESTIGATORS[i % INVESTIGATORS.length], status: 'Done', dueDate: '2025-02-28' },
        { id: `${id}-t2`, title: 'Vendor procurement & fabrication', assignee: INVESTIGATORS[(i + 1) % INVESTIGATORS.length], status: progress >= 60 ? 'Done' : 'In Progress', dueDate: '2026-06-30' },
        { id: `${id}-t3`, title: 'Site installation & commissioning', assignee: INVESTIGATORS[(i + 2) % INVESTIGATORS.length], status: progress === 100 ? 'Done' : progress >= 60 ? 'In Progress' : 'Todo', dueDate: '2026-11-15' },
        { id: `${id}-t4`, title: 'Substitution verification report', assignee: INVESTIGATORS[(i + 3) % INVESTIGATORS.length], status: progress === 100 ? 'Done' : 'Todo', dueDate: '2027-01-31' },
      ],
      objectives: `Deliver measurable domestic capacity increase supporting ${prg.name}.`,
    };
  });

  // 11. Programme Milestones (105 milestones — 7 per programme)
  const milestones: ProgrammeMilestone[] = [];
  const milestoneTemplates = [
    'Baseline import & raw material audit signed off',
    'Feasibility & ISPI scoring approved by Management',
    'Participating manufacturers MoU executed',
    'Pilot processing / tooling line commissioned',
    'Quality standards certification (SON/NAFDAC)',
    'First commercial domestic batch verified',
    'Mid-term FX savings & impact evaluation',
  ];
  programmes.forEach((prg, pi) => {
    milestoneTemplates.forEach((tpl, mi) => {
      const prj = projects[(pi * 2 + (mi % 2)) % projects.length];
      const status: ProgrammeMilestone['status'] =
        prg.status === 'Completed'
          ? 'Completed'
          : mi < 2
          ? 'Completed'
          : mi < 4
          ? prg.status === 'Delayed' ? 'Delayed' : 'In Progress'
          : mi === 4 && prg.status === 'Ongoing'
          ? 'In Progress'
          : 'Pending';

      milestones.push({
        id: `ms-${String(milestones.length + 1).padStart(3, '0')}`,
        programmeId: prg.id,
        projectId: prj.id,
        title: tpl,
        owner: INVESTIGATORS[(pi + mi) % INVESTIGATORS.length],
        dueDate: `202${4 + Math.min(3, Math.floor((mi + 1) / 2))}-${String(((mi * 2) % 12) + 1).padStart(2, '0')}-20`,
        completedDate: status === 'Completed' ? `202${4 + Math.floor(mi / 3)}-${String(((mi * 2) % 11) + 1).padStart(2, '0')}-14` : undefined,
        status,
        completionPct: status === 'Completed' ? 100 : status === 'In Progress' ? 55 : status === 'Delayed' ? 25 : 0,
        deliverable: `Signed RMRDC verification dossier for stage ${mi + 1}`,
      });
    });
  });

  // 12. Sample individual import transactions (kept clearly distinct from aggregate product rows)
  const transactions: ImportTransaction[] = [];
  for (let i = 0; i < 180; i++) {
    const prod = products[i % 45];
    const yr = 2023 + (i % 4);
    const mo = 1 + (i % 12);
    const st = NIGERIA_STATES[(i * 5) % NIGERIA_STATES.length];
    const qty = Math.max(500, Math.round((prod.quantityKG / 36) * (0.04 + rng() * 0.14)));
    const unitNGN = prod.valueNGN / prod.quantityKG;
    const valNGN = Number((qty * unitNGN).toFixed(2));
    const fx = YEAR_FX_RATE[yr];
    const valUSD = Number((valNGN / fx).toFixed(2));
    transactions.push({
      id: `txn-${String(i + 1).padStart(4, '0')}`,
      reference: `NCS-${yr}-${String(104200 + i * 37)}`,
      productId: prod.id,
      hsCode: prod.hsCode,
      hsDescription: prod.hsDescription,
      productName: prod.name,
      sectorId: prod.sectorId,
      subsectorId: prod.subsectorId,
      category: prod.category,
      quantityKG: qty,
      supplementaryQuantity: Math.max(1, Math.round(qty / 1000)),
      unit: prod.unit,
      valueNGN: valNGN,
      valueUSD: valUSD,
      cifValueUSD: valUSD,
      fobValueUSD: Number((valUSD * 0.91).toFixed(2)),
      frequency: 1,
      countryOfOrigin: pick(prod.primaryOriginCountries, rng),
      importer: pick(prod.topImporters, rng),
      stateCode: st.code,
      customsOffice: prod.customsOffice,
      exchangeRate: fx,
      month: mo,
      quarter: Math.ceil(mo / 3),
      year: yr,
      dataSource: 'Simulated Customs Declaration Sample (Non-Aggregated)',
      provenance: 'Simulated Historical Record',
      verificationStatus: rng() > 0.2 ? 'Verified' : 'Pending Review',
      isAggregateParent: false,
    });
  }

  // 13. Alerts & Notifications
  const alerts: AlertItem[] = [
    { id: 'alt-1', type: 'Intervention', severity: 'Critical', title: 'High Import Outflow: HS 8703332000', message: 'Used diesel vehicles (>2500cc) remain #1 by value (₦1.15T) and frequency (123,262 events) in the supplied 2023–2025 dataset.', date: '2026-12-25', read: false, linkTo: '/products/prd-001' },
    { id: 'alt-2', type: 'Delay', severity: 'Warning', title: 'Delayed Programme Milestone', message: '3 substitution programmes report delayed commissioning milestones tied to power tie-in and equipment clearance.', date: '2026-12-23', read: false, linkTo: '/programmes' },
    { id: 'alt-3', type: 'Target Achieved', severity: 'Success', title: 'Batch Verification Complete', message: 'Domestic gasket and seal pilot batch (HS 4016930000) achieved 88% tensile equivalence in lab validation.', date: '2026-12-21', read: false, linkTo: '/monitoring' },
    { id: 'alt-4', type: 'Opportunity', severity: 'Info', title: 'New High-ISPI Opportunity Ready', message: 'Modified Industrial Starch (HS 3505100000) scored above 78 on ISPI and is awaiting management approval.', date: '2026-12-19', read: true, linkTo: '/substitution/opportunities' },
    { id: 'alt-5', type: 'Submission', severity: 'Info', title: 'Manufacturer Return Submitted', message: 'Agbara Agro-Allied Mills PLC submitted FY 2026 Q4 capacity utilisation and local sourcing figures.', date: '2026-12-18', read: true, linkTo: '/data/approvals' },
  ];

  // 14. Data Submissions
  const submissions: DataSubmission[] = [
    { id: 'sub-1', title: 'Q4 2026 Starch & Sweetener Return', sourceType: 'Manufacturer Return', submittedBy: 'A. Ogunleye', organization: 'Ogun Agro-Allied Mills', dateSubmitted: '2026-12-20', recordCount: 24, status: 'Pending Review', issuesCount: 1, notes: 'One missing HS suffix flagged for validation.' },
    { id: 'sub-2', title: 'Apapa Port HS 8708 Batch Extract', sourceType: 'Customs Import Batch', submittedBy: 'S. Balogun', organization: 'RMRDC Statistical Desk', dateSubmitted: '2026-12-18', recordCount: 412, status: 'Validated', issuesCount: 0, notes: 'Ready for merge into aggregate summary.' },
    { id: 'sub-3', title: 'Nasarawa Lithium Ore Field Assay', sourceType: 'Field Survey', submittedBy: 'Dr. Z. Musa', organization: 'RMRDC North-Central Zonal Team', dateSubmitted: '2026-12-14', recordCount: 18, status: 'Approved', issuesCount: 0, notes: 'Moisture and grade verified.' },
    { id: 'sub-4', title: 'Coconut Shell Activated Carbon Trial #4', sourceType: 'Lab Validation', submittedBy: 'Dr. N. Ekechukwu', organization: 'FIIRO Joint Lab', dateSubmitted: '2026-12-10', recordCount: 12, status: 'Pending Review', issuesCount: 0, notes: 'Iodine number 1,040 mg/g achieved.' },
    { id: 'sub-5', title: 'Kano Tannery Capacity Update', sourceType: 'Manufacturer Return', submittedBy: 'H. Abdulkadir', organization: 'Kano Leather Consortium', dateSubmitted: '2026-12-06', recordCount: 31, status: 'Validated', issuesCount: 2, notes: 'Employment headcount discrepancy resolved.' },
  ];

  // 15. Upload History
  const uploadHistory: UploadHistoryItem[] = [
    { id: 'upl-1', fileName: 'Nigeria_Top_150_Imports_2023_2025_Baseline.xlsx', uploadedBy: 'Mr. Segun Balogun', uploadedAt: '2026-11-12 10:15', rowsProcessed: 150, rowsValid: 150, rowsFlagged: 0, status: 'Completed', datasetType: 'Import Products Aggregate' },
    { id: 'upl-2', fileName: 'Q3_2026_Manufacturer_Returns.csv', uploadedBy: 'Dr. Ngozi Ekechukwu', uploadedAt: '2026-10-08 14:40', rowsProcessed: 60, rowsValid: 58, rowsFlagged: 2, status: 'Completed with Warnings', datasetType: 'Manufacturer Capacity' },
    { id: 'upl-3', fileName: 'RMRDC_Solid_Minerals_Assay_2026.xlsx', uploadedBy: 'Mal. Kabir Suleiman', uploadedAt: '2026-09-21 09:22', rowsProcessed: 52, rowsValid: 52, rowsFlagged: 0, status: 'Completed', datasetType: 'Raw Materials Directory' },
  ];

  // 16. Policy Briefs
  const policyBriefs: PolicyBrief[] = [
    {
      id: 'pb-1',
      title: 'Accelerating Local Modified Starch Production to Offset $95M Annual Imports',
      sectorId: 'sec-agro',
      author: 'Dr. Grace Okonkwo',
      date: '2026-11-18',
      status: 'Published',
      summary: 'Nigeria produces over 62M MT of cassava annually yet continues importing modified industrial starch and glucose syrups. Co-located gas-powered modification parks in Ogun, Benue, and Cross River can substitute 55% of demand by 2030.',
      recommendations: [
        'Deploy concessional equipment finance for enzymatic modification reactors.',
        'Harmonise duty waivers on food-grade enzymes with domestic off-take targets.',
        'Establish SON/NAFDAC shared testing laboratories inside agro-industrial zones.',
      ],
      estimatedImpactUSD: 52000000,
    },
    {
      id: 'pb-2',
      title: 'Unlocking Automotive Rubber Seals & Components (HS 4016930000 & 8708990000)',
      sectorId: 'sec-auto',
      author: 'Mal. Kabir Suleiman',
      date: '2026-10-29',
      status: 'Executive Review',
      summary: 'Supplied 2023–2025 import records show over ₦165.5B combined expenditure across vehicle parts and rubber gaskets/seals with 67,346 import events. Linking South-South crumb rubber processors with precision mould tooling hubs creates fast FX savings.',
      recommendations: [
        'Create a dedicated elastomer compounding hub in Edo/Delta serving OEM assembly.',
        'Introduce R&D matching grants for precision steel die fabrication in Nnewi and Lagos.',
        'Mandate 25% domestic aftermarket sourcing for public fleet maintenance.',
      ],
      estimatedImpactUSD: 44000000,
    },
    {
      id: 'pb-3',
      title: 'Domestic Calcium Carbonate & Beneficiated Silica Value Chains',
      sectorId: 'sec-min',
      author: 'Dr. Amina Bello',
      date: '2026-09-15',
      status: 'Draft',
      summary: 'Kogi, Ebonyi, Ogun, and Ondo hold extensive high-grade limestone and silica deposits capable of eliminating most imported mineral fillers and container glass deficits within 5 years.',
      recommendations: [
        'Incentivise private-sector coated PCC calcination kilns near industrial corridors.',
        'Formalise bottle cullet collection networks to lower glass furnace energy usage.',
      ],
      estimatedImpactUSD: 38000000,
    },
  ];

  // 17. Initial Audit Logs
  const auditLogs: AuditLogEntry[] = [
    { id: 'log-1', timestamp: '2026-12-25 08:30:12', user: 'Mr. Segun Balogun', role: 'Data Analyst', action: 'Verified Baseline', module: 'Trade Intelligence', details: 'Reconciled 6 supplied 2023–2025 historical HS aggregates against monthly series.' },
    { id: 'log-2', timestamp: '2026-12-24 16:45:03', user: 'Dr. Grace Okonkwo', role: 'Director (Planning & Research)', action: 'Updated Weights', module: 'IPI Configuration', details: 'Confirmed default Import Priority Index weights (45% Value / 35% Frequency / 20% Quantity).' },
    { id: 'log-3', timestamp: '2026-12-23 11:12:44', user: 'Prof. Ibrahim Danladi', role: 'Director-General', action: 'Approved Programme', module: 'Programme Management', details: 'Endorsed FY 2027 milestone revisions for Automotive Seals substitution programme.' },
  ];

  // Run initial full relationship & data quality audit
  const initialAudit = runFullRelationshipAudit({
    products,
    rawMaterials,
    relationships,
    opportunities,
  });

  return {
    version: DEMO_DATA_VERSION,
    darkMode: false,
    currentRole: 'Director-General',
    globalFilters: {
      year: 'ALL',
      quarter: 'ALL',
      month: 'ALL',
      sectorId: 'ALL',
      subsectorId: 'ALL',
      category: 'ALL',
      stateCode: 'ALL',
      programmeStatus: 'ALL',
      hsPrefix: '',
    },
    ipiWeights: { ...DEFAULT_IPI_WEIGHTS },
    ispiWeights: { ...DEFAULT_ISPI_WEIGHTS },
    products,
    transactions,
    rawMaterials,
    relationships,
    localContentRecords,
    dataQualityIssues: initialAudit.issues,
    migrationLog: [],
    suppliers,
    manufacturers,
    researchProjects,
    technologies,
    machinery,
    opportunities,
    programmes,
    projects,
    milestones,
    alerts,
    auditLogs,
    submissions,
    uploadHistory,
    policyBriefs,
    users: INITIAL_USERS,
    exchangeRateNGNPerUSD: 1580,
  };
}
