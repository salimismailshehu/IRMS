import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  HelpCircle,
  Info,
  MessageSquareWarning,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import type {
  CompatibilityStatus,
  LocalContentItem,
  ProductMaterialRelationship,
  SubstitutionType,
} from '../types/compatibility';
import {
  evaluateCompatibility,
  NO_VALID_SUBSTITUTE_MESSAGE,
} from '../services/compatibility/technicalCompatibilityEngine';
import { calculateLocalContentSummary } from '../services/scoring/localContentCalculator';
import { formatScoreOrNA } from '../services/scoring/eligibilityRules';
import { formatCompactNGN, formatNGN } from '../services/calculations';
import { Modal, PrimaryButton, SecondaryButton } from './ui/Primitives';

const SUB_TABS = [
  { id: 'direct', label: 'Direct Product Substitutes' },
  { id: 'raw', label: 'Raw Material Alternatives' },
  { id: 'component', label: 'Component Localisation' },
  { id: 'indirect', label: 'Indirect Value Chain Contributions' },
  { id: 'research', label: 'Research Opportunities' },
  { id: 'assessment', label: 'Technical Assessment Required' },
  { id: 'rejected', label: 'Rejected Relationships' },
] as const;

type SubTabId = (typeof SUB_TABS)[number]['id'];

export function getCompatibilityColor(status: CompatibilityStatus): string {
  switch (status) {
    case 'Verified Compatible':
      return 'text-[#006747] dark:text-[#70BF9C]';
    case 'Conditionally Compatible':
      return 'text-[#D97706] dark:text-[#EBC85F]';
    case 'Research Required':
      return 'text-[#2563EB] dark:text-blue-400';
    case 'Indirect Relationship':
      return 'text-[#7C3AED] dark:text-purple-400';
    case 'Incompatible':
      return 'text-[#DC2626] dark:text-rose-400';
    case 'Insufficient Evidence':
    default:
      return 'text-[#526A84] dark:text-[#8FA4BC]';
  }
}

export function getSubstitutionTypeLabel(t: SubstitutionType): string {
  switch (t) {
    case 'TYPE_1_DIRECT_PRODUCT':
      return 'Type 1 · Direct Product';
    case 'TYPE_2_RAW_MATERIAL':
      return 'Type 2 · Raw Material';
    case 'TYPE_3_COMPONENT':
      return 'Type 3 · Component';
    case 'TYPE_4_INDIRECT':
      return 'Type 4 · Indirect Value Chain';
    case 'TYPE_5_FUNCTIONAL':
      return 'Type 5 · Functional';
    case 'TYPE_6_RESEARCH_OPPORTUNITY':
      return 'Type 6 · R&D Opportunity';
    case 'TYPE_7_INCOMPATIBLE':
      return 'Type 7 · Incompatible';
    case 'TYPE_8_INSUFFICIENT_EVIDENCE':
      return 'Type 8 · Insufficient Evidence';
  }
}

export function LocalAlternativesPanel({
  productId,
  productName,
  classification,
  relationships,
  localContentItems,
  opportunityScoreByRelId,
}: {
  productId: string;
  productName: string;
  classification?: string;
  relationships: ProductMaterialRelationship[];
  localContentItems: LocalContentItem[];
  opportunityScoreByRelId: Record<string, number | null>;
}) {
  const navigate = useNavigate();
  const { updateRelationshipWorkflow } = useNISMS();
  const [subTab, setSubTab] = useState<SubTabId>('direct');
  const [whyRel, setWhyRel] = useState<ProductMaterialRelationship | null>(null);
  const [inlineAction, setInlineAction] = useState<{
    relId: string;
    mode: 'approve' | 'reject' | 'request';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const openInlineAction = (relId: string, mode: 'approve' | 'reject' | 'request') => {
    setInlineAction({ relId, mode });
    setReviewNote('');
  };

  const submitInlineAction = (rel: ProductMaterialRelationship) => {
    if (!inlineAction) return;
    const evalRes = evaluateCompatibility(rel);
    const trimmed = reviewNote.trim();
    if (inlineAction.mode === 'approve') {
      if (evalRes.status === 'Incompatible') {
        updateRelationshipWorkflow(
          rel.id,
          'Rejected',
          trimmed || 'Blocked automatic approval: technically incompatible relationship.',
          { rejectionReason: evalRes.reasons[0] },
        );
      } else if (evalRes.status === 'Insufficient Evidence') {
        updateRelationshipWorkflow(
          rel.id,
          'Evidence Verification',
          trimmed || 'Cannot approve without verified technical evidence and grade specification.',
          { additionalInfoRequested: 'Submit laboratory assay, grade spec, and engineering evaluation.' },
        );
      } else {
        updateRelationshipWorkflow(
          rel.id,
          'Approved',
          trimmed || 'Approved inline during Product Profile technical review (Demo).',
          { expertApprovalStatus: 'Simulated Approval (Demo)', validationStatus: 'Verified' },
        );
      }
    } else if (inlineAction.mode === 'reject') {
      updateRelationshipWorkflow(
        rel.id,
        'Rejected',
        trimmed || 'Rejected during Product Profile technical review.',
        {
          rejectionReason: trimmed || 'Rejected during inline Product Profile technical review.',
        },
      );
    } else {
      updateRelationshipWorkflow(
        rel.id,
        'Evidence Verification',
        trimmed || 'Additional technical evidence requested before approval.',
        {
          additionalInfoRequested: trimmed || 'Provide SON standard compliance, grade spec, and pilot/lab data.',
        },
      );
    }
    setInlineAction(null);
    setReviewNote('');
  };

  const productRels = useMemo(
    () => relationships.filter((r) => r.productId === productId),
    [relationships, productId],
  );

  const grouped = useMemo(() => {
    const out: Record<SubTabId, ProductMaterialRelationship[]> = {
      direct: [],
      raw: [],
      component: [],
      indirect: [],
      research: [],
      assessment: [],
      rejected: [],
    };
    for (const r of productRels) {
      if (r.compatibilityStatus === 'Incompatible' || r.substitutionType === 'TYPE_7_INCOMPATIBLE') {
        out.rejected.push(r);
      } else if (
        r.compatibilityStatus === 'Insufficient Evidence' ||
        r.substitutionType === 'TYPE_8_INSUFFICIENT_EVIDENCE'
      ) {
        out.assessment.push(r);
      } else if (
        r.compatibilityStatus === 'Research Required' ||
        r.substitutionType === 'TYPE_6_RESEARCH_OPPORTUNITY'
      ) {
        out.research.push(r);
      } else if (
        r.compatibilityStatus === 'Indirect Relationship' ||
        r.substitutionType === 'TYPE_4_INDIRECT'
      ) {
        out.indirect.push(r);
      } else if (r.substitutionType === 'TYPE_3_COMPONENT') {
        out.component.push(r);
      } else if (
        r.substitutionType === 'TYPE_2_RAW_MATERIAL' ||
        r.substitutionType === 'TYPE_5_FUNCTIONAL'
      ) {
        out.raw.push(r);
      } else {
        out.direct.push(r);
      }
    }
    return out;
  }, [productRels]);

  const activeList = grouped[subTab];
  const isFinished = classification === 'RM07' || classification === 'RM08';
  const lcItems = useMemo(
    () => localContentItems.filter((i) => i.productId === productId),
    [localContentItems, productId],
  );
  const lcSummary = useMemo(
    () => calculateLocalContentSummary(productId, localContentItems),
    [localContentItems, productId],
  );

  const hasAnyValid =
    grouped.direct.length > 0 ||
    grouped.raw.length > 0 ||
    grouped.component.length > 0;

  const whyEval = whyRel ? evaluateCompatibility(whyRel) : null;

  return (
    <div className="space-y-5">
      {/* Status Banner when no validated direct/raw/component alternative exists */}
      {!hasAnyValid && (
        <div className="flex items-start gap-3 rounded-md border border-[#CBD5E1] bg-[#F4F6F9] p-3.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]/50">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#526A84] dark:text-[#8FA4BC]" />
          <div>
            <div className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
              {NO_VALID_SUBSTITUTE_MESSAGE}
            </div>
            <p className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">
              This imported product currently has no technically verified direct substitute or approved raw-material replacement in the IRMS knowledge base. Check indirect value-chain pathways, R&amp;D opportunities, or submit a proposal through Technical Compatibility Review.
            </p>
          </div>
        </div>
      )}

      {/* 7 Required Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#DCE4EC] pb-1.5 dark:border-[#21344D]">
        {SUB_TABS.map((t) => {
          const count = grouped[t.id].length;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                active
                  ? 'bg-[#006747] text-white'
                  : 'text-[#374F6B] hover:bg-[#E6EBF1] dark:text-[#B9C8D9] dark:hover:bg-[#16253B]'
              }`}
            >
              {t.label}{' '}
              <span className={`ml-1 font-mono ${active ? 'text-white/90' : 'text-[#526A84] dark:text-[#8FA4BC]'}`}>
                ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Tab Records */}
      <div className="space-y-3">
        {activeList.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#CBD5E1] py-8 text-center text-xs text-[#526A84] dark:text-[#8FA4BC] dark:border-[#2E4563]">
            {subTab === 'rejected'
              ? 'No incompatible relationships recorded for this product.'
              : subTab === 'assessment'
              ? 'No relationships awaiting technical evidence review.'
              : NO_VALID_SUBSTITUTE_MESSAGE}
          </div>
        ) : (
          activeList.map((rel) => {
            const evalRes = evaluateCompatibility(rel);
            const rawScore = opportunityScoreByRelId[rel.id];
            const scoreDisplay = evalRes.eligibleForISPI ? formatScoreOrNA(rawScore, '%') : 'N/A';

            return (
              <div
                key={rel.id}
                className="rounded-md border border-[#DCE4EC] bg-white p-4 text-xs dark:border-[#21344D] dark:bg-[#101C2E]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                        {rel.proposedLocalProduct}
                      </span>
                      <span className={`font-semibold ${getCompatibilityColor(rel.compatibilityStatus)}`}>
                        {rel.compatibilityStatus}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                      <span>Type: {getSubstitutionTypeLabel(rel.substitutionType)}</span>
                      {rel.targetComponent && <span>Target Component: {rel.targetComponent}</span>}
                      <span>Readiness: {rel.commercialReadiness}</span>
                      <span>Evidence: {rel.evidenceQuality} ({rel.validationStatus})</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-semibold text-[#526A84] dark:text-[#8FA4BC]">
                      Assessment Score
                    </div>
                    <div className="font-mono text-sm font-bold text-[#102A43] dark:text-[#E8EEF5]">
                      {scoreDisplay}
                    </div>
                    {rel.attributableValueSharePct > 0 && rel.attributableValueSharePct < 100 && (
                      <div className="text-[11px] font-mono text-[#526A84] dark:text-[#8FA4BC]">
                        Attr. share: {rel.attributableValueSharePct}%
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#E6EBF1] pt-2.5 text-[11px] sm:grid-cols-2 dark:border-[#21344D]">
                  <div>
                    <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Industrial Application: </span>
                    <span className="text-[#526A84] dark:text-[#8FA4BC]">{rel.industrialApplications.join(', ') || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Processing Stages: </span>
                    <span className="text-[#526A84] dark:text-[#8FA4BC]">
                      {rel.requiredProcessingStages.length > 0
                        ? rel.requiredProcessingStages.map((s) => s.stageName).join(' → ')
                        : rel.manufacturingProcess}
                    </span>
                  </div>
                  {rel.technicalLimitations.length > 0 && (
                    <div className="sm:col-span-2 text-[#996E0B] dark:text-[#EBC85F]">
                      <span className="font-semibold">Limitations: </span>
                      {rel.technicalLimitations[0]}
                    </div>
                  )}
                  {rel.rejectionReason && (
                    <div className="sm:col-span-2 flex items-start gap-1.5 text-[#DC2626] dark:text-rose-400">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        <strong>Reason for Rejection:</strong> {rel.rejectionReason}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EBF1] pt-2.5 dark:border-[#21344D]">
                  <div className="text-[11px] text-[#374F6B] dark:text-[#B9C8D9]">
                    <span className="font-medium">Workflow:</span>{' '}
                    <span className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                      {rel.workflowStatus}
                    </span>
                    <span className="mx-1.5 text-[#CBD5E1]">·</span>
                    <span>{evalRes.recommendation}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {rel.compatibilityStatus !== 'Incompatible' &&
                      rel.workflowStatus !== 'Approved' &&
                      rel.workflowStatus !== 'Eligible Assessment' &&
                      rel.workflowStatus !== 'Programme Development' && (
                        <button
                          type="button"
                          onClick={() => openInlineAction(rel.id, 'approve')}
                          disabled={evalRes.status === 'Insufficient Evidence'}
                          title={
                            evalRes.status === 'Insufficient Evidence'
                              ? 'Add verified evidence before approving'
                              : 'Approve relationship inline'
                          }
                          className="inline-flex h-7 items-center gap-1 rounded border border-[#A6D9C2] bg-[#ECF7F2] px-2.5 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 transition-colors hover:bg-[#D2ECE0] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#148559]/50 dark:bg-[#003A29]/45 dark:text-[#A6D9C2]"
                        >
                          <Check className="h-3 w-3 shrink-0" />
                          Approve
                        </button>
                      )}
                    {rel.workflowStatus !== 'Rejected' && (
                      <button
                        type="button"
                        onClick={() => openInlineAction(rel.id, 'reject')}
                        className="inline-flex h-7 items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-[#DC2626] whitespace-nowrap shrink-0 transition-colors hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
                      >
                        <XCircle className="h-3 w-3 shrink-0" />
                        Reject
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openInlineAction(rel.id, 'request')}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#E6C56B] bg-[#FAF0D1]/60 px-2.5 text-[11px] font-semibold text-[#996E0B] whitespace-nowrap shrink-0 transition-colors hover:bg-[#FAF0D1] dark:border-[#78590C] dark:bg-[#4A3608]/40 dark:text-[#FAF0D1]"
                    >
                      <MessageSquareWarning className="h-3 w-3 shrink-0" />
                      Request Info
                    </button>
                    <button
                      type="button"
                      onClick={() => setWhyRel(rel)}
                      className="inline-flex h-7 items-center gap-1 rounded border border-[#DCE4EC] px-2.5 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F4F6F9] dark:border-[#2E4563] dark:text-[#70BF9C] dark:hover:bg-[#16253B]"
                    >
                      <HelpCircle className="h-3 w-3 shrink-0" />
                      Why?
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/substitution/review')}
                      className="inline-flex h-7 items-center rounded border border-[#DCE4EC] px-2.5 text-[11px] font-medium text-[#374F6B] whitespace-nowrap shrink-0 transition-colors hover:bg-[#F4F6F9] dark:border-[#2E4563] dark:text-[#B9C8D9] dark:hover:bg-[#16253B]"
                    >
                      Queue
                    </button>
                  </div>
                </div>

                {inlineAction && inlineAction.relId === rel.id && (
                  <div className="mt-3 rounded-md border border-[#CBD5E1] bg-[#F4F6F9] p-3 text-[11px] dark:border-[#2E4563] dark:bg-[#16253B]/80">
                    <div className="flex items-center justify-between gap-2 font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                      <span>
                        {inlineAction.mode === 'approve'
                          ? 'Confirm Inline Technical Approval'
                          : inlineAction.mode === 'reject'
                          ? 'Record Rejection Reason'
                          : 'Request Additional Technical Evidence'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setInlineAction(null)}
                        className="text-[#526A84] dark:text-[#8FA4BC] hover:text-[#102A43] dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder={
                        inlineAction.mode === 'approve'
                          ? 'Optional approval note / standards reference…'
                          : inlineAction.mode === 'reject'
                          ? 'Specify technical incompatibility or evidence gap…'
                          : 'List missing lab assays, grade specs, or pilot reports…'
                      }
                      className="mt-2 w-full rounded border border-[#DCE4EC] bg-white px-2.5 py-1.5 text-xs text-[#102A43] focus:border-[#006747] dark:border-[#2E4563] dark:bg-[#101C2E] dark:text-[#E8EEF5]"
                    />
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                        Logged to workflow history and triggers live data-quality re-audit.
                      </span>
                      <div className="flex items-center gap-2">
                        <SecondaryButton onClick={() => setInlineAction(null)}>Cancel</SecondaryButton>
                        <PrimaryButton
                          onClick={() => submitInlineAction(rel)}
                          disabled={
                            inlineAction.mode !== 'approve' && reviewNote.trim().length < 5
                          }
                        >
                          {inlineAction.mode === 'approve'
                            ? 'Confirm Approval'
                            : inlineAction.mode === 'reject'
                            ? 'Confirm Rejection'
                            : 'Send Request'}
                        </PrimaryButton>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Separate Local Content Assessment Module for Finished Goods (RM07 / RM08) */}
      {(isFinished || lcItems.length > 0) && (
        <div className="rounded-md border border-[#DCE4EC] bg-[#F4F6F9] p-4 dark:border-[#21344D] dark:bg-[#101C2E]/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#102A43] dark:text-white">
                Local Content &amp; Domestic Value-Added Assessment ({productName})
              </h4>
              <p className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                Distinguishes local assembly, component production, and imported input dependency without double counting.
              </p>
            </div>
            {lcItems.length > 0 && (
              <div className="text-right font-mono">
                <div className="text-sm font-bold text-[#006747] dark:text-[#70BF9C]">
                  {lcSummary.localContentRatioPct}% DVA Ratio
                </div>
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">{lcSummary.classificationLabel}</div>
              </div>
            )}
          </div>

          {lcItems.length === 0 ? (
            <p className="mt-3 text-xs text-[#526A84] dark:text-[#8FA4BC]">
              Component-level local content breakdown has not yet been submitted for this finished product.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
                <div className="rounded border border-[#DCE4EC] bg-white p-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">Unit Ref. Value</div>
                  <div className="font-mono font-semibold">{formatCompactNGN(lcSummary.totalProductValueNGN)}</div>
                </div>
                <div className="rounded border border-[#DCE4EC] bg-white p-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">Imported Value</div>
                  <div className="font-mono font-semibold text-[#DC2626]">{formatCompactNGN(lcSummary.totalImportedComponentNGN)}</div>
                </div>
                <div className="rounded border border-[#DCE4EC] bg-white p-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">Net Domestic Value Add</div>
                  <div className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{formatCompactNGN(lcSummary.totalDomesticValueAddedNGN)}</div>
                </div>
                <div className="rounded border border-[#DCE4EC] bg-white p-2 dark:border-[#21344D] dark:bg-[#101C2E]">
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">Assembly vs Component</div>
                  <div className="font-mono font-semibold">
                    {lcSummary.assemblySharePct}% / {lcSummary.componentProductionSharePct}%
                  </div>
                </div>
              </div>

              <div className="table-scroll rounded border border-[#DCE4EC] bg-white dark:border-[#21344D] dark:bg-[#101C2E]">
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Component</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                      <th className="px-3 py-2 text-right font-semibold">Total Cost</th>
                      <th className="px-3 py-2 text-right font-semibold">Imported Value</th>
                      <th className="px-3 py-2 text-right font-semibold">Domestic Value Add</th>
                      <th className="px-3 py-2 font-semibold">Localisation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                    {lcItems.map((it) => (
                      <tr key={it.id}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-[#102A43] dark:text-[#E8EEF5]">{it.componentName}</div>
                          <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">{it.domesticSupplier}</div>
                        </td>
                        <td className="px-3 py-2">{it.manufacturingStatus}</td>
                        <td className="px-3 py-2 text-right font-mono">{formatNGN(it.componentCostNGN, 0)}</td>
                        <td className="px-3 py-2 text-right font-mono text-[#526A84] dark:text-[#8FA4BC]">{formatNGN(it.importedComponentValueNGN, 0)}</td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">
                          {formatNGN(it.domesticValueAddedNGN, 0)}
                        </td>
                        <td className="px-3 py-2">{it.localisationOpportunity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* "Why is this recommended?" Modal */}
      <Modal
        open={Boolean(whyRel)}
        onClose={() => setWhyRel(null)}
        title="Technical Compatibility & Recommendation Basis"
      >
        {whyRel && whyEval && (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4EC] pb-2 dark:border-[#21344D]">
              <div className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
                {whyRel.proposedLocalProduct}
              </div>
              <span className={`font-semibold ${getCompatibilityColor(whyRel.compatibilityStatus)}`}>
                {whyRel.compatibilityStatus}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Relationship Type</div>
                <div className="text-[#526A84] dark:text-[#8FA4BC]">{getSubstitutionTypeLabel(whyRel.substitutionType)}</div>
              </div>
              <div>
                <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Component / Function Replaced</div>
                <div className="text-[#526A84] dark:text-[#8FA4BC]">{whyRel.targetComponent || 'N/A'} — {whyRel.materialFunction}</div>
              </div>
              <div>
                <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Required Material Grade</div>
                <div className="text-[#526A84] dark:text-[#8FA4BC]">{whyRel.requiredMaterialGrade}</div>
              </div>
              <div>
                <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Applicable Standards</div>
                <div className="text-[#526A84] dark:text-[#8FA4BC]">{whyRel.applicableStandards.join(', ') || 'None mapped'}</div>
              </div>
            </div>

            <div>
              <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Manufacturing Process &amp; Technology</div>
              <p className="text-[#526A84] dark:text-[#8FA4BC]">{whyRel.manufacturingProcess}</p>
              {whyRel.requiredTechnology.length > 0 && (
                <p className="mt-1 text-[#526A84] dark:text-[#8FA4BC]">
                  Technology: {whyRel.requiredTechnology.join('; ')}
                </p>
              )}
            </div>

            {whyEval.valueChainGaps.length > 0 && (
              <div className="rounded border border-[#E6C56B] bg-[#FAF0D1]/60 p-2.5 text-[11px] text-[#7A5608] dark:border-[#78590C] dark:bg-[#4A3608]/35 dark:text-[#FAF0D1]">
                <div className="flex items-center gap-1 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" /> Identified Value Chain Gaps
                </div>
                <ul className="mt-1 list-disc pl-4">
                  {whyEval.valueChainGaps.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Supporting Evidence</div>
              <p className="text-[#526A84] dark:text-[#8FA4BC]">
                {whyRel.evidenceSource} ({whyRel.evidenceQuality}) — {whyRel.evidenceDescription}
              </p>
            </div>

            <div>
              <div className="font-semibold text-[#374F6B] dark:text-[#B9C8D9]">Assessment Methodology &amp; Eligibility</div>
              <p className="text-[#526A84] dark:text-[#8FA4BC]">{whyEval.recommendation}</p>
              {whyEval.outstandingRequirements.length > 0 && (
                <ul className="mt-1 list-disc pl-4 text-[#526A84] dark:text-[#8FA4BC]">
                  {whyEval.outstandingRequirements.map((req) => (
                    <li key={req}>{req}</li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#DCE4EC] pt-3 dark:border-[#21344D]">
              <span className="inline-flex items-center gap-1 text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#006747]" />
                {whyEval.eligibleForISPI ? 'Eligible for ISPI scoring' : 'Excluded from direct ISPI scoring (N/A)'}
              </span>
              <div className="flex gap-2">
                <SecondaryButton onClick={() => setWhyRel(null)}>Close</SecondaryButton>
                <PrimaryButton
                  onClick={() => {
                    setWhyRel(null);
                    navigate('/substitution/review');
                  }}
                >
                  Review Workflow
                </PrimaryButton>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
