import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Database, Download, FileSpreadsheet, FileText, Printer, RotateCcw, Upload, X } from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { COLLECTION_SCHEMA_MAP } from '../services/repository/nismsRepository';
import {
  exportReportToPDF,
  exportRowsToCSV,
  exportRowsToExcel,
  parseSpreadsheetFile,
} from '../services/exportService';
import { formatCompactNGN, formatCompactUSD, formatNumber } from '../services/calculations';
import { classifyProductByHS } from '../services/compatibility/productClassificationEngine';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusText,
} from '../components/ui/Primitives';
import type { UserRole } from '../types/nisms';

// ===================== DATA MANAGEMENT =====================
export function DataManagementPage({
  view = 'upload',
}: {
  view?: 'upload' | 'forms' | 'returns' | 'validation' | 'approvals' | 'sources' | 'history';
}) {
  const {
    state,
    addUploadRecord,
    addImportedProducts,
    addSubmission,
    updateSubmissionStatus,
    notify,
  } = useNISMS();

  const navigate = useNavigate();
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [parsedFileName, setParsedFileName] = useState('');
  const [uploadAuditWarning, setUploadAuditWarning] = useState<{
    fileName: string;
    totalRows: number;
    unclassifiedCount: number;
    duplicateHsCount: number;
    missingNumericCount: number;
  } | null>(null);
  const [formState, setFormState] = useState<{
    title: string;
    sourceType: 'Manufacturer Return' | 'Field Survey' | 'Lab Validation' | 'Customs Import Batch';
    organization: string;
    recordCount: number;
    notes: string;
  }>({
    title: '',
    sourceType: 'Manufacturer Return',
    organization: '',
    recordCount: 12,
    notes: '',
  });

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await parseSpreadsheetFile(file);
      setParsedRows(res.rows);
      setParsedFileName(file.name);
      notify(`Parsed ${res.rows.length} rows from ${file.name}`, 'info');
    } catch {
      notify('Could not parse spreadsheet file. Use XLSX or CSV.', 'error');
    }
  };

  if (view === 'upload') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Data Management · Spreadsheet Ingestion"
          title="Data Upload"
          description="Import Excel (.xlsx) or CSV datasets directly in the browser using SheetJS. Preview parsed rows before adding them to the Trade Intelligence dataset."
          actions={
            <SecondaryButton
              icon={Download}
              onClick={() =>
                exportRowsToExcel(
                  [
                    {
                      hsCode: '2507009000',
                      name: 'Sample Industrial Clay',
                      category: 'Mineral Fillers',
                      quantityKG: 2500000,
                      valueNGN: 4200000000,
                      frequency: 145,
                    },
                  ],
                  'IRMS_Upload_Template.xlsx',
                )
              }
            >
              Download Template
            </SecondaryButton>
          }
        />

        <SectionCard title="Upload XLSX / CSV Batch">
          <div className="flex flex-col items-center justify-center rounded-md border-2 border-dashed border-[#CBD5E1] bg-[#F4F6F9] p-8 text-center dark:border-[#2E4563] dark:bg-[#16253B]/55">
            <Upload className="h-8 w-8 text-[#006747] dark:text-[#70BF9C]" />
            <p className="mt-2 text-sm font-semibold">Select an Excel (.xlsx) or CSV file</p>
            <p className="mt-1 text-xs text-[#526A84] dark:text-[#8FA4BC]">Expected columns: hsCode, name, category, quantityKG, valueNGN, frequency</p>
            <label className="mt-4 cursor-pointer rounded-md bg-[#006747] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004D36]">
              Choose File
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
            </label>
          </div>

          {parsedRows.length > 0 && (
            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  Previewing <strong>{parsedRows.length}</strong> rows from <code>{parsedFileName}</code>
                </span>
                <PrimaryButton
                  onClick={() => {
                    const existingHs = new Set(state.products.map((p) => p.hsCode));
                    const mapped = parsedRows.map((r) => ({
                      hsCode: String(r.hsCode ?? r.HS_Code ?? '9999000000').replace(/\D/g, '').padStart(10, '0'),
                      name: String(r.name ?? r.Product ?? 'Uploaded Product'),
                      category: String(r.category ?? r.Category ?? 'Uploaded'),
                      quantityKG: Number(r.quantityKG ?? r.Quantity_KG ?? 100000),
                      valueNGN: Number(r.valueNGN ?? r.Value_NGN ?? 100000000),
                      frequency: Number(r.frequency ?? r.Frequency ?? 50),
                    }));
                    const unclassifiedCount = mapped.filter(
                      (m) => classifyProductByHS(m.hsCode).code === 'RM10',
                    ).length;
                    const duplicateHsCount = mapped.filter((m) => existingHs.has(m.hsCode)).length;
                    const missingNumericCount = mapped.filter(
                      (m) =>
                        !Number.isFinite(m.quantityKG) ||
                        m.quantityKG <= 0 ||
                        !Number.isFinite(m.valueNGN) ||
                        m.valueNGN <= 0,
                    ).length;
                    const flagged = unclassifiedCount + duplicateHsCount + missingNumericCount;

                    addImportedProducts(mapped);
                    addUploadRecord({
                      fileName: parsedFileName,
                      uploadedBy: state.currentRole,
                      uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                      rowsProcessed: parsedRows.length,
                      rowsValid: Math.max(0, parsedRows.length - flagged),
                      rowsFlagged: flagged,
                      status: flagged > 0 ? 'Completed with Warnings' : 'Completed',
                      datasetType: 'Manual XLSX/CSV Upload',
                    });
                    setUploadAuditWarning({
                      fileName: parsedFileName,
                      totalRows: parsedRows.length,
                      unclassifiedCount,
                      duplicateHsCount,
                      missingNumericCount,
                    });
                    setParsedRows([]);
                    setParsedFileName('');
                  }}
                >
                  Ingest {parsedRows.length} Records
                </PrimaryButton>
              </div>
              <div className="table-scroll rounded border border-[#DCE4EC] dark:border-[#21344D]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F6F9] dark:bg-[#16253B]">
                    <tr>
                      {Object.keys(parsedRows[0]).slice(0, 6).map((h) => (
                        <th key={h} className="px-3 py-2 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                    {parsedRows.slice(0, 8).map((r, i) => (
                      <tr key={i}>
                        {Object.keys(parsedRows[0]).slice(0, 6).map((h) => (
                          <td key={h} className="px-3 py-2 font-mono">{String(r[h])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {uploadAuditWarning && (
            <div className="mt-5 rounded-md border border-[#E6C56B] bg-[#FAF0D1]/60 p-4 text-xs dark:border-[#78590C] dark:bg-[#4A3608]/35">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#996E0B] dark:text-[#EBC85F]" />
                  <div>
                    <div className="font-semibold text-[#7A5608] dark:text-[#FAF0D1]">
                      Post-Upload Audit Complete: {uploadAuditWarning.fileName}
                    </div>
                    <p className="mt-1 text-[#7A5608] dark:text-[#F4E3AE]">
                      Ingested <strong>{uploadAuditWarning.totalRows}</strong> row(s) into Trade Intelligence.
                      {' '}Unclassified (RM10): <strong>{uploadAuditWarning.unclassifiedCount}</strong> ·
                      Existing HS overlap: <strong>{uploadAuditWarning.duplicateHsCount}</strong> ·
                      Invalid/zero numeric values: <strong>{uploadAuditWarning.missingNumericCount}</strong>.
                      All newly uploaded lines default to no validated local substitute until reviewed.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <SecondaryButton onClick={() => navigate('/data/quality')}>
                    Open Data Quality Audit
                  </SecondaryButton>
                  <button
                    type="button"
                    onClick={() => setUploadAuditWarning(null)}
                    aria-label="Dismiss upload summary"
                    className="inline-flex h-8 w-8 items-center justify-center rounded text-[#7A5608] transition-colors hover:bg-[#FAF0D1] dark:text-[#FAF0D1] dark:hover:bg-[#78590C]/40"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  if (view === 'forms' || view === 'returns') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Data Management · Field Submission"
          title={view === 'returns' ? 'Manufacturer Returns' : 'Data Collection Forms'}
          description="Submit quarterly manufacturer capacity updates, field surveys, or laboratory validation results into the approval queue."
        />
        <SectionCard title="Submit Demonstration Return">
          <form
            className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              addSubmission({
                title: formState.title,
                sourceType: formState.sourceType,
                submittedBy: state.currentRole,
                organization: formState.organization || 'Partner Manufacturer',
                dateSubmitted: new Date().toISOString().slice(0, 10),
                recordCount: formState.recordCount,
                status: 'Pending Review',
                issuesCount: 0,
                notes: formState.notes,
              });
              setFormState({ title: '', sourceType: 'Manufacturer Return', organization: '', recordCount: 12, notes: '' });
            }}
          >
            <div>
              <label className="mb-1 block font-semibold">Submission Title *</label>
              <input required value={formState.title} onChange={(e) => setFormState({ ...formState, title: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Submission Type</label>
              <select
                value={formState.sourceType}
                onChange={(e) =>
                  setFormState({
                    ...formState,
                    sourceType: e.target.value as 'Manufacturer Return' | 'Field Survey' | 'Lab Validation' | 'Customs Import Batch',
                  })
                }
                className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
              >
                <option value="Manufacturer Return">Manufacturer Return</option>
                <option value="Field Survey">Field Survey</option>
                <option value="Lab Validation">Lab Validation</option>
                <option value="Customs Import Batch">Customs Import Batch</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Organisation *</label>
              <input required value={formState.organization} onChange={(e) => setFormState({ ...formState, organization: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Record Count</label>
              <input type="number" min={1} value={formState.recordCount} onChange={(e) => setFormState({ ...formState, recordCount: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Notes</label>
              <input value={formState.notes} onChange={(e) => setFormState({ ...formState, notes: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <PrimaryButton type="submit">Queue Submission</PrimaryButton>
            </div>
          </form>
        </SectionCard>
      </div>
    );
  }

  if (view === 'history') {
    return (
      <div className="space-y-6">
        <PageHeader meta="Data Management · Ingestion Log" title="Upload History" description="Audit trail of uploaded trade, manufacturer, and raw material datasets." />
        <SectionCard noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">File Name</th>
                  <th className="px-4 py-2.5 font-semibold">Dataset</th>
                  <th className="px-4 py-2.5 font-semibold">Uploaded By</th>
                  <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Rows</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {state.uploadHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="px-4 py-2.5 font-mono font-medium">{h.fileName}</td>
                    <td className="px-4 py-2.5">{h.datasetType}</td>
                    <td className="px-4 py-2.5">{h.uploadedBy}</td>
                    <td className="px-4 py-2.5 font-mono">{h.uploadedAt}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{h.rowsValid}/{h.rowsProcessed}</td>
                    <td className="px-4 py-2.5"><StatusText status={h.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'sources') {
    const suppliedCount = state.products.filter((p) => p.provenance === 'Supplied Historical Record').length;
    const syntheticCount = state.products.length - suppliedCount;
    return (
      <div className="space-y-6">
        <PageHeader meta="Data Management · Provenance Registry" title="Data Sources" description="Authoritative distinction between supplied historical totals and synthetic demonstration datasets." />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SectionCard title={`Supplied Historical Reference (${suppliedCount} HS Records)`} subtitle="2023–2025 Combined Baseline Totals">
            <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">HS 8703332000, 8517620000, 8704212000, 4016930000, 8708990000, and 8504401000 preserved verbatim. Simulated monthly breakdowns reconcile strictly to these original totals.</p>
          </SectionCard>
          <SectionCard title={`Synthetic Demonstration Datasets (v${state.version})`} subtitle="Seeded Deterministic Generator">
            <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">
              {syntheticCount} additional imported products, {state.rawMaterials.length} local raw materials, {state.relationships.length} compatibility-audited relationships, {state.manufacturers.length} fictional manufacturers, {state.researchProjects.length} research projects, {state.technologies.length} technologies, {state.machinery.length} machinery items, {state.opportunities.length} opportunities, {state.programmes.length} programmes, and {state.projects.length} intervention projects.
            </p>
          </SectionCard>
        </div>
      </div>
    );
  }

  if (view === 'validation') {
    const invalidHs = state.products.filter((p) => !/^\d{10}$/.test(p.hsCode)).length;
    const hsSet = new Set<string>();
    let duplicateHs = 0;
    state.products.forEach((p) => {
      if (hsSet.has(p.hsCode)) duplicateHs++;
      else hsSet.add(p.hsCode);
    });
    const nonPositiveVals = state.products.filter((p) => p.valueNGN <= 0 || p.quantityKG <= 0 || p.frequency <= 0).length;
    const unclassifiedRm10 = state.products.filter((p) => !p.classification || p.classification === 'RM10').length;
    const invalidScores = state.opportunities.filter(
      (o) =>
        (o.compatibilityStatus === 'Incompatible' || o.compatibilityStatus === 'Insufficient Evidence') &&
        o.eligibleForScoring,
    ).length;

    const checks = [
      { rule: 'HS 10-Digit String Integrity (leading zeros preserved)', issues: invalidHs, status: invalidHs === 0 ? 'Validated' : 'Warning' },
      { rule: 'Unique Product HS Codes (no duplicate aggregates)', issues: duplicateHs, status: duplicateHs === 0 ? 'Validated' : 'Warning' },
      { rule: 'Positive Import Value, Weight & Frequency', issues: nonPositiveVals, status: nonPositiveVals === 0 ? 'Validated' : 'Warning' },
      { rule: 'Expert RM01–RM09 Product Classification', issues: unclassifiedRm10, status: unclassifiedRm10 === 0 ? 'Validated' : 'Pending Review' },
      { rule: 'ISPI Compatibility Gate (no scores on incompatible links)', issues: invalidScores, status: invalidScores === 0 ? 'Validated' : 'Rejected' },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Data Management · Automated Rule Engine"
          title="Data Validation"
          description="Live integrity checks across imported HS records, numerical baselines, classifications, and compatibility-gated ISPI scores."
          actions={
            <PrimaryButton onClick={() => navigate('/data/quality')}>
              Open Full Data Quality Audit
            </PrimaryButton>
          }
        />
        <SectionCard title="Automated Dataset Validation Rules" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Validation Check</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Flagged Records</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {checks.map((c) => (
                  <tr key={c.rule}>
                    <td className="px-4 py-2.5 font-medium">{c.rule}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{c.issues}</td>
                    <td className="px-4 py-2.5 text-right"><StatusText status={c.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
        <SectionCard title="Recent Submission Queue Validation" noPadding>
          <div className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
            {state.submissions.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
                <div>
                  <div className="font-semibold">{s.title}</div>
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">{s.sourceType} · {s.organization} · {s.recordCount} rows · {s.dateSubmitted} · {s.issuesCount} issues</div>
                </div>
                <StatusText status={s.status} />
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Data Management · Quality Control"
        title="Approval Queue"
        description="Review, validate, approve, or reject incoming submissions before publishing into national analytics."
      />
      <SectionCard noPadding>
        <div className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
          {state.submissions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs">
              <div>
                <div className="font-semibold">{s.title}</div>
                <div className="text-[#526A84] dark:text-[#8FA4BC]">{s.sourceType} · {s.organization} · {s.recordCount} rows · {s.dateSubmitted} · {s.issuesCount} issues</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusText status={s.status} />
                {s.status === 'Pending Review' && (
                  <>
                    <SecondaryButton icon={X} onClick={() => updateSubmissionStatus(s.id, 'Rejected')}>Reject</SecondaryButton>
                    <PrimaryButton icon={Check} onClick={() => updateSubmissionStatus(s.id, 'Approved')}>Approve</PrimaryButton>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}

// ===================== REPORTS =====================
export function ReportsPage({
  view = 'executive',
}: {
  view?: 'executive' | 'statistical' | 'programme' | 'sectoral' | 'briefs' | 'builder';
}) {
  const { state, sectors, notify } = useNISMS();
  const navigate = useNavigate();
  const [selectedCols, setSelectedCols] = useState<Record<string, boolean>>({
    hsCode: true,
    name: true,
    category: true,
    valueNGN: true,
    quantityKG: true,
    frequency: true,
    provenance: false,
  });

  const exportPreset = (label: string) => {
    exportReportToPDF({
      title: label,
      subtitle: 'Raw Materials Research and Development Council (RMRDC) · Demonstration Export',
      fileName: `${label.replace(/\s+/g, '_')}.pdf`,
      summaryItems: [
        { label: 'Products Monitored', value: String(state.products.length) },
        { label: 'Active Programmes', value: String(state.programmes.length) },
        { label: 'Verified FX Saved', value: formatCompactUSD(state.programmes.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0)) },
      ],
      columns: ['HS Code', 'Product', 'Value (NGN)', 'Qty (KG)', 'Frequency', 'Sub. Rate'],
      rows: state.products.slice(0, 25).map((p) => [
        p.hsCode,
        p.name,
        formatCompactNGN(p.valueNGN),
        formatNumber(p.quantityKG),
        formatNumber(p.frequency),
        `${p.currentSubstitutionRate}%`,
      ]),
    });
    notify(`${label} PDF downloaded`);
  };

  if (view === 'briefs') {
    return (
      <div className="space-y-6">
        <PageHeader meta="Reports · Executive Advisory" title="Policy Briefs" description="Decision-ready policy recommendations linked to sectoral import substitution findings." />
        <div className="grid grid-cols-1 gap-4">
          {state.policyBriefs.map((pb) => (
            <SectionCard
              key={pb.id}
              title={pb.title}
              subtitle={`${sectors.find((s) => s.id === pb.sectorId)?.name ?? ''} · ${pb.author} · ${pb.date} · Est. Impact ${formatCompactUSD(pb.estimatedImpactUSD)}/yr`}
              actions={<StatusText status={pb.status} />}
            >
              <p className="text-xs text-[#374F6B] dark:text-[#B9C8D9]">{pb.summary}</p>
              <ul className="mt-2.5 list-disc pl-5 text-xs text-[#526A84] dark:text-[#8FA4BC] space-y-1">
                {pb.recommendations.map((r) => <li key={r}>{r}</li>)}
              </ul>
            </SectionCard>
          ))}
        </div>
      </div>
    );
  }

  if (view === 'builder') {
    const activeKeys = Object.keys(selectedCols).filter((k) => selectedCols[k]);
    const rows = state.products.map((p) => {
      const obj: Record<string, unknown> = {};
      activeKeys.forEach((k) => {
        obj[k] = (p as unknown as Record<string, unknown>)[k];
      });
      return obj;
    });
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Reports · Self-Service Export"
          title="Custom Report Builder"
          description="Select fields to include and export directly to Excel, CSV, or PDF."
          actions={
            <>
              <SecondaryButton icon={FileSpreadsheet} onClick={() => { exportRowsToExcel(rows, 'IRMS_Custom_Report.xlsx'); notify('Excel report downloaded'); }}>Export Excel</SecondaryButton>
              <SecondaryButton icon={Download} onClick={() => { exportRowsToCSV(rows, 'IRMS_Custom_Report.csv'); notify('CSV report downloaded'); }}>Export CSV</SecondaryButton>
              <PrimaryButton icon={FileText} onClick={() => exportPreset('IRMS Custom Report')}>Export PDF</PrimaryButton>
            </>
          }
        />
        <SectionCard title="Choose Columns">
          <div className="flex flex-wrap gap-4 text-xs">
            {Object.keys(selectedCols).map((k) => (
              <label key={k} className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedCols[k]}
                  onChange={() => setSelectedCols((prev) => ({ ...prev, [k]: !prev[k] }))}
                  className="accent-[#006747]"
                />
                <span className="font-mono">{k}</span>
              </label>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Reports · Institutional Publications"
        title={
          view === 'statistical'
            ? 'Statistical Reports'
            : view === 'programme'
            ? 'Programme Reports'
            : view === 'sectoral'
            ? 'Sectoral Reports'
            : 'Executive Reports'
        }
        description="Generate formatted RMRDC institutional PDF reports and raw Excel/CSV data packs."
      />
      <SectionCard
        title="Live Executive Board Pack (Print & Multi-Page PDF)"
        subtitle="Meeting-ready governance pack with configurable sections, A4 print layout, supplied 2023–2025 reconciliation, hotspot charts, and executive sign-off block."
        actions={
          <PrimaryButton icon={Printer} onClick={() => navigate('/reports/board-pack')}>
            Open Board Pack
          </PrimaryButton>
        }
      >
        <p className="text-xs text-[#526A84] dark:text-[#8FA4BC]">
          Recommended for Director-General briefings and management committee reviews. Automatically reflects current filters and demonstration edits.
        </p>
      </SectionCard>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[
          { title: 'Executive Management Brief', desc: 'Top-line import bill, substitution rate, FX savings, and delayed alerts.' },
          { title: 'Top 150 Imports Statistical Pack', desc: 'Full HS 10-digit expenditure, weight, and clearance frequency table.' },
          { title: 'Programme Performance Review', desc: 'Baseline vs target vs actual substitution outcomes for all 15 programmes.' },
          { title: 'Sectoral Vulnerability Report', desc: 'Import dependency ratios and domestic supply gaps across 7 sectors.' },
          { title: 'Raw Materials Availability Atlas', desc: 'State-by-state mapped feedstock reserves and validation status.' },
          { title: 'ISPI Prioritisation Digest', desc: 'Ranked opportunities ready for investment promotion and management sign-off.' },
        ].map((rep) => (
          <SectionCard key={rep.title} title={rep.title} subtitle={rep.desc}>
            <div className="mt-2 flex gap-2">
              <PrimaryButton icon={FileText} onClick={() => exportPreset(rep.title)}>Download PDF</PrimaryButton>
              <SecondaryButton
                icon={FileSpreadsheet}
                onClick={() => {
                  exportRowsToExcel(
                    state.products.map((p) => ({ HS: p.hsCode, Name: p.name, Value_NGN: p.valueNGN, Qty_KG: p.quantityKG, Frequency: p.frequency })),
                    `${rep.title.replace(/\s+/g, '_')}.xlsx`,
                  );
                  notify('Excel pack downloaded');
                }}
              >
                Excel
              </SecondaryButton>
            </div>
          </SectionCard>
        ))}
      </div>
    </div>
  );
}

// ===================== ADMINISTRATION =====================
export function AdminPage({
  view = 'users',
}: {
  view?: 'users' | 'roles' | 'config' | 'audit' | 'demo';
}) {
  const {
    state,
    updateUser,
    addUser,
    setExchangeRate,
    storageAdapterInfo,
    importStateSnapshot,
    resetDemoData,
    notify,
  } = useNISMS();
  const [fxDraft, setFxDraft] = useState(String(state.exchangeRateNGNPerUSD));
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('Research Officer');

  if (view === 'roles') {
    const roles: { role: UserRole; desc: string; perms: string }[] = [
      { role: 'Director-General', desc: 'Full executive visibility & final programme approval.', perms: 'Read All · Approve Programmes · Export Briefs' },
      { role: 'Director (Planning & Research)', desc: 'Portfolio oversight, IPI/ISPI configuration, policy briefs.', perms: 'Read/Write Assessments · Configure Weights' },
      { role: 'Industrial Economist', desc: 'Economic impact modelling, trade analytics, scenario simulation.', perms: 'Trade Analytics · Simulator · Reports' },
      { role: 'Research Officer', desc: 'Raw material mapping, R&D entry, local alternative linkage.', perms: 'R&D CRUD · Raw Materials · Link Products' },
      { role: 'Data Analyst', desc: 'Spreadsheet upload, validation queue, baseline reconciliation.', perms: 'Upload Data · Validate Returns · Export' },
      { role: 'System Administrator', desc: 'Users, roles, FX rate configuration, audit trail & demo reset.', perms: 'Full Administrative Control' },
    ];
    return (
      <div className="space-y-6">
        <PageHeader meta="Administration · Access Governance" title="Roles and Permissions" description="Role-based access matrix guiding future backend RBAC enforcement." />
        <SectionCard noPadding>
          <div className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
            {roles.map((r) => (
              <div key={r.role} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs">
                <div>
                  <div className="font-semibold">{r.role}</div>
                  <div className="text-[#526A84] dark:text-[#8FA4BC]">{r.desc}</div>
                </div>
                <span className="font-mono text-[11px] text-[#006747] dark:text-[#70BF9C]">{r.perms}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'config') {
    return (
      <div className="space-y-6">
        <PageHeader meta="Administration · Parameters" title="System Configuration" description="Reference parameters used across currency conversions and index engines." />
        <SectionCard title="Reference Exchange Rate (NGN per USD)">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <input
              type="number"
              value={fxDraft}
              onChange={(e) => setFxDraft(e.target.value)}
              className="w-40 rounded border border-[#DCE4EC] px-3 py-2 font-mono dark:border-[#2E4563] dark:bg-[#16253B]"
            />
            <PrimaryButton onClick={() => setExchangeRate(Number(fxDraft))}>Update Reference Rate</PrimaryButton>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'audit') {
    return (
      <div className="space-y-6">
        <PageHeader meta="Administration · Traceability" title="Audit Logs" description="Chronological record of interactive changes performed during this demonstration session." />
        <SectionCard noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-4 py-2.5 font-semibold">User</th>
                  <th className="px-4 py-2.5 font-semibold">Role</th>
                  <th className="px-4 py-2.5 font-semibold">Action</th>
                  <th className="px-4 py-2.5 font-semibold">Module</th>
                  <th className="px-4 py-2.5 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {state.auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2 font-mono whitespace-nowrap">{l.timestamp}</td>
                    <td className="px-4 py-2 font-medium">{l.user}</td>
                    <td className="px-4 py-2 text-[#526A84] dark:text-[#8FA4BC]">{l.role}</td>
                    <td className="px-4 py-2 font-semibold text-[#006747] dark:text-[#70BF9C]">{l.action}</td>
                    <td className="px-4 py-2">{l.module}</td>
                    <td className="px-4 py-2 text-[#526A84] dark:text-[#8FA4BC]">{l.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'demo') {
    const handleExportJson = () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `IRMS_State_Snapshot_v${state.version}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('JSON snapshot exported');
    };

    const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        importStateSnapshot(text);
      } catch {
        notify('Unable to read the selected snapshot file.', 'error');
      }
    };

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Administration · Sandbox & Integration Readiness"
          title="Demo Settings"
          description="Manage client-side persistence, export or restore validated JSON state snapshots, and inspect the prepared Firebase / REST API repository mapping."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Imported Products" value={String(state.products.length)} subtext={`Schema v${state.version}`} />
          <StatCard label="Local Raw Materials" value={String(state.rawMaterials.length)} subtext="36 states + FCT" />
          <StatCard label="Manufacturers / R&D" value={`${state.manufacturers.length} / ${state.researchProjects.length}`} subtext="Linked records" />
          <StatCard label="Active Adapter" value={storageAdapterInfo.mode} icon={Database} subtext={storageAdapterInfo.type} />
        </div>

        <SectionCard
          title="Snapshot Persistence & Backup"
          subtitle={storageAdapterInfo.statusNote}
        >
          <div className="mb-4 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--ink-primary)]">{storageAdapterInfo.label}</span>
              <span className="font-mono text-[11px] text-[var(--accent-ink)]">{storageAdapterInfo.storageLocation}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SecondaryButton icon={Download} onClick={handleExportJson}>
              Download JSON Backup
            </SecondaryButton>
            <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]">
              <Upload className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
              Import JSON Snapshot
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="sr-only"
              />
            </label>
            <PrimaryButton icon={RotateCcw} onClick={resetDemoData}>
              Reset Demo Data
            </PrimaryButton>
          </div>
        </SectionCard>

        <SectionCard
          title="Firebase & Backend API Integration Readiness"
          subtitle="Canonical repository mapping for transitioning from LocalStorageRepository to Firestore or Node.js / PostgreSQL REST APIs without altering UI components."
          noPadding
        >
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">State Slice</th>
                  <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">Firestore Collection</th>
                  <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">REST Endpoint</th>
                  <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">Key / Index</th>
                  <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">Records</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {COLLECTION_SCHEMA_MAP.map((m) => {
                  const sliceVal = (state as unknown as Record<string, unknown>)[m.stateKey];
                  const count = Array.isArray(sliceVal) ? sliceVal.length : '—';
                  return (
                    <tr key={m.stateKey} className="hover:bg-[var(--surface-subtle)]/60">
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-semibold text-[var(--ink-primary)]">{m.stateKey}</div>
                        <div className="text-[11px] text-[var(--ink-muted)]">{m.description}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[var(--accent-ink)]">{m.firestoreCollection}</td>
                      <td className="px-4 py-2.5 font-mono text-[var(--ink-secondary)]">{m.restEndpoint}</td>
                      <td className="px-4 py-2.5 text-[var(--ink-muted)]">{m.primaryKey}</td>
                      <td className="px-4 py-2.5 font-mono font-semibold text-[var(--ink-primary)]">{String(count)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader meta="Administration · Accounts" title="User Management" description="Manage demonstration user profiles across RMRDC departments and state offices." />
      <SectionCard title="Quick Add User">
        <form
          className="flex flex-wrap items-center gap-2 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newName.trim()) return;
            addUser({
              name: newName,
              email: `${newName.toLowerCase().replace(/\s+/g, '.')}@rmrdc-demo.gov.ng`,
              department: 'Planning & Analysis',
              role: newRole,
              stateOffice: 'FCT Abuja HQ',
              active: true,
              lastActive: new Date().toISOString().slice(0, 16).replace('T', ' '),
            });
            setNewName('');
          }}
        >
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" className="rounded border border-[#DCE4EC] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]" />
          <select value={newRole} onChange={(e) => setNewRole(e.target.value as UserRole)} className="rounded border border-[#DCE4EC] px-3 py-1.5 dark:border-[#2E4563] dark:bg-[#16253B]">
            {(['Director-General', 'Director (Planning & Research)', 'Industrial Economist', 'Research Officer', 'Data Analyst', 'System Administrator'] as const).map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <PrimaryButton type="submit">Add User</PrimaryButton>
        </form>
      </SectionCard>

      <SectionCard noPadding>
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Name</th>
                <th className="px-4 py-2.5 font-semibold">Email</th>
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Office</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
              {state.users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-semibold">{u.name}</td>
                  <td className="px-4 py-2.5 font-mono text-[#526A84] dark:text-[#8FA4BC]">{u.email}</td>
                  <td className="px-4 py-2.5">{u.role}</td>
                  <td className="px-4 py-2.5">{u.stateOffice}</td>
                  <td className="px-4 py-2.5"><StatusText status={u.active ? 'Verified' : 'Suspended'} /></td>
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" onClick={() => updateUser(u.id, { active: !u.active })} className="text-xs font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]">
                      {u.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
