import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getActiveRepository,
  loadLocalStateSync,
  saveLocalStateSync,
  STORAGE_KEY,
  validateAndParseSnapshot,
  type RepositoryAdapterInfo,
} from '../services/repository/nismsRepository';
import {
  DEFAULT_IPI_WEIGHTS,
  DEFAULT_ISPI_WEIGHTS,
  generateSeedState,
  SECTORS,
} from '../data/seedGenerator';
import { evaluateCompatibility } from '../services/compatibility/technicalCompatibilityEngine';
import { classifyProductByHS } from '../services/compatibility/productClassificationEngine';
import { runFullRelationshipAudit } from '../services/dataQuality/relationshipAudit';
import type {
  DataQualityIssue,
  LocalContentItem,
  ProductMaterialRelationship,
  WorkflowStatus,
} from '../types/compatibility';
import type {
  AlertItem,
  DataSubmission,
  GlobalFilters,
  ImportProduct,
  InterventionProject,
  IPIWeights,
  Manufacturer,
  NISMSState,
  ProgrammeMilestone,
  RawMaterial,
  ResearchProject,
  SubstitutionOpportunity,
  SubstitutionProgramme,
  UploadHistoryItem,
  UserAccount,
  UserRole,
} from '../types/nisms';


interface ToastMessage {
  id: string;
  title: string;
  kind: 'success' | 'info' | 'warning' | 'error';
}

interface NISMSContextValue {
  state: NISMSState;
  sectors: typeof SECTORS;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (title: string, kind?: ToastMessage['kind']) => void;

  // Drill-down drawer & Side-by-side Comparison
  drilldownProductId: string | null;
  openProductDrilldown: (id: string) => void;
  closeProductDrilldown: () => void;
  compareProductIds: string[];
  toggleCompareProduct: (id: string) => void;
  setCompareProducts: (ids: string[]) => void;
  clearCompareProducts: () => void;

  // Theme & Role & Filters
  toggleDarkMode: () => void;
  setRole: (role: UserRole) => void;
  updateFilters: (patch: Partial<GlobalFilters>) => void;
  resetFilters: () => void;
  setExchangeRate: (rate: number) => void;

  // Weights
  updateIPIWeights: (w: IPIWeights) => void;
  resetIPIWeights: () => void;
  updateISPIWeights: (w: Record<string, number>) => void;
  resetISPIWeights: () => void;

  // Core CRUD & Workflow Actions
  storageAdapterInfo: RepositoryAdapterInfo;
  importStateSnapshot: (jsonString: string) => boolean;
  resetDemoData: () => void;
  markAlertRead: (id: string) => void;
  markAllAlertsRead: () => void;
  updateProduct: (id: string, patch: Partial<ImportProduct>) => void;
  addProductRawMaterialLink: (productId: string, rawMaterialId: string) => void;
  addProductManufacturerLink: (productId: string, manufacturerId: string) => void;
  addRawMaterial: (rm: Omit<RawMaterial, 'id'>) => void;
  addManufacturer: (m: Omit<Manufacturer, 'id'>) => void;
  addResearchProject: (r: Omit<ResearchProject, 'id'>) => void;
  updateOpportunity: (id: string, patch: Partial<SubstitutionOpportunity>) => void;
  addOpportunity: (opp: Omit<SubstitutionOpportunity, 'id'>) => void;
  convertOpportunityToProgramme: (opportunityId: string) => SubstitutionProgramme | null;
  updateProgramme: (id: string, patch: Partial<SubstitutionProgramme>) => void;
  addProgramme: (prg: Omit<SubstitutionProgramme, 'id'>) => void;
  updateProject: (id: string, patch: Partial<InterventionProject>) => void;
  updateProjectTaskStatus: (projectId: string, taskId: string, status: 'Todo' | 'In Progress' | 'Done') => void;
  addProject: (prj: Omit<InterventionProject, 'id'>) => void;
  updateMilestone: (id: string, patch: Partial<ProgrammeMilestone>) => void;
  addSubmission: (sub: Omit<DataSubmission, 'id'>) => void;
  updateSubmissionStatus: (id: string, status: DataSubmission['status']) => void;
  addUploadRecord: (item: Omit<UploadHistoryItem, 'id'>) => void;
  addImportedProducts: (items: Partial<ImportProduct>[]) => void;
  updateUser: (id: string, patch: Partial<UserAccount>) => void;
  addUser: (u: Omit<UserAccount, 'id'>) => void;
  proposeRelationship: (rel: Omit<ProductMaterialRelationship, 'id' | 'workflowHistory' | 'compatibilityStatus' | 'validationStatus'>) => ProductMaterialRelationship;
  updateRelationshipWorkflow: (
    id: string,
    toStatus: WorkflowStatus,
    comment: string,
    patch?: Partial<ProductMaterialRelationship>,
  ) => void;
  auditAllRelationships: () => void;
  updateDataQualityIssue: (id: string, resolutionStatus: DataQualityIssue['resolutionStatus']) => void;
  addLocalContentItem: (item: Omit<LocalContentItem, 'id'>) => void;
  logAction: (action: string, module: string, details: string) => void;
}

const NISMSContext = createContext<NISMSContextValue | null>(null);

function loadInitialState(): NISMSState {
  return loadLocalStateSync();
}

function nowStamp() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

const activeRepository = getActiveRepository();

export const NISMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<NISMSState>(() => loadInitialState());
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [drilldownProductId, setDrilldownProductId] = useState<string | null>(null);
  const [compareProductIds, setCompareProductIds] = useState<string[]>(['prd-001', 'prd-002', 'prd-004']);

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.darkMode]);

  // Persist through repository adapter (debounced slightly)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveLocalStateSync(state);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((title: string, kind: ToastMessage['kind'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, kind }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const openProductDrilldown = useCallback((id: string) => {
    setDrilldownProductId(id);
  }, []);

  const closeProductDrilldown = useCallback(() => {
    setDrilldownProductId(null);
  }, []);

  const toggleCompareProduct = useCallback(
    (id: string) => {
      setCompareProductIds((prev) => {
        if (prev.includes(id)) {
          return prev.filter((x) => x !== id);
        }
        if (prev.length >= 4) {
          notify('Compare up to 4 products side-by-side at once', 'warning');
          return prev;
        }
        notify('Added product to side-by-side comparison', 'info');
        return [...prev, id];
      });
    },
    [notify],
  );

  const setCompareProducts = useCallback((ids: string[]) => {
    setCompareProductIds(ids.slice(0, 4));
  }, []);

  const clearCompareProducts = useCallback(() => {
    setCompareProductIds([]);
  }, []);

  const appendLog = useCallback((prev: NISMSState, action: string, module: string, details: string) => {
    const entry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: nowStamp(),
      user: prev.users.find((u) => u.role === prev.currentRole)?.name ?? 'Demo User',
      role: prev.currentRole,
      action,
      module,
      details,
    };
    return [entry, ...prev.auditLogs].slice(0, 120);
  }, []);

  const logAction = useCallback(
    (action: string, module: string, details: string) => {
      setState((prev) => ({
        ...prev,
        auditLogs: appendLog(prev, action, module, details),
      }));
    },
    [appendLog],
  );

  const toggleDarkMode = useCallback(() => {
    setState((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  }, []);

  const setRole = useCallback(
    (role: UserRole) => {
      setState((prev) => ({
        ...prev,
        currentRole: role,
        auditLogs: appendLog(prev, 'Switched Role', 'Administration', `Active demonstration role set to ${role}.`),
      }));
      notify(`Viewing as ${role}`, 'info');
    },
    [appendLog, notify],
  );

  const updateFilters = useCallback((patch: Partial<GlobalFilters>) => {
    setState((prev) => ({
      ...prev,
      globalFilters: { ...prev.globalFilters, ...patch },
    }));
  }, []);

  const resetFilters = useCallback(() => {
    setState((prev) => ({
      ...prev,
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
    }));
  }, []);

  const setExchangeRate = useCallback(
    (rate: number) => {
      if (!Number.isFinite(rate) || rate <= 0) return;
      setState((prev) => ({
        ...prev,
        exchangeRateNGNPerUSD: rate,
        auditLogs: appendLog(prev, 'Updated FX Rate', 'System Configuration', `Reference rate updated to ₦${rate}/USD.`),
      }));
      notify(`Reference FX rate set to ₦${rate}/USD`);
    },
    [appendLog, notify],
  );

  const updateIPIWeights = useCallback(
    (w: IPIWeights) => {
      setState((prev) => ({
        ...prev,
        ipiWeights: w,
        auditLogs: appendLog(prev, 'Updated IPI Weights', 'Import Priority Index', `Value ${w.value}% / Frequency ${w.frequency}% / Quantity ${w.quantity}%.`),
      }));
      notify('Import Priority Index weights updated');
    },
    [appendLog, notify],
  );

  const resetIPIWeights = useCallback(() => {
    setState((prev) => ({ ...prev, ipiWeights: { ...DEFAULT_IPI_WEIGHTS } }));
    notify('IPI weights reset to default (45 / 35 / 20)', 'info');
  }, [notify]);

  const updateISPIWeights = useCallback(
    (w: Record<string, number>) => {
      setState((prev) => ({
        ...prev,
        ispiWeights: w,
        auditLogs: appendLog(prev, 'Updated ISPI Weights', 'Assessment Configuration', 'Customised 10-criterion ISPI weighting model.'),
      }));
      notify('ISPI criteria weights saved');
    },
    [appendLog, notify],
  );

  const resetISPIWeights = useCallback(() => {
    setState((prev) => ({ ...prev, ispiWeights: { ...DEFAULT_ISPI_WEIGHTS } }));
    notify('ISPI weights reset to default', 'info');
  }, [notify]);

  const storageAdapterInfo = useMemo(() => activeRepository.getAdapterInfo(), []);

  const importStateSnapshot = useCallback(
    (jsonString: string): boolean => {
      try {
        const validated = validateAndParseSnapshot(jsonString);
        const withAudit: NISMSState = {
          ...validated,
          auditLogs: appendLog(
            validated,
            'Imported State Snapshot',
            'Demo Settings',
            `Restored snapshot with ${validated.products.length} products, ${validated.rawMaterials.length} raw materials, and ${validated.relationships.length} compatibility links.`,
          ),
        };
        saveLocalStateSync(withAudit);
        setState(withAudit);
        setGlobalSearch('');
        notify(
          `Snapshot restored (${withAudit.products.length} products, v${withAudit.version})`,
          'success',
        );
        return true;
      } catch (err) {
        notify(
          err instanceof Error ? err.message : 'Invalid JSON snapshot file.',
          'error',
        );
        return false;
      }
    },
    [appendLog, notify],
  );

  const resetDemoData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    const fresh = generateSeedState();
    setState(fresh);
    setGlobalSearch('');
    notify('Demonstration dataset reset to original baseline', 'info');
  }, [notify]);

  const markAlertRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
    }));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      alerts: prev.alerts.map((a) => ({ ...a, read: true })),
    }));
    notify('All notifications marked as read', 'info');
  }, [notify]);

  const updateProduct = useCallback(
    (id: string, patch: Partial<ImportProduct>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        auditLogs: appendLog(prev, 'Updated Product', 'Product Management', `Updated record ${id}.`),
      }));
      notify('Product profile updated');
    },
    [appendLog, notify],
  );

  const addProductRawMaterialLink = useCallback(
    (productId: string, rawMaterialId: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId && !p.linkedRawMaterialIds.includes(rawMaterialId)
            ? { ...p, linkedRawMaterialIds: [...p.linkedRawMaterialIds, rawMaterialId] }
            : p,
        ),
        rawMaterials: prev.rawMaterials.map((r) =>
          r.id === rawMaterialId && !r.linkedProductIds.includes(productId)
            ? { ...r, linkedProductIds: [...r.linkedProductIds, productId] }
            : r,
        ),
        auditLogs: appendLog(prev, 'Linked Raw Material', 'Product Management', `Linked ${rawMaterialId} → ${productId}.`),
      }));
      notify('Local raw material alternative linked');
    },
    [appendLog, notify],
  );

  const addProductManufacturerLink = useCallback(
    (productId: string, manufacturerId: string) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === productId && !p.linkedManufacturerIds.includes(manufacturerId)
            ? { ...p, linkedManufacturerIds: [...p.linkedManufacturerIds, manufacturerId] }
            : p,
        ),
        manufacturers: prev.manufacturers.map((m) =>
          m.id === manufacturerId && !m.linkedProductIds.includes(productId)
            ? { ...m, linkedProductIds: [...m.linkedProductIds, productId] }
            : m,
        ),
        auditLogs: appendLog(prev, 'Linked Manufacturer', 'Industrial Intelligence', `Linked ${manufacturerId} → ${productId}.`),
      }));
      notify('Manufacturer linked to product');
    },
    [appendLog, notify],
  );

  const addRawMaterial = useCallback(
    (rm: Omit<RawMaterial, 'id'>) => {
      const id = `rm-${String(Date.now()).slice(-5)}`;
      setState((prev) => ({
        ...prev,
        rawMaterials: [{ ...rm, id }, ...prev.rawMaterials],
        auditLogs: appendLog(prev, 'Added Raw Material', 'Raw Materials Intelligence', `Created ${rm.name}.`),
      }));
      notify(`Added raw material: ${rm.name}`);
    },
    [appendLog, notify],
  );

  const addManufacturer = useCallback(
    (m: Omit<Manufacturer, 'id'>) => {
      const id = `mfr-${String(Date.now()).slice(-5)}`;
      setState((prev) => ({
        ...prev,
        manufacturers: [{ ...m, id }, ...prev.manufacturers],
        auditLogs: appendLog(prev, 'Added Manufacturer', 'Industrial Intelligence', `Registered ${m.name}.`),
      }));
      notify(`Registered manufacturer: ${m.name}`);
    },
    [appendLog, notify],
  );

  const addResearchProject = useCallback(
    (r: Omit<ResearchProject, 'id'>) => {
      const id = `rnd-${String(Date.now()).slice(-5)}`;
      setState((prev) => ({
        ...prev,
        researchProjects: [{ ...r, id }, ...prev.researchProjects],
        products: prev.products.map((p) =>
          p.id === r.linkedProductId && !p.linkedResearchIds.includes(id)
            ? { ...p, linkedResearchIds: [...p.linkedResearchIds, id] }
            : p,
        ),
        auditLogs: appendLog(prev, 'Added Research Record', 'Research & Technology', `Added "${r.title}".`),
      }));
      notify('Research output recorded');
    },
    [appendLog, notify],
  );

  const updateOpportunity = useCallback(
    (id: string, patch: Partial<SubstitutionOpportunity>) => {
      setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.map((o) =>
          o.id === id ? { ...o, ...patch, lastUpdated: new Date().toISOString().slice(0, 10) } : o,
        ),
        auditLogs: appendLog(prev, 'Updated Opportunity', 'Import Substitution', `Updated assessment ${id}.`),
      }));
      notify('Substitution assessment saved');
    },
    [appendLog, notify],
  );

  const addOpportunity = useCallback(
    (opp: Omit<SubstitutionOpportunity, 'id'>) => {
      const id = `opp-${String(Date.now()).slice(-5)}`;
      setState((prev) => ({
        ...prev,
        opportunities: [{ ...opp, id }, ...prev.opportunities],
        auditLogs: appendLog(prev, 'Created Opportunity', 'Import Substitution', `Initiated assessment for ${opp.productName}.`),
      }));
      notify('New substitution opportunity created');
    },
    [appendLog, notify],
  );

  const convertOpportunityToProgramme = useCallback(
    (opportunityId: string): SubstitutionProgramme | null => {
      let created: SubstitutionProgramme | null = null;
      setState((prev) => {
        const opp = prev.opportunities.find((o) => o.id === opportunityId);
        if (!opp) return prev;
        if (!opp.eligibleForScoring || opp.compatibilityStatus === 'Incompatible' || opp.compatibilityStatus === 'Insufficient Evidence' || opp.compatibilityStatus === 'Research Required') {
          notify('Cannot convert ineligible or unverified opportunity into a programme', 'error');
          return prev;
        }
        if (!opp.allowFinalApproval && opp.compatibilityStatus === 'Conditionally Compatible') {
          notify('Final approval blocked until outstanding technical conditions are cleared', 'warning');
          return prev;
        }
        if (opp.programmeId) {
          created = prev.programmes.find((p) => p.id === opp.programmeId) ?? null;
          return prev;
        }
        const prod = prev.products.find((p) => p.id === opp.productId);
        const share = (opp.attributableValueSharePct ?? 100) / 100;
        const id = `prg-${String(prev.programmes.length + 1).padStart(2, '0')}`;
        const newPrg: SubstitutionProgramme = {
          id,
          code: `IRMS-PRG-2026-${String(prev.programmes.length + 1).padStart(2, '0')}`,
          name: `National ${opp.rawMaterialName.split('(')[0].trim()} → ${opp.productName.split('(')[0].trim()} Programme`,
          sectorId: opp.sectorId,
          productIds: [opp.productId],
          leadDepartment: 'Raw Materials Development Dept.',
          manager: opp.officer,
          status: 'Pending',
          approvalStatus: 'Approved',
          startYear: 2026,
          endYear: 2030,
          baselineImportUSD: prod ? Math.round((prod.valueUSD / 3) * share) : (opp.estimatedAnnualFxSavingsUSD ?? 0) * 2,
          baselineSubstitutionPct: prod?.currentSubstitutionRate ?? 10,
          targetSubstitutionPct: Math.min(85, (prod?.currentSubstitutionRate ?? 10) + 35),
          actualSubstitutionPct: prod?.currentSubstitutionRate ?? 10,
          budgetNGN: Math.round(opp.estimatedCapexUSD * 0.15 * prev.exchangeRateNGNPerUSD),
          expenditureNGN: 0,
          estimatedFxSavingsUSD: opp.netAnnualFxSavingsUSD ?? opp.estimatedAnnualFxSavingsUSD ?? 0,
          verifiedFxSavingsUSD: 0,
          participatingManufacturerIds: prod?.linkedManufacturerIds.slice(0, 3) ?? [],
          jobsTarget: opp.estimatedJobsCreated,
          jobsActual: 0,
          provenance: 'Demonstration Estimate',
          description: opp.summary,
          evidenceNotes: `Converted from verified compatible opportunity ${opp.id} (${(share * 100).toFixed(0)}% attributable value scope).`,
        };
        created = newPrg;
        const alert: AlertItem = {
          id: `alt-${Date.now()}`,
          type: 'Opportunity',
          severity: 'Success',
          title: `Programme Created: ${newPrg.code}`,
          message: `${opp.productName} converted into an active substitution programme.`,
          date: new Date().toISOString().slice(0, 10),
          read: false,
          linkTo: '/programmes',
        };
        return {
          ...prev,
          programmes: [newPrg, ...prev.programmes],
          opportunities: prev.opportunities.map((o) =>
            o.id === opportunityId ? { ...o, approvalStatus: 'Converted', programmeId: id } : o,
          ),
          products: prev.products.map((p) =>
            p.id === opp.productId ? { ...p, programmeStatus: 'Pending', assessmentStatus: 'Approved' } : p,
          ),
          alerts: [alert, ...prev.alerts],
          auditLogs: appendLog(prev, 'Converted to Programme', 'Programme Management', `Created ${newPrg.code} from ${opp.id}.`),
        };
      });
      if (created) notify('Opportunity converted into substitution programme');
      return created;
    },
    [appendLog, notify],
  );

  const updateProgramme = useCallback(
    (id: string, patch: Partial<SubstitutionProgramme>) => {
      setState((prev) => ({
        ...prev,
        programmes: prev.programmes.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        auditLogs: appendLog(prev, 'Updated Programme', 'Programme Management', `Updated programme ${id}.`),
      }));
      notify('Programme updated');
    },
    [appendLog, notify],
  );

  const addProgramme = useCallback(
    (prg: Omit<SubstitutionProgramme, 'id'>) => {
      const id = `prg-${String(Date.now()).slice(-4)}`;
      setState((prev) => ({
        ...prev,
        programmes: [{ ...prg, id }, ...prev.programmes],
        auditLogs: appendLog(prev, 'Created Programme', 'Programme Management', `Added ${prg.name}.`),
      }));
      notify('New substitution programme created');
    },
    [appendLog, notify],
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<InterventionProject>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        auditLogs: appendLog(prev, 'Updated Project', 'Projects & Interventions', `Updated project ${id}.`),
      }));
      notify('Intervention project updated');
    },
    [appendLog, notify],
  );

  const updateProjectTaskStatus = useCallback(
    (projectId: string, taskId: string, status: 'Todo' | 'In Progress' | 'Done') => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id !== projectId) return p;
          const tasks = p.tasks.map((t) => (t.id === taskId ? { ...t, status } : t));
          const doneCount = tasks.filter((t) => t.status === 'Done').length;
          const progressPct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : p.progressPct;
          return { ...p, tasks, progressPct };
        }),
      }));
      notify('Task status updated', 'info');
    },
    [notify],
  );

  const addProject = useCallback(
    (prj: Omit<InterventionProject, 'id'>) => {
      const id = `prj-${String(Date.now()).slice(-4)}`;
      setState((prev) => ({
        ...prev,
        projects: [{ ...prj, id }, ...prev.projects],
        auditLogs: appendLog(prev, 'Created Project', 'Projects & Interventions', `Created ${prj.title}.`),
      }));
      notify('Intervention project created');
    },
    [appendLog, notify],
  );

  const updateMilestone = useCallback(
    (id: string, patch: Partial<ProgrammeMilestone>) => {
      setState((prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)),
        auditLogs: appendLog(prev, 'Updated Milestone', 'Projects & Interventions', `Updated milestone ${id}.`),
      }));
      notify('Milestone updated');
    },
    [appendLog, notify],
  );

  const addSubmission = useCallback(
    (sub: Omit<DataSubmission, 'id'>) => {
      const id = `sub-${String(Date.now()).slice(-5)}`;
      setState((prev) => ({
        ...prev,
        submissions: [{ ...sub, id }, ...prev.submissions],
        auditLogs: appendLog(prev, 'Data Submitted', 'Data Management', `Submitted "${sub.title}".`),
      }));
      notify('Submission queued for validation');
    },
    [appendLog, notify],
  );

  const updateSubmissionStatus = useCallback(
    (id: string, status: DataSubmission['status']) => {
      setState((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) => (s.id === id ? { ...s, status } : s)),
        auditLogs: appendLog(prev, `Submission ${status}`, 'Data Management', `Updated submission ${id} to ${status}.`),
      }));
      notify(`Submission marked as ${status}`);
    },
    [appendLog, notify],
  );

  const addUploadRecord = useCallback((item: Omit<UploadHistoryItem, 'id'>) => {
    const id = `upl-${String(Date.now()).slice(-5)}`;
    setState((prev) => ({
      ...prev,
      uploadHistory: [{ ...item, id }, ...prev.uploadHistory],
    }));
  }, []);

  const addImportedProducts = useCallback(
    (items: Partial<ImportProduct>[]) => {
      if (!items.length) return;
      setState((prev) => {
        const added: ImportProduct[] = items.map((it, idx) => {
          const base = prev.products[0];
          const paddedHS = String(it.hsCode || `999900${idx}`).padStart(10, '0');
          const cls = classifyProductByHS(paddedHS);
          return {
            ...base,
            id: `prd-imp-${Date.now()}-${idx}`,
            hsCode: paddedHS,
            hsDescription: String(it.hsDescription || it.name || 'Uploaded Import Product'),
            name: String(it.name || 'Uploaded Import Product'),
            category: String(it.category || 'Uploaded Batch'),
            sectorId: String(it.sectorId || 'sec-chem'),
            quantityKG: Number(it.quantityKG) || 100000,
            valueNGN: Number(it.valueNGN) || 500_000_000,
            valueUSD: (Number(it.valueNGN) || 500_000_000) / prev.exchangeRateNGNPerUSD,
            frequency: Number(it.frequency) || 120,
            classification: cls.code,
            secondaryApplications: cls.secondaryApplications,
            requiresClassificationReview: cls.requiresReview,
            isUserCreated: true,
            provenance: 'Demonstration Estimate',
            verificationStatus: 'Pending Review',
            assessmentStatus: 'Not Assessed',
            programmeStatus: 'None',
            linkedRawMaterialIds: [],
            linkedManufacturerIds: [],
            linkedResearchIds: [],
          };
        });
        const nextProducts = [...added, ...prev.products];
        const audit = runFullRelationshipAudit({
          products: nextProducts,
          rawMaterials: prev.rawMaterials,
          relationships: prev.relationships,
          opportunities: prev.opportunities,
        });
        return {
          ...prev,
          products: nextProducts,
          dataQualityIssues: audit.issues,
          auditLogs: appendLog(
            prev,
            'Uploaded Import Batch',
            'Data Management',
            `Ingested ${added.length} product records. Audit flagged ${added.filter((a) => a.classification === 'RM10').length} unclassified (RM10).`,
          ),
        };
      });
      notify(`Imported ${items.length} records into Trade Intelligence`);
    },
    [appendLog, notify],
  );

  const updateUser = useCallback(
    (id: string, patch: Partial<UserAccount>) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
        auditLogs: appendLog(prev, 'Updated User', 'Administration', `Updated user account ${id}.`),
      }));
      notify('User account updated');
    },
    [appendLog, notify],
  );

  const addUser = useCallback(
    (u: Omit<UserAccount, 'id'>) => {
      const id = `usr-${String(Date.now()).slice(-4)}`;
      setState((prev) => ({
        ...prev,
        users: [{ ...u, id }, ...prev.users],
        auditLogs: appendLog(prev, 'Added User', 'Administration', `Created user ${u.name}.`),
      }));
      notify(`Added user: ${u.name}`);
    },
    [appendLog, notify],
  );

  const proposeRelationship = useCallback(
    (
      rel: Omit<
        ProductMaterialRelationship,
        'id' | 'workflowHistory' | 'compatibilityStatus' | 'validationStatus'
      >,
    ): ProductMaterialRelationship => {
      const evalRes = evaluateCompatibility({
        ...rel,
        compatibilityStatus: 'Insufficient Evidence',
        validationStatus: 'Pending Review',
      });
      const id = `rel-usr-${Date.now().toString().slice(-6)}`;
      const fullRel: ProductMaterialRelationship = {
        ...rel,
        id,
        substitutionType: evalRes.substitutionType,
        compatibilityStatus: evalRes.status,
        validationStatus:
          evalRes.status === 'Incompatible'
            ? 'Rejected'
            : evalRes.status === 'Verified Compatible'
            ? 'Pending Review'
            : 'Pending Review',
        workflowStatus: evalRes.status === 'Incompatible' ? 'Rejected' : 'Submitted',
        expertApprovalStatus:
          evalRes.status === 'Incompatible' ? 'Rejected' : 'Pending',
        rejectionReason:
          evalRes.status === 'Incompatible' ? evalRes.reasons[0] : rel.rejectionReason,
        sourceOrigin: 'User Proposed',
        workflowHistory: [
          {
            id: `wh-${id}-1`,
            timestamp: nowStamp(),
            actor: rel.assessmentOfficer,
            fromStatus: 'New',
            toStatus: evalRes.status === 'Incompatible' ? 'Rejected' : 'Submitted',
            comment: evalRes.recommendation,
          },
        ],
      };

      setState((prev) => {
        const nextRels = [fullRel, ...prev.relationships];
        const audit = runFullRelationshipAudit({
          products: prev.products,
          rawMaterials: prev.rawMaterials,
          relationships: nextRels,
          opportunities: prev.opportunities,
        });
        return {
          ...prev,
          relationships: nextRels,
          dataQualityIssues: audit.issues,
          auditLogs: appendLog(
            prev,
            'Proposed Relationship',
            'Technical Review',
            `${rel.rawMaterialName} → ${rel.productName} (${evalRes.status})`,
          ),
        };
      });

      if (evalRes.status === 'Incompatible') {
        notify(`Compatibility engine flagged proposal as Incompatible`, 'warning');
      } else {
        notify(`Proposal submitted (${evalRes.status})`, 'success');
      }
      return fullRel;
    },
    [appendLog, notify],
  );

  const updateRelationshipWorkflow = useCallback(
    (
      id: string,
      toStatus: WorkflowStatus,
      comment: string,
      patch?: Partial<ProductMaterialRelationship>,
    ) => {
      setState((prev) => {
        const nextRels = prev.relationships.map((r) => {
          if (r.id !== id) return r;
          const actor = prev.users.find((u) => u.role === prev.currentRole)?.name ?? prev.currentRole;
          const updated: ProductMaterialRelationship = {
            ...r,
            ...patch,
            workflowStatus: toStatus,
            validationStatus:
              toStatus === 'Approved' || toStatus === 'Eligible Assessment' || toStatus === 'Programme Development'
                ? 'Verified'
                : toStatus === 'Rejected'
                ? 'Rejected'
                : 'Pending Review',
            expertApprovalStatus:
              toStatus === 'Approved' || toStatus === 'Eligible Assessment'
                ? 'Simulated Approval (Demo)'
                : toStatus === 'Rejected'
                ? 'Rejected'
                : r.expertApprovalStatus,
            workflowHistory: [
              {
                id: `wh-${id}-${Date.now()}`,
                timestamp: nowStamp(),
                actor,
                fromStatus: r.workflowStatus,
                toStatus,
                comment: comment || `Moved to ${toStatus}.`,
              },
              ...r.workflowHistory,
            ],
          };
          const evalRes = evaluateCompatibility(updated);
          if (evalRes.status === 'Incompatible' && toStatus === 'Approved') {
            updated.workflowStatus = 'Rejected';
            updated.compatibilityStatus = 'Incompatible';
            updated.validationStatus = 'Rejected';
            updated.rejectionReason = evalRes.reasons[0];
          } else {
            updated.compatibilityStatus = evalRes.status;
          }
          return updated;
        });

        const audit = runFullRelationshipAudit({
          products: prev.products,
          rawMaterials: prev.rawMaterials,
          relationships: nextRels,
          opportunities: prev.opportunities,
        });

        return {
          ...prev,
          relationships: nextRels,
          dataQualityIssues: audit.issues,
          auditLogs: appendLog(prev, `Workflow: ${toStatus}`, 'Technical Review', `Relationship ${id}: ${comment}`),
        };
      });
      notify(`Workflow updated to ${toStatus}`, 'info');
    },
    [appendLog, notify],
  );

  const auditAllRelationships = useCallback(() => {
    setState((prev) => {
      const audit = runFullRelationshipAudit({
        products: prev.products,
        rawMaterials: prev.rawMaterials,
        relationships: prev.relationships,
        opportunities: prev.opportunities,
      });
      return {
        ...prev,
        dataQualityIssues: audit.issues,
        auditLogs: appendLog(
          prev,
          'Audited All Relationships',
          'Substitution Data Quality',
          `Audited ${audit.summary.totalRelationships} relationships across ${audit.summary.totalProducts} products (${audit.issues.length} findings).`,
        ),
      };
    });
    notify('Full compatibility & data quality audit completed');
  }, [appendLog, notify]);

  const updateDataQualityIssue = useCallback(
    (id: string, resolutionStatus: DataQualityIssue['resolutionStatus']) => {
      setState((prev) => ({
        ...prev,
        dataQualityIssues: prev.dataQualityIssues.map((i) =>
          i.id === id ? { ...i, resolutionStatus } : i,
        ),
        auditLogs: appendLog(prev, 'Updated DQ Issue', 'Substitution Data Quality', `Issue ${id} set to ${resolutionStatus}.`),
      }));
      notify(`Issue status set to ${resolutionStatus}`, 'info');
    },
    [appendLog, notify],
  );

  const addLocalContentItem = useCallback(
    (item: Omit<LocalContentItem, 'id'>) => {
      const id = `lc-${Date.now().toString().slice(-6)}`;
      setState((prev) => ({
        ...prev,
        localContentRecords: [{ ...item, id }, ...prev.localContentRecords],
        auditLogs: appendLog(prev, 'Added Local Content Item', 'Local Content Assessment', `${item.componentName} on ${item.productName}`),
      }));
      notify('Local content component added');
    },
    [appendLog, notify],
  );

  const value = useMemo<NISMSContextValue>(
    () => ({
      state,
      sectors: SECTORS,
      globalSearch,
      setGlobalSearch,
      toasts,
      dismissToast,
      notify,
      drilldownProductId,
      openProductDrilldown,
      closeProductDrilldown,
      compareProductIds,
      toggleCompareProduct,
      setCompareProducts,
      clearCompareProducts,
      toggleDarkMode,
      setRole,
      updateFilters,
      resetFilters,
      setExchangeRate,
      updateIPIWeights,
      resetIPIWeights,
      updateISPIWeights,
      resetISPIWeights,
      storageAdapterInfo,
      importStateSnapshot,
      resetDemoData,
      markAlertRead,
      markAllAlertsRead,
      updateProduct,
      addProductRawMaterialLink,
      addProductManufacturerLink,
      addRawMaterial,
      addManufacturer,
      addResearchProject,
      updateOpportunity,
      addOpportunity,
      convertOpportunityToProgramme,
      updateProgramme,
      addProgramme,
      updateProject,
      updateProjectTaskStatus,
      addProject,
      updateMilestone,
      addSubmission,
      updateSubmissionStatus,
      addUploadRecord,
      addImportedProducts,
      updateUser,
      addUser,
      proposeRelationship,
      updateRelationshipWorkflow,
      auditAllRelationships,
      updateDataQualityIssue,
      addLocalContentItem,
      logAction,
    }),
    [
      state,
      globalSearch,
      toasts,
      dismissToast,
      notify,
      drilldownProductId,
      openProductDrilldown,
      closeProductDrilldown,
      compareProductIds,
      toggleCompareProduct,
      setCompareProducts,
      clearCompareProducts,
      toggleDarkMode,
      setRole,
      updateFilters,
      resetFilters,
      setExchangeRate,
      updateIPIWeights,
      resetIPIWeights,
      updateISPIWeights,
      resetISPIWeights,
      storageAdapterInfo,
      importStateSnapshot,
      resetDemoData,
      markAlertRead,
      markAllAlertsRead,
      updateProduct,
      addProductRawMaterialLink,
      addProductManufacturerLink,
      addRawMaterial,
      addManufacturer,
      addResearchProject,
      updateOpportunity,
      addOpportunity,
      convertOpportunityToProgramme,
      updateProgramme,
      addProgramme,
      updateProject,
      updateProjectTaskStatus,
      addProject,
      updateMilestone,
      addSubmission,
      updateSubmissionStatus,
      addUploadRecord,
      addImportedProducts,
      updateUser,
      addUser,
      proposeRelationship,
      updateRelationshipWorkflow,
      auditAllRelationships,
      updateDataQualityIssue,
      addLocalContentItem,
      logAction,
    ],
  );

  return <NISMSContext.Provider value={value}>{children}</NISMSContext.Provider>;
};

export function useNISMS(): NISMSContextValue {
  const ctx = useContext(NISMSContext);
  if (!ctx) throw new Error('useNISMS must be used inside NISMSProvider');
  return ctx;
}
