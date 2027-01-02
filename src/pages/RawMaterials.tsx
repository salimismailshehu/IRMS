import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  type Node,
  type NodeProps,
  Handle,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Plus } from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { VALUE_CHAINS, type NodeCapability, type ValueChainNodeData } from '../data/valueChains';
import { NIGERIA_STATES } from '../data/nigeriaStates';
import { formatCompactUSD, formatNGN, formatNumber } from '../services/calculations';
import { exportRowsToExcel } from '../services/exportService';
import type { RawMaterial, RawMaterialCategory, Supplier } from '../types/nisms';
import type { CompatibilityStatus, ProductMaterialRelationship } from '../types/compatibility';
import { getCompatibilityColor, getSubstitutionTypeLabel } from '../components/LocalAlternativesPanel';
import {
  DataTable,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SectionCard,
  StatusText,
} from '../components/ui/Primitives';
import { NigeriaMap } from '../components/NigeriaMap';

const CAPABILITY_STYLE: Record<NodeCapability, { bg: string; border: string; label: string; text: string }> = {
  existing: { bg: '#ECFDF5', border: '#006747', label: 'Existing Domestic', text: '#065F46' },
  partial: { bg: '#FFFBEB', border: '#F59E0B', label: 'Partial Domestic', text: '#92400E' },
  missing: { bg: '#FEF2F2', border: '#DC2626', label: 'Missing Capability', text: '#991B1B' },
  imported: { bg: '#EFF6FF', border: '#2563EB', label: 'Imported Input', text: '#1E40AF' },
  insufficient: { bg: '#E6EBF1', border: '#526A84', label: 'Insufficient Data', text: '#223A54' },
};

function ValueChainNode({ data, selected }: NodeProps<Node<ValueChainNodeData>>) {
  const st = CAPABILITY_STYLE[data.capability];
  return (
    <div
      style={{
        backgroundColor: st.bg,
        borderColor: selected ? '#102A43' : st.border,
        color: st.text,
      }}
      className="w-[205px] rounded-md border-2 px-3 py-2.5 shadow-surface"
    >
      <Handle type="target" position={Position.Left} className="!bg-[#102A43]" />
      <div className="text-[11px] font-semibold opacity-85">{data.stage}</div>
      <div className="mt-0.5 text-xs font-bold leading-snug text-[#102A43]">{data.label}</div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-medium">
        <span>{st.label}</span>
        {data.importExpenditureUSD > 0 && (
          <span className="font-mono font-semibold">{formatCompactUSD(data.importExpenditureUSD)}/yr</span>
        )}
      </div>
      <Handle type="source" position={Position.Right} className="!bg-[#102A43]" />
    </div>
  );
}

const nodeTypes = { vcNode: ValueChainNode };

export function ValueChainExplorerPage() {
  const { state } = useNISMS();
  const navigate = useNavigate();
  const [chainId, setChainId] = useState(VALUE_CHAINS[0].id);
  const chain = VALUE_CHAINS.find((c) => c.id === chainId) || VALUE_CHAINS[0];
  const [selectedNodeId, setSelectedNodeId] = useState<string>(chain.nodes[1]?.id ?? chain.nodes[0].id);

  const flowNodes = useMemo(
    () =>
      chain.nodes.map((n) => ({
        id: n.id,
        type: 'vcNode',
        position: n.position,
        data: n.data,
        selected: n.id === selectedNodeId,
      })),
    [chain, selectedNodeId],
  );

  const flowEdges = useMemo(
    () =>
      chain.edges.map((e) => ({
        ...e,
        style: { stroke: '#374F6B', strokeWidth: 1.6 },
        labelStyle: { fontSize: 11, fill: '#223A54', fontWeight: 600 },
      })),
    [chain],
  );

  const selectedNode = chain.nodes.find((n) => n.id === selectedNodeId)?.data || chain.nodes[0].data;

  return (
    <div className="space-y-5">
      <PageHeader
        meta="Local Raw Materials · Step-by-Step Diagram"
        title="Production Flow Map"
        description="Zoom in and click any step to see the raw materials, machines, gaps, and business opportunities from farm or mine to finished product."
        actions={
          <select
            value={chainId}
            onChange={(e) => {
              const next = VALUE_CHAINS.find((c) => c.id === e.target.value)!;
              setChainId(next.id);
              setSelectedNodeId(next.nodes[0].id);
            }}
            className="rounded-md border border-[#DCE4EC] bg-white px-3 py-2 text-xs font-semibold text-[#102A43] dark:border-[#2E4563] dark:bg-[#16253B] dark:text-[#E8EEF5]"
          >
            {VALUE_CHAINS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        }
      />

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#526A84] dark:text-[#8FA4BC]">
        {Object.entries(CAPABILITY_STYLE).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-xs border" style={{ backgroundColor: v.bg, borderColor: v.border }} />
            {v.label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="h-[460px] rounded-lg border border-[#DCE4EC] bg-white lg:col-span-8 dark:border-[#21344D] dark:bg-[#101C2E]">
          <ReactFlow
            nodes={flowNodes}
            edges={flowEdges}
            nodeTypes={nodeTypes}
            fitView
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
          >
            <Background gap={16} size={1} />
            <Controls />
            <MiniMap zoomable pannable />
          </ReactFlow>
        </div>

        <SectionCard
          className="lg:col-span-4"
          title={selectedNode.label}
          subtitle={`${selectedNode.stage} · ${CAPABILITY_STYLE[selectedNode.capability].label}`}
        >
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-[#DCE4EC] p-2 dark:border-[#21344D]">
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Import Spend</div>
                <div className="font-mono font-semibold">{formatCompactUSD(selectedNode.importExpenditureUSD)}</div>
              </div>
              <div className="rounded border border-[#DCE4EC] p-2 dark:border-[#21344D]">
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Supply Gap</div>
                <div className="font-mono font-semibold text-[#DC2626] dark:text-rose-400">{formatNumber(selectedNode.supplyGapTonnes)} MT</div>
              </div>
              <div className="rounded border border-[#DCE4EC] p-2 dark:border-[#21344D]">
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Local Capacity</div>
                <div className="font-mono font-semibold">{formatNumber(selectedNode.localCapacityTonnes)} MT</div>
              </div>
              <div className="rounded border border-[#DCE4EC] p-2 dark:border-[#21344D]">
                <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Investment Opp.</div>
                <div className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{formatCompactUSD(selectedNode.investmentOpportunityUSD)}</div>
              </div>
            </div>

            <div className="border-t border-[#DCE4EC] pt-2.5 dark:border-[#21344D]">
              <div className="font-semibold">Inputs → Outputs</div>
              <p className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">{selectedNode.inputs.join(', ')} → {selectedNode.outputs.join(', ')}</p>
            </div>
            <div>
              <div className="font-semibold">Conversion Efficiency & Cost</div>
              <p className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">{selectedNode.conversionEfficiency} · {selectedNode.productionCost}</p>
            </div>
            <div>
              <div className="font-semibold">Technology & Machinery</div>
              <p className="mt-0.5 text-[#526A84] dark:text-[#8FA4BC]">{selectedNode.technology} ({selectedNode.machinery.join(', ')})</p>
            </div>
            <div>
              <div className="font-semibold">Key Bottlenecks</div>
              <ul className="mt-0.5 list-disc pl-4 text-[#526A84] dark:text-[#8FA4BC]">
                {selectedNode.bottlenecks.map((b) => <li key={b}>{b}</li>)}
              </ul>
            </div>
            {selectedNode.linkedHsCode && (() => {
              const matchedProd = state.products.find(
                (p) => p.hsCode === selectedNode.linkedHsCode || p.hsCode.startsWith(selectedNode.linkedHsCode!.slice(0, 6)),
              );
              return (
                <SecondaryButton
                  onClick={() =>
                    navigate(matchedProd ? `/products/${matchedProd.id}` : '/trade/records')
                  }
                >
                  Inspect HS {selectedNode.linkedHsCode}
                </SecondaryButton>
              );
            })()}
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

export function RawMaterialsPage({
  view = 'directory',
}: {
  view?: 'directory' | 'map' | 'alternatives' | 'suppliers';
}) {
  const { state, addRawMaterial } = useNISMS();
  const navigate = useNavigate();
  const [catFilter, setCatFilter] = useState('ALL');
  const [compatFilter, setCompatFilter] = useState<CompatibilityStatus | 'ALL'>('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    name: '',
    scientificName: '',
    category: 'Non-Metallic Minerals' as RawMaterialCategory,
    stateCode: 'KG',
    lga: '',
    annualProduction: 50000,
    unit: 'Tonnes',
    qualityGrade: 'Industrial Grade',
  });

  const rmColumns = useMemo<ColumnDef<RawMaterial, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Raw Material', cell: ({ row }) => <span className="font-semibold">{row.original.name}</span> },
      { accessorKey: 'category', header: 'Category' },
      { accessorKey: 'stateName', header: 'State' },
      { accessorKey: 'lga', header: 'LGA' },
      {
        accessorKey: 'estimatedReserves',
        header: 'Est. Reserves',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.estimatedReserves)}</span>,
      },
      {
        accessorKey: 'commerciallyAvailableQty',
        header: 'Available Qty',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.commerciallyAvailableQty)} {row.original.unit}</span>,
      },
      { accessorKey: 'qualityGrade', header: 'Grade' },
      {
        accessorKey: 'localMarketPriceNGN',
        header: 'Local Price',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNGN(row.original.localMarketPriceNGN, 0)}</span>,
      },
      {
        accessorKey: 'alternativeVerification',
        header: 'Technical Status',
        cell: ({ row }) => <StatusText status={row.original.alternativeVerification} />,
      },
    ],
    [],
  );

  const supColumns = useMemo<ColumnDef<Supplier, unknown>[]>(
    () => [
      { accessorKey: 'name', header: 'Supplier Name', cell: ({ row }) => <span className="font-semibold">{row.original.name}</span> },
      { accessorKey: 'stateName', header: 'State' },
      { accessorKey: 'lga', header: 'LGA' },
      {
        accessorKey: 'annualCapacityTonnes',
        header: 'Annual Cap. (MT)',
        meta: { align: 'right' },
        cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.annualCapacityTonnes)}</span>,
      },
      { accessorKey: 'contactEmail', header: 'Email' },
      {
        accessorKey: 'verified',
        header: 'Verification',
        cell: ({ row }) => <StatusText status={row.original.verified ? 'Verified' : 'Pending Review'} />,
      },
    ],
    [],
  );

  if (view === 'map') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Local Raw Materials · Nigeria Map"
          title="Map of Local Resources"
          description="Click any of Nigeria’s 36 states or the FCT to see what farm, mineral, forest, and recyclable materials are found there."
        />
        <SectionCard>
          <NigeriaMap heightClass="h-[500px]" />
        </SectionCard>
      </div>
    );
  }

  if (view === 'alternatives') {
    const filteredRels = state.relationships.filter(
      (r) => compatFilter === 'ALL' || r.compatibilityStatus === compatFilter,
    );

    const relColumns: ColumnDef<ProductMaterialRelationship, unknown>[] = [
      {
        accessorKey: 'proposedLocalProduct',
        header: 'Proposed Local Alternative',
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-[#102A43] dark:text-[#E8EEF5]">
              {row.original.proposedLocalProduct}
            </div>
            <div className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
              Feedstock: {row.original.rawMaterialName}
            </div>
          </div>
        ),
      },
      {
        accessorKey: 'productName',
        header: 'Target Import Product',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.productId}?tab=Local+Alternatives`)}
            className="text-left text-[#006747] hover:underline dark:text-[#70BF9C]"
          >
            <div className="font-medium">{row.original.productName}</div>
            <div className="font-mono text-[11px]">HS {row.original.hsCode}</div>
          </button>
        ),
      },
      {
        accessorKey: 'substitutionType',
        header: 'Relationship Type',
        cell: ({ row }) => (
          <span className="text-[11px] text-[#374F6B] dark:text-[#B9C8D9]">
            {getSubstitutionTypeLabel(row.original.substitutionType)}
          </span>
        ),
      },
      {
        accessorKey: 'compatibilityStatus',
        header: 'Compatibility',
        cell: ({ row }) => (
          <span className={`text-[11px] font-semibold ${getCompatibilityColor(row.original.compatibilityStatus)}`}>
            {row.original.compatibilityStatus}
          </span>
        ),
      },
      {
        accessorKey: 'attributableValueSharePct',
        header: 'Attr. Share',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.attributableValueSharePct}%</span>
        ),
      },
      {
        accessorKey: 'workflowStatus',
        header: 'Workflow Stage',
        cell: ({ row }) => <StatusText status={row.original.workflowStatus} />,
      },
    ];

    return (
      <div className="space-y-6">
        <PageHeader
          meta="Local Raw Materials · Match Check"
          title="Local Substitute Options"
          description={`All ${state.relationships.length} links between imported products and Nigerian raw materials, checked for real-world fit before any score is shown.`}
          actions={
            <PrimaryButton onClick={() => navigate('/substitution/review')}>
              Open Technical Review
            </PrimaryButton>
          }
        />
        <DataTable
          data={filteredRels}
          columns={relColumns}
          searchPlaceholder="Search raw material, local alternative, product, or HS code…"
          toolbarExtra={
            <select
              value={compatFilter}
              onChange={(e) => setCompatFilter(e.target.value as CompatibilityStatus | 'ALL')}
              className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
            >
              <option value="ALL">All Compatibility Statuses</option>
              {(
                [
                  'Verified Compatible',
                  'Conditionally Compatible',
                  'Indirect Relationship',
                  'Research Required',
                  'Insufficient Evidence',
                  'Incompatible',
                ] as const
              ).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          }
          onExportExcel={() =>
            exportRowsToExcel(
              filteredRels.map((r) => ({
                HS_Code: r.hsCode,
                Product: r.productName,
                Local_Alternative: r.proposedLocalProduct,
                Feedstock: r.rawMaterialName,
                Type: getSubstitutionTypeLabel(r.substitutionType),
                Compatibility: r.compatibilityStatus,
                Attributable_Share_Pct: r.attributableValueSharePct,
                Workflow_Status: r.workflowStatus,
              })),
              'IRMS_Local_Alternatives_v2.xlsx',
            )
          }
        />
      </div>
    );
  }

  if (view === 'suppliers') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Local Raw Materials · Local Vendors"
          title="Raw Material Suppliers"
          description="Nigerian suppliers, cooperatives, and processors providing local raw materials."
        />
        <DataTable
          data={state.suppliers}
          columns={supColumns}
          searchPlaceholder="Search supplier or state…"
          onExportExcel={() => exportRowsToExcel(state.suppliers as unknown as Record<string, unknown>[], 'IRMS_Suppliers.xlsx')}
        />
      </div>
    );
  }

  const filtered = state.rawMaterials.filter((r) => catFilter === 'ALL' || r.category === catFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Local Raw Materials · Resource List"
        title="All Raw Materials"
        description={`${state.rawMaterials.length} Nigerian raw materials across farming, minerals, forestry, petrochemicals, and recycling.`}
        actions={<PrimaryButton icon={Plus} onClick={() => setShowAdd(true)}>Add Raw Material</PrimaryButton>}
      />

      <DataTable
        data={filtered}
        columns={rmColumns}
        searchPlaceholder="Search raw material, state, grade…"
        toolbarExtra={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
          >
            <option value="ALL">All Categories</option>
            {(['Agricultural', 'Metallic Minerals', 'Non-Metallic Minerals', 'Forest Resources', 'Petrochemical Resources', 'Industrial Waste', 'Recyclable Materials'] as const).map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        }
        onExportExcel={() => exportRowsToExcel(filtered.map((r) => ({ Name: r.name, Category: r.category, State: r.stateName, Reserves: r.estimatedReserves, Available: r.commerciallyAvailableQty, Grade: r.qualityGrade })), 'IRMS_Raw_Materials.xlsx')}
      />

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Local Raw Material">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const st = NIGERIA_STATES.find((s) => s.code === form.stateCode) || NIGERIA_STATES[0];
            addRawMaterial({
              name: form.name,
              scientificName: form.scientificName || 'Pending assay classification',
              category: form.category,
              description: `User-added demonstration raw material located in ${st.name} State.`,
              stateCode: st.code,
              stateName: st.name,
              lga: form.lga || `${st.capital} LGA`,
              latitude: st.lat,
              longitude: st.lng,
              estimatedReserves: form.annualProduction * 12,
              annualProduction: form.annualProduction,
              commerciallyAvailableQty: Math.round(form.annualProduction * 0.6),
              unit: form.unit,
              qualityGrade: form.qualityGrade,
              physicalProperties: 'Pending lab sheet',
              chemicalProperties: 'Pending assay certificate',
              seasonality: 'Year-round',
              processingRequirements: 'Screening and grading',
              localMarketPriceNGN: 120000,
              industrialApplications: ['Import substitution feedstock'],
              supplierIds: [],
              linkedProductIds: [],
              alternativeVerification: 'Technically Unverified',
              dataSource: 'Manual Demo Entry',
              verificationDate: new Date().toISOString().slice(0, 10),
              verificationStatus: 'Unverified',
            });
            setShowAdd(false);
            setForm({ name: '', scientificName: '', category: 'Non-Metallic Minerals', stateCode: 'KG', lga: '', annualProduction: 50000, unit: 'Tonnes', qualityGrade: 'Industrial Grade' });
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold">Material Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Scientific / Chemical Name</label>
              <input value={form.scientificName} onChange={(e) => setForm({ ...form, scientificName: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as RawMaterialCategory })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                {(['Agricultural', 'Metallic Minerals', 'Non-Metallic Minerals', 'Forest Resources', 'Petrochemical Resources', 'Industrial Waste', 'Recyclable Materials'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Primary State</label>
              <select value={form.stateCode} onChange={(e) => setForm({ ...form, stateCode: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                {NIGERIA_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">LGA</label>
              <input value={form.lga} onChange={(e) => setForm({ ...form, lga: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Annual Production ({form.unit})</label>
              <input type="number" value={form.annualProduction} onChange={(e) => setForm({ ...form, annualProduction: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowAdd(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Save Raw Material</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
