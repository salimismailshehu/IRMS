import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Download, RefreshCw, ShieldCheck } from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { runFullRelationshipAudit } from '../services/dataQuality/relationshipAudit';
import { exportReportToPDF, exportRowsToExcel } from '../services/exportService';
import type { DataQualityIssue } from '../types/compatibility';
import {
  DataTable,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
} from '../components/ui/Primitives';

export function DataQualityPage() {
  const { state, auditAllRelationships, updateDataQualityIssue, notify } = useNISMS();
  const navigate = useNavigate();
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const audit = useMemo(
    () =>
      runFullRelationshipAudit({
        products: state.products,
        rawMaterials: state.rawMaterials,
        relationships: state.relationships,
        opportunities: state.opportunities,
      }),
    [state.products, state.rawMaterials, state.relationships, state.opportunities],
  );

  const summary = audit.summary;
  const issuesSource = state.dataQualityIssues.length > 0 ? state.dataQualityIssues : audit.issues;

  const filteredIssues = useMemo(
    () =>
      issuesSource.filter((i) => {
        if (severityFilter !== 'ALL' && i.severity !== severityFilter) return false;
        if (statusFilter !== 'ALL' && i.resolutionStatus !== statusFilter) return false;
        return true;
      }),
    [issuesSource, severityFilter, statusFilter],
  );

  const columns = useMemo<ColumnDef<DataQualityIssue, unknown>[]>(
    () => [
      {
        accessorKey: 'productName',
        header: 'Imported Product',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.productId}`)}
            className="text-left font-medium text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            <div>{row.original.productName}</div>
            <div className="font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">HS {row.original.hsCode}</div>
          </button>
        ),
      },
      { accessorKey: 'proposedSubstitute', header: 'Proposed Substitute' },
      { accessorKey: 'issueType', header: 'Identified Issue' },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => {
          const sev = row.original.severity;
          const cls =
            sev === 'Critical'
              ? 'text-[#DC2626] font-bold'
              : sev === 'High'
              ? 'text-[#D97706] font-semibold'
              : sev === 'Medium'
              ? 'text-[#2563EB]'
              : 'text-[#526A84] dark:text-[#8FA4BC]';
          return <span className={cls}>{sev}</span>;
        },
      },
      { accessorKey: 'reasonForRejection', header: 'Reason / Finding' },
      { accessorKey: 'recommendedCorrection', header: 'Recommended Correction' },
      { accessorKey: 'assignedOfficer', header: 'Assigned Officer' },
      {
        accessorKey: 'resolutionStatus',
        header: 'Status',
        cell: ({ row }) => (
          <select
            value={row.original.resolutionStatus}
            onChange={(e) =>
              updateDataQualityIssue(
                row.original.id,
                e.target.value as DataQualityIssue['resolutionStatus'],
              )
            }
            className="rounded border border-[#DCE4EC] bg-white px-2 py-1 text-[11px] dark:border-[#2E4563] dark:bg-[#101C2E]"
          >
            <option value="Open">Open</option>
            <option value="In Review">In Review</option>
            <option value="Resolved">Resolved</option>
            <option value="Waived (Research)">Waived (Research)</option>
          </select>
        ),
      },
    ],
    [navigate, updateDataQualityIssue],
  );

  const handleExportPDF = () => {
    exportReportToPDF({
      title: 'IRMS Substitution Data Quality & Compatibility Audit Report',
      subtitle: `Dataset Version v${state.version} · Audited ${summary.totalRelationships} relationships across ${summary.totalProducts} products`,
      fileName: 'IRMS_Substitution_Data_Quality_Audit.pdf',
      summaryItems: [
        { label: 'Total Products', value: String(summary.totalProducts) },
        { label: 'Verified Compatible', value: String(summary.verifiedCompatibleCount) },
        { label: 'Incompatible Flagged', value: String(summary.incompatibleCount) },
        { label: 'Data Completeness', value: `${summary.overallDataCompletenessPct}%` },
      ],
      columns: ['HS Code', 'Product', 'Substitute', 'Issue', 'Severity', 'Status'],
      rows: filteredIssues.slice(0, 60).map((i) => [
        i.hsCode,
        i.productName,
        i.proposedSubstitute,
        i.issueType,
        i.severity,
        i.resolutionStatus,
      ]),
    });
    notify('Exported Data Quality Audit PDF');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Data Management · Compatibility & Integrity Governance"
        title="Substitution Data Quality"
        description="System-wide audit of product classifications, material compatibility, evidence readiness, duplicates, value chain gaps, and score eligibility."
        actions={
          <>
            <SecondaryButton icon={Download} onClick={handleExportPDF}>
              Export Audit PDF
            </SecondaryButton>
            <PrimaryButton icon={RefreshCw} onClick={auditAllRelationships}>
              Audit All Relationships
            </PrimaryButton>
          </>
        }
      />

      {/* 14 Required Indicators */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
        <StatCard label="Imported Products" value={String(summary.totalProducts)} />
        <StatCard label="Raw Materials" value={String(summary.totalRawMaterials)} />
        <StatCard label="Proposed Links" value={String(summary.totalRelationships)} />
        <StatCard label="Verified Compat." value={String(summary.verifiedCompatibleCount)} />
        <StatCard label="Conditional" value={String(summary.conditionallyCompatibleCount)} />
        <StatCard label="Indirect Links" value={String(summary.indirectCount)} />
        <StatCard label="Research Opps." value={String(summary.researchCount)} />
        <StatCard label="Incompatible" value={String(summary.incompatibleCount)} />
        <StatCard label="Awaiting Verify" value={String(summary.awaitingVerificationCount)} />
        <StatCard label="No Valid Substitute" value={String(summary.productsWithoutSubstitutesCount)} />
        <StatCard label="Incomplete Profiles" value={String(summary.incompleteProfilesCount)} />
        <StatCard label="Duplicate Links" value={String(summary.duplicateRelationshipsCount)} />
        <StatCard label="Invalid Scores" value={String(summary.invalidScoresCount)} />
        <StatCard label="Data Completeness" value={`${summary.overallDataCompletenessPct}%`} />
      </div>

      {/* Migration History Notice */}
      {state.migrationLog.length > 0 && (
        <SectionCard title="Versioned Data Migration History">
          <div className="space-y-2 text-xs">
            {state.migrationLog.map((m, idx) => (
              <div
                key={`${m.migratedAt}-${idx}`}
                className="flex flex-wrap items-start justify-between gap-2 rounded border border-[#DCE4EC] bg-[#F4F6F9] p-3 dark:border-[#21344D] dark:bg-[#16253B]/50"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 font-semibold text-[#006747] dark:text-[#70BF9C]">
                    <ShieldCheck className="h-4 w-4" />
                    Migrated v{m.fromVersion} → v{m.toVersion} ({m.migratedAt})
                  </div>
                  <p className="text-[#526A84] dark:text-[#8FA4BC]">{m.notes}</p>
                </div>
                <div className="font-mono text-[11px] text-right text-[#374F6B] dark:text-[#B9C8D9]">
                  <div>Removed invalid links: {m.invalidSyntheticLinksRemoved}</div>
                  <div>Unsupported scores cleared: {m.unsupportedScoresRemoved}</div>
                  <div>Preserved user records: {m.preservedUserRecords}</div>
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="rounded-md border border-[#DCE4EC] bg-white px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#101C2E]"
        >
          <option value="ALL">All Severities</option>
          <option value="Critical">Critical</option>
          <option value="High">High</option>
          <option value="Medium">Medium</option>
          <option value="Low">Low</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-[#DCE4EC] bg-white px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#101C2E]"
        >
          <option value="ALL">All Resolution Statuses</option>
          <option value="Open">Open</option>
          <option value="In Review">In Review</option>
          <option value="Resolved">Resolved</option>
          <option value="Waived (Research)">Waived (Research)</option>
        </select>
      </div>

      <DataTable
        data={filteredIssues}
        columns={columns}
        searchPlaceholder="Search product, HS code, issue, or officer…"
        onExportExcel={() =>
          exportRowsToExcel(
            filteredIssues.map((i) => ({
              HS_Code: i.hsCode,
              Product: i.productName,
              Proposed_Substitute: i.proposedSubstitute,
              Issue_Type: i.issueType,
              Severity: i.severity,
              Reason: i.reasonForRejection,
              Recommended_Correction: i.recommendedCorrection,
              Assigned_Officer: i.assignedOfficer,
              Status: i.resolutionStatus,
            })),
            'IRMS_Substitution_Data_Quality.xlsx',
          )
        }
      />
    </div>
  );
}
