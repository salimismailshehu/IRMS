import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  BookOpen,
  Compass,
  HelpCircle,
  Lightbulb,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getPageTipForPath,
  GLOSSARY_TERMS,
  QUICK_PLATFORM_TIPS,
} from '../data/pageTips';

type DrawerTab = 'page' | 'glossary' | 'tips';

export function HelpTipsDrawer({
  open,
  onClose,
  onOpenTour,
}: {
  open: boolean;
  onClose: () => void;
  onOpenTour?: () => void;
}) {
  const { pathname } = useLocation();
  const [tab, setTab] = useState<DrawerTab>('page');
  const [query, setQuery] = useState('');

  const pageTip = useMemo(() => getPageTipForPath(pathname), [pathname]);

  const relatedTerms = useMemo(() => {
    if (!pageTip.relatedTermIds?.length) return [];
    return GLOSSARY_TERMS.filter((t) => pageTip.relatedTermIds?.includes(t.id));
  }, [pageTip]);

  const filteredTerms = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        (t.fullName ?? '').toLowerCase().includes(q) ||
        t.plainMeaning.toLowerCase().includes(q) ||
        t.example.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open) setTab('page');
  }, [open, pathname]);

  if (!open) return null;

  return (
    <div
      className="group-fade no-print fixed inset-0 z-50 flex justify-end bg-[#0B1220]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="IRMS Explanations, Tips and Glossary"
      onClick={onClose}
    >
      <aside
        className="drawer-enter flex h-[100svh] w-full max-w-md flex-col border-l border-[var(--border-hairline)] bg-[var(--surface-card)] shadow-overlay"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#006747]/10 text-[#006747] dark:bg-[#38A377]/20 dark:text-[#70BF9C]">
              <HelpCircle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                Explanations &amp; Quick Tips
              </h2>
              <p className="text-[11px] text-[var(--ink-muted)]">
                Plain-language guide for the current screen
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close explanations drawer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex shrink-0 items-center gap-1 border-b border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 px-4 py-2">
          {([
            { id: 'page', label: 'This Page', icon: Lightbulb },
            { id: 'glossary', label: 'Key Terms', icon: BookOpen },
            { id: 'tips', label: 'Quick Tips', icon: Sparkles },
          ] as const).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--surface-card)] font-semibold text-[#006747] shadow-surface dark:text-[#70BF9C]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {tab === 'page' && (
            <div className="group-fade space-y-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#006747] dark:text-[#70BF9C]">
                  You are viewing
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-[var(--ink-primary)]">
                  {pageTip.title}
                </h3>
              </div>

              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ink-primary)]">
                  What this page shows
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {pageTip.plainSummary}
                </p>
              </div>

              <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3.5">
                <div className="text-[11px] font-semibold text-[var(--ink-primary)]">
                  Why it matters
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {pageTip.whyItMatters}
                </p>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                  Helpful tips here
                </div>
                <ul className="space-y-2">
                  {pageTip.tips.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3 text-xs leading-relaxed text-[var(--ink-primary)]"
                    >
                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4A017]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {relatedTerms.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-secondary)]">
                      Key terms on this page
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('glossary')}
                      className="text-[11px] font-semibold text-[#006747] hover:underline dark:text-[#70BF9C]"
                    >
                      View all →
                    </button>
                  </div>
                  <div className="space-y-2">
                    {relatedTerms.map((term) => (
                      <div
                        key={term.id}
                        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)]/70 p-3 text-xs"
                      >
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {term.term}
                          {term.fullName && (
                            <span className="ml-1.5 font-normal text-[var(--ink-muted)]">
                              · {term.fullName}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {term.plainMeaning}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'glossary' && (
            <div className="group-fade space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search terms (e.g. IPI, HS Code, TRL)…"
                  className="h-9 w-full rounded-md border border-[var(--border-hairline)] bg-[var(--surface-subtle)] pl-8 pr-3 text-xs text-[var(--ink-primary)] placeholder-[var(--ink-muted)] focus:border-[#006747] focus:bg-[var(--surface-card)]"
                />
              </div>

              {filteredTerms.length === 0 ? (
                <div className="rounded-lg border border-[var(--border-hairline)] p-6 text-center text-xs text-[var(--ink-muted)]">
                  No glossary terms match “{query}”.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredTerms.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5"
                    >
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="font-display text-xs font-bold text-[#006747] dark:text-[#70BF9C]">
                          {t.term}
                        </span>
                        {t.fullName && (
                          <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                            {t.fullName}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--ink-primary)]">
                        {t.plainMeaning}
                      </p>
                      <p className="mt-1.5 rounded bg-[var(--surface-subtle)] px-2.5 py-1.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        <strong className="text-[var(--ink-primary)]">Example:</strong> {t.example}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'tips' && (
            <div className="group-fade space-y-2.5">
              {QUICK_PLATFORM_TIPS.map((item, idx) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-card)] p-3.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#D4A017]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-xs font-bold text-[var(--ink-primary)]">
                      {item.title}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border-hairline)] bg-[var(--surface-subtle)]/60 px-5 py-3">
          {onOpenTour ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenTour();
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#006747] px-3.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#004D36]"
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              Start Guided Tour
            </button>
          ) : (
            <span className="text-[11px] text-[var(--ink-muted)]">Press Esc to close</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 items-center rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 text-xs font-medium text-[var(--ink-secondary)] whitespace-nowrap shrink-0 hover:bg-[var(--surface-subtle)]"
          >
            Close
          </button>
        </div>
      </aside>
    </div>
  );
}
