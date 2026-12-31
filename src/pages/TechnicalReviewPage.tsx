import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  History,
  Plus,
  Search,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { evaluateCompatibility } from '../services/compatibility/technicalCompatibilityEngine';
import {
  getCompatibilityColor,
  getSubstitutionTypeLabel,
} from '../components/LocalAlternativesPanel';
import type {
  ProductMaterialRelationship,
  SubstitutionType,
  WorkflowStatus,
} from '../types/compatibility';
import {
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
} from '../components/ui/Primitives';

const WORKFLOW_STAGES: WorkflowStatus[] = [
  'Draft',
  'Submitted',
  'Technical Review',
  'Evidence Verification',
  'Approved',
  'Eligible Assessment',
  'Programme Development',
  'Rejected',
];

const SUBSTITUTION_TYPE_OPTIONS: { value: SubstitutionType; label: string }[] = [
  { value: 'TYPE_1_DIRECT_PRODUCT', label: 'Type 1 — Direct Product Substitution' },
  { value: 'TYPE_2_RAW_MATERIAL', label: 'Type 2 — Raw Material Substitution' },
  { value: 'TYPE_3_COMPONENT', label: 'Type 3 — Component Substitution' },
  { value: 'TYPE_4_INDIRECT', label: 'Type 4 — Indirect Value Chain Contribution' },
  { value: 'TYPE_5_FUNCTIONAL', label: 'Type 5 — Functional Substitution' },
  { value: 'TYPE_6_RESEARCH_OPPORTUNITY', label: 'Type 6 — R&D Opportunity' },
];

export function TechnicalReviewPage() {
  const { state, proposeRelationship, updateRelationshipWorkflow } = useNISMS();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string>(state.relationships[0]?.id ?? '');
  const [comment, setComment] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showPropose, setShowPropose] = useState(false);

  // Proposal form state
  const [productId, setProductId] = useState(state.products[0]?.id ?? '');
  const [rawMaterialId, setRawMaterialId] = useState(state.rawMaterials[0]?.id ?? '');
  const [proposedLocalProduct, setProposedLocalProduct] = useState('');
  const [subType, setSubType] = useState<SubstitutionType>('TYPE_2_RAW_MATERIAL');
  const [targetComponent, setTargetComponent] = useState('');
  const [materialFunction, setMaterialFunction] = useState('');
  const [processDesc, setProcessDesc] = useState('');
  const [requiredGrade, setRequiredGrade] = useState('');
  const [standards, setStandards] = useState('');
  const [evidenceSource, setEvidenceSource] = useState('');
  const [evidenceDesc, setEvidenceDesc] = useState('');
  const [attrShare, setAttrShare] = useState(15);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.relationships.filter((r) => {
      if (statusFilter !== 'ALL' && r.compatibilityStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.productName.toLowerCase().includes(q) ||
        r.hsCode.includes(q) ||
        r.proposedLocalProduct.toLowerCase().includes(q) ||
        r.rawMaterialName.toLowerCase().includes(q)
      );
    });
  }, [state.relationships, query, statusFilter]);

  const selected: ProductMaterialRelationship | undefined =
    state.relationships.find((r) => r.id === selectedId) || filtered[0];

  const selectedEval = selected ? evaluateCompatibility(selected) : null;

  const previewProd = state.products.find((p) => p.id === productId);
  const previewRm = state.rawMaterials.find((r) => r.id === rawMaterialId);

  const livePreviewEval = useMemo(() => {
    if (!previewProd) return null;
    return evaluateCompatibility({
      productName: previewProd.name,
      hsCode: previewProd.hsCode,
      productClassification: previewProd.classification ?? 'RM10',
      rawMaterialName: previewRm?.name ?? proposedLocalProduct,
      substitutionType: subType,
      compatibilityStatus: 'Insufficient Evidence',
      evidenceSource,
      evidenceDescription: evidenceDesc,
      evidenceQuality: evidenceSource.trim() && evidenceDesc.trim() ? 'Medium' : 'None',
      requiredMaterialGrade: requiredGrade,
      relevantQualityRequirements: requiredGrade.trim() ? [requiredGrade.trim()] : [],
      requiredProcessingStages: [],
      expertApprovalStatus: 'Pending',
      technicalLimitations: [],
      validationStatus: 'Pending Review',
    });
  }, [previewProd, previewRm, proposedLocalProduct, subType, evidenceSource, evidenceDesc, requiredGrade]);

  const handleSubmitProposal = () => {
    if (!previewProd) return;
    const created = proposeRelationship({
      productId: previewProd.id,
      hsCode: previewProd.hsCode,
      productName: previewProd.name,
      productClassification: previewProd.classification ?? 'RM10',
      sectorId: previewProd.sectorId,
      subsectorId: previewProd.subsectorId,
      proposedLocalProduct: proposedLocalProduct.trim() || previewRm?.name || 'Proposed Local Alternative',
      rawMaterialId: previewRm?.id ?? null,
      rawMaterialName: previewRm?.name ?? proposedLocalProduct.trim(),
      substitutionType: subType,
      targetComponent: targetComponent.trim() || undefined,
      materialFunction: materialFunction.trim() || 'Pending technical specification',
      manufacturingProcess: processDesc.trim() || 'To be documented during technical review',
      requiredProcessingStages: [],
      intermediateProducts: [],
      expectedFinalProduct: previewProd.name,
      requiredTechnology: [],
      requiredMachinery: [],
      requiredMaterialGrade: requiredGrade.trim() || 'Pending',
      relevantQualityRequirements: requiredGrade.trim() ? [requiredGrade.trim()] : [],
      applicableStandards: standards
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      industrialApplications: [previewProd.category],
      technicalLimitations: [],
      commercialReadiness: 'Unknown',
      trl: null,
      evidenceSource: evidenceSource.trim(),
      evidenceDescription: evidenceDesc.trim(),
      evidenceQuality: evidenceSource.trim() && evidenceDesc.trim() ? 'Medium' : 'None',
      workflowStatus: 'Submitted',
      assessmentOfficer:
        state.users.find((u) => u.role === state.currentRole)?.name ?? 'Technical Officer',
      assessmentDate: new Date().toISOString().slice(0, 10),
      expertApprovalStatus: 'Pending',
      linkedResearchIds: [],
      linkedManufacturerIds: [],
      attributableValueSharePct: Math.min(100, Math.max(0, attrShare)),
      sourceOrigin: 'User Proposed',
      notes: evidenceDesc.trim(),
    });
    setSelectedId(created.id);
    setShowPropose(false);
    setProposedLocalProduct('');
    setTargetComponent('');
    setMaterialFunction('');
    setProcessDesc('');
    setRequiredGrade('');
    setStandards('');
    setEvidenceSource('');
    setEvidenceDesc('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Import Substitution · Governance & Validation Workflow"
        title="Technical Compatibility Review"
        description="Draft → Submitted → Technical Review → Evidence Verification → Approved / Rejected → Eligible Assessment → Programme Development. No auto-generated link is verified without evidence."
        actions={
          <PrimaryButton icon={Plus} onClick={() => setShowPropose(true)}>
            Propose Alternative
          </PrimaryButton>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard label="Total Audited Links" value={String(state.relationships.length)} />
        <StatCard
          label="Verified Compatible"
          value={String(state.relationships.filter((r) => r.compatibilityStatus === 'Verified Compatible').length)}
        />
        <StatCard
          label="Conditionally Compat."
          value={String(state.relationships.filter((r) => r.compatibilityStatus === 'Conditionally Compatible').length)}
        />
        <StatCard
          label="Indirect Value Chain"
          value={String(state.relationships.filter((r) => r.compatibilityStatus === 'Indirect Relationship').length)}
        />
        <StatCard
          label="Research Required"
          value={String(state.relationships.filter((r) => r.compatibilityStatus === 'Research Required').length)}
        />
        <StatCard
          label="Incompatible / Rej."
          value={String(state.relationships.filter((r) => r.compatibilityStatus === 'Incompatible').length)}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#526A84] dark:text-[#8FA4BC]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search imported product, HS code, or proposed material…"
            className="w-full rounded-md border border-[#DCE4EC] bg-white py-1.5 pl-8 pr-3 text-xs dark:border-[#2E4563] dark:bg-[#101C2E]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[#DCE4EC] bg-white px-3 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#101C2E]"
        >
          <option value="ALL">All Compatibility Statuses</option>
          <option value="Verified Compatible">Verified Compatible</option>
          <option value="Conditionally Compatible">Conditionally Compatible</option>
          <option value="Indirect Relationship">Indirect Relationship</option>
          <option value="Research Required">Research Required</option>
          <option value="Insufficient Evidence">Insufficient Evidence</option>
          <option value="Incompatible">Incompatible</option>
        </select>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Queue List */}
        <SectionCard
          className="lg:col-span-5"
          title={`Review Queue (${filtered.length})`}
          subtitle="Select any proposed relationship to review evidence and workflow stage"
          noPadding
        >
          <div className="max-h-[620px] divide-y divide-[#DCE4EC] overflow-y-auto text-xs dark:divide-[#21344D]">
            {filtered.map((r) => {
              const active = selected?.id === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full px-4 py-3 text-left transition-colors ${
                    active
                      ? 'bg-[#006747]/10 dark:bg-[#003A29]/45'
                      : 'hover:bg-[#F4F6F9] dark:hover:bg-[#16253B]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                      {r.productName}
                    </span>
                    <span className={`shrink-0 text-[11px] font-semibold ${getCompatibilityColor(r.compatibilityStatus)}`}>
                      {r.compatibilityStatus}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#526A84] truncate dark:text-[#8FA4BC]">
                    → {r.proposedLocalProduct}
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                    <span>{getSubstitutionTypeLabel(r.substitutionType)}</span>
                    <span className="font-mono">{r.workflowStatus}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </SectionCard>

        {/* Detail & Workflow Controls */}
        <SectionCard
          className="lg:col-span-7"
          title={selected ? selected.proposedLocalProduct : 'Select a Relationship'}
          subtitle={
            selected
              ? `HS ${selected.hsCode} · ${selected.productName} · Source: ${selected.sourceOrigin}`
              : undefined
          }
        >
          {!selected || !selectedEval ? (
            <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">No relationships match your current filter.</p>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DCE4EC] bg-[#F4F6F9] p-3 dark:border-[#21344D] dark:bg-[#16253B]/50">
                <div>
                  <div className="text-xs font-semibold text-[#526A84] dark:text-[#8FA4BC]">Compatibility Engine Output</div>
                  <div className={`text-sm font-bold ${getCompatibilityColor(selected.compatibilityStatus)}`}>
                    {selected.compatibilityStatus}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#526A84] dark:text-[#8FA4BC]">Current Stage</div>
                  <div className="font-mono font-semibold">{selected.workflowStatus}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Substitution Type: </span>
                  <span className="text-[#526A84] dark:text-[#8FA4BC]">{getSubstitutionTypeLabel(selected.substitutionType)}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Attributable Share: </span>
                  <span className="font-mono font-semibold">{selected.attributableValueSharePct}%</span>
                </div>
                <div>
                  <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Target Component: </span>
                  <span className="text-[#526A84] dark:text-[#8FA4BC]">{selected.targetComponent || 'Complete product'}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Required Grade: </span>
                  <span className="text-[#526A84] dark:text-[#8FA4BC]">{selected.requiredMaterialGrade}</span>
                </div>
                <div className="sm:col-span-2">
                  <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Evidence Dossier: </span>
                  <span className="text-[#526A84] dark:text-[#8FA4BC]">
                    {selected.evidenceSource} ({selected.evidenceQuality}) — {selected.evidenceDescription}
                  </span>
                </div>
              </div>

              {selectedEval.outstandingRequirements.length > 0 && (
                <div className="rounded border border-[#E6C56B] bg-[#FAF0D1]/60 p-2.5 text-[11px] text-[#7A5608] dark:border-[#78590C] dark:bg-[#4A3608]/35 dark:text-[#FAF0D1]">
                  <div className="font-semibold">Outstanding Technical Requirements</div>
                  <ul className="mt-1 list-disc pl-4">
                    {selectedEval.outstandingRequirements.map((req) => (
                      <li key={req}>{req}</li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.rejectionReason && (
                <div className="flex items-start gap-2 rounded border border-rose-200 bg-rose-50 p-2.5 text-[11px] text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span><strong>Rejection Reason:</strong> {selected.rejectionReason}</span>
                </div>
              )}

              {/* Workflow Transition Controls */}
              <div className="space-y-2 border-t border-[#DCE4EC] pt-3 dark:border-[#21344D]">
                <div className="flex flex-wrap gap-1.5">
                  {WORKFLOW_STAGES.filter((st) => st !== 'Rejected').map((st) => {
                    const isCurrent = selected.workflowStatus === st;
                    return (
                      <span
                        key={st}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          isCurrent
                            ? 'bg-[#006747] text-white'
                            : 'bg-[#E6EBF1] text-[#526A84] dark:bg-[#16253B] dark:text-[#8FA4BC]'
                        }`}
                      >
                        {st}
                      </span>
                    );
                  })}
                </div>

                <textarea
                  rows={2}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Enter technical review comment, laboratory result reference, or evidence note…"
                  className="w-full rounded border border-[#DCE4EC] bg-white px-3 py-2 text-xs dark:border-[#2E4563] dark:bg-[#101C2E]"
                />
                <input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Rejection reason (required if rejecting)"
                  className="w-full rounded border border-[#DCE4EC] bg-white px-3 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#101C2E]"
                />

                <div className="flex flex-wrap gap-2">
                  <SecondaryButton
                    icon={ClipboardCheck}
                    onClick={() => {
                      updateRelationshipWorkflow(selected.id, 'Evidence Verification', comment || 'Moved to evidence verification.');
                      setComment('');
                    }}
                  >
                    Request Evidence Check
                  </SecondaryButton>
                  <PrimaryButton
                    icon={CheckCircle2}
                    disabled={selected.compatibilityStatus === 'Incompatible'}
                    onClick={() => {
                      updateRelationshipWorkflow(
                        selected.id,
                        'Approved',
                        comment || 'Simulated technical approval recorded (Demonstration Mode).',
                      );
                      setComment('');
                    }}
                  >
                    Approve (Demo Review)
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => {
                      updateRelationshipWorkflow(
                        selected.id,
                        'Rejected',
                        comment || 'Rejected during technical compatibility review.',
                        { rejectionReason: rejectReason || comment || 'Rejected by technical review officer.' },
                      );
                      setComment('');
                      setRejectReason('');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#DC2626] px-3 py-1.5 text-xs font-semibold text-[#DC2626] hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </button>
                  <SecondaryButton onClick={() => navigate(`/products/${selected.productId}`)}>
                    Open Product Profile
                  </SecondaryButton>
                </div>
              </div>

              {/* Audit Trail */}
              <div className="border-t border-[#DCE4EC] pt-3 dark:border-[#21344D]">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                  <History className="h-3.5 w-3.5 text-[#006747]" />
                  Workflow Audit Trail
                </div>
                <div className="space-y-1.5 text-[11px]">
                  {selected.workflowHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#21344D]"
                    >
                      <span>
                        <strong>{h.fromStatus} → {h.toStatus}</strong> · {h.comment} ({h.actor})
                      </span>
                      <span className="font-mono text-[#526A84] dark:text-[#8FA4BC]">{h.timestamp}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>

      {/* Propose New Local Alternative Modal with Live Compatibility Engine Check */}
      <Modal
        open={showPropose}
        onClose={() => setShowPropose(false)}
        title="Propose New Local Alternative (Live Compatibility Check)"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Imported Product</label>
              <select
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
              >
                {state.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.hsCode} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Local Raw Material</label>
              <select
                value={rawMaterialId}
                onChange={(e) => setRawMaterialId(e.target.value)}
                className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
              >
                {state.rawMaterials.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.category})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Relationship Type</label>
              <select
                value={subType}
                onChange={(e) => setSubType(e.target.value as SubstitutionType)}
                className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
              >
                {SUBSTITUTION_TYPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Attributable Value Share (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                value={attrShare}
                onChange={(e) => setAttrShare(Number(e.target.value))}
                className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 font-mono dark:border-[#2E4563] dark:bg-[#16253B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={proposedLocalProduct}
              onChange={(e) => setProposedLocalProduct(e.target.value)}
              placeholder="Proposed local product / processed form"
              className="rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
            <input
              value={targetComponent}
              onChange={(e) => setTargetComponent(e.target.value)}
              placeholder="Target component / industrial application"
              className="rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
          </div>

          <input
            value={materialFunction}
            onChange={(e) => setMaterialFunction(e.target.value)}
            placeholder="Material function & technical role"
            className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
          />
          <input
            value={processDesc}
            onChange={(e) => setProcessDesc(e.target.value)}
            placeholder="Required processing stages"
            className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              value={requiredGrade}
              onChange={(e) => setRequiredGrade(e.target.value)}
              placeholder="Required grade / specification"
              className="rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
            <input
              value={standards}
              onChange={(e) => setStandards(e.target.value)}
              placeholder="Standards (comma-separated, e.g. NIS, ASTM)"
              className="rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
            />
          </div>
          <input
            value={evidenceSource}
            onChange={(e) => setEvidenceSource(e.target.value)}
            placeholder="Supporting evidence source (e.g. Lab Assay / FIIRO report)"
            className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
          />
          <textarea
            rows={2}
            value={evidenceDesc}
            onChange={(e) => setEvidenceDesc(e.target.value)}
            placeholder="Evidence summary or lab test result description"
            className="w-full rounded border border-[#DCE4EC] px-2.5 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]"
          />

          {/* Live Compatibility Check Preview */}
          {livePreviewEval && (
            <div className="rounded border border-[#CBD5E1] bg-[#F4F6F9] p-2.5 text-[11px] dark:border-[#2E4563] dark:bg-[#16253B]/80">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Live Compatibility Engine Check:</span>
                <span className={`font-bold ${getCompatibilityColor(livePreviewEval.status)}`}>
                  {livePreviewEval.status}
                </span>
              </div>
              <div className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">{livePreviewEval.reasons[0] || livePreviewEval.recommendation}</div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowPropose(false)}>Cancel</SecondaryButton>
            <PrimaryButton onClick={handleSubmitProposal}>Submit Proposal</PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
