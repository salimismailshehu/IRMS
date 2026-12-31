import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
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
  const [form, setForm] = useState({
    title: '',
    institution: 'RMRDC Pilot Plant Division',
    principalInvestigator: '',
    linkedProductId: state.products[0]?.id ?? 'prd-001',
    proposedLocalSubstitute: '',
    trl: 5,
    budgetNGN: 85000000,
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

  const rndColumns = useMemo<ColumnDef<ResearchProject, unknown>[]>(
    () => [
      { accessorKey: 'title', header: 'Research Title', cell: ({ row }) => <span className="font-medium max-w-[260px] block truncate" title={row.original.title}>{row.original.title}</span> },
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

  if (view === 'technologies') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Technology · Process Systems"
          title="Technology Directory"
          description="25 industrial process technologies mapped to Nigerian import substitution opportunities, energy loads, and acquisition requirements."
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
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Technology · Equipment & Local Fabricators"
          title="Machinery and Equipment"
          description="Industrial processing machinery catalog distinguishing locally fabricated Nigerian equipment from imported OEM systems."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Catalogued Equipment" value={String(state.machinery.length)} />
          <StatCard label="Local Fabrication Available" value={String(localCount)} subtext={`${Math.round((localCount / state.machinery.length) * 100)}% of catalog`} />
          <StatCard label="Imported OEM Only" value={String(state.machinery.length - localCount)} />
        </div>
        <DataTable
          data={state.machinery}
          columns={machColumns}
          searchPlaceholder="Search equipment or local fabricator…"
          onExportExcel={() => exportRowsToExcel(state.machinery as unknown as Record<string, unknown>[], 'IRMS_Machinery.xlsx')}
        />
      </div>
    );
  }

  if (view === 'commercialisation') {
    const stages = ['Concept', 'Lab Prototype', 'Pilot Stage', 'Licensing', 'Commercialised'] as const;
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Technology · Pipeline View"
          title="Research Commercialisation"
          description="Stage-gate progression of R&D outputs from initial concept through industrial licensing and commercial deployment."
        />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          {stages.map((st) => {
            const items = state.researchProjects.filter((r) => r.commercialisationStatus === st);
            return (
              <SectionCard key={st} title={`${st} (${items.length})`} className="min-h-[260px]">
                <div className="space-y-2.5 text-xs">
                  {items.map((it) => (
                    <div key={it.id} className="rounded border border-[#DCE4EC] bg-[#F4F6F9] p-2.5 dark:border-[#21344D] dark:bg-[#16253B]/50">
                      <div className="font-semibold text-[#102A43] line-clamp-2 dark:text-[#E8EEF5]">{it.title}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                        <span className="font-mono">TRL {it.trl}</span>
                        <span className="font-mono">{it.hsCode}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </SectionCard>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === 'trl') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Research & Technology · Maturity Assessment"
          title="Technology Readiness Assessment (TRL 1–9)"
          description="Distribution of R&D initiatives across NASA/RMRDC Technology Readiness Levels identifying gaps between lab proof and commercial scale."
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
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Research & Technology · National R&D Registry"
        title="Research Directory"
        description="30 fictional research outputs linking Nigerian institutions, pilot plants, and local substitutes directly to imported HS codes."
        actions={<PrimaryButton icon={Plus} onClick={() => setShowAdd(true)}>Add Research Record</PrimaryButton>}
      />
      <DataTable
        data={state.researchProjects}
        columns={rndColumns}
        searchPlaceholder="Search title, institution, HS code…"
        onExportExcel={() => exportRowsToExcel(state.researchProjects as unknown as Record<string, unknown>[], 'IRMS_Research_Directory.xlsx')}
      />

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
              findings: 'Preliminary laboratory evaluation logged in demonstration workspace.',
              budgetNGN: form.budgetNGN,
              labValidationStatus: form.trl >= 5 ? 'Validated' : 'In Progress',
              trl: form.trl,
              pilotPlantAvailable: form.trl >= 6,
              industrialPartner: state.manufacturers[0]?.name ?? 'TBD',
              ipStatus: 'Pending Patent',
              commercialisationStatus: form.trl >= 9 ? 'Commercialised' : form.trl >= 7 ? 'Licensing' : form.trl >= 5 ? 'Pilot Stage' : 'Lab Prototype',
              documents: [],
              yearStarted: 2026,
            });
            setShowAdd(false);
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
                  {state.products.slice(0, 45).map((p) => <option key={p.id} value={p.id}>{p.hsCode} · {p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">TRL Level (1–9)</label>
                <input type="number" min={1} max={9} value={form.trl} onChange={(e) => setForm({ ...form, trl: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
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
