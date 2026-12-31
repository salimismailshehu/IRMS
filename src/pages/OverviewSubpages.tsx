import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, TrendingUp } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { useNISMS } from '../context/NISMSContext';
import { formatCompactNGN, formatCompactUSD, formatNumber, formatPct } from '../services/calculations';
import { PageHeader, SecondaryButton, SectionCard, StatCard, StatusText } from '../components/ui/Primitives';

export function NationalPerformancePage() {
  const { state, sectors } = useNISMS();

  const sectorScorecard = sectors.map((s) => {
    const prods = state.products.filter((p) => p.sectorId === s.id);
    const prgs = state.programmes.filter((p) => p.sectorId === s.id);
    const mfrs = state.manufacturers.filter((m) => m.sectorId === s.id);
    const importNGN = prods.reduce((a, p) => a + p.valueNGN, 0);
    const verFx = prgs.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0);
    const avgUtil = mfrs.length
      ? mfrs.reduce((a, m) => a + (m.actualProductionTonnes / m.installedCapacityTonnes) * 100, 0) /
        mfrs.length
      : 0;
    const avgSub = prgs.length
      ? prgs.reduce((a, p) => a + p.actualSubstitutionPct, 0) / prgs.length
      : 0;
    return {
      code: s.code,
      name: s.name,
      products: prods.length,
      programmes: prgs.length,
      importNGN,
      verFx,
      avgUtil: Number(avgUtil.toFixed(1)),
      avgSub: Number(avgSub.toFixed(1)),
    };
  });

  const totalVerFx = state.programmes.reduce((a, p) => a + p.verifiedFxSavingsUSD, 0);
  const totalJobs = state.programmes.reduce((a, p) => a + p.jobsActual, 0);
  const avgCapacity =
    state.manufacturers.reduce(
      (a, m) => a + (m.actualProductionTonnes / m.installedCapacityTonnes) * 100,
      0,
    ) / state.manufacturers.length;

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Overview · National Scorecard"
        title="National Performance"
        description="Consolidated industrial substitution progress, sectoral execution rates, and headline macroeconomic indicators across Nigeria."
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Verified FX Savings" value={formatCompactUSD(totalVerFx)} delta="+12.4%" subtext="Demo outcome" icon={TrendingUp} />
        <StatCard label="Direct Jobs Tracked" value={formatNumber(totalJobs)} delta="+1,840" subtext="Active programmes" />
        <StatCard label="Mean Capacity Utilisation" value={formatPct(avgCapacity)} delta="+3.1 pts" subtext="60 manufacturers" />
        <StatCard label="Completed Programmes" value={`${state.programmes.filter((p) => p.status === 'Completed').length} / ${state.programmes.length}`} subtext="Portfolio ratio" />
      </div>

      <SectionCard title="Sectoral Substitution Rate vs Capacity Utilisation (%)" subtitle="Comparison across all 7 monitored industrial sectors">
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={sectorScorecard}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
              <XAxis dataKey="code" tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--ink-muted)' }} domain={[0, 100]} />
              <Tooltip />
              <Bar dataKey="avgUtil" name="Capacity Utilisation (%)" fill="#102A43" radius={[3, 3, 0, 0]} isAnimationActive={false} />
              <Bar dataKey="avgSub" name="Actual Substitution (%)" fill="#006747" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </SectionCard>

      <SectionCard title="Sectoral Execution Scorecard" noPadding>
        <div className="table-scroll">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
              <tr>
                <th className="px-4 py-2.5 font-semibold text-[var(--ink-secondary)]">Sector</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Products</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Programmes</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Import Spend</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Verified FX Saved</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Capacity Util.</th>
                <th className="px-4 py-2.5 text-right font-semibold text-[var(--ink-secondary)]">Substitution Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {sectorScorecard.map((s) => (
                <tr key={s.code} className="hover:bg-[var(--surface-subtle)]">
                  <td className="px-4 py-2.5 font-medium text-[var(--ink-primary)]">{s.name}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[var(--ink-primary)]">{s.products}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[var(--ink-primary)]">{s.programmes}</td>
                  <td className="px-4 py-2.5 text-right font-mono slashed-zero text-[var(--ink-primary)]">{formatCompactNGN(s.importNGN)}</td>
                  <td className="px-4 py-2.5 text-right font-mono slashed-zero text-[var(--accent-ink)]">{formatCompactUSD(s.verFx)}</td>
                  <td className="px-4 py-2.5 text-right font-mono slashed-zero text-[var(--ink-primary)]">{formatPct(s.avgUtil)}</td>
                  <td className="px-4 py-2.5 text-right font-mono slashed-zero text-[var(--ink-primary)]">{formatPct(s.avgSub)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
}

export function AlertsPage() {
  const { state, markAlertRead, markAllAlertsRead } = useNISMS();
  const navigate = useNavigate();
  const [filterType, setFilterType] = useState('ALL');

  const items = state.alerts.filter((a) => filterType === 'ALL' || a.type === filterType);

  return (
    <div className="space-y-6">
      <PageHeader
        meta="Overview · Management Notices"
        title="Alerts and Notifications"
        description="Operational alerts covering high-value imports, delayed programme milestones, pending data submissions, and newly qualified opportunities."
        actions={
          <SecondaryButton icon={CheckCheck} onClick={markAllAlertsRead}>
            Mark All Read
          </SecondaryButton>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {['ALL', 'Intervention', 'Delay', 'Opportunity', 'Submission', 'Target Achieved'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`inline-flex h-8 items-center whitespace-nowrap shrink-0 rounded-md border px-3 text-xs font-medium ${
              filterType === t
                ? 'border-[#006747] bg-[#006747] text-white shadow-emerald'
                : 'border-[var(--border-hairline)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            {t === 'ALL' ? 'All Alerts' : t}
          </button>
        ))}
      </div>

      <SectionCard noPadding>
        <div className="divide-y divide-[var(--border-hairline)]">
          {items.map((a) => (
            <div
              key={a.id}
              className={`flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center ${
                a.read ? 'opacity-80' : 'bg-[var(--surface-subtle)]/70'
              }`}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Bell className="h-3.5 w-3.5 shrink-0 text-[var(--accent-ink)]" />
                  <span className="font-semibold text-[var(--ink-primary)]">{a.title}</span>
                  <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                  <span className="font-medium text-[var(--ink-muted)]">{a.type}</span>
                  <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                  <StatusText status={a.severity} />
                  {!a.read && (
                    <>
                      <span className="text-[var(--ink-muted)]" aria-hidden="true">·</span>
                      <span className="font-semibold text-[var(--gold-ink)]">Unread</span>
                    </>
                  )}
                </div>
                <p className="mt-1 pl-5 text-xs text-[var(--ink-secondary)]">{a.message}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0 pl-5 sm:pl-0">
                <span className="font-mono text-xs font-medium text-[var(--ink-muted)]">{a.date}</span>
                {!a.read && (
                  <SecondaryButton onClick={() => markAlertRead(a.id)}>Mark Read</SecondaryButton>
                )}
                <SecondaryButton onClick={() => { markAlertRead(a.id); navigate(a.linkTo); }}>
                  Open
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
