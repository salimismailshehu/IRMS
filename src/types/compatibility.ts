export type ProductClassCode =
  | 'RM01' // Primary Raw Material
  | 'RM02' // Processed Raw Material
  | 'RM03' // Industrial Chemicals
  | 'RM04' // Intermediate Products
  | 'RM05' // Industrial Components
  | 'RM06' // Spare Parts
  | 'RM07' // Machinery and Capital Equipment
  | 'RM08' // Finished Products
  | 'RM09' // Agricultural Products
  | 'RM10'; // Unclassified Products

export interface ProductClassificationMeta {
  code: ProductClassCode;
  label: string;
  shortLabel: string;
  description: string;
  examples: string;
  supportsDirectRawMaterialSub: boolean;
  requiresLocalContentAssessment: boolean;
}

export type SubstitutionType =
  | 'TYPE_1_DIRECT_PRODUCT'
  | 'TYPE_2_RAW_MATERIAL'
  | 'TYPE_3_COMPONENT'
  | 'TYPE_4_INDIRECT'
  | 'TYPE_5_FUNCTIONAL'
  | 'TYPE_6_RESEARCH_OPPORTUNITY'
  | 'TYPE_7_INCOMPATIBLE'
  | 'TYPE_8_INSUFFICIENT_EVIDENCE';

export type CompatibilityStatus =
  | 'Verified Compatible'
  | 'Conditionally Compatible'
  | 'Research Required'
  | 'Indirect Relationship'
  | 'Incompatible'
  | 'Insufficient Evidence';

export type WorkflowStatus =
  | 'Draft'
  | 'Submitted'
  | 'Technical Review'
  | 'Evidence Verification'
  | 'Approved'
  | 'Rejected'
  | 'Eligible Assessment'
  | 'Programme Development';

export type EvidenceQuality = 'High' | 'Medium' | 'Low' | 'None';

export type CommercialReadiness =
  | 'Commercially Proven'
  | 'Pilot Validated'
  | 'Lab Prototype'
  | 'Early Concept'
  | 'Local Assembly Only'
  | 'Not Applicable'
  | 'Unknown';

export interface ProcessingStage {
  order: number;
  stageName: string;
  description: string;
  requiredTechnology: string;
  requiredMachinery: string;
  domesticCapacityStatus: 'Available' | 'Partial' | 'Missing' | 'Unknown';
  availableManufacturersCount: number;
  technicalSpecifications: string;
  productionConstraints: string;
  evidenceStatus: 'Verified' | 'Pending Review' | 'Unverified';
  commercialReadiness: CommercialReadiness;
  isValueChainGap: boolean;
}

export interface WorkflowHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  fromStatus: WorkflowStatus | 'New';
  toStatus: WorkflowStatus;
  comment: string;
}

export interface ProductMaterialRelationship {
  id: string;
  productId: string;
  hsCode: string;
  productName: string;
  productClassification: ProductClassCode;
  sectorId: string;
  subsectorId: string;
  proposedLocalProduct: string;
  rawMaterialId: string | null;
  rawMaterialName: string;
  substitutionType: SubstitutionType;
  targetComponent?: string;
  materialFunction: string;
  manufacturingProcess: string;
  requiredProcessingStages: ProcessingStage[];
  intermediateProducts: string[];
  expectedFinalProduct: string;
  requiredTechnology: string[];
  requiredMachinery: string[];
  requiredMaterialGrade: string;
  relevantQualityRequirements: string[];
  applicableStandards: string[];
  industrialApplications: string[];
  technicalLimitations: string[];
  compatibilityStatus: CompatibilityStatus;
  commercialReadiness: CommercialReadiness;
  trl: number | null;
  evidenceSource: string;
  evidenceDescription: string;
  evidenceQuality: EvidenceQuality;
  validationStatus: 'Verified' | 'Pending Review' | 'Unverified' | 'Rejected';
  workflowStatus: WorkflowStatus;
  assessmentOfficer: string;
  assessmentDate: string;
  expertApprovalStatus: 'Approved' | 'Pending' | 'Rejected' | 'Not Required' | 'Simulated Approval (Demo)';
  rejectionReason?: string;
  additionalInfoRequested?: string;
  linkedResearchIds: string[];
  linkedManufacturerIds: string[];
  attributableValueSharePct: number; // 0..100 share of imported product value attributable to this component/input
  sourceOrigin: 'Curated Knowledge Base' | 'User Proposed' | 'Migrated Flagged Record';
  workflowHistory: WorkflowHistoryEntry[];
  notes: string;
}

export interface CompatibilityEvaluation {
  status: CompatibilityStatus;
  substitutionType: SubstitutionType;
  eligibleForDirectSubstitution: boolean;
  eligibleForISPI: boolean;
  allowPreliminaryAssessment: boolean;
  allowFinalApproval: boolean;
  recommendation: string;
  reasons: string[];
  outstandingRequirements: string[];
  valueChainGaps: string[];
  isValueChainValid: boolean;
  mandatoryChecksPassed: boolean;
}

export type LocalManufacturingStatus =
  | 'Local Assembly'
  | 'Local Manufacturing'
  | 'Local Component Production'
  | 'Local Raw Material Sourcing'
  | 'Imported Only';

export interface LocalContentItem {
  id: string;
  productId: string;
  hsCode: string;
  productName: string;
  componentName: string;
  componentFunction: string;
  quantityPerUnit: number;
  unit: string;
  componentCostNGN: number;
  importedComponentValueNGN: number;
  domesticValueAddedNGN: number;
  importedMaterialDependencyPct: number;
  manufacturingStatus: LocalManufacturingStatus;
  domesticSupplier: string;
  countryOfOrigin: string;
  technologyAvailability: 'Available' | 'Partial' | 'Not Available';
  localisationOpportunity: 'High' | 'Medium' | 'Low' | 'Completed';
  containsImportedInputs: boolean;
  notes: string;
}

export type IssueSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface DataQualityIssue {
  id: string;
  productId: string;
  hsCode: string;
  productName: string;
  relationshipId?: string;
  proposedSubstitute: string;
  issueType:
    | 'Incompatible Match'
    | 'Unverified Evidence'
    | 'Missing Substitute'
    | 'Incomplete Profile'
    | 'Duplicate Relationship'
    | 'Invalid Score'
    | 'Value Chain Gap'
    | 'Overstated Economic Impact'
    | 'Missing Mandatory Classification';
  severity: IssueSeverity;
  reasonForRejection: string;
  recommendedCorrection: string;
  assignedOfficer: string;
  resolutionStatus: 'Open' | 'In Review' | 'Resolved' | 'Waived (Research)';
  detectedAt: string;
}

export interface DataQualitySummary {
  totalProducts: number;
  totalRawMaterials: number;
  totalRelationships: number;
  verifiedCompatibleCount: number;
  conditionallyCompatibleCount: number;
  indirectCount: number;
  researchCount: number;
  incompatibleCount: number;
  awaitingVerificationCount: number;
  productsWithoutSubstitutesCount: number;
  incompleteProfilesCount: number;
  duplicateRelationshipsCount: number;
  invalidScoresCount: number;
  overallDataCompletenessPct: number;
}

export interface MigrationSummary {
  fromVersion: number;
  toVersion: number;
  migratedAt: string;
  backupKey: string;
  preservedProducts: number;
  preservedUserRecords: number;
  invalidSyntheticLinksRemoved: number;
  flaggedUserLinks: number;
  unsupportedScoresRemoved: number;
  curatedRelationshipsAdded: number;
  notes: string;
}
