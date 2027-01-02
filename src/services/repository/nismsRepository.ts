import { DEMO_DATA_VERSION, generateSeedState } from '../../data/seedGenerator';
import {
  DEMO_DATA_VERSION as MIGRATION_TARGET_VERSION,
  migrateStateToV2,
} from '../dataQuality/dataMigration';
import type { NISMSState } from '../../types/nisms';

export const STORAGE_KEY = 'rmrdc_nisms_demo_state_v1';

export type RepositoryAdapterType = 'localStorage' | 'restApi' | 'firestore';

export interface RepositoryAdapterInfo {
  type: RepositoryAdapterType;
  label: string;
  mode: 'Local Demo Mode' | 'Remote API Ready';
  storageLocation: string;
  configuredBaseUrl?: string;
  statusNote: string;
}

export interface CollectionSchemaMapping {
  stateKey: keyof NISMSState | string;
  firestoreCollection: string;
  restEndpoint: string;
  primaryKey: string;
  description: string;
}

/**
 * Canonical mapping between client state slices, Firestore collections,
 * and future Node.js / PostgreSQL REST API endpoints.
 */
export const COLLECTION_SCHEMA_MAP: CollectionSchemaMapping[] = [
  {
    stateKey: 'products',
    firestoreCollection: 'irms_products',
    restEndpoint: '/api/v1/products',
    primaryKey: 'id (HS10 indexed)',
    description: '150+ imported products with reconciled 2020–2026 monthly series',
  },
  {
    stateKey: 'rawMaterials',
    firestoreCollection: 'irms_raw_materials',
    restEndpoint: '/api/v1/raw-materials',
    primaryKey: 'id (stateCode indexed)',
    description: 'State-mapped raw material reserves, grades, and verification status',
  },
  {
    stateKey: 'relationships',
    firestoreCollection: 'irms_compatibility_links',
    restEndpoint: '/api/v1/relationships',
    primaryKey: 'id (productId, rawMaterialId)',
    description: 'IRMS 2.0 compatibility matrix, workflow history, and approval gates',
  },
  {
    stateKey: 'localContentRecords',
    firestoreCollection: 'irms_local_content',
    restEndpoint: '/api/v1/local-content',
    primaryKey: 'id (productId)',
    description: 'Component-level domestic content and FX deduction breakdown',
  },
  {
    stateKey: 'manufacturers',
    firestoreCollection: 'irms_manufacturers',
    restEndpoint: '/api/v1/manufacturers',
    primaryKey: 'id (stateCode, sectorId)',
    description: 'Domestic plant capacities, utilisation, sourcing, and employment',
  },
  {
    stateKey: 'researchProjects',
    firestoreCollection: 'irms_research_projects',
    restEndpoint: '/api/v1/research',
    primaryKey: 'id (linkedProductId)',
    description: 'R&D pipeline, TRL 1–9 assessments, IP, and pilot readiness',
  },
  {
    stateKey: 'opportunities',
    firestoreCollection: 'irms_opportunities',
    restEndpoint: '/api/v1/opportunities',
    primaryKey: 'id (productId)',
    description: 'ISPI scored substitution opportunities and eligibility gates',
  },
  {
    stateKey: 'programmes',
    firestoreCollection: 'irms_programmes',
    restEndpoint: '/api/v1/programmes',
    primaryKey: 'id (code)',
    description: 'Substitution programmes, targets, baselines, and FX savings',
  },
  {
    stateKey: 'projects',
    firestoreCollection: 'irms_projects',
    restEndpoint: '/api/v1/projects',
    primaryKey: 'id (programmeId, stateCode)',
    description: 'State-level intervention projects, tasks, budgets, and risks',
  },
  {
    stateKey: 'milestones',
    firestoreCollection: 'irms_milestones',
    restEndpoint: '/api/v1/milestones',
    primaryKey: 'id (programmeId)',
    description: 'Deliverable milestones linked to programmes and projects',
  },
  {
    stateKey: 'submissions',
    firestoreCollection: 'irms_submissions',
    restEndpoint: '/api/v1/submissions',
    primaryKey: 'id (status)',
    description: 'Manufacturer returns, field surveys, and approval queue records',
  },
  {
    stateKey: 'auditLogs',
    firestoreCollection: 'irms_audit_logs',
    restEndpoint: '/api/v1/audit-logs',
    primaryKey: 'id (timestamp desc)',
    description: 'Immutable operational trail of approvals, edits, and exports',
  },
  {
    stateKey: 'users',
    firestoreCollection: 'irms_users',
    restEndpoint: '/api/v1/users',
    primaryKey: 'uid / email',
    description: 'Role-based accounts (DG, Directors, Economists, Analysts, Admin)',
  },
];

export interface NISMSRepository {
  getAdapterInfo(): RepositoryAdapterInfo;
  loadState(): Promise<NISMSState>;
  saveState(state: NISMSState): Promise<void>;
  resetState(): Promise<NISMSState>;
  exportSnapshot(state: NISMSState): string;
  importSnapshot(jsonString: string): Promise<NISMSState>;
}

/**
 * Validates and migrates a raw JSON state snapshot from localStorage or file import.
 */
export function validateAndParseSnapshot(jsonString: string): NISMSState {
  const parsed = JSON.parse(jsonString) as Partial<NISMSState> | null;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Snapshot file is not a valid JSON object.');
  }
  if (!Array.isArray(parsed.products) || parsed.products.length === 0) {
    throw new Error('Snapshot is missing a valid "products" array.');
  }
  if (!Array.isArray(parsed.rawMaterials)) {
    throw new Error('Snapshot is missing a valid "rawMaterials" array.');
  }
  if (!Array.isArray(parsed.manufacturers)) {
    throw new Error('Snapshot is missing a valid "manufacturers" array.');
  }

  const candidate = parsed as NISMSState;
  const targetVersion = Math.max(DEMO_DATA_VERSION, MIGRATION_TARGET_VERSION);
  if (
    (candidate.version || 1) < targetVersion ||
    !Array.isArray(candidate.relationships) ||
    !Array.isArray(candidate.localContentRecords)
  ) {
    return migrateStateToV2(candidate, generateSeedState);
  }
  return candidate;
}

export function loadLocalStateSync(): NISMSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as NISMSState;
      if (parsed && Array.isArray(parsed.products) && parsed.products.length >= 100) {
        const migrated = validateAndParseSnapshot(raw);
        if (migrated !== parsed) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        }
        return migrated;
      }
    }
  } catch {
    // Fallback cleanly to deterministic v2 seed
  }
  return generateSeedState();
}

export function saveLocalStateSync(state: NISMSState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully in demo mode
  }
}

export class LocalStorageRepository implements NISMSRepository {
  getAdapterInfo(): RepositoryAdapterInfo {
    return {
      type: 'localStorage',
      label: 'Browser localStorage (Demo Adapter)',
      mode: 'Local Demo Mode',
      storageLocation: `window.localStorage["${STORAGE_KEY}"]`,
      statusNote:
        'Active client-side adapter. Swap to BackendApiRepository or FirestoreRepository without changing UI components.',
    };
  }

  async loadState(): Promise<NISMSState> {
    return loadLocalStateSync();
  }

  async saveState(state: NISMSState): Promise<void> {
    saveLocalStateSync(state);
  }

  async resetState(): Promise<NISMSState> {
    localStorage.removeItem(STORAGE_KEY);
    const fresh = generateSeedState();
    saveLocalStateSync(fresh);
    return fresh;
  }

  exportSnapshot(state: NISMSState): string {
    return JSON.stringify(state, null, 2);
  }

  async importSnapshot(jsonString: string): Promise<NISMSState> {
    const validated = validateAndParseSnapshot(jsonString);
    saveLocalStateSync(validated);
    return validated;
  }
}

/**
 * Typed REST backend scaffold for future Node.js / PostgreSQL or
 * Firebase Cloud Functions integration. Not activated until VITE_API_BASE_URL is configured.
 */
export class BackendApiRepository implements NISMSRepository {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  getAdapterInfo(): RepositoryAdapterInfo {
    return {
      type: 'restApi',
      label: 'REST API Adapter (Prepared Scaffold)',
      mode: 'Remote API Ready',
      storageLocation: `${this.baseUrl}/api/v1/state`,
      configuredBaseUrl: this.baseUrl,
      statusNote: 'Prepared for Node.js/PostgreSQL backend deployment.',
    };
  }

  async loadState(): Promise<NISMSState> {
    const res = await fetch(`${this.baseUrl}/api/v1/state`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`Failed to load IRMS state from API (${res.status}).`);
    }
    const text = await res.text();
    return validateAndParseSnapshot(text);
  }

  async saveState(state: NISMSState): Promise<void> {
    const res = await fetch(`${this.baseUrl}/api/v1/state`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    });
    if (!res.ok) {
      throw new Error(`Failed to persist IRMS state to API (${res.status}).`);
    }
  }

  async resetState(): Promise<NISMSState> {
    const res = await fetch(`${this.baseUrl}/api/v1/state/reset`, { method: 'POST' });
    if (!res.ok) {
      throw new Error(`Failed to reset remote IRMS state (${res.status}).`);
    }
    const text = await res.text();
    return validateAndParseSnapshot(text);
  }

  exportSnapshot(state: NISMSState): string {
    return JSON.stringify(state, null, 2);
  }

  async importSnapshot(jsonString: string): Promise<NISMSState> {
    const validated = validateAndParseSnapshot(jsonString);
    await this.saveState(validated);
    return validated;
  }
}

export function getActiveRepository(): NISMSRepository {
  // Demo mode stays strictly localStorage-backed until a backend is explicitly activated.
  return new LocalStorageRepository();
}
