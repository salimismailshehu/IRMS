import type {
  CompatibilityStatus,
  DataQualityIssue,
  LocalContentItem,
  MigrationSummary,
  ProductClassCode,
  ProductMaterialRelationship,
  SubstitutionType,
} from './compatibility';

export type DataProvenance =
  | 'Supplied Historical Record'
  | 'Simulated Historical Record'
  | 'Demonstration Estimate'
  | 'Future Projection'
  | 'Verified Demonstration Outcome';

export type VerificationStatus = 'Verified' | 'Pending Review' | 'Unverified' | 'Flagged';

export type ProgrammeStatus = 'Completed' | 'Ongoing' | 'Delayed' | 'Pending' | 'Suspended';

export type PriorityCategory = 'Critical' | 'High' | 'Moderate' | 'Low' | 'Very Low';

export type ISPIClassification = 'Very High' | 'High' | 'Moderate' | 'Low' | 'Very Low';

export type RawMaterialCategory =
  | 'Agricultural'
  | 'Metallic Minerals'
  | 'Non-Metallic Minerals'
  | 'Forest Resources'
  | 'Petrochemical Resources'
  | 'Industrial Waste'
  | 'Recyclable Materials';

export type UserRole =
  | 'Director-General'
  | 'Director (Planning & Research)'
  | 'Industrial Economist'
  | 'Research Officer'
  | 'Data Analyst'
  | 'System Administrator';

export interface SectorDef {
  id: string;
  name: string;
  code: string;
  description: string;
  subsectors: { id: string; name: string }[];
}

export interface MonthlyTradePoint {
  year: number;
  month: number; // 1..12
  quarter: number; // 1..4
  valueNGN: number;
  valueUSD: number;
  quantityKG: number;
  frequency: number;
  domesticProductionKG: number;
  domesticProductionValueNGN: number;
  exchangeRate: number;
  isProjection: boolean;
}

export interface ImportProduct {
  id: string;
  hsCode: string; // Stored strictly as string to preserve leading zeros
  hsDescription: string;
  hsVersion: string;
  name: string;
  category: string;
  classification?: ProductClassCode;
  secondaryApplications?: string[];
  requiresClassificationReview?: boolean;
  sectorId: string;
  subsectorId: string;
  unit: string;
  // Reporting period 2023-2025 totals (exact for supplied records)
  quantityKG: number;
  supplementaryQuantity: number;
  valueNGN: number;
  valueUSD: number;
  cifValueUSD: number;
  fobValueUSD: number;
  frequency: number;
  exchangeRate: number;
  primaryOriginCountries: string[];
  topImporters: string[];
  customsOffice: string;
  dataSource: string;
  provenance: DataProvenance;
  verificationStatus: VerificationStatus;
  assessmentStatus: 'Not Assessed' | 'In Progress' | 'Assessed' | 'Approved';
  programmeStatus: ProgrammeStatus | 'None';
  domesticDemandKG: number;
  domesticSupplyKG: number;
  localPricePerKG: number;
  importPricePerKG: number;
  linkedRawMaterialIds: string[];
  linkedManufacturerIds: string[];
  linkedResearchIds: string[];
  targetSubstitutionRate2030: number;
  currentSubstitutionRate: number;
  monthlySeries: MonthlyTradePoint[];
  notes: string;
  isUserCreated?: boolean;
}

export interface ImportTransaction {
  id: string;
  reference: string;
  productId: string;
  hsCode: string;
  hsDescription: string;
  productName: string;
  sectorId: string;
  subsectorId: string;
  category: string;
  quantityKG: number;
  supplementaryQuantity: number;
  unit: string;
  valueNGN: number;
  valueUSD: number;
  cifValueUSD: number;
  fobValueUSD: number;
  frequency: number;
  countryOfOrigin: string;
  importer: string;
  stateCode: string;
  customsOffice: string;
  exchangeRate: number;
  month: number;
  quarter: number;
  year: number;
  dataSource: string;
  provenance: DataProvenance;
  verificationStatus: VerificationStatus;
  isAggregateParent?: boolean;
}

export interface RawMaterial {
  id: string;
  name: string;
  scientificName: string;
  category: RawMaterialCategory;
  description: string;
  stateCode: string;
  stateName: string;
  lga: string;
  latitude: number;
  longitude: number;
  estimatedReserves: number;
  annualProduction: number;
  commerciallyAvailableQty: number;
  unit: string;
  qualityGrade: string;
  physicalProperties: string;
  chemicalProperties: string;
  seasonality: string;
  processingRequirements: string;
  localMarketPriceNGN: number;
  industrialApplications: string[];
  supplierIds: string[];
  linkedProductIds: string[];
  alternativeVerification: 'Technically Unverified' | 'Lab Validated' | 'Pilot Verified' | 'Commercially Proven';
  dataSource: string;
  verificationDate: string;
  verificationStatus: VerificationStatus;
  isUserCreated?: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  stateCode: string;
  stateName: string;
  lga: string;
  materialIds: string[];
  annualCapacityTonnes: number;
  contactEmail: string;
  phone: string;
  verified: boolean;
}

export interface Manufacturer {
  id: string;
  name: string;
  registrationRef: string;
  stateCode: string;
  stateName: string;
  lga: string;
  factoryLocation: string;
  sectorId: string;
  subsectorId: string;
  productsManufactured: string[];
  linkedProductIds: string[];
  installedCapacityTonnes: number;
  actualProductionTonnes: number;
  importedMaterialConsumptionTonnes: number;
  localMaterialConsumptionTonnes: number;
  localMaterialCostNGN: number;
  importedMaterialCostNGN: number;
  machinery: string[];
  employment: number;
  productionCostNGN: number;
  expansionRequirements: string;
  operationalChallenges: string[];
  reportingPeriod: string;
  historicalProduction: { year: number; productionTonnes: number; capacityTonnes: number }[];
  dataProvenance: DataProvenance;
}

export interface ResearchProject {
  id: string;
  title: string;
  institution: string;
  principalInvestigator: string;
  linkedProductId: string;
  hsCode: string;
  proposedLocalSubstitute: string;
  findings: string;
  budgetNGN: number;
  labValidationStatus: 'Not Started' | 'In Progress' | 'Validated' | 'Peer Reviewed';
  trl: number; // 1 to 9
  pilotPlantAvailable: boolean;
  industrialPartner: string;
  ipStatus: 'None' | 'Pending Patent' | 'Patented' | 'Open Public Domain';
  commercialisationStatus: 'Concept' | 'Lab Prototype' | 'Pilot Stage' | 'Licensing' | 'Commercialised';
  documents: string[];
  yearStarted: number;
}

export interface TechnologyRecord {
  id: string;
  name: string;
  category: string;
  sectorId: string;
  description: string;
  trl: number;
  origin: 'Indigenous' | 'Adapted' | 'Imported' | 'Hybrid';
  estimatedCostUSD: number;
  energyRequirement: string;
  linkedProductIds: string[];
  acquisitionRequirements: string;
  licensor: string;
}

export interface MachineryRecord {
  id: string;
  name: string;
  type: string;
  sectorId: string;
  capacityRange: string;
  estimatedCostNGN: number;
  localFabricator: string;
  localFabricationAvailable: boolean;
  stateCode: string;
  powerRatingKW: number;
  leadTimeMonths: number;
  linkedProductIds: string[];
}

export interface ISPICriterionScore {
  id: string;
  name: string;
  description: string;
  weight: number; // Percentage 0..100
  score: number; // 0..100
  evidenceSource: string;
  notes: string;
  officer: string;
  dateAssessed: string;
}

export interface SubstitutionOpportunity {
  id: string;
  productId: string;
  hsCode: string;
  productName: string;
  sectorId: string;
  subsectorId: string;
  rawMaterialId: string;
  rawMaterialName: string;
  relationshipId?: string;
  substitutionType?: SubstitutionType;
  compatibilityStatus?: CompatibilityStatus;
  eligibleForScoring?: boolean;
  allowFinalApproval?: boolean;
  dataCompletenessPct?: number;
  outstandingRequirements?: string[];
  attributableValueSharePct?: number;
  title: string;
  summary: string;
  criteria: ISPICriterionScore[];
  estimatedCapexUSD: number;
  estimatedAnnualFxSavingsUSD: number | null;
  importedInputDeductionUSD?: number;
  netAnnualFxSavingsUSD?: number | null;
  estimatedJobsCreated: number;
  paybackYears: number | null;
  strengths: string[];
  weaknesses: string[];
  recommendedInterventions: string[];
  approvalStatus: 'Draft' | 'Submitted' | 'Approved' | 'Rejected' | 'Converted' | 'Blocked (Missing Evidence)';
  programmeId?: string;
  officer: string;
  lastUpdated: string;
  provenance: DataProvenance;
}

export interface ProgrammeMilestone {
  id: string;
  programmeId: string;
  projectId?: string;
  title: string;
  owner: string;
  dueDate: string;
  completedDate?: string;
  status: 'Completed' | 'In Progress' | 'Delayed' | 'Pending';
  completionPct: number;
  deliverable: string;
}

export interface SubstitutionProgramme {
  id: string;
  code: string;
  name: string;
  sectorId: string;
  productIds: string[];
  leadDepartment: string;
  manager: string;
  status: ProgrammeStatus;
  approvalStatus: 'Pending Approval' | 'Approved' | 'Revision Required';
  startYear: number;
  endYear: number;
  baselineImportUSD: number;
  baselineSubstitutionPct: number;
  targetSubstitutionPct: number;
  actualSubstitutionPct: number;
  budgetNGN: number;
  expenditureNGN: number;
  estimatedFxSavingsUSD: number;
  verifiedFxSavingsUSD: number;
  participatingManufacturerIds: string[];
  jobsTarget: number;
  jobsActual: number;
  provenance: DataProvenance;
  description: string;
  evidenceNotes: string;
}

export interface InterventionProject {
  id: string;
  code: string;
  programmeId: string;
  title: string;
  sectorId: string;
  stateCode: string;
  owner: string;
  status: ProgrammeStatus;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  startDate: string;
  endDate: string;
  progressPct: number;
  budgetNGN: number;
  expenditureNGN: number;
  riskLevel: 'High' | 'Medium' | 'Low';
  riskSummary: string;
  tasks: { id: string; title: string; assignee: string; status: 'Todo' | 'In Progress' | 'Done'; dueDate: string }[];
  objectives: string;
}

export interface AlertItem {
  id: string;
  type: 'Submission' | 'Delay' | 'Intervention' | 'Opportunity' | 'Target Achieved';
  severity: 'Info' | 'Warning' | 'Critical' | 'Success';
  title: string;
  message: string;
  date: string;
  read: boolean;
  linkTo: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  user: string;
  role: UserRole;
  action: string;
  module: string;
  details: string;
}

export interface DataSubmission {
  id: string;
  title: string;
  sourceType: 'Manufacturer Return' | 'Customs Import Batch' | 'Field Survey' | 'Lab Validation';
  submittedBy: string;
  organization: string;
  dateSubmitted: string;
  recordCount: number;
  status: 'Pending Review' | 'Validated' | 'Approved' | 'Rejected';
  issuesCount: number;
  notes: string;
}

export interface UploadHistoryItem {
  id: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  rowsProcessed: number;
  rowsValid: number;
  rowsFlagged: number;
  status: 'Completed' | 'Completed with Warnings' | 'Failed';
  datasetType: string;
}

export interface PolicyBrief {
  id: string;
  title: string;
  sectorId: string;
  author: string;
  date: string;
  status: 'Published' | 'Draft' | 'Executive Review';
  summary: string;
  recommendations: string[];
  estimatedImpactUSD: number;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  department: string;
  role: UserRole;
  stateOffice: string;
  active: boolean;
  lastActive: string;
}

export interface GlobalFilters {
  year: string; // 'ALL' | '2020'..'2026'
  quarter: string; // 'ALL' | '1'..'4'
  month: string; // 'ALL' | '1'..'12'
  sectorId: string; // 'ALL' | sector.id
  subsectorId: string; // 'ALL' | subsector.id
  category: string; // 'ALL' | category name
  stateCode: string; // 'ALL' | state.code
  programmeStatus: string; // 'ALL' | ProgrammeStatus
  hsPrefix: string; // '' | prefix
}

export interface IPIWeights {
  value: number;
  frequency: number;
  quantity: number;
}

export interface NISMSState {
  version: number;
  darkMode: boolean;
  currentRole: UserRole;
  globalFilters: GlobalFilters;
  ipiWeights: IPIWeights;
  ispiWeights: Record<string, number>;
  products: ImportProduct[];
  transactions: ImportTransaction[];
  rawMaterials: RawMaterial[];
  relationships: ProductMaterialRelationship[];
  localContentRecords: LocalContentItem[];
  dataQualityIssues: DataQualityIssue[];
  migrationLog: MigrationSummary[];
  suppliers: Supplier[];
  manufacturers: Manufacturer[];
  researchProjects: ResearchProject[];
  technologies: TechnologyRecord[];
  machinery: MachineryRecord[];
  opportunities: SubstitutionOpportunity[];
  programmes: SubstitutionProgramme[];
  projects: InterventionProject[];
  milestones: ProgrammeMilestone[];
  alerts: AlertItem[];
  auditLogs: AuditLogEntry[];
  submissions: DataSubmission[];
  uploadHistory: UploadHistoryItem[];
  policyBriefs: PolicyBrief[];
  users: UserAccount[];
  exchangeRateNGNPerUSD: number;
}
