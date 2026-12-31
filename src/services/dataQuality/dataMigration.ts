import type { MigrationSummary, ProductMaterialRelationship } from '../../types/compatibility';
import type { NISMSState } from '../../types/nisms';
import { checkIncompatibilityRules } from '../compatibility/compatibilityRules';
import { classifyAllProducts } from '../compatibility/productClassificationEngine';
import { UPDATED_ISPI_DEFAULT_WEIGHTS } from '../scoring/substitutionPotentialIndex';
import { runFullRelationshipAudit } from './relationshipAudit';

export const DEMO_DATA_VERSION = 2;
export const BACKUP_STORAGE_KEY = 'rmrdc_nisms_demo_backup_v1';

export function migrateStateToV2(
  oldState: NISMSState,
  freshSeedProvider: () => NISMSState,
): NISMSState {
  // 1. Back up existing v1 state without wiping user data indiscriminately
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(oldState));
    }
  } catch {
    // Gracefully skip if storage unavailable (e.g., node test environment)
  }

  const fresh = freshSeedProvider();
  const migratedAt = new Date().toISOString().slice(0, 19).replace('T', ' ');

  // 2. Preserve supplied historical products & any user-uploaded/created products
  const suppliedOrExistingProducts = new Map(oldState.products.map((p) => [p.id, p]));
  const mergedProducts = fresh.products.map((fp) => {
    const existing = suppliedOrExistingProducts.get(fp.id);
    if (!existing) return fp;
    // Preserve exact original import values/quantities/frequencies & monthlySeries, apply fresh curated links & RM classifications
    return {
      ...existing,
      classification: fp.classification,
      secondaryApplications: fp.secondaryApplications,
      requiresClassificationReview: fp.requiresClassificationReview,
      linkedRawMaterialIds: fp.linkedRawMaterialIds,
      linkedResearchIds: fp.linkedResearchIds,
      programmeStatus: fp.programmeStatus,
      assessmentStatus: fp.assessmentStatus,
    };
  });

  // Keep user-created/uploaded products that did not exist in the seed
  const userProducts = oldState.products.filter(
    (p) => (p.isUserCreated || p.id.startsWith('prd-imp-')) && !fresh.products.some((fp) => fp.id === p.id),
  );
  const allProducts = classifyAllProducts([...userProducts, ...mergedProducts]);

  // 3. Preserve user-created raw materials while replacing combined "Cocoa Husks & Butter" with separated v2 records
  const userRawMaterials = oldState.rawMaterials.filter(
    (r) =>
      r.isUserCreated &&
      !r.name.toLowerCase().includes('cocoa husks & butter'),
  );
  const allRawMaterials = [...userRawMaterials, ...fresh.rawMaterials];

  // 4. Identify & count invalid synthetic links that existed in v1
  let invalidSyntheticLinksRemoved = 0;
  let flaggedUserLinks = 0;
  let unsupportedScoresRemoved = 0;

  for (const oldOpp of oldState.opportunities || []) {
    const oldProd = oldState.products.find((p) => p.id === oldOpp.productId);
    if (!oldProd) continue;
    const hit = checkIncompatibilityRules({
      productName: oldProd.name,
      hsCode: oldProd.hsCode,
      productClassification: oldProd.classification ?? 'RM10',
      rawMaterialName: oldOpp.rawMaterialName,
      substitutionType: 'TYPE_1_DIRECT_PRODUCT',
    });
    if (hit || oldOpp.rawMaterialName.toLowerCase().includes('cocoa husks & butter')) {
      invalidSyntheticLinksRemoved++;
      unsupportedScoresRemoved++;
    }
  }

  // Flag any user-created relationships that fail compatibility rules
  const flaggedUserRelationships: ProductMaterialRelationship[] = [];
  if (Array.isArray(oldState.relationships)) {
    for (const rel of oldState.relationships) {
      if (rel.sourceOrigin === 'User Proposed') {
        const hit = checkIncompatibilityRules({
          productName: rel.productName,
          hsCode: rel.hsCode,
          productClassification: rel.productClassification,
          rawMaterialName: rel.rawMaterialName,
          substitutionType: rel.substitutionType,
        });
        if (hit) {
          flaggedUserLinks++;
          flaggedUserRelationships.push({
            ...rel,
            compatibilityStatus: 'Insufficient Evidence',
            validationStatus: 'Pending Review',
            sourceOrigin: 'Migrated Flagged Record',
            rejectionReason: hit.reason,
          });
        } else {
          flaggedUserRelationships.push(rel);
        }
      }
    }
  }

  const allRelationships = [...flaggedUserRelationships, ...fresh.relationships];

  // 5. Re-run full audit on migrated dataset
  const audit = runFullRelationshipAudit({
    products: allProducts,
    rawMaterials: allRawMaterials,
    relationships: allRelationships,
    opportunities: fresh.opportunities,
  });

  const summary: MigrationSummary = {
    fromVersion: oldState.version || 1,
    toVersion: DEMO_DATA_VERSION,
    migratedAt,
    backupKey: BACKUP_STORAGE_KEY,
    preservedProducts: allProducts.length,
    preservedUserRecords: userProducts.length + userRawMaterials.length + flaggedUserRelationships.length,
    invalidSyntheticLinksRemoved,
    flaggedUserLinks,
    unsupportedScoresRemoved,
    curatedRelationshipsAdded: fresh.relationships.length,
    notes: 'Migrated persisted v1 data to IRMS v2 curated knowledge base. Split Cocoa Husks & Butter into distinct records, removed random pairings, invalidated unsupported scores, and preserved exact supplied 2023–2025 import totals.',
  };

  return {
    ...oldState,
    version: DEMO_DATA_VERSION,
    ispiWeights: { ...UPDATED_ISPI_DEFAULT_WEIGHTS },
    products: allProducts,
    rawMaterials: allRawMaterials,
    relationships: allRelationships,
    localContentRecords: fresh.localContentRecords,
    dataQualityIssues: audit.issues,
    migrationLog: [summary, ...(oldState.migrationLog || [])],
    researchProjects: fresh.researchProjects,
    opportunities: fresh.opportunities,
    programmes: fresh.programmes,
    projects: fresh.projects,
    milestones: fresh.milestones,
    auditLogs: [
      {
        id: `log-mig-${Date.now()}`,
        timestamp: migratedAt,
        user: 'System Migration Engine',
        role: 'System Administrator' as const,
        action: 'Migrated Data v1 → v2',
        module: 'Data Quality & Compatibility',
        details: `Backed up v1 to ${BACKUP_STORAGE_KEY}. Removed ${invalidSyntheticLinksRemoved} invalid synthetic matches, invalidated ${unsupportedScoresRemoved} unsupported scores, and applied ${fresh.relationships.length} curated relationships.`,
      },
      ...(oldState.auditLogs || []),
    ].slice(0, 120),
  };
}
