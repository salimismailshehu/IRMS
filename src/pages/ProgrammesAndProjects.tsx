import React, { useMemo, useState } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Plus } from 'lucide-react';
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
import { formatCompactNGN, formatCompactUSD, formatNumber, formatPct } from '../services/calculations';
import { exportRowsToExcel } from '../services/exportService';
import type { InterventionProject, ProgrammeMilestone, SubstitutionProgramme } from '../types/nisms';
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

export function ProgrammesPage({
  view = 'list',
}: {
  view?: 'list' | 'baselines' | 'targets' | 'manufacturers' | 'approvals';
}) {
  const { state, sectors, updateProgramme } = useNISMS();
  const [editTargetPrg, setEditTargetPrg] = useState<SubstitutionProgramme | null>(null);
  const [targetVal, setTargetVal] = useState(50);

  const columns = useMemo<ColumnDef<SubstitutionProgramme, unknown>[]>(
    () => [
      { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{row.original.code}</span> },
      { accessorKey: 'name', header: 'Programme Name', cell: ({ row }) => <span className="font-medium max-w-[240px] block truncate" title={row.original.name}>{row.original.name}</span> },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
      { accessorKey: 'approvalStatus', header: 'Approval', cell: ({ row }) => <StatusText status={row.original.approvalStatus} /> },
      { accessorKey: 'baselineSubstitutionPct', header: 'Baseline', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{row.original.baselineSubstitutionPct}%</span> },
      { accessorKey: 'targetSubstitutionPct', header: 'Target', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{row.original.targetSubstitutionPct}%</span> },
      { accessorKey: 'actualSubstitutionPct', header: 'Actual', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono font-semibold">{row.original.actualSubstitutionPct}%</span> },
      { accessorKey: 'verifiedFxSavingsUSD', header: 'Verified FX', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{formatCompactUSD(row.original.verifiedFxSavingsUSD)}</span> },
      {
        id: 'actions',
        header: 'Manage',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() => {
              setEditTargetPrg(row.original);
              setTargetVal(row.original.targetSubstitutionPct);
            }}
            className="text-xs font-semibold text-[#006747] hover:underline whitespace-nowrap dark:text-[#70BF9C]"
          >
            Edit Target
          </button>
        ),
      },
    ],
    [],
  );

  if (view === 'approvals') {
    const pending = state.programmes.filter((p) => p.approvalStatus !== 'Approved');
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Programme Management · Governance Workflow"
          title="Programme Approvals"
          description="Executive review and sign-off queue for proposed substitution programmes."
        />
        <SectionCard noPadding>
          {pending.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#526A84] dark:text-[#8FA4BC]">All substitution programmes have been approved.</div>
          ) : (
            <div className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
              {pending.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs">
                  <div>
                    <div className="font-semibold">{p.code} · {p.name}</div>
                    <div className="text-[#526A84] dark:text-[#8FA4BC]">Manager: {p.manager} · Target: {p.targetSubstitutionPct}% · Est. FX Savings: {formatCompactUSD(p.estimatedFxSavingsUSD)}</div>
                  </div>
                  <div className="flex gap-2">
                    <SecondaryButton onClick={() => updateProgramme(p.id, { approvalStatus: 'Revision Required' })}>Request Revision</SecondaryButton>
                    <PrimaryButton icon={CheckCircle2} onClick={() => updateProgramme(p.id, { approvalStatus: 'Approved', status: 'Ongoing' })}>Approve & Activate</PrimaryButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  if (view === 'manufacturers') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Programme Management · Industrial Partners"
          title="Participating Manufacturers"
          description="Manufacturers enrolled across Nigeria's active import substitution programmes."
        />
        <SectionCard noPadding>
          <div className="table-scroll">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Programme</th>
                  <th className="px-4 py-2.5 font-semibold">Sector</th>
                  <th className="px-4 py-2.5 font-semibold">Enrolled Firms</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
                {state.programmes.map((prg) => (
                  <tr key={prg.id}>
                    <td className="px-4 py-2.5 font-medium">{prg.code} · {prg.name}</td>
                    <td className="px-4 py-2.5">{sectors.find((s) => s.id === prg.sectorId)?.code}</td>
                    <td className="px-4 py-2.5 text-[#526A84] dark:text-[#8FA4BC]">
                      {prg.participatingManufacturerIds
                        .map((id) => state.manufacturers.find((m) => m.id === id)?.name)
                        .filter(Boolean)
                        .join(', ') || 'Pending onboarding'}
                    </td>
                    <td className="px-4 py-2.5 text-right"><StatusText status={prg.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    );
  }

  const titleMap = {
    list: 'Substitution Programmes',
    baselines: 'Baseline Management',
    targets: 'Target Setting',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Programme Management · Execution Portfolio"
        title={titleMap[view]}
        description="Manage programme baselines, 2030 substitution targets, participating manufacturers, and expenditure performance."
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Programmes" value={String(state.programmes.length)} />
        <StatCard label="Total Budget (NGN)" value={formatCompactNGN(state.programmes.reduce((a, p) => a + p.budgetNGN, 0))} />
        <StatCard label="Estimated FX Savings" value={formatCompactUSD(state.programmes.reduce((a, p) => a + p.estimatedFxSavingsUSD, 0))} />
        <StatCard label="Verified FX Savings" value={formatCompactUSD(state.programmes.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0))} />
      </div>
      {(view === 'baselines' || view === 'targets') && (
        <SectionCard
          title={view === 'baselines' ? 'Baseline vs Current Actual Substitution (%)' : '2030 Target vs Current Actual Substitution (%)'}
          subtitle="Click 'Edit Target' in the table below to update any programme target"
        >
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={state.programmes.map((p) => ({
                  code: p.code.replace(/^IRMS-PRG-/, ''),
                  baseline: p.baselineSubstitutionPct,
                  target: p.targetSubstitutionPct,
                  actual: p.actualSubstitutionPct,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                <Tooltip />
                <Legend />
                {view === 'baselines' && <Bar dataKey="baseline" name="Baseline %" fill="#526A84" radius={[2, 2, 0, 0]} />}
                {view === 'targets' && <Bar dataKey="target" name="Target %" fill="#D4A017" radius={[2, 2, 0, 0]} />}
                <Bar dataKey="actual" name="Actual %" fill="#006747" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      )}
      <DataTable
        data={state.programmes}
        columns={columns}
        searchPlaceholder="Search programme code or name…"
        onExportExcel={() => exportRowsToExcel(state.programmes as unknown as Record<string, unknown>[], 'IRMS_Programmes.xlsx')}
      />
      <Modal open={!!editTargetPrg} onClose={() => setEditTargetPrg(null)} title={`Edit Target: ${editTargetPrg?.code ?? ''}`}>
        {editTargetPrg && (
          <div className="space-y-4 text-xs">
            <p className="font-medium">{editTargetPrg.name}</p>
            <div>
              <label className="mb-1 block font-semibold">Target Substitution Rate (%) — Current baseline: {editTargetPrg.baselineSubstitutionPct}%</label>
              <input
                type="number"
                min={editTargetPrg.baselineSubstitutionPct}
                max={100}
                value={targetVal}
                onChange={(e) => setTargetVal(Number(e.target.value))}
                className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setEditTargetPrg(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                onClick={() => {
                  updateProgramme(editTargetPrg.id, { targetSubstitutionPct: targetVal });
                  setEditTargetPrg(null);
                }}
              >
                Update Target
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function ProjectsPage({
  view = 'portfolio',
}: {
  view?: 'portfolio' | 'tasks' | 'timeline' | 'milestones' | 'budget' | 'risks';
}) {
  const { state, sectors, addProject, updateProjectTaskStatus, updateMilestone } = useNISMS();
  const [showAdd, setShowAdd] = useState(false);
  const [msStatusFilter, setMsStatusFilter] = useState<string>('ALL');
  const [form, setForm] = useState({
    title: '',
    programmeId: state.programmes[0]?.id ?? 'prg-01',
    stateCode: 'OG',
    budgetNGN: 450000000,
    owner: 'Dr. Amina Bello',
  });

  const prjColumns = useMemo<ColumnDef<InterventionProject, unknown>[]>(
    () => [
      { accessorKey: 'code', header: 'Code', cell: ({ row }) => <span className="font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{row.original.code}</span> },
      { accessorKey: 'title', header: 'Project Title', cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
      { accessorKey: 'stateCode', header: 'State' },
      { accessorKey: 'owner', header: 'Lead Officer' },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
      { accessorKey: 'progressPct', header: 'Progress', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{row.original.progressPct}%</span> },
      { accessorKey: 'budgetNGN', header: 'Budget', meta: { align: 'right' }, cell: ({ row }) => <span className="font-mono">{formatCompactNGN(row.original.budgetNGN)}</span> },
      { accessorKey: 'riskLevel', header: 'Risk', cell: ({ row }) => <StatusText status={`${row.original.riskLevel} Risk`} /> },
    ],
    [],
  );

  const msColumns = useMemo<ColumnDef<ProgrammeMilestone, unknown>[]>(
    () => [
      { accessorKey: 'title', header: 'Milestone Deliverable', cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
      { accessorKey: 'programmeId', header: 'Programme' },
      { accessorKey: 'owner', header: 'Owner' },
      { accessorKey: 'dueDate', header: 'Due Date', cell: ({ row }) => <span className="font-mono">{row.original.dueDate}</span> },
      { accessorKey: 'status', header: 'Status', cell: ({ row }) => <StatusText status={row.original.status} /> },
      {
        id: 'toggle',
        header: 'Action',
        cell: ({ row }) => (
          <button
            type="button"
            onClick={() =>
              updateMilestone(row.original.id, {
                status: row.original.status === 'Completed' ? 'In Progress' : 'Completed',
                completionPct: row.original.status === 'Completed' ? 60 : 100,
              })
            }
            className="text-xs font-semibold text-[#006747] hover:underline whitespace-nowrap dark:text-[#70BF9C]"
          >
            {row.original.status === 'Completed' ? 'Reopen' : 'Complete'}
          </button>
        ),
      },
    ],
    [updateMilestone],
  );

  if (view === 'tasks') {
    const allTasks = state.projects.flatMap((p) =>
      p.tasks.map((t) => ({ projectId: p.id, projectCode: p.code, ...t })),
    );
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Projects & Interventions · Kanban Board"
          title="Task Management"
          description="Advance operational intervention tasks across Todo, In Progress, and Done stages. Completing tasks updates parent project progress automatically."
        />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {(['Todo', 'In Progress', 'Done'] as const).map((col) => {
            const list = allTasks.filter((t) => t.status === col);
            return (
              <SectionCard key={col} title={`${col} (${list.length})`}>
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1 text-xs">
                  {list.slice(0, 18).map((t) => (
                    <div key={t.id} className="rounded border border-[#DCE4EC] bg-[#F4F6F9] p-3 dark:border-[#21344D] dark:bg-[#16253B]/55">
                      <div className="font-mono text-[11px] font-medium text-[#006747] dark:text-[#70BF9C]">{t.projectCode} · Due {t.dueDate}</div>
                      <div className="mt-0.5 font-semibold text-[#102A43] dark:text-[#E8EEF5]">{t.title}</div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-[#526A84] dark:text-[#8FA4BC] truncate">{t.assignee}</span>
                        <select
                          value={t.status}
                          onChange={(e) =>
                            updateProjectTaskStatus(
                              t.projectId,
                              t.id,
                              e.target.value as 'Todo' | 'In Progress' | 'Done',
                            )
                          }
                          className="rounded border border-[#DCE4EC] bg-white px-1.5 py-0.5 text-[11px] dark:border-[#2E4563] dark:bg-[#101C2E]"
                        >
                          <option value="Todo">Todo</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Done">Done</option>
                        </select>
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

  if (view === 'timeline') {
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Projects & Interventions · Schedule"
          title="Project Timeline"
          description="Implementation progress schedule across active state-level intervention projects."
        />
        <SectionCard>
          <div className="space-y-3">
            {state.projects.slice(0, 16).map((p) => (
              <div key={p.id} className="grid grid-cols-1 items-center gap-2 border-b border-[#DCE4EC] pb-2.5 text-xs sm:grid-cols-12 dark:border-[#21344D]">
                <div className="sm:col-span-4 truncate font-medium">
                  <span className="font-mono text-[#006747] mr-2 dark:text-[#70BF9C]">{p.code}</span>
                  {p.title}
                </div>
                <div className="sm:col-span-2 font-mono text-[11px] text-[#526A84] dark:text-[#8FA4BC]">
                  {p.startDate.slice(0, 7)} → {p.endDate.slice(0, 7)}
                </div>
                <div className="sm:col-span-4">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#DCE4EC] dark:bg-[#16253B]">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${p.progressPct}%`,
                        backgroundColor:
                          p.status === 'Completed' ? '#006747' : p.status === 'Delayed' ? '#F59E0B' : '#006747',
                      }}
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 flex justify-end gap-2">
                  <span className="font-mono font-semibold">{p.progressPct}%</span>
                  <StatusText status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'milestones') {
    const filteredMs = state.milestones.filter(
      (m) => msStatusFilter === 'ALL' || m.status === msStatusFilter,
    );
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Projects & Interventions · Deliverables Tracker"
          title="Milestones"
          description={`${state.milestones.length} programme milestones spanning audit sign-off, commissioning, certification, and impact verification.`}
        />
        <DataTable
          data={filteredMs}
          columns={msColumns}
          searchPlaceholder="Search milestone, programme, owner…"
          toolbarExtra={
            <select
              value={msStatusFilter}
              onChange={(e) => setMsStatusFilter(e.target.value)}
              className="rounded border border-[#DCE4EC] bg-[#F4F6F9] px-2.5 py-1.5 text-xs dark:border-[#2E4563] dark:bg-[#16253B]"
            >
              <option value="ALL">All Statuses</option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
              <option value="Delayed">Delayed</option>
              <option value="Not Started">Not Started</option>
            </select>
          }
          onExportExcel={() => exportRowsToExcel(filteredMs as unknown as Record<string, unknown>[], 'IRMS_Milestones.xlsx')}
        />
      </div>
    );
  }

  if (view === 'budget') {
    const budgetBySector = sectors.map((s) => {
      const list = state.projects.filter((p) => p.sectorId === s.id);
      return {
        code: s.code,
        budgetB: Number((list.reduce((a, p) => a + p.budgetNGN, 0) / 1e9).toFixed(2)),
        spentB: Number((list.reduce((a, p) => a + p.expenditureNGN, 0) / 1e9).toFixed(2)),
      };
    });
    const totB = state.projects.reduce((a, p) => a + p.budgetNGN, 0);
    const totS = state.projects.reduce((a, p) => a + p.expenditureNGN, 0);
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Projects & Interventions · Financial Tracking"
          title="Budget and Expenditure"
          description="Comparison of approved budgets versus actual disbursements across sectors."
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Total Approved Budget" value={formatCompactNGN(totB)} />
          <StatCard label="Total Disbursed" value={formatCompactNGN(totS)} />
          <StatCard label="Budget Burn Rate" value={formatPct(totB ? (totS / totB) * 100 : 0)} />
        </div>
        <SectionCard title="Sectoral Budget vs Expenditure (₦ Billions)">
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetBySector}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="budgetB" name="Approved Budget (₦B)" fill="#102A43" />
                <Bar dataKey="spentB" name="Expenditure (₦B)" fill="#006747" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>
    );
  }

  if (view === 'risks') {
    const highRisks = state.projects.filter((p) => p.riskLevel === 'High' || p.status === 'Delayed' || p.status === 'Suspended');
    return (
      <div className="space-y-6">
        <PageHeader
          meta="Projects & Interventions · Risk Register"
          title="Risks and Challenges"
          description="Delayed, suspended, and high-risk intervention projects requiring executive mitigation."
        />
        <SectionCard noPadding>
          <div className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
            {highRisks.map((p) => (
              <div key={p.id} className="px-5 py-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{p.code} · {p.title} ({p.stateCode})</span>
                  <StatusText status={`${p.status} · ${p.riskLevel} Risk`} />
                </div>
                <p className="mt-1 text-[#526A84] dark:text-[#8FA4BC]">{p.riskSummary}</p>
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
        meta="Projects & Interventions · State Portfolio"
        title="Project Portfolio"
        description="30 intervention projects delivering pilot plants, QA labs, aggregation hubs, and equipment fabrication grants across Nigeria."
        actions={<PrimaryButton icon={Plus} onClick={() => setShowAdd(true)}>New Project</PrimaryButton>}
      />
      <DataTable
        data={state.projects}
        columns={prjColumns}
        searchPlaceholder="Search project code, title, owner…"
        onExportExcel={() => exportRowsToExcel(state.projects as unknown as Record<string, unknown>[], 'IRMS_Projects.xlsx')}
      />
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Create Intervention Project">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            const prg = state.programmes.find((p) => p.id === form.programmeId) || state.programmes[0];
            addProject({
              code: `INT-${String(state.projects.length + 1).padStart(3, '0')}`,
              programmeId: prg.id,
              title: form.title,
              sectorId: prg.sectorId,
              stateCode: form.stateCode,
              owner: form.owner,
              status: 'Pending',
              priority: 'High',
              startDate: new Date().toISOString().slice(0, 10),
              endDate: '2028-06-30',
              progressPct: 0,
              budgetNGN: form.budgetNGN,
              expenditureNGN: 0,
              riskLevel: 'Low',
              riskSummary: 'Newly initiated intervention project.',
              tasks: [
                { id: `t-${Date.now()}-1`, title: 'Baseline technical scoping', assignee: form.owner, status: 'Todo', dueDate: '2027-02-28' },
              ],
              objectives: `Support delivery of ${prg.name}.`,
            });
            setShowAdd(false);
          }}
        >
          <div className="space-y-3">
            <div>
              <label className="mb-1 block font-semibold">Project Title *</label>
              <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block font-semibold">State</label>
                <select value={form.stateCode} onChange={(e) => setForm({ ...form, stateCode: e.target.value })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]">
                  {NIGERIA_STATES.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold">Budget (NGN)</label>
                <input type="number" value={form.budgetNGN} onChange={(e) => setForm({ ...form, budgetNGN: Number(e.target.value) })} className="w-full rounded border border-[#DCE4EC] px-3 py-2 dark:border-[#2E4563] dark:bg-[#16253B]" />
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setShowAdd(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Create Project</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function MonitoringEvaluationPage({ view = 'dashboard' }: { view?: string }) {
  const { state, updateProgramme } = useNISMS();
  const data = state.programmes.map((p) => ({
    id: p.id,
    code: p.code.replace(/^(IRMS|NISMS)-PRG-/, ''),
    name: p.name,
    baseline: p.baselineSubstitutionPct,
    target: p.targetSubstitutionPct,
    actual: p.actualSubstitutionPct,
    variance: Number((p.actualSubstitutionPct - p.targetSubstitutionPct).toFixed(1)),
    verFx: p.verifiedFxSavingsUSD,
    estFx: p.estimatedFxSavingsUSD,
    jobsActual: p.jobsActual,
    jobsTarget: p.jobsTarget,
    status: p.status,
    approvalStatus: p.approvalStatus,
  }));

  const attainmentPct = data.length
    ? (data.reduce((a, d) => a + Math.min(100, (d.actual / Math.max(1, d.target)) * 100), 0) / data.length)
    : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Monitoring & Evaluation · Performance Verification"
        title={
          view === 'tracking'
            ? 'Substitution Tracking'
            : view === 'targets'
            ? 'Target versus Actual'
            : view === 'verification'
            ? 'Verification and Evidence'
            : view === 'outcomes'
            ? 'Intervention Outcomes'
            : 'Performance Dashboard'
        }
        description="Tracking verified substitution outcomes against programme baselines and 2030 targets."
        actions={
          <SecondaryButton
            onClick={() =>
              exportRowsToExcel(
                data.map((d) => ({
                  Programme: d.name,
                  Baseline_Pct: d.baseline,
                  Target_Pct: d.target,
                  Actual_Pct: d.actual,
                  Variance_Pts: d.variance,
                  Estimated_FX_USD: d.estFx,
                  Verified_FX_USD: d.verFx,
                  Jobs_Actual: d.jobsActual,
                  Status: d.status,
                })),
                'IRMS_ME_Performance.xlsx',
              )
            }
          >
            Export Ledger
          </SecondaryButton>
        }
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        <StatCard label="Avg Baseline Share" value={formatPct(data.reduce((a, d) => a + d.baseline, 0) / Math.max(1, data.length))} />
        <StatCard label="Avg Target Share" value={formatPct(data.reduce((a, d) => a + d.target, 0) / Math.max(1, data.length))} />
        <StatCard label="Avg Actual Share" value={formatPct(data.reduce((a, d) => a + d.actual, 0) / Math.max(1, data.length))} subtext={`${formatPct(attainmentPct)} attainment`} />
        <StatCard label="Verified Jobs Created" value={formatNumber(state.programmes.reduce((a, p) => a + p.jobsActual, 0))} />
      </div>
      <SectionCard
        title={
          view === 'outcomes'
            ? 'Estimated vs Verified FX Outcomes ($M)'
            : 'Target vs Actual Substitution Rate by Programme (%)'
        }
      >
        <div className="h-[340px]">
          <ResponsiveContainer width="100%" height="100%">
            {view === 'outcomes' ? (
              <BarChart
                data={data.map((d) => ({
                  code: d.code,
                  estM: Number((d.estFx / 1e6).toFixed(1)),
                  verM: Number((d.verFx / 1e6).toFixed(1)),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}M`} />
                <Tooltip />
                <Legend />
                <Bar dataKey="estM" name="Estimated FX ($M)" fill="#102A43" />
                <Bar dataKey="verM" name="Verified FX ($M)" fill="#006747" />
              </BarChart>
            ) : (
              <BarChart data={data}>
                <CartesianGrid strokeDasharray="3 3" stroke="#DCE4EC" className="dark:opacity-20" />
                <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                {view === 'tracking' && <Bar dataKey="baseline" name="Baseline %" fill="#526A84" />}
                <Bar dataKey="target" name="Target %" fill="#D4A017" />
                <Bar dataKey="actual" name="Actual %" fill="#006747" />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </SectionCard>
      <SectionCard
        title={
          view === 'verification'
            ? 'Evidence Verification Queue & Sign-Off'
            : view === 'targets'
            ? 'Target vs Actual Variance Ledger'
            : 'Verification & Evidence Ledger'
        }
        noPadding
      >
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#DCE4EC] bg-[#F4F6F9] dark:border-[#21344D] dark:bg-[#16253B]/75">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Programme</th>
                <th className="px-4 py-2.5 text-right font-semibold">Baseline %</th>
                <th className="px-4 py-2.5 text-right font-semibold">Target %</th>
                <th className="px-4 py-2.5 text-right font-semibold">Actual %</th>
                <th className="px-4 py-2.5 text-right font-semibold">Variance</th>
                <th className="px-4 py-2.5 text-right font-semibold">Verified FX</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                {view === 'verification' && (
                  <th className="px-4 py-2.5 text-right font-semibold">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE4EC] dark:divide-[#21344D]">
              {data.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-medium">{d.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{d.baseline}%</td>
                  <td className="px-4 py-2.5 text-right font-mono">{d.target}%</td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#006747] dark:text-[#70BF9C]">{d.actual}%</td>
                  <td
                    className={`px-4 py-2.5 text-right font-mono font-semibold ${
                      d.variance >= 0 ? 'text-[#006747] dark:text-[#70BF9C]' : 'text-[#D97706] dark:text-[#EBC85F]'
                    }`}
                  >
                    {d.variance >= 0 ? '+' : ''}
                    {d.variance} pts
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono">{formatCompactUSD(d.verFx)}</td>
                  <td className="px-4 py-2.5"><StatusText status={d.status} /></td>
                  {view === 'verification' && (
                    <td className="px-4 py-2.5 text-right">
                      {d.status !== 'Completed' ? (
                        <button
                          type="button"
                          onClick={() => updateProgramme(d.id, { approvalStatus: 'Approved' })}
                          className="text-xs font-semibold text-[#006747] hover:underline whitespace-nowrap dark:text-[#70BF9C]"
                        >
                          Verify (Demo)
                        </button>
                      ) : (
                        <span className="text-[11px] text-[#526A84] dark:text-[#8FA4BC]">Verified</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}
