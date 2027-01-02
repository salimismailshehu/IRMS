import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle, Info, Lightbulb, X } from 'lucide-react';

/**
 * Accessible hover / keyboard / tap tooltip popover.
 * Works smoothly on desktop hover, keyboard focus, and mobile touch.
 */
export function InfoTip({
  text,
  title,
  size = 'sm',
  align = 'right',
}: {
  text: string;
  title?: string;
  size?: 'xs' | 'sm';
  align?: 'left' | 'right' | 'center';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const posClass =
    align === 'left'
      ? 'left-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'right-0';

  return (
    <span
      ref={ref}
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={title ? `Explain ${title}` : 'Show explanation'}
        aria-expanded={open}
        className="inline-flex items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:text-[#006747] dark:hover:text-[#70BF9C]"
      >
        <Info className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      </button>

      {open && (
        <span
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          className={`group-fade pointer-events-auto absolute bottom-full z-40 mb-2 w-60 max-w-[80vw] rounded-md border border-[var(--border-hairline)] bg-[var(--surface-card)] px-3 py-2 text-left text-[11px] font-normal leading-relaxed text-[var(--ink-secondary)] shadow-elevated ${posClass}`}
        >
          {title && (
            <span className="mb-0.5 block font-semibold text-[var(--ink-primary)]">
              {title}
            </span>
          )}
          {text}
        </span>
      )}
    </span>
  );
}

/**
 * Compact collapsible explanation / tip strip for complex pages.
 */
export function InlineTipBanner({
  title,
  explanation,
  tips,
  defaultOpen = false,
}: {
  title: string;
  explanation: string;
  tips?: string[];
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-4 inline-flex h-7 items-center gap-1.5 rounded-md border border-[#006747]/25 bg-[#006747]/5 px-2.5 text-[11px] font-semibold text-[#006747] whitespace-nowrap shrink-0 transition-colors hover:bg-[#006747]/10 dark:border-[#38A377]/35 dark:bg-[#38A377]/10 dark:text-[#70BF9C]"
      >
        <HelpCircle className="h-3.5 w-3.5 shrink-0" />
        How to read this page
      </button>
    );
  }

  return (
    <div className="group-fade mb-5 rounded-lg border border-[#006747]/25 bg-[#006747]/5 px-4 py-3 text-xs dark:border-[#38A377]/35 dark:bg-[#38A377]/10">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#006747] dark:text-[#70BF9C]" />
          <div className="min-w-0">
            <div className="font-semibold text-[#004D36] dark:text-[#A6D9C2]">{title}</div>
            <p className="mt-0.5 leading-relaxed text-[var(--ink-secondary)]">{explanation}</p>
            {tips && tips.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                {tips.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Hide page tips"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--ink-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--ink-primary)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
