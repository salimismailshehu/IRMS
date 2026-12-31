import type { LocalContentItem } from '../../types/compatibility';

export interface LocalContentSummary {
  productId: string;
  totalProductValueNGN: number;
  totalImportedComponentNGN: number;
  totalDomesticValueAddedNGN: number;
  localContentRatioPct: number;
  assemblySharePct: number;
  componentProductionSharePct: number;
  rawMaterialSourcingSharePct: number;
  importedOnlySharePct: number;
  classificationLabel:
    | 'Complete Local Manufacturing'
    | 'High Local Content'
    | 'Partial Localisation'
    | 'Local Assembly (Import-Dependent)'
    | 'Predominantly Imported';
  doubleCountWarning: boolean;
}

export function calculateLocalContentSummary(
  productId: string,
  items: LocalContentItem[],
): LocalContentSummary {
  const relevant = items.filter((i) => i.productId === productId);
  if (relevant.length === 0) {
    return {
      productId,
      totalProductValueNGN: 0,
      totalImportedComponentNGN: 0,
      totalDomesticValueAddedNGN: 0,
      localContentRatioPct: 0,
      assemblySharePct: 0,
      componentProductionSharePct: 0,
      rawMaterialSourcingSharePct: 0,
      importedOnlySharePct: 0,
      classificationLabel: 'Predominantly Imported',
      doubleCountWarning: false,
    };
  }

  let totalValue = 0;
  let totalImported = 0;
  let totalDVA = 0;
  let assemblyVal = 0;
  let compProdVal = 0;
  let rawMatVal = 0;
  let importedOnlyVal = 0;
  let doubleCountWarning = false;

  for (const it of relevant) {
    const lineTotal = it.componentCostNGN * Math.max(1, it.quantityPerUnit);
    const impVal = it.importedComponentValueNGN * Math.max(1, it.quantityPerUnit);
    // Avoid double-counting imported sub-inputs inside locally assembled/purchased components
    const netDomestic = Math.max(0, lineTotal - impVal);
    if (it.containsImportedInputs && it.domesticValueAddedNGN > netDomestic * 1.02) {
      doubleCountWarning = true;
    }
    const dva = Math.min(it.domesticValueAddedNGN * Math.max(1, it.quantityPerUnit), netDomestic);

    totalValue += lineTotal;
    totalImported += impVal;
    totalDVA += dva;

    if (it.manufacturingStatus === 'Local Assembly') assemblyVal += dva;
    else if (it.manufacturingStatus === 'Local Component Production' || it.manufacturingStatus === 'Local Manufacturing')
      compProdVal += dva;
    else if (it.manufacturingStatus === 'Local Raw Material Sourcing') rawMatVal += dva;
    else importedOnlyVal += lineTotal;
  }

  const ratio = totalValue > 0 ? Number(((totalDVA / totalValue) * 100).toFixed(1)) : 0;
  const pct = (v: number) => (totalValue > 0 ? Number(((v / totalValue) * 100).toFixed(1)) : 0);

  let classificationLabel: LocalContentSummary['classificationLabel'] = 'Predominantly Imported';
  if (ratio >= 85) classificationLabel = 'Complete Local Manufacturing';
  else if (ratio >= 60) classificationLabel = 'High Local Content';
  else if (ratio >= 35) classificationLabel = 'Partial Localisation';
  else if (assemblyVal > 0 || ratio >= 10) classificationLabel = 'Local Assembly (Import-Dependent)';

  return {
    productId,
    totalProductValueNGN: Math.round(totalValue),
    totalImportedComponentNGN: Math.round(totalImported),
    totalDomesticValueAddedNGN: Math.round(totalDVA),
    localContentRatioPct: ratio,
    assemblySharePct: pct(assemblyVal),
    componentProductionSharePct: pct(compProdVal),
    rawMaterialSourcingSharePct: pct(rawMatVal),
    importedOnlySharePct: pct(importedOnlyVal),
    classificationLabel,
    doubleCountWarning,
  };
}
