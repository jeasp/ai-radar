"use client";

import { useRef, type KeyboardEvent } from "react";
import { CATEGORY_LABELS, type Category } from "@/lib/types";

/**
 * Mobile-only (below lg) category switcher; desktop shows all four columns.
 * Follows the WAI-ARIA tabs pattern with automatic activation: only the
 * selected tab is in the tab order, arrows / Home / End move and select.
 */
export function CategoryTabs({
  categories,
  active,
  counts,
  onChange,
}: {
  categories: Category[];
  active: Category;
  counts: Record<Category, number>;
  onChange: (c: Category) => void;
}) {
  const refs = useRef<Partial<Record<Category, HTMLButtonElement | null>>>({});

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const i = categories.indexOf(active);
    let next: number;
    if (e.key === "ArrowRight") next = (i + 1) % categories.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + categories.length) % categories.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = categories.length - 1;
    else return;
    e.preventDefault();
    const c = categories[next];
    onChange(c);
    refs.current[c]?.focus();
  }

  return (
    <div role="tablist" aria-label="분류" onKeyDown={onKeyDown} className="grid grid-cols-4 border-b border-line bg-surface lg:hidden">
      {categories.map((c) => {
        const selected = c === active;
        return (
          <button
            key={c}
            ref={(el) => {
              refs.current[c] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${c}`}
            aria-selected={selected}
            aria-controls={`panel-${c}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(c)}
            className={`relative flex min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-[13px] leading-tight transition-colors focus-visible:-outline-offset-2 ${
              selected ? "font-semibold text-fg" : "text-muted hover:text-fg"
            }`}
          >
            <span className="max-w-full truncate">{CATEGORY_LABELS[c]}</span>
            <span className={`font-mono text-[11px] ${selected ? "text-accent-ink" : "text-faint"}`}>{counts[c]}</span>
            {selected && <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" />}
          </button>
        );
      })}
    </div>
  );
}
