import { CATEGORY_LABELS, type Category } from "@/lib/types";

/** Mobile-only (below lg) category switcher; desktop shows all four columns. */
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
  return (
    <div role="tablist" aria-label="분류" className="grid grid-cols-4 border-b border-line bg-surface lg:hidden">
      {categories.map((c) => {
        const selected = c === active;
        return (
          <button
            key={c}
            type="button"
            role="tab"
            id={`tab-${c}`}
            aria-selected={selected}
            aria-controls={`panel-${c}`}
            onClick={() => onChange(c)}
            className={`relative flex min-w-0 flex-col items-center gap-0.5 px-1 py-2 text-[13px] leading-tight transition-colors ${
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
