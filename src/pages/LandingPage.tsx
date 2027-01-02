import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, FlaskConical, Factory, HelpCircle, Layers, Moon, Sun } from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { TOUR_STEPS } from '../components/LeadershipTour';
import {
  formatCompactNGN,
  formatCompactUSD,
  formatNGN,
  formatNumber,
} from '../services/calculations';

const HERO_IMG = '/src/assets/images/hero_nigeria_industrial_1798216175996.jpg';
const MINERALS_IMG = '/src/assets/images/feature_mineral_samples_1798216175537.jpg';
const PLANT_IMG = '/src/assets/images/feature_manufacturing_plant_1798216177300.jpg';
const LAB_IMG = '/src/assets/images/feature_rnd_laboratory_1798216177302.jpg';

function ResilientImage({
  src,
  alt,
  className,
  fallbackLabel,
  FallbackIcon,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel: string;
  FallbackIcon: React.ElementType;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-brand-eased flex flex-col items-center justify-center p-6 text-center text-white ${className ?? ''}`}
      >
        <FallbackIcon className="h-9 w-9 text-[#D4A017] opacity-90" />
        <span className="mt-2 text-xs font-medium tracking-wide opacity-90">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

const LIFECYCLE_STAGES = [
  {
    num: '01',
    title: 'Find the Biggest Imports',
    desc: 'Track what Nigeria brings in each year and rank products by spending, how often they arrive, and shipment weight.',
    link: '/trade/ipi',
    cta: 'See Priority Ranking',
  },
  {
    num: '02',
    title: 'Find Local Raw Materials',
    desc: 'Match imported products to local minerals, crops, and recycled inputs across all 36 states and the FCT.',
    link: '/raw-materials/map',
    cta: 'Open Nigeria Map',
  },
  {
    num: '03',
    title: 'Check If It Can Work',
    desc: 'Score each local idea across 10 practical checks—materials, factories, cost, and readiness—before backing it.',
    link: '/substitution/ispi',
    cta: 'Open Feasibility Score',
  },
  {
    num: '04',
    title: 'Run Projects & Track Progress',
    desc: 'Follow active programmes, factory capacity, key milestones, and any delayed tasks that need attention.',
    link: '/programmes',
    cta: 'View Programmes',
  },
  {
    num: '05',
    title: 'Measure Savings & Print Reports',
    desc: 'Estimate foreign currency saved, made-in-Nigeria value, and jobs—then print a ready-to-share meeting PDF.',
    link: '/reports/board-pack',
    cta: 'Open Meeting Report',
  },
];

export function LandingPage({
  onOpenTour,
  onOpenHelp,
}: {
  onOpenTour?: (startStep?: number, screen?: 'welcome' | 'step') => void;
  onOpenHelp?: () => void;
}) {
  const { state, toggleDarkMode } = useNISMS();
  const navigate = useNavigate();

  const totalNGN = useMemo(
    () => state.products.reduce((s, p) => s + p.valueNGN, 0),
    [state.products],
  );
  const totalUSD = useMemo(
    () => state.products.reduce((s, p) => s + p.valueUSD, 0),
    [state.products],
  );
  const totalVerFx = useMemo(
    () => state.programmes.reduce((s, p) => s + p.verifiedFxSavingsUSD, 0),
    [state.programmes],
  );
  const suppliedRecords = useMemo(
    () => state.products.filter((p) => p.provenance === 'Supplied Historical Record'),
    [state.products],
  );

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[var(--surface-canvas)] text-[var(--ink-primary)]">
      {/* Top Bar Contract: exactly 3 zones, single-line controls, clean wordmark */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--surface-card)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)] whitespace-nowrap shrink-0"
          >
            IRMS
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-[var(--ink-secondary)] md:flex"
          >
            <a
              href="#capabilities"
              className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)] hover:underline underline-offset-4"
            >
              Capabilities
            </a>
            <a
              href="#baseline"
              className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)] hover:underline underline-offset-4"
            >
              Baseline Data
            </a>
            <a
              href="#lifecycle"
              className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)] hover:underline underline-offset-4"
            >
              Lifecycle
            </a>
            <Link
              to="/reports/board-pack"
              className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)] hover:underline underline-offset-4"
            >
              Board Pack
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenTour?.(0, 'welcome')}
              className="hidden h-9 items-center gap-1.5 rounded-md border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent-ink)] whitespace-nowrap shrink-0 hover:bg-[#D2ECE0]/70 sm:inline-flex dark:hover:bg-[#38A377]/25"
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              Demo Tour
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="inline-flex h-9 items-center justify-center rounded-md bg-[#006747] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-surface hover:bg-[#004D36] hover:shadow-emerald"
            >
              Open Dashboard
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#102A43]">
        <div className="relative h-[clamp(460px,68svh,620px)] w-full">
          <ResilientImage
            src={HERO_IMG}
            alt="Modern Nigerian national research and industrial development headquarters in Abuja"
            className="h-full w-full object-cover object-center"
            fallbackLabel="RMRDC National Headquarters · Abuja"
            FallbackIcon={Factory}
          />
          <div
            aria-hidden="true"
            className="scrim-hero-eased absolute inset-0"
          />

          <div className="absolute inset-0 mx-auto flex max-w-[1280px] flex-col justify-end px-4 pb-10 sm:px-6 sm:pb-14 lg:px-8 lg:pb-16">
            <p className="text-xs font-medium tracking-wide text-[#D2ECE0] sm:text-sm">
              Raw Materials Research and Development Council · Abuja, Nigeria · Demonstration Platform
            </p>
            <h1
              className="mt-3 max-w-3xl font-display font-bold leading-[1.08] tracking-tight text-white"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)', textWrap: 'balance' }}
            >
              Import Reduction Management System
            </h1>
            <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-[#E6EBF1] sm:text-base">
              One simple workspace connecting what Nigeria spends on imports, which local raw materials we have, which factories can make them, and how much foreign currency we can save.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex h-11 items-center gap-2 rounded-md bg-[#006747] px-6 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-emerald hover:bg-[#004D36]"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTour?.(0, 'welcome')}
                className="inline-flex h-11 items-center gap-2 rounded-md border border-white/35 bg-[#0A1320]/60 px-5 text-sm font-semibold text-white whitespace-nowrap shrink-0 shadow-navy hover:bg-[#0A1320]/82"
              >
                <Compass className="h-4 w-4 shrink-0 text-[#EBC85F]" />
                Start Demo Tour
              </button>
              <Link
                to="/reports/board-pack"
                className="inline-flex h-11 items-center px-1 text-sm font-medium text-white underline underline-offset-4 hover:opacity-80 whitespace-nowrap shrink-0"
              >
                Meeting Report (PDF)
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width Live Portfolio Summary Strip */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--surface-card)]">
        <div className="mx-auto grid max-w-[1280px] grid-cols-2 divide-y divide-[var(--border-hairline)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {[
            {
              label: 'Total Import Spending',
              value: formatCompactNGN(totalNGN),
              sub: `${formatCompactUSD(totalUSD)} · 2023–2025 total`,
            },
            {
              label: 'Imported Products Tracked',
              value: String(state.products.length),
              sub: `6 exact records · ${state.products.length - 6} demo items`,
            },
            {
              label: 'Local Materials & Factories',
              value: `${state.rawMaterials.length} / ${state.manufacturers.length}`,
              sub: 'Across all 36 states and FCT',
            },
            {
              label: 'Verified Savings (Demo)',
              value: formatCompactUSD(totalVerFx),
              sub: `${state.programmes.length} active programmes`,
            },
          ].map((item) => (
            <div key={item.label} className="px-4 py-6 sm:px-6 lg:px-8">
              <div className="text-xs font-medium text-[var(--ink-muted)]">
                {item.label}
              </div>
              <div className="mt-1.5 font-mono text-2xl font-bold tracking-tight text-[var(--ink-primary)] slashed-zero">
                {item.value}
              </div>
              <div className="mt-1 text-xs text-[var(--ink-muted)]">{item.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities Showcase (Asymmetric Bento with authentic photography) */}
      <section id="capabilities" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[var(--accent-ink)]">
              How the Platform Works
            </p>
            <h2
              className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              From what Nigeria imports to what we can make at home.
            </h2>
          </div>
          <Link
            to="/trade/compare"
            className="text-sm font-semibold text-[var(--accent-ink)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Compare products side by side →
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Primary Wide Capability Card */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-surface lg:col-span-7">
            <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--surface-subtle)]">
              <ResilientImage
                src={PLANT_IMG}
                alt="Modern industrial processing plant in Nigeria with stainless steel vessels"
                className="h-full w-full transform-gpu object-cover transition-transform duration-200 ease-out hover:scale-[1.02]"
                fallbackLabel="Trade & Industrial Capacity Intelligence"
                FallbackIcon={Factory}
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-6">
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  01 · Imports &amp; Local Factories
                </p>
                <h3 className="mt-1.5 font-display text-xl font-bold text-[var(--ink-primary)]">
                  Spot the biggest import bills and unused factory space
                </h3>
                <p className="mt-2 max-w-[65ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                  See which products and countries Nigeria relies on most, click any item for full details, and compare up to four products side by side.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-5 text-xs font-semibold text-[var(--accent-ink)]">
                <Link to="/trade/overview" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                  Explore Imports →
                </Link>
                <Link to="/industrial/capacity" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                  View Factory Capacity →
                </Link>
              </div>
            </div>
          </article>

          {/* Stacked Right Column Capabilities */}
          <div className="flex flex-col gap-6 lg:col-span-5">
            <article className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-surface">
              <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--surface-subtle)]">
                <ResilientImage
                  src={MINERALS_IMG}
                  alt="Nigerian mineral and agricultural raw material specimens on dark slate"
                  className="h-full w-full transform-gpu object-cover transition-transform duration-200 ease-out hover:scale-[1.02]"
                  fallbackLabel="Raw Materials Intelligence"
                  FallbackIcon={Layers}
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  02 · Local Raw Materials
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[var(--ink-primary)]">
                  See what Nigeria already has in every state
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Browse {state.rawMaterials.length} mineral, farm, and industrial materials linked to imported products and mapped across Nigeria.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--accent-ink)]">
                  <Link to="/raw-materials/map" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                    Nigeria Map →
                  </Link>
                  <Link to="/raw-materials/value-chain" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                    Supply Chains →
                  </Link>
                </div>
              </div>
            </article>

            <article className="flex flex-1 flex-col overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-surface">
              <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--surface-subtle)]">
                <ResilientImage
                  src={LAB_IMG}
                  alt="Nigerian research scientists examining mineral samples in a laboratory"
                  className="h-full w-full transform-gpu object-cover transition-transform duration-200 ease-out hover:scale-[1.02]"
                  fallbackLabel="Research & Local Readiness"
                  FallbackIcon={FlaskConical}
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  03 · Research &amp; Readiness
                </p>
                <h3 className="mt-1 font-display text-lg font-bold text-[var(--ink-primary)]">
                  Check which ideas are ready for factories
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  See how ready each local option is—from early lab tests to full factory production—using clear 10-point feasibility scores.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--accent-ink)]">
                  <Link to="/substitution/ispi" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                    Feasibility Scores →
                  </Link>
                  <Link to="/research/trl" className="whitespace-nowrap shrink-0 hover:underline underline-offset-4">
                    Readiness Ladder →
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Supplied Historical Baseline Proof Section (Claim-to-Proof Adjacency) */}
      <section
        id="baseline"
        className="border-y border-[var(--border-hairline)] bg-[var(--surface-card)] py-16"
      >
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[var(--accent-ink)]">
                Starting Reference Data
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)]">
                Six official 2023–2025 import records kept exact
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                Monthly and yearly charts always add up to these exact totals. Click any customs code (HS) to open its full product page.
              </p>
            </div>
            <Link
              to="/trade/records"
              className="text-sm font-semibold text-[var(--accent-ink)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Browse all {state.products.length} records →
            </Link>
          </div>

          <div className="table-scroll mt-8 rounded-lg border border-[var(--border-hairline)]">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]">
                <tr>
                  <th className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                    HS Code
                  </th>
                  <th className="px-4 py-3 font-semibold text-[var(--ink-primary)]">
                    Description
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[var(--ink-primary)]">
                    Value (NGN)
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[var(--ink-primary)]">
                    Quantity (KG)
                  </th>
                  <th className="px-4 py-3 text-right font-semibold text-[var(--ink-primary)]">
                    Frequency
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {suppliedRecords.map((rec) => (
                  <tr
                    key={rec.id}
                    className="hover:bg-[var(--surface-subtle)]"
                  >
                    <td className="px-4 py-3">
                      <Link
                        to={`/products/${rec.id}`}
                        className="font-mono font-semibold text-[var(--accent-ink)] hover:underline"
                      >
                        {rec.hsCode}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-primary)]">
                      {rec.hsDescription}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-medium slashed-zero text-[var(--ink-primary)]">
                      {formatNGN(rec.valueNGN, 2)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono slashed-zero text-[var(--ink-secondary)]">
                      {formatNumber(rec.quantityKG)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono slashed-zero text-[var(--ink-secondary)]">
                      {formatNumber(rec.frequency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-[var(--ink-muted)]">
            Demonstration notice: The 6 rows above retain their exact supplied 2023–2025 totals. The remaining 144 products, raw materials, manufacturers, programmes, and forecasts are deterministic synthetic datasets created for executive evaluation.
          </p>
        </div>
      </section>

      {/* Lifecycle Section (Hairline rows — whitespace over nested boxes) */}
      <section id="lifecycle" className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[var(--accent-ink)]">
            Step-by-Step Process
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
            Five simple steps from data to local production
          </h2>
        </div>

        <div className="mt-10 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
          {LIFECYCLE_STAGES.map((stage) => (
            <div
              key={stage.num}
              className="grid grid-cols-1 gap-3 py-6 md:grid-cols-12 md:items-center md:gap-6"
            >
              <div className="font-mono text-sm font-semibold text-[var(--gold-ink)] md:col-span-1">
                {stage.num}
              </div>
              <div className="font-display text-base font-bold text-[var(--ink-primary)] md:col-span-3">
                {stage.title}
              </div>
              <div className="text-sm leading-relaxed text-[var(--ink-secondary)] md:col-span-6">
                {stage.desc}
              </div>
              <div className="md:col-span-2 md:text-right">
                <Link
                  to={stage.link}
                  className="text-xs font-semibold text-[var(--accent-ink)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                >
                  {stage.cta} →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Demo Module (Click any stop to launch the plain-language tour modal) */}
      <section id="demo-tour" className="border-t border-[var(--border-hairline)] bg-[var(--surface-canvas)] py-16">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-hairline)] pb-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#006747] dark:text-[#70BF9C]">
                Interactive Walkthrough
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-3xl">
                Explore IRMS in 8 plain-language steps
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                New to the platform? Launch the guided tour for short explanations, real examples, and live page highlights—or jump directly to any topic below.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenHelp?.()}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap shrink-0 transition-colors hover:bg-[var(--surface-subtle)]"
              >
                <HelpCircle className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
                Tips &amp; Glossary
              </button>
              <button
                type="button"
                onClick={() => onOpenTour?.(0, 'welcome')}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-[#006747] px-5 text-xs font-semibold text-white whitespace-nowrap shrink-0 shadow-surface transition-colors hover:bg-[#004D36] hover:shadow-emerald"
              >
                <Compass className="h-4 w-4 shrink-0" />
                Start Interactive Tour
              </button>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {TOUR_STEPS.map((stop, idx) => {
              const Icon = stop.icon;
              return (
                <button
                  key={stop.id}
                  type="button"
                  onClick={() => {
                    navigate(stop.route);
                    onOpenTour?.(idx, 'step');
                  }}
                  className="group flex flex-col justify-between rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4 text-left shadow-surface transition-colors hover:border-[#006747]/50 dark:hover:border-[#38A377]/60"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#D4A017]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <Icon className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
                    </div>
                    <div className="mt-2.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                      {stop.shortLabel}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)] line-clamp-2">
                      {stop.simpleWhat}
                    </p>
                  </div>
                  <div className="mt-3 text-[11px] font-semibold text-[#006747] group-hover:underline underline-offset-4 dark:text-[#70BF9C]">
                    Open stop →
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Institutional Mandate Callout (Optical Hanging Quote Marks) */}
      <section className="border-t border-[var(--border-hairline)] bg-[var(--surface-card)]">
        <div className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
          <figure className="max-w-3xl pl-5 sm:pl-6">
            <blockquote className="hanging-quote font-display text-lg font-medium leading-relaxed text-[var(--ink-primary)] sm:text-xl">
              To promote the development and utilisation of Nigeria’s industrial raw materials through evidence-led research, domestic capacity mapping, and measurable import substitution across every priority value chain.
            </blockquote>
            <figcaption className="mt-4 text-xs font-medium text-[var(--ink-secondary)]">
              Institutional Mandate · Raw Materials Research and Development Council (RMRDC), Abuja
            </figcaption>
          </figure>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--surface-card)]">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-4 py-8 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <div className="font-display text-sm font-bold text-[var(--ink-primary)]">
              IRMS · Raw Materials Research and Development Council (RMRDC)
            </div>
            <div className="mt-1 text-xs text-[var(--ink-muted)]">
              Abuja, Nigeria · Demonstration Prototype (synthetic records clearly distinguished from supplied reference totals)
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--ink-secondary)] sm:gap-5">
            <Link to="/dashboard" className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)]">
              Dashboard
            </Link>
            <Link to="/trade/overview" className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)]">
              Trade Intelligence
            </Link>
            <Link to="/raw-materials" className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)]">
              Raw Materials
            </Link>
            <Link to="/reports/board-pack" className="whitespace-nowrap shrink-0 hover:text-[var(--accent-ink)]">
              Board Pack
            </Link>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={state.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] px-2.5 whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
            >
              {state.darkMode ? <Sun className="h-3.5 w-3.5 shrink-0" /> : <Moon className="h-3.5 w-3.5 shrink-0" />}
              {state.darkMode ? 'Light' : 'Dark'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
