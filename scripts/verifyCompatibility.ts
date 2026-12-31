import { generateSeedState } from '../src/data/seedGenerator';
import {
  evaluateCompatibility,
  NO_VALID_SUBSTITUTE_MESSAGE,
} from '../src/services/compatibility/technicalCompatibilityEngine';
import {
  calculateGatedISPI,
  UPDATED_ISPI_CRITERIA_DEFS,
} from '../src/services/scoring/substitutionPotentialIndex';
import { calculateComponentEconomicImpact } from '../src/services/economics/substitutionImpactCalculator';
import { runFullRelationshipAudit } from '../src/services/dataQuality/relationshipAudit';
import {
  DEMO_DATA_VERSION,
  migrateStateToV2,
} from '../src/services/dataQuality/dataMigration';
import { computeIPIScores } from '../src/services/calculations';
import type { ProductMaterialRelationship } from '../src/types/compatibility';
import type { ISPICriterionScore, NISMSState } from '../src/types/nisms';

interface TestResult {
  id: number;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];
function assertTest(id: number, name: string, passed: boolean, details: string) {
  results.push({ id, name, passed, details });
  console.log(`[${passed ? 'PASS' : 'FAIL'}] Test ${id}: ${name} — ${details}`);
}

const state = generateSeedState();

const makeBaseCriteria = (score = 72): ISPICriterionScore[] =>
  UPDATED_ISPI_CRITERIA_DEFS.map((c) => ({
    id: c.id,
    name: c.name,
    description: c.description,
    weight: c.defaultWeight,
    score,
    evidenceSource: 'RMRDC Lab Report & SON Spec Sheet (Demo)',
    notes: 'Verified technical assessment note for demonstration.',
    officer: 'Dr. A. Musa',
    dateAssessed: '2026-12-01',
  }));

const findRel = (hs: string, rawSubstr: string): ProductMaterialRelationship | undefined =>
  state.relationships.find(
    (r) =>
      r.hsCode === hs &&
      (r.rawMaterialName.toLowerCase().includes(rawSubstr.toLowerCase()) ||
        r.proposedLocalProduct.toLowerCase().includes(rawSubstr.toLowerCase())),
  );

// Test 1: Used Diesel Vehicle + Cocoa Husks
{
  const rel = findRel('8703332000', 'cocoa husk');
  const evalRes = evaluateCompatibility(
    rel ?? {
      productName: 'Used diesel vehicles above 2500cc',
      hsCode: '8703332000',
      productClassification: 'RM08',
      rawMaterialName: 'Cocoa Pod Husks',
      substitutionType: 'TYPE_1_DIRECT_PRODUCT',
      compatibilityStatus: 'Verified Compatible',
      evidenceSource: 'Legacy',
      evidenceDescription: 'Legacy unvalidated link',
      evidenceQuality: 'Low',
      requiredMaterialGrade: 'N/A',
      relevantQualityRequirements: [],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: [],
      validationStatus: 'Unverified',
    },
  );
  const score = calculateGatedISPI(makeBaseCriteria(80), {
    compatibilityStatus: evalRes.status,
    substitutionType: evalRes.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok =
    evalRes.status === 'Incompatible' &&
    !evalRes.eligibleForDirectSubstitution &&
    !evalRes.eligibleForISPI &&
    score.totalScore === null;
  assertTest(
    1,
    'Used Diesel Vehicle + Cocoa Husks',
    ok,
    `status=${evalRes.status}, eligibleISPI=${evalRes.eligibleForISPI}, score=${String(score.totalScore)}`,
  );
}

// Test 2: Used Diesel Vehicle + Cocoa Butter
{
  const rel = findRel('8703332000', 'cocoa butter');
  const evalRes = evaluateCompatibility(
    rel ?? {
      productName: 'Used diesel vehicles above 2500cc',
      hsCode: '8703332000',
      productClassification: 'RM08',
      rawMaterialName: 'Cocoa Butter',
      substitutionType: 'TYPE_1_DIRECT_PRODUCT',
      compatibilityStatus: 'Verified Compatible',
      evidenceSource: 'Legacy',
      evidenceDescription: 'Legacy unvalidated link',
      evidenceQuality: 'Low',
      requiredMaterialGrade: 'N/A',
      relevantQualityRequirements: [],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: [],
      validationStatus: 'Unverified',
    },
  );
  const score = calculateGatedISPI(makeBaseCriteria(80), {
    compatibilityStatus: evalRes.status,
    substitutionType: evalRes.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok =
    evalRes.status === 'Incompatible' &&
    !evalRes.eligibleForDirectSubstitution &&
    score.totalScore === null;
  assertTest(
    2,
    'Used Diesel Vehicle + Cocoa Butter',
    ok,
    `status=${evalRes.status}, eligibleISPI=${evalRes.eligibleForISPI}, score=${String(score.totalScore)}`,
  );
}

// Test 3: Used Diesel Vehicle + Natural Rubber
{
  const evalRes = evaluateCompatibility({
    productName: 'Used diesel vehicles above 2500cc',
    hsCode: '8703332000',
    productClassification: 'RM08',
    rawMaterialName: 'Natural Rubber',
    substitutionType: 'TYPE_4_INDIRECT',
    compatibilityStatus: 'Indirect Relationship',
    evidenceSource: 'RMRDC Automotive Component Mapping',
    evidenceDescription: 'Natural rubber is an upstream feedstock for tyres, seals, and hoses only.',
    evidenceQuality: 'Medium',
    requiredMaterialGrade: 'TSR-10 / TSR-20',
    relevantQualityRequirements: ['Compound tensile strength', 'Vulcanisation curing'],
    requiredProcessingStages: [],
    expertApprovalStatus: 'Not Required',
    technicalLimitations: ['Cannot replace a complete motor vehicle directly'],
    validationStatus: 'Verified',
  });
  const score = calculateGatedISPI(makeBaseCriteria(75), {
    compatibilityStatus: evalRes.status,
    substitutionType: evalRes.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok =
    evalRes.status === 'Indirect Relationship' &&
    !evalRes.eligibleForDirectSubstitution &&
    score.totalScore === null;
  assertTest(
    3,
    'Used Diesel Vehicle + Natural Rubber',
    ok,
    `status=${evalRes.status}, directSub=${evalRes.eligibleForDirectSubstitution}, score=${String(score.totalScore)}`,
  );
}

// Test 4: Rubber Gasket + Natural Rubber Compound
{
  const rel = findRel('4016930000', 'rubber');
  const evalRes = evaluateCompatibility(
    rel ?? {
      productName: 'Gaskets, washers and other seals',
      hsCode: '4016930000',
      productClassification: 'RM05',
      rawMaterialName: 'Natural Rubber',
      substitutionType: 'TYPE_2_RAW_MATERIAL',
      compatibilityStatus: 'Conditionally Compatible',
      evidenceSource: 'RMRDC Rubber & Plastics Desk Study',
      evidenceDescription: 'Natural rubber compound supports non-oil-immersed gaskets; nitrile required for high-temp fuel seals.',
      evidenceQuality: 'Medium',
      requiredMaterialGrade: 'TSR-10 compounded elastomer',
      relevantQualityRequirements: ['ASTM D2000 Shore A hardness', 'Compression set'],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: ['Requires oil/temperature resistance validation'],
      validationStatus: 'Pending Review',
    },
  );
  const ok =
    (evalRes.status === 'Verified Compatible' || evalRes.status === 'Conditionally Compatible') &&
    evalRes.eligibleForISPI;
  assertTest(
    4,
    'Rubber Gasket + Natural Rubber Compound',
    ok,
    `status=${evalRes.status}, type=${evalRes.substitutionType}, eligibleISPI=${evalRes.eligibleForISPI}`,
  );
}

// Test 5: Imported Rubber Gasket + Equivalent Locally Manufactured Gasket
{
  const evalRes = evaluateCompatibility({
    productName: 'Gaskets, washers and other seals',
    hsCode: '4016930000',
    productClassification: 'RM05',
    rawMaterialName: 'Locally Manufactured Rubber Gasket',
    substitutionType: 'TYPE_1_DIRECT_PRODUCT',
    compatibilityStatus: 'Verified Compatible',
    evidenceSource: 'SON Industrial Standards & Manufacturer Test Sheet',
    evidenceDescription: 'Dimensional and elastomeric equivalence certified for automotive/industrial seals.',
    evidenceQuality: 'High',
    requiredMaterialGrade: 'ASTM D2000 M2BG714',
    relevantQualityRequirements: ['Dimensional tolerance ±0.15mm', 'Oil swell <10%'],
    requiredProcessingStages: [],
    expertApprovalStatus: 'Simulated Approval (Demo)',
    technicalLimitations: [],
    validationStatus: 'Verified',
  });
  const score = calculateGatedISPI(makeBaseCriteria(76), {
    compatibilityStatus: evalRes.status,
    substitutionType: evalRes.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok =
    evalRes.status === 'Verified Compatible' &&
    evalRes.eligibleForDirectSubstitution &&
    evalRes.eligibleForISPI &&
    score.totalScore !== null &&
    score.allowFinalApproval;
  assertTest(
    5,
    'Imported Rubber Gasket + Equivalent Locally Manufactured Gasket',
    ok,
    `status=${evalRes.status}, score=${score.totalScore}, allowFinalApproval=${score.allowFinalApproval}`,
  );
}

// Test 6: Industrial Starch + Cassava Starch
{
  const starchRel = state.relationships.find(
    (r) =>
      r.productName.toLowerCase().includes('starch') &&
      r.rawMaterialName.toLowerCase().includes('cassava'),
  );
  const evalRes = evaluateCompatibility(
    starchRel ?? {
      productName: 'Industrial Modified Starch',
      hsCode: '3505100000',
      productClassification: 'RM03',
      rawMaterialName: 'Cassava',
      substitutionType: 'TYPE_5_FUNCTIONAL',
      compatibilityStatus: 'Verified Compatible',
      evidenceSource: 'RMRDC Agro-Processing Validation',
      evidenceDescription: 'Food and industrial-grade cassava starch substitutes imported corn starch depending on viscosity grade.',
      evidenceQuality: 'High',
      requiredMaterialGrade: 'Moisture <12%, pH 5.5-7.0',
      relevantQualityRequirements: ['Gelatinisation temperature', 'Whiteness index'],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Simulated Approval (Demo)',
      technicalLimitations: [],
      validationStatus: 'Verified',
    },
  );
  const ok =
    (evalRes.status === 'Verified Compatible' || evalRes.status === 'Conditionally Compatible') &&
    evalRes.eligibleForISPI;
  assertTest(
    6,
    'Industrial Starch + Cassava Starch',
    ok,
    `foundSeed=${Boolean(starchRel)}, status=${evalRes.status}, type=${evalRes.substitutionType}`,
  );
}

// Test 7: Industrial Calcium Carbonate + Limestone
{
  const caco3Rel = state.relationships.find(
    (r) =>
      r.productName.toLowerCase().includes('calcium carbonate') &&
      r.rawMaterialName.toLowerCase().includes('limestone'),
  );
  const evalRes = evaluateCompatibility(
    caco3Rel ?? {
      productName: 'Precipitated Calcium Carbonate',
      hsCode: '2836500000',
      productClassification: 'RM03',
      rawMaterialName: 'Limestone',
      substitutionType: 'TYPE_2_RAW_MATERIAL',
      compatibilityStatus: 'Conditionally Compatible',
      evidenceSource: 'NGSA Mineral Assay Report',
      evidenceDescription: 'High-purity CaCO3 limestone feedstock suitable after calcination and carbonation.',
      evidenceQuality: 'Medium',
      requiredMaterialGrade: 'CaCO3 >= 96%',
      relevantQualityRequirements: ['Particle size D50 < 2um', 'Brightness >= 93%'],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: ['Beneficiation & micronisation plant required'],
      validationStatus: 'Pending Review',
    },
  );
  const ok =
    (evalRes.status === 'Verified Compatible' || evalRes.status === 'Conditionally Compatible') &&
    evalRes.eligibleForISPI;
  assertTest(
    7,
    'Industrial Calcium Carbonate + Limestone',
    ok,
    `foundSeed=${Boolean(caco3Rel)}, status=${evalRes.status}, type=${evalRes.substitutionType}`,
  );
}

// Test 8: UPS + Cocoa Husks
{
  const upsCocoa = findRel('8504401000', 'cocoa');
  const evalRes = evaluateCompatibility(
    upsCocoa ?? {
      productName: 'Uninterruptible power supply (UPS)',
      hsCode: '8504401000',
      productClassification: 'RM07',
      rawMaterialName: 'Cocoa Pod Husks',
      substitutionType: 'TYPE_1_DIRECT_PRODUCT',
      compatibilityStatus: 'Verified Compatible',
      evidenceSource: 'Legacy',
      evidenceDescription: 'Legacy unvalidated link',
      evidenceQuality: 'Low',
      requiredMaterialGrade: 'N/A',
      relevantQualityRequirements: [],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: [],
      validationStatus: 'Unverified',
    },
  );
  const score = calculateGatedISPI(makeBaseCriteria(82), {
    compatibilityStatus: evalRes.status,
    substitutionType: evalRes.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok = evalRes.status === 'Incompatible' && score.totalScore === null;
  assertTest(
    8,
    'UPS + Cocoa Husks',
    ok,
    `status=${evalRes.status}, eligibleISPI=${evalRes.eligibleForISPI}, score=${String(score.totalScore)}`,
  );
}

// Test 9: Automotive Glass + Silica Sand
{
  const evalRes = evaluateCompatibility({
    productName: 'Laminated Automotive Safety Glass',
    hsCode: '7007210000',
    productClassification: 'RM05',
    rawMaterialName: 'Silica Sand',
    substitutionType: 'TYPE_4_INDIRECT',
    compatibilityStatus: 'Indirect Relationship',
    evidenceSource: 'RMRDC Non-Metallic Minerals Survey',
    evidenceDescription: 'Silica sand requires float-glass melting, PVB lamination, and tempering stages.',
    evidenceQuality: 'Medium',
    requiredMaterialGrade: 'SiO2 >= 99.3%, Fe2O3 < 0.03%',
    relevantQualityRequirements: ['Float glass furnace spec', 'ECE R43 safety glazing'],
    requiredProcessingStages: [
      {
        order: 1,
        stageName: 'Beneficiated Silica Sand',
        description: 'Washing and magnetic separation',
        requiredTechnology: 'Silica beneficiation',
        requiredMachinery: 'Attrition scrubber',
        domesticCapacityStatus: 'Available',
        availableManufacturersCount: 5,
        technicalSpecifications: 'SiO2 >= 99.3%',
        productionConstraints: 'Iron impurity control',
        evidenceStatus: 'Verified',
        commercialReadiness: 'Commercially Proven',
        isValueChainGap: false,
      },
      {
        order: 2,
        stageName: 'Float Glass Melting & Tin Bath',
        description: 'Flat glass production',
        requiredTechnology: 'Pilkington float process',
        requiredMachinery: 'Float glass furnace',
        domesticCapacityStatus: 'Missing',
        availableManufacturersCount: 0,
        technicalSpecifications: 'Optical flatness',
        productionConstraints: 'High CAPEX & gas supply',
        evidenceStatus: 'Verified',
        commercialReadiness: 'Not Applicable',
        isValueChainGap: true,
      },
    ],
    expertApprovalStatus: 'Not Required',
    technicalLimitations: ['Missing float glass and lamination stages in Nigeria'],
    validationStatus: 'Verified',
  });
  const ok =
    evalRes.status === 'Indirect Relationship' &&
    evalRes.valueChainGaps.length > 0 &&
    !evalRes.eligibleForDirectSubstitution;
  assertTest(
    9,
    'Automotive Glass + Silica Sand',
    ok,
    `status=${evalRes.status}, gaps=${evalRes.valueChainGaps.join('; ')}`,
  );
}

// Test 10: Imported Vehicle + Equivalent Locally Manufactured Vehicle
{
  const evalRes = evaluateCompatibility({
    productName: 'Used diesel vehicles above 2500cc',
    hsCode: '8703332000',
    productClassification: 'RM08',
    rawMaterialName: 'Locally Assembled Diesel Utility Vehicle',
    substitutionType: 'TYPE_1_DIRECT_PRODUCT',
    compatibilityStatus: 'Conditionally Compatible',
    evidenceSource: 'NADDC Vehicle Assembly Audit',
    evidenceDescription: 'Direct candidate subject to safety, emissions, powertrain, and price equivalence.',
    evidenceQuality: 'Medium',
    requiredMaterialGrade: 'Euro IV+ commercial SUV/pickup spec',
    relevantQualityRequirements: ['Safety crash compliance', 'After-sales parts support'],
    requiredProcessingStages: [],
    expertApprovalStatus: 'Pending',
    technicalLimitations: ['Relies on SKD/CKD imported kits — separate local content assessment required'],
    validationStatus: 'Pending Review',
  });
  const ok =
    evalRes.status === 'Conditionally Compatible' &&
    evalRes.eligibleForDirectSubstitution &&
    !evalRes.allowFinalApproval;
  assertTest(
    10,
    'Imported Vehicle + Equivalent Locally Manufactured Vehicle',
    ok,
    `status=${evalRes.status}, allowPreliminary=${evalRes.allowPreliminaryAssessment}, allowFinal=${evalRes.allowFinalApproval}`,
  );
}

// Test 11: Product With No Known Local Alternative
{
  const noAltProd = state.products.find(
    (p) => !state.relationships.some((r) => r.productId === p.id && r.compatibilityStatus !== 'Incompatible'),
  );
  const message = NO_VALID_SUBSTITUTE_MESSAGE;
  const ok = Boolean(noAltProd) && message === 'No technically validated local substitute identified.';
  assertTest(
    11,
    'Product With No Known Local Alternative',
    ok,
    `sampleProduct=${noAltProd?.hsCode ?? 'none'} (${noAltProd?.name ?? ''}), message="${message}"`,
  );
}

// Test 12: Product With High Import Value and Incompatible Material
{
  const ipiList = computeIPIScores(state.products, state.ipiWeights);
  const topVehicleIpi = ipiList.find((x) => x.hsCode === '8703332000');
  const compat = evaluateCompatibility({
    productName: 'Used diesel vehicles above 2500cc',
    hsCode: '8703332000',
    productClassification: 'RM08',
    rawMaterialName: 'Cocoa Pod Husks',
    substitutionType: 'TYPE_7_INCOMPATIBLE',
    compatibilityStatus: 'Incompatible',
    evidenceSource: 'Domain Rule',
    evidenceDescription: 'Incompatible pairing for test.',
    evidenceQuality: 'None',
    requiredMaterialGrade: 'N/A',
    relevantQualityRequirements: [],
    requiredProcessingStages: [],
    expertApprovalStatus: 'Rejected',
    technicalLimitations: [],
    validationStatus: 'Rejected',
  });
  const ispi = calculateGatedISPI(makeBaseCriteria(95), {
    compatibilityStatus: compat.status,
    substitutionType: compat.substitutionType,
    hasMandatoryEvidence: true,
  });
  const ok =
    Boolean(topVehicleIpi && topVehicleIpi.totalScore >= 80) &&
    ispi.totalScore === null &&
    !ispi.eligibleForScoring;
  assertTest(
    12,
    'High Import Value Product + Incompatible Material',
    ok,
    `IPI=${topVehicleIpi?.totalScore.toFixed(1)} (rank #${topVehicleIpi?.rank}), ISPI=${String(ispi.totalScore)}`,
  );
}

// Test 13: Missing Critical Technical Evidence
{
  const evalRes = evaluateCompatibility({
    productName: 'Gaskets, washers and other seals',
    hsCode: '4016930000',
    productClassification: 'RM05',
    rawMaterialName: 'Bio-Elastomer Seal Compound',
    substitutionType: 'TYPE_2_RAW_MATERIAL',
    compatibilityStatus: 'Conditionally Compatible',
    evidenceSource: '',
    evidenceDescription: '',
    evidenceQuality: 'None',
    requiredMaterialGrade: '',
    relevantQualityRequirements: [],
    requiredProcessingStages: [],
    expertApprovalStatus: 'Pending',
    technicalLimitations: [],
    validationStatus: 'Pending Review',
  });
  const ok =
    !evalRes.allowFinalApproval &&
    !evalRes.eligibleForISPI &&
    evalRes.outstandingRequirements.length >= 2;
  assertTest(
    13,
    'Missing Critical Technical Evidence Blocks Final Approval',
    ok,
    `allowFinalApproval=${evalRes.allowFinalApproval}, status=${evalRes.status}, missing=${evalRes.outstandingRequirements.length}`,
  );
}

// Test 14: Locally Produced Component Used in a Finished Product (Component-Level Impact)
{
  // Finished vehicle annual import = $30M, component share = 1% ($300,000), target replacement = 100%, imported inputs = 10%
  const impact = calculateComponentEconomicImpact({
    annualProductImportUSD: 30_000_000,
    attributableValueSharePct: 1,
    targetReplacementSharePct: 100,
    additionalImportedInputPct: 10,
    compatibilityStatus: 'Verified Compatible',
    substitutionType: 'TYPE_3_COMPONENT',
    hasEconomicData: true,
  });
  const ok =
    impact.eligible &&
    impact.maxComponentCapUSD === 300_000 &&
    impact.grossAttributableReplacementUSD === 300_000 &&
    impact.netForeignExchangeSavingsUSD === 270_000;
  assertTest(
    14,
    'Component-Level FX Impact Capped at Component Value',
    ok,
    `grossCap=$${impact.maxComponentCapUSD?.toLocaleString()}, netFX=$${impact.netForeignExchangeSavingsUSD?.toLocaleString()} (never $30,000,000)`,
  );
}

// Test 15: Application Reload After Data Migration (v1 -> v2)
{
  const legacyUserProduct = {
    ...state.products[0],
    id: 'prd-imp-user-001',
    hsCode: '9999000001',
    name: 'User Uploaded Industrial Valve',
    isUserCreated: true,
    valueNGN: 500_000_000,
  };
  const v1State: NISMSState = {
    ...state,
    version: 1,
    products: [legacyUserProduct, ...state.products.slice(0, 10)],
    rawMaterials: [
      {
        ...state.rawMaterials[0],
        id: 'rm-legacy-cocoa',
        name: 'Cocoa Husks & Butter',
      },
      ...state.rawMaterials.slice(1, 5),
    ],
    opportunities: [
      {
        ...state.opportunities[0],
        id: 'opp-legacy-bad',
        productId: 'prd-001',
        hsCode: '8703332000',
        productName: 'Used diesel vehicles above 2500cc',
        rawMaterialId: 'rm-legacy-cocoa',
        rawMaterialName: 'Cocoa Husks & Butter',
      },
    ],
    relationships: [],
    localContentRecords: [],
    dataQualityIssues: [],
    migrationLog: [],
  };

  const migrated = migrateStateToV2(v1State, generateSeedState);
  const reloaded = migrateStateToV2(migrated, generateSeedState);
  const preservedUser = migrated.products.some((p) => p.id === 'prd-imp-user-001');
  const combinedCocoaRemoved = !migrated.rawMaterials.some((r) =>
    r.name.toLowerCase().includes('cocoa husks & butter'),
  );
  const badVehicleOppRemoved = !migrated.opportunities.some(
    (o) =>
      o.hsCode === '8703332000' &&
      o.rawMaterialName.toLowerCase().includes('cocoa') &&
      o.eligibleForScoring,
  );
  const suppliedExact = migrated.products.find((p) => p.hsCode === '8703332000')?.valueNGN === 1154882014001.99;
  const migrationSummary = migrated.migrationLog[0];
  const ok =
    migrated.version === DEMO_DATA_VERSION &&
    reloaded.version === DEMO_DATA_VERSION &&
    preservedUser &&
    combinedCocoaRemoved &&
    badVehicleOppRemoved &&
    suppliedExact &&
    Boolean(migrationSummary && migrationSummary.invalidSyntheticLinksRemoved >= 1);
  assertTest(
    15,
    'Data Migration v1->v2 & Reload Idempotency',
    ok,
    `version=${migrated.version}, preservedUser=${preservedUser}, removedBad=${migrationSummary?.invalidSyntheticLinksRemoved}, combinedCocoaGone=${combinedCocoaRemoved}, suppliedExact=${suppliedExact}`,
  );
}

console.log('\n--- LIVE FULL RELATIONSHIP AUDIT METRICS (v2 Seed) ---');
const audit = runFullRelationshipAudit({
  products: state.products,
  rawMaterials: state.rawMaterials,
  relationships: state.relationships,
  opportunities: state.opportunities,
});
console.log(JSON.stringify(audit.summary, null, 2));
console.log(`Total DataQualityIssues logged: ${audit.issues.length}`);
const cocoaSplit = state.rawMaterials.filter((r) => r.name.toLowerCase().includes('cocoa')).map((r) => r.name);
console.log(`Distinct Cocoa raw material records (${cocoaSplit.length}): ${cocoaSplit.join(' | ')}`);
console.log(`Total Programmes in v2 Seed: ${state.programmes.length}`);
console.log(`Total Opportunities in v2 Seed: ${state.opportunities.length}`);
console.log(`Supplied HS 8703332000 exact valueNGN: ${state.products.find((p) => p.hsCode === '8703332000')?.valueNGN}`);
console.log(`Supplied HS 8517620000 exact valueNGN: ${state.products.find((p) => p.hsCode === '8517620000')?.valueNGN}`);
console.log(`Supplied HS 8704212000 exact valueNGN: ${state.products.find((p) => p.hsCode === '8704212000')?.valueNGN}`);
console.log(`Supplied HS 4016930000 exact valueNGN: ${state.products.find((p) => p.hsCode === '4016930000')?.valueNGN}`);
console.log(`Supplied HS 8708990000 exact valueNGN: ${state.products.find((p) => p.hsCode === '8708990000')?.valueNGN}`);
console.log(`Supplied HS 8504401000 exact valueNGN: ${state.products.find((p) => p.hsCode === '8504401000')?.valueNGN}`);

const failed = results.filter((r) => !r.passed);
console.log(`\nSummary: ${results.length - failed.length}/${results.length} tests passed.`);
if (failed.length > 0) {
  process.exit(1);
}
