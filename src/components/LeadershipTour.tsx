import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Compass,
  Crosshair,
  ExternalLink,
  FileText,
  FlaskConical,
  HelpCircle,
  LayoutDashboard,
  Lightbulb,
  Maximize2,
  Minimize2,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  TrendingUp,
  X,
  Car,
} from 'lucide-react';
import { useNISMS } from '../context/NISMSContext';
import { formatCompactNGN, formatCompactUSD, formatNumber } from '../services/calculations';
import { runFullRelationshipAudit } from '../services/dataQuality/relationshipAudit';

interface TourAction {
  id: string;
  label: string;
  goTo?: string;
  goLabel?: string;
}

interface TourStep {
  id: string;
  shortLabel: string;
  module: string;
  title: string;
  route: string;
  icon: React.ElementType;
  simpleWhat: string;
  whyItMatters: string;
  commonQuestion: string;
  commonAnswer: string;
  presenterTip: string;
  spotlightSelector?: string;
  actions: TourAction[];
}

const STORY_PILLARS = [
  { num: '1', label: 'Track Imports', desc: 'See where money leaves Nigeria' },
  { num: '2', label: 'Rank Priorities', desc: 'Focus on the biggest bills first' },
  { num: '3', label: 'Check Local Fit', desc: 'Rule out bad matches early' },
  { num: '4', label: 'Verify Proof', desc: 'Keep experts in control' },
  { num: '5', label: 'Print Report', desc: 'Brief leadership in one click' },
];

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'overview',
    shortLabel: 'Big Picture',
    module: 'Overview',
    title: 'Nigeria’s Import Picture at a Glance',
    route: '/dashboard',
    icon: LayoutDashboard,
    simpleWhat:
      'Think of this page as the national control room. It shows total import spending, which sectors depend most on foreign goods, and where Nigerian raw materials are found.',
    whyItMatters:
      'Instead of piecing together dozens of spreadsheets, leadership can spot the biggest opportunities and pressures in under a minute.',
    commonQuestion: 'Do all the charts update together when I pick a year or sector?',
    commonAnswer:
      'Yes. Changing any filter at the top refreshes the cards, trends, sector mix, and raw material map at the same time.',
    presenterTip:
      'Choose a single sector in the top filter bar to show leadership how fast the story narrows.',
    spotlightSelector: '[data-tour="dashboard-filters"]',
    actions: [
      { id: 'ov-filter', label: 'Try changing the Year or Sector filter at the top' },
      {
        id: 'ov-map',
        label: 'Explore the state-by-state raw materials map',
        goTo: '/raw-materials/map',
        goLabel: 'Open Map',
      },
    ],
  },
  {
    id: 'priority',
    shortLabel: 'What Comes First',
    module: 'Trade Intelligence',
    title: 'Ranking Imports by Spending & Frequency',
    route: '/trade/ipi',
    icon: SlidersHorizontal,
    simpleWhat:
      'Every imported product gets a clear priority score based on three facts: how much money Nigeria spends, how often it arrives, and how heavy the shipments are.',
    whyItMatters:
      'It helps teams focus limited time and budget on the imports draining the most foreign currency first.',
    commonQuestion: 'Does a #1 ranking mean Nigeria can make it tomorrow?',
    commonAnswer:
      'No. Priority only tells you how big the bill is. A separate feasibility check tells you whether local alternatives truly exist.',
    presenterTip:
      'Slide the Value, Frequency, or Quantity weights to show rankings recalculate right in front of the room.',
    actions: [
      { id: 'ip-slider', label: 'Adjust one priority slider to watch rankings move' },
      {
        id: 'ip-compare',
        label: 'Compare products side by side',
        goTo: '/trade/compare',
        goLabel: 'Compare',
      },
    ],
  },
  {
    id: 'bad-match',
    shortLabel: 'Vehicles Example',
    module: 'Product Profile',
    title: 'Smart Guardrails: Why a Car Isn’t Cocoa',
    route: '/products/prd-001?tab=Local+Alternatives',
    icon: Car,
    simpleWhat:
      'Used diesel vehicles are Nigeria’s biggest import bill. This page keeps real paths—like local assembly and parts—separate from unrelated materials like cocoa.',
    whyItMatters:
      'Protects leadership from misleading claims. Not every abundant Nigerian crop or mineral fits every imported product.',
    commonQuestion: 'Why are some items marked “Incompatible” here?',
    commonAnswer:
      'The system checks technical fit first and blocks unrelated materials from inflating feasibility scores or expected savings.',
    presenterTip:
      'Scroll down on Local Alternatives to show the Local Content table separating imported kits from Nigerian-made value.',
    actions: [
      { id: 'bm-status', label: 'Compare an Incompatible warning with a real assembly path' },
      { id: 'bm-dva', label: 'Check the Local Content table at the bottom of the tab' },
    ],
  },
  {
    id: 'good-match',
    shortLabel: 'Gaskets Example',
    module: 'Product Profile',
    title: 'A Real Quick Win: Rubber Gaskets & Seals',
    route: '/products/prd-004?tab=Local+Alternatives',
    icon: FlaskConical,
    simpleWhat:
      'Contrast cars with industrial rubber gaskets. Here, Nigerian natural rubber can genuinely be processed into an equivalent locally made part.',
    whyItMatters:
      'Shows leadership what a credible import-reduction win looks like: matching feedstock, standards, and domestic factory capability.',
    commonQuestion: 'Where can I see the proof behind a recommendation?',
    commonAnswer:
      'Click “Why?” on any option to view the required quality grade, processing steps, standards, and supporting evidence in one pop-up.',
    presenterTip:
      'Demonstrate the inline Approve, Reject, and Request Info buttons to show decisions happen directly inside the profile.',
    actions: [
      { id: 'gm-why', label: 'Click “Why?” on any alternative row to view the evidence' },
      { id: 'gm-inline', label: 'Notice the Approve, Reject, and Request Info controls' },
    ],
  },
  {
    id: 'review',
    shortLabel: 'Expert Review',
    module: 'Import Substitution',
    title: 'Keeping Specialists in Control',
    route: '/substitution/review',
    icon: ShieldCheck,
    simpleWhat:
      'Proposed local options move through simple checkpoints—Draft, Expert Review, Evidence Check, and Approval—with a permanent log of every decision.',
    whyItMatters:
      'Technology speeds up screening, but qualified engineers and researchers always make the final call before policy adoption.',
    commonQuestion: 'Can an unverified idea skip straight to Approval?',
    commonAnswer:
      'No. Missing technical evidence or an incompatible pairing stops final approval until the gap is resolved.',
    presenterTip:
      'Open an item in the queue to show its outstanding checklist, or click Open ISPI for the full feasibility scorecard.',
    actions: [
      { id: 'rv-select', label: 'Click any item waiting for review on the left' },
      {
        id: 'rv-ispi',
        label: 'View the full feasibility scoring engine',
        goTo: '/substitution/ispi',
        goLabel: 'Open ISPI',
      },
    ],
  },
  {
    id: 'quality',
    shortLabel: 'Data Trust',
    module: 'Data Management',
    title: 'Automatic Health Check for Every Record',
    route: '/data/quality',
    icon: BarChart3,
    simpleWhat:
      'Like a built-in checker for policy data, this page highlights links still waiting for review, products without a proven substitute, and any blocked errors.',
    whyItMatters:
      'Builds confidence in the numbers by showing gaps openly—nothing is hidden or quietly rounded up.',
    commonQuestion: 'Are the supplied 2023–2025 import figures modified?',
    commonAnswer:
      'No. The six supplied reference records keep their exact original totals, while clearly labelling simulated demo data separately.',
    presenterTip:
      'Point out the zero duplicates and zero invalid scores counters during governance briefings.',
    actions: [
      { id: 'dq-audit', label: 'Run “Audit All Relationships” to refresh the checks' },
      { id: 'dq-filter', label: 'Filter the issues list by severity' },
    ],
  },
  {
    id: 'impact',
    shortLabel: 'Money & Local Value',
    module: 'Economic Impact',
    title: 'Foreign Currency Saved & Made-in-Nigeria Value',
    route: '/impact/fx',
    icon: TrendingUp,
    simpleWhat:
      'Estimates how much US dollars Nigeria can keep at home when local production replaces imports—and separates raw materials, parts, and simple assembly.',
    whyItMatters:
      'Prevents overstating savings. Assembling imported parts only saves the local share, not the entire cost of the finished product.',
    commonQuestion: 'Can leaders test “what-if” goals for 2030?',
    commonAnswer:
      'Yes. Open the Scenario Simulator to adjust targets and see estimated savings and impact respond immediately.',
    presenterTip:
      'Highlight the Local Content stacked chart comparing raw material sourcing, component manufacturing, and assembly.',
    actions: [
      { id: 'im-dva', label: 'View the Local Content breakdown chart on the page' },
      {
        id: 'im-sim',
        label: 'Try a “what-if” goal in the Scenario Simulator',
        goTo: '/impact/simulator',
        goLabel: 'Simulator',
      },
    ],
  },
  {
    id: 'report',
    shortLabel: 'Board Report',
    module: 'Reports',
    title: 'One-Click Ready-to-Print Board Pack',
    route: '/reports/board-pack',
    icon: FileText,
    simpleWhat:
      'Automatically brings together key spending totals, priorities, data trust checks, local value scores, and recommendations into a clean A4 meeting pack.',
    whyItMatters:
      'Saves hours of manual slide preparation before Council, Ministry, or executive briefing sessions.',
    commonQuestion: 'Can I choose which sections appear in the PDF?',
    commonAnswer:
      'Yes. Toggle any of the 8 sections on or off, edit the opening remarks, and export a fresh PDF right away.',
    presenterTip:
      'Scroll to Section 07 (Data Quality & Local Content) and Section 08 (Sign-Off) before finishing the demo.',
    actions: [
      { id: 'rp-toggle', label: 'Toggle a report section checkbox to preview live updates' },
      { id: 'rp-dq', label: 'Check Section 07 and the Executive Sign-Off block' },
    ],
  },
];

const CHECKED_STORAGE_KEY = 'irms_tour_checked_v1';

function loadChecked(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKED_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

type DisplayMode = 'modal' | 'docked' | 'minimized';
type ModalScreen = 'welcome' | 'step' | 'complete';

export function LeadershipTour({
  open,
  stepIndex,
  initialScreen = 'welcome',
  onStepChange,
  onClose,
}: {
  open: boolean;
  stepIndex: number;
  initialScreen?: 'welcome' | 'step';
  onStepChange: (next: number) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { state } = useNISMS();
  const [displayMode, setDisplayMode] = useState<DisplayMode>('modal');
  const [screen, setScreen] = useState<ModalScreen>(initialScreen);
  const [showAnswer, setShowAnswer] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>(loadChecked);
  const spotlightTimerRef = useRef<number | null>(null);
  const activeSpotlightElRef = useRef<HTMLElement | null>(null);

  const safeIndex = Math.max(0, Math.min(TOUR_STEPS.length - 1, stepIndex));
  const step = TOUR_STEPS[safeIndex];
  const StepIcon = step.icon;

  // Reset modal view cleanly whenever tour is freshly opened
  useEffect(() => {
    if (open) {
      setDisplayMode('modal');
      setScreen(initialScreen);
      setShowAnswer(false);
      setShowTip(false);
    }
  }, [open, initialScreen]);

  // Clear spotlight ring cleanly
  const clearSpotlight = useCallback(() => {
    if (spotlightTimerRef.current) {
      window.clearTimeout(spotlightTimerRef.current);
      spotlightTimerRef.current = null;
    }
    if (activeSpotlightElRef.current) {
      activeSpotlightElRef.current.classList.remove('tour-spotlight-ring');
      activeSpotlightElRef.current = null;
    }
  }, []);

  // Spotlight live element on page after navigating
  const spotlightOnPage = useCallback(
    (selector?: string) => {
      clearSpotlight();
      window.setTimeout(() => {
        const target =
          (selector ? (document.querySelector(selector) as HTMLElement | null) : null) ??
          (document.querySelector('main h1') as HTMLElement | null)?.parentElement ??
          (document.querySelector('main') as HTMLElement | null);
        if (!target) return;
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.add('tour-spotlight-ring');
        activeSpotlightElRef.current = target;
        spotlightTimerRef.current = window.setTimeout(() => {
          target.classList.remove('tour-spotlight-ring');
          if (activeSpotlightElRef.current === target) activeSpotlightElRef.current = null;
        }, 4200);
      }, 180);
    },
    [clearSpotlight],
  );

  // Clean up spotlight when tour closes or unmounts
  useEffect(() => {
    if (!open) clearSpotlight();
    return clearSpotlight;
  }, [open, clearSpotlight]);

  // Persist interactive checklist
  useEffect(() => {
    try {
      localStorage.setItem(CHECKED_STORAGE_KEY, JSON.stringify(checked));
    } catch {
      // ignore storage errors in private mode
    }
  }, [checked]);

  // Live metrics calculated straight from actual IRMS state
  const liveStats = useMemo(() => {
    const totalSpendNGN = state.products.reduce((sum, p) => sum + p.valueNGN, 0);
    const totalVerFxUSD = state.programmes.reduce((sum, p) => sum + p.verifiedFxSavingsUSD, 0);
    const audit = runFullRelationshipAudit({
      products: state.products,
      rawMaterials: state.rawMaterials,
      relationships: state.relationships,
      opportunities: state.opportunities,
    });
    const prd001Rels = state.relationships.filter((r) => r.productId === 'prd-001');
    const prd001Blocked = prd001Rels.filter((r) => r.compatibilityStatus === 'Incompatible').length;
    const prd004Verified = state.relationships.filter(
      (r) => r.productId === 'prd-004' && r.compatibilityStatus === 'Verified Compatible',
    ).length;

    return {
      overview: `${formatCompactNGN(totalSpendNGN)} across ${state.products.length} products`,
      priority: `${state.products.length} products · 6 exact 2023–2025 totals`,
      'bad-match': `${prd001Rels.length} options · ${prd001Blocked} incompatible blocked`,
      'good-match': `${prd004Verified} verified rubber match${prd004Verified === 1 ? '' : 'es'}`,
      review: `${formatNumber(audit.summary.awaitingVerificationCount)} waiting for review`,
      quality: `${audit.summary.verifiedCompatibleCount} verified · ${audit.summary.invalidScoresCount} invalid blocked`,
      impact: `${formatCompactUSD(totalVerFxUSD)} verified FX · ${state.programmes.length} programmes`,
      report: `8 toggleable sections · PDF ready`,
    } as Record<string, string>;
  }, [state.products, state.programmes, state.rawMaterials, state.relationships, state.opportunities]);

  const totalActions = useMemo(
    () => TOUR_STEPS.reduce((sum, s) => sum + s.actions.length, 0),
    [],
  );
  const doneActions = useMemo(
    () => TOUR_STEPS.reduce((sum, s) => sum + s.actions.filter((a) => checked[a.id]).length, 0),
    [checked],
  );

  // Keep current page synced when navigating between steps
  const goToStep = useCallback(
    (idx: number, highlightLive = false) => {
      const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, idx));
      onStepChange(clamped);
      setScreen('step');
      setShowAnswer(false);
      setShowTip(false);
      navigate(TOUR_STEPS[clamped].route);
      if (highlightLive) {
        setDisplayMode('docked');
        spotlightOnPage(TOUR_STEPS[clamped].spotlightSelector);
      }
    },
    [navigate, onStepChange, spotlightOnPage],
  );

  // Keyboard navigation (ignore when typing in inputs/forms)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (screen === 'step' && e.key === 'ArrowRight') {
        if (safeIndex < TOUR_STEPS.length - 1) goToStep(safeIndex + 1, displayMode === 'docked');
        else {
          setDisplayMode('modal');
          setScreen('complete');
        }
      } else if (screen === 'step' && e.key === 'ArrowLeft' && safeIndex > 0) {
        goToStep(safeIndex - 1, displayMode === 'docked');
      } else if (screen === 'welcome' && e.key === 'ArrowRight') {
        goToStep(0, false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, screen, safeIndex, displayMode, goToStep, onClose]);

  if (!open) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TOUR_STEPS.length - 1;

  const toggleAction = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQuickGo = (action: TourAction) => {
    setChecked((prev) => ({ ...prev, [action.id]: true }));
    if (action.goTo) {
      navigate(action.goTo);
      setDisplayMode('docked');
      spotlightOnPage();
    }
  };

  const handleReset = () => {
    setChecked({});
    clearSpotlight();
    goToStep(0, false);
    setDisplayMode('modal');
  };

  const handleShowOnLivePage = () => {
    navigate(step.route);
    setDisplayMode('docked');
    spotlightOnPage(step.spotlightSelector);
  };

  // ---------------------------------------------------------------------------
  // MINIMIZED FLOATING CHIP
  // ---------------------------------------------------------------------------
  if (displayMode === 'minimized') {
    return (
      <div
        className="modal-enter no-print fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border border-[#006747]/40 bg-[var(--surface-card)] px-3.5 py-2 shadow-overlay dark:border-[#38A377]/50"
        role="region"
        aria-label="Minimized guided tour"
      >
        <Compass className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
        <button
          type="button"
          onClick={() => setDisplayMode('modal')}
          className="text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:text-[#006747] dark:hover:text-[#70BF9C]"
        >
          Tour · {safeIndex + 1}/{TOUR_STEPS.length} ({step.shortLabel})
        </button>
        <button
          type="button"
          onClick={() => setDisplayMode('modal')}
          aria-label="Expand tour modal"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close guided tour"
          className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // DOCKED LIVE-PAGE SPOTLIGHT GUIDE (when interacting with the actual page)
  // ---------------------------------------------------------------------------
  if (displayMode === 'docked') {
    return (
      <div
        className="modal-enter no-print fixed bottom-4 left-1/2 z-50 w-[94vw] max-w-2xl -translate-x-1/2 rounded-lg border border-[#006747]/40 bg-[var(--surface-card)] shadow-overlay dark:border-[#38A377]/50"
        role="region"
        aria-label="Live page tour guide"
      >
        <div className="h-1 w-full overflow-hidden rounded-t-lg bg-[var(--surface-subtle)]">
          <div
            className="h-full w-full origin-left bg-[#006747] transition-transform duration-200 ease-out dark:bg-[#38A377]"
            style={{ transform: `scaleX(${(safeIndex + 1) / TOUR_STEPS.length})` }}
          />
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#006747] dark:text-[#70BF9C]">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Step {safeIndex + 1} of {TOUR_STEPS.length} · {step.module}
                </span>
              </div>
              <h3 className="mt-0.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                {step.title}
              </h3>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={handleShowOnLivePage}
                title="Highlight section again"
                className="inline-flex h-7 items-center gap-1 rounded border border-[var(--border-hairline)] px-2 text-[11px] font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
              >
                <Crosshair className="h-3 w-3 shrink-0" />
                Highlight
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('modal')}
                className="inline-flex h-7 items-center gap-1 rounded border border-[#006747]/30 px-2 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 hover:bg-[#006747]/10 dark:border-[#38A377]/40 dark:text-[#70BF9C]"
              >
                <Maximize2 className="h-3 w-3 shrink-0" />
                Modal
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('minimized')}
                aria-label="Minimize guide"
                className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <Minimize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close guide"
                className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            {step.simpleWhat}
          </p>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
            <span className="font-mono text-[11px] text-[var(--ink-muted)] truncate">
              {liveStats[step.id]}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isFirst}
                onClick={() => goToStep(safeIndex - 1, true)}
                className="inline-flex h-8 items-center gap-1 rounded border border-[var(--border-hairline)] px-2.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isLast) {
                    clearSpotlight();
                    setDisplayMode('modal');
                    setScreen('complete');
                  } else {
                    goToStep(safeIndex + 1, true);
                  }
                }}
                className="inline-flex h-8 items-center gap-1 rounded bg-[#006747] px-3 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
              >
                {isLast ? 'Summary' : 'Next'}
                <ArrowRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // FULL CENTERED INTERACTIVE GUIDED TOUR MODAL
  // ---------------------------------------------------------------------------
  return (
    <div
      className="group-fade no-print fixed inset-0 z-50 flex items-center justify-center bg-[#0A1320]/55 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Interactive IRMS guided tour modal"
      onClick={onClose}
    >
      <div
        className="modal-enter flex max-h-[90svh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-overlay md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Step Rail (Desktop) */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-4 md:flex">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#006747] text-white">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-xs font-bold text-[var(--ink-primary)]">
                IRMS Guided Tour
              </div>
              <div className="text-[11px] text-[var(--ink-muted)]">
                Plain-language walkthrough
              </div>
            </div>
          </div>

          <nav aria-label="Tour stops" className="mt-3 flex-1 space-y-1 overflow-y-auto pr-1">
            <button
              type="button"
              onClick={() => setScreen('welcome')}
              className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                screen === 'welcome'
                  ? 'bg-[#006747] font-semibold text-white'
                  : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <span className="font-mono text-[11px] opacity-80">00</span>
              <span className="truncate">Welcome Overview</span>
            </button>

            {TOUR_STEPS.map((s, idx) => {
              const isActive = screen === 'step' && idx === safeIndex;
              const stepDone = s.actions.filter((a) => checked[a.id]).length;
              const complete = stepDone === s.actions.length;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(idx, false)}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                    isActive
                      ? 'bg-[#006747] font-semibold text-white'
                      : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <span className="font-mono text-[11px] opacity-80">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate">{s.shortLabel}</span>
                  </span>
                  {complete && (
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-[#D2ECE0]' : 'text-[#148559] dark:text-[#70BF9C]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-[var(--border-hairline)] pt-3">
            <div className="flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
              <span>Activities tried</span>
              <span className="font-mono font-semibold text-[var(--ink-primary)]">
                {doneActions}/{totalActions}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-hairline)]">
              <div
                className="h-full w-full origin-left rounded-full bg-[#006747] transition-transform duration-200 ease-out dark:bg-[#38A377]"
                style={{ transform: `scaleX(${totalActions ? doneActions / totalActions : 0})` }}
              />
            </div>
          </div>
        </aside>

        {/* Main Content Panel */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {/* Top Progress Line */}
          <div className="h-1 w-full shrink-0 bg-[var(--surface-subtle)]">
            <div
              className="h-full w-full origin-left bg-[#006747] transition-transform duration-200 ease-out dark:bg-[#38A377]"
              style={{
                transform: `scaleX(${
                  screen === 'welcome'
                    ? 0.08
                    : screen === 'complete'
                    ? 1
                    : (safeIndex + 1) / TOUR_STEPS.length
                })`,
              }}
            />
          </div>

          {/* Modal Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-3.5">
            <div className="min-w-0 flex items-center gap-2 text-[11px] font-semibold text-[#006747] dark:text-[#70BF9C]">
              <Compass className="h-4 w-4 shrink-0 md:hidden" />
              <span className="truncate">
                {screen === 'welcome'
                  ? 'Leadership Briefing · Start Here'
                  : screen === 'complete'
                  ? 'Walkthrough Complete'
                  : `Stop ${safeIndex + 1} of ${TOUR_STEPS.length} · ${step.module}`}
              </span>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {screen === 'step' && (
                <button
                  type="button"
                  onClick={handleShowOnLivePage}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#006747]/30 px-2.5 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 hover:bg-[#006747]/10 dark:border-[#38A377]/40 dark:text-[#70BF9C]"
                >
                  <Crosshair className="h-3.5 w-3.5 shrink-0" />
                  Show on page
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close guided tour modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile Step Strip */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--border-hairline)] px-4 py-2 md:hidden">
            <button
              type="button"
              onClick={() => setScreen('welcome')}
              className={`inline-flex h-7 items-center rounded px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                screen === 'welcome'
                  ? 'bg-[#006747] text-white'
                  : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              Intro
            </button>
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToStep(idx, false)}
                className={`inline-flex h-7 items-center rounded px-2.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                  screen === 'step' && idx === safeIndex
                    ? 'bg-[#006747] text-white'
                    : 'bg-[var(--surface-subtle)] text-[var(--ink-secondary)]'
                }`}
              >
                {idx + 1}. {s.shortLabel}
              </button>
            ))}
          </div>

          {/* Scrollable Body */}
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {screen === 'welcome' && (
              <div className="group-fade space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
                    How IRMS Helps Nigeria Cut Unnecessary Imports
                  </h2>
                  <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
                    This short, plain-English tour walks through the main parts of the Import Reduction Management System in 8 quick stops—no technical background needed.
                  </p>
                </div>

                {/* Simple 5-step story */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                  {STORY_PILLARS.map((p) => (
                    <div
                      key={p.num}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3"
                    >
                      <div className="font-mono text-[11px] font-bold text-[#D4A017]">
                        0{p.num}
                      </div>
                      <div className="mt-1 text-xs font-bold text-[var(--ink-primary)]">
                        {p.label}
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {p.desc}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Live snapshot band */}
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-[#006747]/20 bg-[#006747]/5 p-4 sm:grid-cols-3 dark:border-[#38A377]/30 dark:bg-[#38A377]/10">
                  <div>
                    <div className="text-[11px] font-medium text-[#004D36] dark:text-[#A6D9C2]">
                      Products monitored
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#006747] dark:text-white">
                      {state.products.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[#004D36] dark:text-[#A6D9C2]">
                      Raw materials mapped
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#006747] dark:text-white">
                      {state.rawMaterials.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-medium text-[#004D36] dark:text-[#A6D9C2]">
                      Active programmes
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-[#006747] dark:text-white">
                      {state.programmes.length}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[var(--ink-muted)]">
                  Tip: Inside any stop, click <strong className="text-[var(--ink-primary)]">Show on page</strong> to jump directly to the live screen and highlight where to look.
                </p>
              </div>
            )}

            {screen === 'step' && (
              <div key={step.id} className="group-fade space-y-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#006747]/10 text-[#006747] dark:bg-[#38A377]/15 dark:text-[#70BF9C]">
                    <StepIcon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)] sm:text-xl">
                      {step.title}
                    </h2>
                    <div className="mt-1 inline-flex max-w-full items-center gap-1.5 rounded bg-[#006747]/8 px-2 py-0.5 text-[11px] font-medium text-[#004D36] dark:bg-[#38A377]/15 dark:text-[#A6D9C2]">
                      <span>Live data:</span>
                      <span className="truncate font-mono">{liveStats[step.id]}</span>
                    </div>
                  </div>
                </div>

                {/* Plain-language side-by-side explanation */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
                    <div className="text-xs font-semibold text-[var(--accent-ink)]">
                      What you’re looking at
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
                      {step.simpleWhat}
                    </p>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
                    <div className="text-xs font-semibold text-[var(--ink-primary)]">
                      Why it matters
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-primary)]">
                      {step.whyItMatters}
                    </p>
                  </div>
                </div>

                {/* Interactive "Try it now" Checklist */}
                <div>
                  <div className="mb-2 text-xs font-semibold text-[var(--ink-secondary)]">
                    Try it on this screen
                  </div>
                  <div className="space-y-2">
                    {step.actions.map((action) => {
                      const isDone = Boolean(checked[action.id]);
                      return (
                        <div
                          key={action.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => toggleAction(action.id)}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left text-xs font-medium text-[var(--ink-primary)]"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                isDone
                                  ? 'border-[#006747] bg-[#006747] text-white dark:border-[#38A377] dark:bg-[#38A377]'
                                  : 'border-[var(--border-strong)] bg-transparent'
                              }`}
                            >
                              {isDone && <Check className="h-3 w-3" />}
                            </span>
                            <span className={isDone ? 'line-through text-[var(--ink-muted)]' : ''}>
                              {action.label}
                            </span>
                          </button>
                          {action.goTo && (
                            <button
                              type="button"
                              onClick={() => handleQuickGo(action)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#006747]/30 px-2.5 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 hover:bg-[#006747]/10 dark:border-[#38A377]/40 dark:text-[#70BF9C]"
                            >
                              {action.goLabel ?? 'Open'}
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Common Leadership Question (Interactive Expand) */}
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)]">
                  <button
                    type="button"
                    onClick={() => setShowAnswer((v) => !v)}
                    aria-expanded={showAnswer}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    <span className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
                      {step.commonQuestion}
                    </span>
                    <span className="text-[11px] font-medium text-[#006747] whitespace-nowrap shrink-0 dark:text-[#70BF9C]">
                      {showAnswer ? 'Hide' : 'Answer'}
                    </span>
                  </button>
                  {showAnswer && (
                    <div className="group-fade border-t border-[var(--border-hairline)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                      {step.commonAnswer}
                    </div>
                  )}
                </div>

                {/* Optional Presenter Tip */}
                {showTip && (
                  <div className="group-fade rounded-lg border border-[var(--gold-border)] bg-[var(--gold-soft)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--ink-primary)]">
                    <span className="font-semibold text-[var(--gold-ink)]">
                      Tip for presenting:{' '}
                    </span>
                    {step.presenterTip}
                  </div>
                )}
              </div>
            )}

            {screen === 'complete' && (
              <div className="group-fade space-y-5 py-2 text-center sm:py-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#006747]/12 text-[#006747] dark:bg-[#38A377]/20 dark:text-[#70BF9C]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    You’ve Covered All 8 IRMS Highlights
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--ink-secondary)]">
                    You checked off <strong className="text-[var(--ink-primary)]">{doneActions} of {totalActions}</strong> interactive activities. From here, you can explore freely, jump to the ready-to-print Board Pack, or replay the tour anytime from the top bar.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/reports/board-pack');
                      onClose();
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#006747] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    Open Board Pack
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] px-4 text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    Replay Tour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigate('/dashboard');
                      onClose();
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] px-4 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 px-5 py-3">
            <div className="flex items-center gap-2">
              {screen === 'step' && (
                <button
                  type="button"
                  onClick={() => setShowTip((v) => !v)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]"
                >
                  <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#D4A017]" />
                  {showTip ? 'Hide presenter tip' : 'Presenter tip'}
                </button>
              )}
              <span className="hidden text-[11px] text-[var(--ink-muted)] sm:inline">
                Use ← → keys · Esc to close
              </span>
            </div>

            <div className="flex items-center gap-2">
              {screen === 'welcome' && (
                <>
                  <button
                    type="button"
                    onClick={() => goToStep(0, true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3.5 text-xs font-semibold text-[var(--ink-primary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
                  >
                    <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
                    Start on Live Page
                  </button>
                  <button
                    type="button"
                    onClick={() => goToStep(0, false)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#006747] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
                  >
                    Start Tour
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </>
              )}

              {screen === 'step' && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (isFirst) setScreen('welcome');
                      else goToStep(safeIndex - 1, false);
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLast) setScreen('complete');
                      else goToStep(safeIndex + 1, false);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#006747] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
                  >
                    {isLast ? 'Finish Tour' : 'Next Stop'}
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </>
              )}

              {screen === 'complete' && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-9 items-center rounded-md bg-[#006747] px-4 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
                >
                  Close Tour
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
