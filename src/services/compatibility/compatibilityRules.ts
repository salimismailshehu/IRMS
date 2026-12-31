import type { ProductClassCode, SubstitutionType } from '../../types/compatibility';

export interface IncompatibilityRuleHit {
  ruleId: string;
  reason: string;
  allowResearchInstead?: boolean;
}

const AGRO_COCOA_OR_FOOD_KEYWORDS = [
  'cocoa',
  'cassava',
  'maize',
  'sorghum',
  'soybean',
  'sesame',
  'ginger',
  'sugarcane',
  'rice husk',
  'palm empty',
  'palm fruit',
  'shea',
  'gum arabic',
  'castor oil',
  'coconut shell',
  'timber sawdust',
  'cotton lint',
];

const RAW_MINERAL_ORES = [
  'iron ore',
  'copper ore',
  'tin ore',
  'lead-zinc ore',
  'manganese ore',
  'lithium',
  'titanium heavy sands',
  'zircon sand',
  'phosphate rock',
  'limestone',
  'silica sand',
  'dolomite',
  'feldspar',
  'talc',
  'bentonite',
  'barytes',
  'kaolin',
  'gypsum',
  'soda trona',
  'mica muscovite',
];

export function checkIncompatibilityRules(params: {
  productName: string;
  hsCode: string;
  productClassification: ProductClassCode;
  rawMaterialName: string;
  substitutionType: SubstitutionType;
}): IncompatibilityRuleHit | null {
  const { productName, hsCode, productClassification, rawMaterialName, substitutionType } = params;
  const pLower = productName.toLowerCase();
  const rmLower = rawMaterialName.toLowerCase();

  // Rule 1: Finished Goods (Vehicles, UPS, Telecom, Solar, Appliances) vs Agricultural/Food/Cocoa Direct Sub
  const isFinishedTechOrVehicle =
    hsCode.startsWith('8703') ||
    hsCode.startsWith('8704') ||
    hsCode.startsWith('8504') ||
    hsCode.startsWith('8517') ||
    hsCode.startsWith('8537') ||
    hsCode.startsWith('8541') ||
    pLower.includes('vehicle') ||
    pLower.includes('ups') ||
    pLower.includes('telecom') ||
    pLower.includes('router') ||
    pLower.includes('transceiver') ||
    pLower.includes('switchgear');

  const isCocoa = rmLower.includes('cocoa');
  if (isFinishedTechOrVehicle && isCocoa) {
    return {
      ruleId: 'RULE_COCOA_TECH_VEHICLE',
      reason:
        'Cocoa beans, cocoa butter, cocoa powder, and cocoa pod husks have zero direct functional, structural, or electrical equivalence to vehicles, UPS units, or telecom equipment.',
      allowResearchInstead: rmLower.includes('husk'),
    };
  }

  // Rule 2: Direct substitution of finished vehicles/electronics/machinery by raw agro residues or unprocessed ores
  const isDirectType =
    substitutionType === 'TYPE_1_DIRECT_PRODUCT' || substitutionType === 'TYPE_2_RAW_MATERIAL';

  if (isFinishedTechOrVehicle && isDirectType) {
    if (AGRO_COCOA_OR_FOOD_KEYWORDS.some((kw) => rmLower.includes(kw))) {
      return {
        ruleId: 'RULE_AGRO_DIRECT_FINISHED',
        reason: `Unprocessed agricultural or biomass material (${rawMaterialName}) cannot directly substitute for finished equipment/vehicles (${productName}). Only validated component or indirect pathways may be assessed.`,
      };
    }
    if (RAW_MINERAL_ORES.some((kw) => rmLower.includes(kw))) {
      return {
        ruleId: 'RULE_ORE_DIRECT_FINISHED',
        reason: `Unprocessed mineral (${rawMaterialName}) cannot directly replace a finished vehicle, UPS, telecom device, or machinery (${productName}). It requires smelting, refining, alloying, and component fabrication stages.`,
      };
    }
    if (rmLower.includes('natural rubber') && (hsCode.startsWith('8703') || hsCode.startsWith('8704'))) {
      return {
        ruleId: 'RULE_RUBBER_DIRECT_VEHICLE',
        reason:
          'Raw natural rubber cannot directly replace a complete motor vehicle. It must be mapped as an indirect component pathway (Rubber → Compound → Gasket/Seal/Mount → Vehicle).',
      };
    }
  }

  // Rule 3: Unprocessed mineral ore as direct substitute for machinery/valves/fasteners/components (RM05/RM06/RM07)
  if (
    (productClassification === 'RM05' ||
      productClassification === 'RM06' ||
      productClassification === 'RM07') &&
    substitutionType === 'TYPE_1_DIRECT_PRODUCT' &&
    RAW_MINERAL_ORES.some((kw) => rmLower.includes(kw))
  ) {
    return {
      ruleId: 'RULE_ORE_DIRECT_MACHINERY',
      reason: `Raw mineral ore (${rawMaterialName}) cannot be classified as a direct substitute for engineered components or machinery (${productName}).`,
    };
  }

  // Rule 4: Pharmaceutical APIs / Medicaments vs unrelated mineral/metal/industrial waste
  if (
    (hsCode.startsWith('3004') || hsCode.startsWith('2941')) &&
    isDirectType &&
    (rmLower.includes('iron ore') ||
      rmLower.includes('scrap steel') ||
      rmLower.includes('limestone') ||
      rmLower.includes('silica sand') ||
      rmLower.includes('bitumen') ||
      rmLower.includes('coal'))
  ) {
    return {
      ruleId: 'RULE_INORGANIC_DIRECT_PHARMA',
      reason: `${rawMaterialName} is technically incompatible as a direct substitute for pharmaceutical products (${productName}).`,
    };
  }

  // Rule 5: Cocoa butter/husks into steel/metals/glass/cement/petroleum chemicals
  if (
    isCocoa &&
    (hsCode.startsWith('72') ||
      hsCode.startsWith('73') ||
      hsCode.startsWith('76') ||
      hsCode.startsWith('70') ||
      hsCode.startsWith('25') ||
      hsCode.startsWith('39') ||
      hsCode.startsWith('40')) &&
    isDirectType
  ) {
    return {
      ruleId: 'RULE_COCOA_INDUSTRIAL_MISMATCH',
      reason: `Cocoa material (${rawMaterialName}) is incompatible as a direct substitute for ${productName}. Cocoa butter belongs to food/cosmetic/pharma-excipient domains; cocoa husks belong to soil/biomass/exploratory R&D.`,
    };
  }

  // Rule 6: Industrial starch / food grains into electronics, vehicles, metals, glass, rubber
  if (
    (rmLower.includes('maize') || rmLower.includes('sorghum') || rmLower.includes('cassava')) &&
    (hsCode.startsWith('85') ||
      hsCode.startsWith('87') ||
      hsCode.startsWith('72') ||
      hsCode.startsWith('76') ||
      hsCode.startsWith('70') ||
      hsCode.startsWith('40')) &&
    isDirectType
  ) {
    return {
      ruleId: 'RULE_GRAIN_DIRECT_HARD_INDUSTRY',
      reason: `Agricultural starch/grain feedstock (${rawMaterialName}) cannot directly substitute for ${productName}.`,
    };
  }

  // Rule 7: Explicit raw material requirement for ordinary vs automotive/borosilicate glass
  if (
    (hsCode.startsWith('7005') || pLower.includes('windscreen') || pLower.includes('borosilicate')) &&
    rmLower.includes('silica sand') &&
    substitutionType === 'TYPE_1_DIRECT_PRODUCT'
  ) {
    return {
      ruleId: 'RULE_SILICA_DIRECT_GLASS',
      reason:
        'Silica sand is a raw material input several stages away from finished laminated/borosilicate glass; classify as an indirect raw material relationship requiring beneficiation, float melting and safety processing.',
    };
  }

  return null;
}
