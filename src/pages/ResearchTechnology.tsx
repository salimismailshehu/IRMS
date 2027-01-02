import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { ExternalLink, Plus } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import { formatCompactNGN, formatCompactUSD } from '../services/calculations';
import { exportRowsToExcel } from '../services/exportService';
import type { MachineryRecord, ResearchProject, TechnologyRecord } from '../types/nisms';
import {
  DataTable,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
  StatusText,
} from '../components/ui/Primitives';

export function ResearchTechnologyPage({
  view = 'research',
}: {
  view?: 'research' | 'commercialisation' | 'technologies' | 'machinery' | 'trl';
}) {
  const { state, addResearchProject } = useNISMS();
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [selectedRnd, setSelectedRnd] = useState<ResearchProject | null>(null);
  const [machFilter, setMachFilter] = useState<'ALL' | 'LOCAL' | 'IMPORTED'>('ALL');
  const [form, setForm] = useState({
    title: '',
    institution: 'RMRDC Pilot Plant Division',
    principalInvestigator: '',
    linkedProductId: state.products[0]?.id ?? 'prd-001',
    proposedLocalSubstitute: '',
    industrialPartner: state.manufacturers[0]?.name ?? '',
    trl: 5,
    budgetNGN: 85000000,
    findings: '',
  });

  const trlDistribution = useMemo(() => {
    return Array.from({ length: 9 }).map((_, i) => {
      const level = i + 1;
      return {
        trl: `TRL ${level}`,
        count: state.researchProjects.filter((r) => r.trl === level).length,
      };
    });
  }, [state.researchProjects]);

  const researchGapRows = useMemo(() => {
    const flaggedRels = state.relationships.filter(
      (r) => r.compatibilityStatus === 'Research Required',
    );
    return flaggedRels.map((rel) => {
      const prod = state.products.find((p) => p.id === rel.productId);
      const linkedProjects = state.researchProjects.filter(
        (rp) => rp.linkedProductId === rel.productId,
      );
      return {
        id: rel.id,
        productId: rel.productId,
        hsCode: rel.hsCode,
        productName: rel.productName,
        substitute: rel.proposedLocalProduct,
        importSpendNGN: prod?.valueNGN ?? 0,
        activeRndCount: linkedProjects.length,
        highestTrl: linkedProjects.length
          ? Math.max(...linkedProjects.map((r) => r.trl))
          : null,
        limitations: rel.technicalLimitations[0] || 'Pending laboratory & pilot validation',
      };
    });
  }, [state.relationships, state.products, state.researchProjects]);

  const rndColumns = useMemo<ColumnDef<ResearchProject, unknown>[]>(
    () => [
      {
        accessorKey: 'title',
        header: 'Research Title',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedRnd(row.original)}
            className="font-medium max-w-[260px] block truncate text-left text-[#006747] hover:underline dark:text-[#70BF9C]"
            title={row.original.title}
          >
            {row.original.title}
          </button>
        ),
      },
      { accessorKey: 'institution', header: 'Institution' },
      {
        accessorKey: 'hsCode',
        header: 'HS Code',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.linkedProductId}`)}
            className="font-mono font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            {row.original.hsCode}
          </button>
        ),
      },
      { accessorKey: 'trl', header: 'TRL', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono font-semibold">TRL {row.original.trl}</span> },
      { accessorKey: 'labValidationStatus', header: 'Validation', cell: ({ row }) => <StatusText status={row.original.labValidationStatus} /> },
      { accessorKey: 'commercialisationStatus', header: 'Stage', cell: ({ row }) => <StatusText status={row.original.commercialisationStatus} /> },
      { accessorKey: 'ipStatus', header: 'IP Status' },
      {
        accessorKey: 'budgetNGN',
        header: 'Budget',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatCompactNGN(row.original.budgetNGN)}</span>,
      },
    ],
    [navigate],
  );

  const techColumns = useMemo<ColumnDef<TechnologyRecord, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Technology Package', cell: ({ row }) => <span className="font-semibold">{row.original.name}</span> },
      { accessorKey: 'category', header: 'Sector' },
      { accessorKey: 'origin', header: 'Origin' },
      { accessorKey: 'trl', header: 'TRL', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">TRL {row.original.trl}</span> },
      { accessorKey: 'estimatedCostUSD', header: 'Est. Cost (USD)', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{formatCompactUSD(row.original.estimatedCostUSD)}</span> },
      { accessorKey: 'energyRequirement', header: 'Energy' },
      { accessorKey: 'licensor', header: 'Source / Licensor' },
    ],
    [],
  );

  const machColumns = useMemo<ColumnDef<MachineryRecord, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Machinery / Equipment', cell: ({ row }) => <span className="font-semibold">{row.original.name}</span> },
      { accessorKey: 'type', header: 'Type' },
      { accessorKey: 'capacityRange', header: 'Capacity' },
      {
        accessorKey: 'estimatedCostNGN',
        header: 'Est. Cost (NGN)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatCompactNGN(row.original.estimatedCostNGN)}</span>,
      },
      { accessorKey: 'localFabricator', header: 'Local Fabricator' },
      {
        accessorKey: 'localFabricationAvailable',
        header: 'Local Fab.',
        cell: ({ row }) => (
          <StatusText status={row.original.localFabricationAvailable ? 'Validated' : 'Imported Only'} />
        ),
      },
      { accessorKey: 'leadTimeMonths', header: 'Lead (mo)', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{row.original.leadTimeMonths}</span> },
    ],
    [],
  );

  const detailModal = (
    <Modal
      open={Boolean(selectedRnd)}
      onClose={() => setSelectedRnd(null)}
      title={selectedRnd?.title ?? ''}
      subtitle={selectedRnd ? `${selectedRnd.institution} · PI: ${selectedRnd.principalInvestigator}` : undefined}
      maxWidth="max-w-2xl"
    >
      {selectedRnd && (() => {
        const linkedProd = state.products.find((p) => p.id === selectedRnd.linkedProductId);
        const linkedOpp = state.opportunities.find((o) => o.productId === selectedRnd.linkedProductId);
        return (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatCard label="Readiness Level" value={`TRL ${selectedRnd.trl}/9`} />
              <StatCard label="Budget" value={formatCompactNGN(selectedRnd.budgetNGN)} />
              <StatCard label="Validation" value={selectedRnd.labValidationStatus} />
              <StatCard label="Stage" value={selectedRnd.commercialisationStatus} />
            </div>
            <div className="space-y-2 rounded border border-[#DCE4EC] bg-[#F4F6F9]/60 p-3 dark:border-[#21344D] dark:bg-[#16253B]/50">
              <div><strong>Target Imported Product:</strong> {linkedProd?.name ?? selectedRnd.hsCode} (HS {selectedRnd.hsCode})</div>
              <div><strong>Proposed Local Substitute:</strong> {selectedRnd.proposedLocalSubstitute}</div>
              <div><strong>Industrial Partner:</strong> {selectedRnd.industrialPartner}</div>
              <div><strong>IP Status:</strong> {selectedRnd.ipStatus} · <strong>Pilot Plant:</strong> {selectedRnd.pilotPlantAvailable ? 'Available' : 'Not yet available'}</div>
            </div>
            <div>
              <div className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">Research Findings &amp; Technical Notes</div>
              <p className="mt-1 text-[#526A84] dark:text-[#8FA4BC]">{selectedRnd.findings}</p>
            </div>
            <div className="flex flex-wrap justify-end gap-2 border-t border-[#DCE4EC] pt-3 dark:border-[#21344D]">
              <SecondaryButton onClick={() => setSelectedRnd(null)}>Close</SecondaryButton>
              <SecondaryButton
                icon={ExternalLink}
                onClick={() => {
                  const pid = selectedRnd.linkedProductId;
                  setSelectedRnd(null);
                  navigate(`/products/${pid}?tab=Research+%26+Development`);
                }}
              >
                Open Product Profile
              </SecondaryButton>
              <PrimaryButton
                onClick={() => {
                  setSelectedRnd(null);
                  navigate(linkedOpp ? `/substitution/ispi?opp=${linkedOpp.id}` : '/substitution/review');
                }}
              >
                {linkedOpp ? 'Open Linked Opportunity' : 'Open Technical Review'}
              </PrimaryButton>
            </div>
          </div>
        );
      })()}
    </Modal>
  );

  if (view === 'technologies') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Tech · Available Methods"
          title="Production Technologies"
          description={`${state.technologies.length} ways to process local materials into finished goods, including energy needs and what it takes to adopt them.`}
        />
        <DataTable
          data={state.technologies}
          columns={techColumns}
          searchPlaceholder="Search technology, origin, licensor…"
          onExportExcel={() => exportRowsToExcel(state.technologies as unknown as Record<string, unknown>[], 'IRMS_Technologies.xlsx')}
        />
      </div>
    );
  }

  if (view === 'machinery') {
    const localCount = state.machinery.filter((m) => m.localFabricationAvailable).length;
    const filteredMach = state.machinery.filter((m) => {
      if (machFilter === 'LOCAL') return m.localFabricationAvailable;
      if (machFilter === 'IMPORTED') return !m.localFabricationAvailable;
      return true;
    });
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Tech · Equipment List"
          title="Machines & Equipment"
          description="Factory machines showing which ones are already built in Nigeria and which ones still need to be imported."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Catalogued Equipment" value={String(state.machinery.length)} />
          <StatCard label="Local Fabrication Available" value={String(localCount)} subtext={`${Math.round((localCount / Math.max(1, state.machinery.length)) * 100)}% of catalog`} />
          <StatCard label="Imported OEM Only" value={String(state.machinery.length - localCount)} />
        </div>
        <DataTable
          data={filteredMach}
          columns={machColumns}
          searchPlaceholder="Search equipment or local fabricator…"
          toolbarExtra={
            <select
              value={machFilter}
              onChange={(e) => setMachFilter(e.target.value as 'ALL' | 'LOCAL' | 'IMPORTED')}
              className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
            >
              <option value="ALL">All Sourcing Types</option>
              <option value="LOCAL">Local Fabrication Available</option>
              <option value="IMPORTED">Imported OEM Only</option>
            </select>
          }
          onExportExcel={() => exportRowsToExcel(filteredMach as unknown as Record<string, unknown>[], 'IRMS_Machinery.xlsx')}
        />
      </div>
    );
  }

  if (view === 'commercialisation') {
    const stages = ['Concept', 'Lab Prototype', 'Pilot Stage', 'Licensing', 'Commercialised'] as const;
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Tech · Lab to Market"
          title="Turning Research into Products"
          description="Track how research projects move from early ideas to real factory production. Click any card to see details."
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {stages.map((st) => {
            const items = state.researchProjects.filter((r) => r.commercialisationStatus === st);
            return (
              <SectionCard key={st} title={`${st} (${items.length})`} className="min-h-[260px]">
                <div className="space-y-2.5 text-xs">
                  {items.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => setSelectedRnd(it)}
                      className="w-full rounded border border-[#DCE4EC] bg-[#F4F6F9] p-2.5 text-left transition-colors hover:border-[#006747] dark:border-[#21344D] dark:bg-[#16253B]/50 dark:hover:border-[#38A377]"
                    >
                      <div className="font-semibold text-[#102A43] line-clamp-2 dark:text-[#E8EEF5]">{it.title}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                        <span className="font-mono">TRL {it.trl}</span>
                        <span className="font-mono">{it.hsCode}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </SectionCard>
            );
          })}
        </div>
        {detailModal}
      </div>
    );
  }

  if (view === 'trl') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Tech · Readiness Levels"
          title="How Ready Is the Tech? (1–9)"
          description="See which research ideas are still early lab tests and which ones are ready for full factory use."
        />
        <SectionCard title="Research Portfolio Distribution by TRL Level">
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trlDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="trl" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Research Outputs" fill="#006747" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Early Stage (TRL 1–3)" value={String(state.researchProjects.filter((r) => r.trl <= 3).length)} subtext="Basic & lab proof" />
          <StatCard label="Pilot Validation (TRL 4–6)" value={String(state.researchProjects.filter((r) => r.trl >= 4 && r.trl <= 6).length)} subtext="Scale-up focus" />
          <StatCard label="Market Ready (TRL 7–9)" value={String(state.researchProjects.filter((r) => r.trl >= 7).length)} subtext="Licensing ready" />
        </div>

        <SectionCard
          title="Research Gap Analysis (Flagged R&D Opportunities)"
          subtitle="Relationships classified as Research Required in the compatibility engine that require lab validation before entering ISPI scoring."
          noPadding
        >
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Imported Product</th>
                  <th className="px-4 py-2.5 font-semibold">Candidate Substitute</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Import Spend</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Active R&amp;D</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Max TRL</th>
                  <th className="px-4 py-2.5 font-semibold">Primary Technical Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {researchGapRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-[#526A84] dark:text-[#8FA4BC]">
                      No unresolved Research Required relationships detected.
                    </td>
                  </tr>
                ) : (
                  researchGapRows.map((g) => (
                    <tr key={g.id} className="hover:bg-[#F4F6F9]/70 dark:hover:bg-[#16253B]/40">
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/products/${g.productId}?tab=Research+%26+Development`)}
                          className="text-left font-medium text-[#006747] hover:underline dark:text-[#70BF9C]"
                        >
                          <div>{g.productName}</div>
                          <div className="font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">HS {g.hsCode}</div>
                        </button>
                      </td>
                      <td className="px-4 py-2.5">{g.substitute}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{formatCompactNGN(g.importSpendNGN)}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{g.activeRndCount}</td>
                      <td className="px-4 py-2.5 text-right font-mono">{g.highestTrl ? `TRL ${g.highestTrl}` : '—'}</td>
                      <td className="px-4 py-2.5 text-[#526A84] dark:text-[#8FA4BC]">{g.limitations}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Research & Tech · Project List"
        title="Research Projects"
        description={`${state.researchProjects.length} Nigerian research studies linking universities, test plants, and local materials to imported products.`}
        actions={<PrimaryButton icon={Plus} onClick={() => setShowAdd(true)}>Add Research Record</PrimaryButton>}
      />
      <DataTable
        data={state.researchProjects}
        columns={rndColumns}
        searchPlaceholder="Search title, institution, HS code…"
        onExportExcel={() => exportRowsToExcel(state.researchProjects as unknown as Record<string, unknown>[], 'IRMS_Research_Directory.xlsx')}
      />

      {detailModal}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Record R&D Output">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const prod = state.products.find((p) => p.id === form.linkedProductId) || state.products[0];
            addResearchProject({
              title: form.title,
              institution: form.institution,
              principalInvestigator: form.principalInvestigator || 'Dr. Demo Researcher',
              linkedProductId: prod.id,
              hsCode: prod.hsCode,
              proposedLocalSubstitute: form.proposedLocalSubstitute || 'Locally derived substitute',
              findings: form.findings.trim() || 'Preliminary laboratory evaluation logged in demonstration workspace.',
              budgetNGN: form.budgetNGN,
              labValidationStatus: form.trl >= 5 ? 'Validated' : 'In Progress',
              trl: form.trl,
              pilotPlantAvailable: form.trl >= 6,
              industrialPartner: form.industrialPartner.trim() || state.manufacturers[0]?.name || 'Unassigned',
              ipStatus: 'Pending Patent',
              commercialisationStatus: form.trl >= 9 ? 'Commercialised' : form.trl >= 7 ? 'Licensing' : form.trl >= 5 ? 'Pilot Stage' : 'Lab Prototype',
              documents: [],
              yearStarted: 2026,
            });
            setShowAdd(false);
            setForm({
              title: '',
              institution: 'RMRDC Pilot Plant Division',
              principalInvestigator: '',
              linkedProductId: state.products[0]?.id ?? 'prd-001',
              proposedLocalSubstitute: '',
              industrialPartner: state.manufacturers[0]?.name ?? '',
              trl: 5,
              budgetNGN: 85000000,
              findings: '',
            });
          }}
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block font-semibold">Research Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold">Institution</label>
                <input value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Principal Investigator</label>
                <input value={form.principalInvestigator} onChange={(e) => setForm({ ...form, principalInvestigator: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Target Imported Product</label>
                <select value={form.linkedProductId} onChange={(e) => setForm({ ...form, linkedProductId: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                  {state.products.slice(0, 60).map((p) => <option key={p.id} value={p.id}>{p.hsCode} · {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Proposed Local Substitute</label>
                <input value={form.proposedLocalSubstitute} onChange={(e) => setForm({ ...form, proposedLocalSubstitute: e.target.value })} placeholder="e.g. Industrial cassava starch" className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Industrial Partner</label>
                <input value={form.industrialPartner} onChange={(e) => setForm({ ...form, industrialPartner: e.target.value })} placeholder="Partner manufacturer" className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block font-semibold">TRL (1–9)</label>
                  <input type="number" min={1} max={9} value={form.trl} onChange={(e) => setForm({ ...form, trl: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
                </div>
                <div>
                  <label className="mb-1 block font-semibold">Budget (NGN)</label>
                  <input type="number" min={0} step={5000000} value={form.budgetNGN} onChange={(e) => setForm({ ...form, budgetNGN: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
                </div>
              </div>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Key Findings / Summary</label>
              <textarea rows={2} value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value })} placeholder="Summarise lab assay results, pilot trials, or technical constraints…" className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowAdd(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save Record</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
