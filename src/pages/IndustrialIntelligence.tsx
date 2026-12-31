import React, { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import { NIGERIA_STATES } from '../data/nigeriaStates';
import {
  computeManufacturerMetrics,
  formatCompactNGN,
  formatCompactQty,
  formatNumber,
  formatPct,
} from '../services/calculations';
import { exportRowsToExcel } from '../services/exportService';
import type { Manufacturer } from '../types/nisms';
import {
  DataTable,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatCard,
} from '../components/ui/Primitives';

export function IndustrialIntelligencePage({
  view = 'manufacturers',
}: {
  view?: 'manufacturers' | 'capacity' | 'domestic' | 'utilisation' | 'gaps';
}) {
  const { state, sectors, addManufacturer } = useNISMS();
  const [selectedMfr, setSelectedMfr] = useState<Manufacturer | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [sectorFilter, setSectorFilter] = useState('ALL');
  const [form, setForm] = useState({
    name: '',
    stateCode: 'OG',
    sectorId: sectors[0].id,
    installedCapacityTonnes: 25000,
    actualProductionTonnes: 16500,
    employment: 240,
  });

  const enriched = useMemo(
    () =>
      state.manufacturers
        .filter((m) => sectorFilter === 'ALL' || m.sectorId === sectorFilter)
        .map((m) => ({
          ...m,
          ...computeManufacturerMetrics(m),
          sectorName: sectors.find((s) => s.id === m.sectorId)?.code ?? '',
        })),
    [state.manufacturers, sectors, sectorFilter],
  );

  const totals = useMemo(() => {
    const installed = enriched.reduce((a, m) => a + m.installedCapacityTonnes, 0);
    const actual = enriched.reduce((a, m) => a + m.actualProductionTonnes, 0);
    const localCost = enriched.reduce((a, m) => a + m.localMaterialCostNGN, 0);
    const impCost = enriched.reduce((a, m) => a + m.importedMaterialCostNGN, 0);
    const jobs = enriched.reduce((a, m) => a + m.employment, 0);
    return {
      installed,
      actual,
      unused: Math.max(0, installed - actual),
      utilPct: installed ? (actual / installed) * 100 : 0,
      localSharePct: localCost + impCost ? (localCost / (localCost + impCost)) * 100 : 0,
      jobs,
    };
  }, [enriched]);

  const bySector = useMemo(() => {
    return sectors.map((s) => {
      const list = state.manufacturers.filter((m) => m.sectorId === s.id);
      const inst = list.reduce((a, m) => a + m.installedCapacityTonnes, 0);
      const act = list.reduce((a, m) => a + m.actualProductionTonnes, 0);
      const lCost = list.reduce((a, m) => a + m.localMaterialCostNGN, 0);
      const iCost = list.reduce((a, m) => a + m.importedMaterialCostNGN, 0);
      const prods = state.products.filter((p) => p.sectorId === s.id);
      const demandMT = Math.round(prods.reduce((a, p) => a + p.domesticDemandKG, 0) / 1000);
      const supplyMT = Math.round(prods.reduce((a, p) => a + p.domesticSupplyKG, 0) / 1000);
      return {
        code: s.code,
        name: s.name,
        installedMT: inst,
        actualMT: act,
        unusedMT: Math.max(0, inst - act),
        utilPct: inst ? Number(((act / inst) * 100).toFixed(1)) : 0,
        localPct: lCost + iCost ? Number(((lCost / (lCost + iCost)) * 100).toFixed(1)) : 0,
        impPct: lCost + iCost ? Number(((iCost / (lCost + iCost)) * 100).toFixed(1)) : 0,
        demandMT,
        supplyMT,
        gapMT: Math.max(0, demandMT - supplyMT),
      };
    });
  }, [sectors, state.manufacturers, state.products]);

  type RowType = (typeof enriched)[number];
  const columns = useMemo<ColumnDef<RowType, unknown>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Company Name',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => setSelectedMfr(row.original)}
            className="font-semibold text-[#006747] hover:underline text-left dark:text-[#70BF9C]"
          >
            {row.original.name}
          </button>
        ),
      },
      { accessorKey: 'registrationRef', header: 'RC No.', cell: ({ row }) => <span className="font-mono">{row.original.registrationRef}</span> },
      { accessorKey: 'stateName', header: 'State' },
      { accessorKey: 'sectorName', header: 'Sector' },
      {
        accessorKey: 'installedCapacityTonnes',
        header: 'Installed (MT)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.installedCapacityTonnes)}</span>,
      },
      {
        accessorKey: 'actualProductionTonnes',
        header: 'Actual (MT)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.actualProductionTonnes)}</span>,
      },
      {
        accessorKey: 'capacityUtilisationPct',
        header: 'Util. Rate',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span
            className={`font-mono font-semibold ${
              row.original.capacityUtilisationPct < 50
                ? 'text-[#DC2626] dark:text-rose-400'
                : 'text-[#006747] dark:text-[#70BF9C]'
            }`}
          >
            {formatPct(row.original.capacityUtilisationPct)}
          </span>
        ),
      },
      {
        accessorKey: 'localMaterialUtilPct',
        header: 'Local Input %',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatPct(row.original.localMaterialUtilPct)}</span>,
      },
      {
        accessorKey: 'employment',
        header: 'Jobs',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.employment)}</span>,
      },
    ],
    [],
  );

  if (view === 'capacity') {
    const underutilised = [...enriched].sort((a, b) => a.capacityUtilisationPct - b.capacityUtilisationPct).slice(0, 12);
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Industrial Intelligence · Capacity Analytics"
          title="Production Capacity"
          description="Installed versus actual production and ranking of underutilised plants for rapid brownfield expansion."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <StatCard label="Installed Capacity" value={`${formatNumber(totals.installed)} MT`} />
          <StatCard label="Actual Output" value={`${formatNumber(totals.actual)} MT`} />
          <StatCard label="Unused Capacity" value={`${formatNumber(totals.unused)} MT`} subtext="Expansion headroom" />
          <StatCard label="Mean Utilisation" value={formatPct(totals.utilPct)} />
        </div>
        <SectionCard title="Installed vs Actual Capacity by Sector (MT)">
          <div className="h-[310px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySector}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="installedMT" name="Installed (MT)" fill="#102A43" radius={[3, 3, 0, 0]} />
                <Bar dataKey="actualMT" name="Actual Output (MT)" fill="#006747" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <SectionCard title="Lowest Utilisation Manufacturers (Quick-Win Expansion Targets)" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Manufacturer</th>
                  <th className="px-4 py-2.5 font-semibold">State</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Installed</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Unused Capacity</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Util. Rate</th>
                  <th className="px-4 py-2.5 font-semibold">Expansion Requirement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {underutilised.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 font-semibold">{m.name}</td>
                    <td className="px-4 py-2.5">{m.stateName}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(m.installedCapacityTonnes)}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(m.unusedCapacityTonnes)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[#DC2626] font-semibold">{formatPct(m.capacityUtilisationPct)}</td>
                    <td className="px-4 py-2.5 text-[#526A84] dark:text-[#8FA4BC]">{m.expansionRequirements}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'domestic') {
    const prodHist = [2020, 2021, 2022, 2023, 2024, 2025, 2026].map((yr) => ({
      year: String(yr),
      outputMT: state.manufacturers.reduce(
        (a, m) => a + (m.historicalProduction.find((h) => h.year === yr)?.productionTonnes ?? 0),
        0,
      ),
      capMT: state.manufacturers.reduce(
        (a, m) => a + (m.historicalProduction.find((h) => h.year === yr)?.capacityTonnes ?? 0),
        0,
      ),
    }));
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Industrial Intelligence · Output History"
          title="Domestic Production"
          description="Historical aggregate domestic manufacturing output and capacity trends from 2020 to 2026."
        />
        <SectionCard title="Domestic Manufacturing Output vs Installed Capacity (MT)">
          <div className="h-[340px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={prodHist}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="capMT" name="Installed Capacity (MT)" stroke="#102A43" strokeWidth={2} />
                <Line type="monotone" dataKey="outputMT" name="Actual Production (MT)" stroke="#006747" strokeWidth={2.4} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'utilisation') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Industrial Intelligence · Local Content"
          title="Raw Material Utilisation"
          description="Comparison of domestic versus imported raw material expenditure share across industrial sectors."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Local Raw Material Share" value={formatPct(totals.localSharePct)} subtext="Weighted by cost" />
          <StatCard label="Imported Material Share" value={formatPct(100 - totals.localSharePct)} />
          <StatCard label="Total Manufacturing Jobs" value={formatNumber(totals.jobs)} />
        </div>
        <SectionCard title="Local vs Imported Raw Material Cost Share (%) by Sector">
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySector}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="localPct" stackId="a" name="Local Material %" fill="#006747" />
                <Bar dataKey="impPct" stackId="a" name="Imported Material %" fill="#D4A017" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'gaps') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Industrial Intelligence · Supply-Demand Balance"
          title="Industrial Supply Gaps"
          description="Domestic Demand minus Domestic Supply across industrial sectors identifying capacity deficits."
        />
        <SectionCard title="Sectoral Demand, Domestic Supply & Deficit (MT)">
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySector}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="supplyMT" name="Domestic Supply (MT)" fill="#006747" />
                <Bar dataKey="gapMT" name="Supply Gap (MT)" fill="#DC2626" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
        <SectionCard title="Top Product-Level Supply Deficits" noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">HS Code</th>
                  <th className="px-4 py-2.5 font-semibold">Product</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Est. Demand</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Local Supply</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Supply Gap</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {state.products
                  .map((p) => ({ p, gap: Math.max(0, p.domesticDemandKG - p.domesticSupplyKG) }))
                  .sort((a, b) => b.gap - a.gap)
                  .slice(0, 15)
                  .map(({ p, gap }) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2 font-mono">{p.hsCode}</td>
                      <td className="px-4 py-2 font-medium">{p.name}</td>
                      <td className="px-4 py-2 text-right font-mono">{formatCompactQty(p.domesticDemandKG)}</td>
                      <td className="px-4 py-2 text-right font-mono">{formatCompactQty(p.domesticSupplyKG)}</td>
                      <td className="px-4 py-2 text-right font-mono font-semibold text-[#DC2626] dark:text-rose-400">{formatCompactQty(gap)}</td>
                    </tr>
                  ))}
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
        meta="Industrial Intelligence · Fictional Demonstration Registry"
        title="Manufacturer Directory"
        description="60 profiled Nigerian manufacturers tracking installed capacity, actual output, local vs imported raw materials, and operational challenges."
        actions={<PrimaryButton icon={Plus} onClick={() => setShowAdd(true)}>Register Manufacturer</PrimaryButton>}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered Plants" value={formatNumber(enriched.length)} />
        <StatCard label="Mean Capacity Utilisation" value={formatPct(totals.utilPct)} />
        <StatCard label="Local Material Share" value={formatPct(totals.localSharePct)} />
        <StatCard label="Direct Employment" value={formatNumber(totals.jobs)} />
      </div>

      <DataTable
        data={enriched}
        columns={columns}
        searchPlaceholder="Search company, state, RC number…"
        toolbarExtra={
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
          >
            <option value="ALL">All Sectors</option>
            {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        }
        onExportExcel={() => exportRowsToExcel(enriched.map((m) => ({ Name: m.name, RC: m.registrationRef, State: m.stateName, Installed_MT: m.installedCapacityTonnes, Actual_MT: m.actualProductionTonnes, Util_Pct: m.capacityUtilisationPct, Local_Mat_Pct: m.localMaterialUtilPct })), 'IRMS_Manufacturers.xlsx')}
      />

      {/* Detail Modal */}
      <Modal
        open={!!selectedMfr}
        onClose={() => setSelectedMfr(null)}
        title={selectedMfr?.name ?? ''}
        subtitle={`${selectedMfr?.registrationRef} · ${selectedMfr?.factoryLocation}, ${selectedMfr?.stateName}`}
        maxWidth="max-w-3xl"
      >
        {selectedMfr && (() => {
          const met = computeManufacturerMetrics(selectedMfr);
          return (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatCard label="Utilisation Rate" value={formatPct(met.capacityUtilisationPct)} />
                <StatCard label="Unused Capacity" value={`${formatNumber(met.unusedCapacityTonnes)} MT`} />
                <StatCard label="Local Material %" value={formatPct(met.localMaterialUtilPct)} />
                <StatCard label="Employment" value={formatNumber(selectedMfr.employment)} />
              </div>
              <div className="h-[220px] rounded border border-[#DCE4EC] p-2 dark:border-[#21344D]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={selectedMfr.historicalProduction}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                    <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="capacityTonnes" name="Capacity (MT)" stroke="#102A43" strokeWidth={2} />
                    <Line type="monotone" dataKey="productionTonnes" name="Production (MT)" stroke="#006747" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="font-semibold">Raw Material Cost Breakdown</div>
                  <p className="mt-1 text-[#526A84] dark:text-[#8FA4BC]">
                    Local: {formatCompactNGN(selectedMfr.localMaterialCostNGN)} · Imported: {formatCompactNGN(selectedMfr.importedMaterialCostNGN)}
                  </p>
                </div>
                <div>
                  <div className="font-semibold">Operational Challenges</div>
                  <ul className="mt-1 list-disc pl-4 text-[#526A84] dark:text-[#8FA4BC]">
                    {selectedMfr.operationalChallenges.map((c) => <li key={c}>{c}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Add Modal */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Register Fictional Manufacturer">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const st = NIGERIA_STATES.find((s) => s.code === form.stateCode) || NIGERIA_STATES[0];
            const sec = sectors.find((s) => s.id === form.sectorId) || sectors[0];
            addManufacturer({
              name: form.name,
              registrationRef: `RC-${Math.floor(700000 + Math.random() * 200000)}`,
              stateCode: st.code,
              stateName: st.name,
              lga: `${st.capital} Industrial Zone`,
              factoryLocation: `${st.capital} Industrial Layout`,
              sectorId: sec.id,
              subsectorId: sec.subsectors[0].id,
              productsManufactured: [sec.name],
              linkedProductIds: [],
              installedCapacityTonnes: form.installedCapacityTonnes,
              actualProductionTonnes: form.actualProductionTonnes,
              importedMaterialConsumptionTonnes: Math.round(form.actualProductionTonnes * 0.45),
              localMaterialConsumptionTonnes: Math.round(form.actualProductionTonnes * 0.55),
              localMaterialCostNGN: form.actualProductionTonnes * 240000,
              importedMaterialCostNGN: form.actualProductionTonnes * 310000,
              machinery: ['Primary processing line'],
              employment: form.employment,
              productionCostNGN: form.actualProductionTonnes * 720000,
              expansionRequirements: 'Working capital and captive power',
              operationalChallenges: ['Power reliability'],
              reportingPeriod: 'FY 2026',
              historicalProduction: [2024, 2025, 2026].map((y, idx) => ({
                year: y,
                capacityTonnes: form.installedCapacityTonnes,
                productionTonnes: Math.round(form.actualProductionTonnes * (0.85 + idx * 0.075)),
              })),
              dataProvenance: 'Demonstration Estimate',
            });
            setShowAdd(false);
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold">Company Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">State</label>
              <select value={form.stateCode} onChange={(e) => setForm({ ...form, stateCode: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                {NIGERIA_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Sector</label>
              <select value={form.sectorId} onChange={(e) => setForm({ ...form, sectorId: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Installed Capacity (MT)</label>
              <input type="number" value={form.installedCapacityTonnes} onChange={(e) => setForm({ ...form, installedCapacityTonnes: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Actual Production (MT)</label>
              <input type="number" value={form.actualProductionTonnes} onChange={(e) => setForm({ ...form, actualProductionTonnes: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowAdd(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Register Plant</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
