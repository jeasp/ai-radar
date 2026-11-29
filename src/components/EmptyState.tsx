import type { ReactNode } from "react";

/** Quiet placeholder for an empty list: a dim scope ring plus one line of direction. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span aria-hidden className="mb-4 grid size-12 place-items-center rounded-full border border-dashed border-line-strong">
        <span className="size-5 rounded-full border border-line-strong" />
      </span>
      <p className="text-sm font-semibold text-fg">{title}</p>
      {children && <p className="mt-1 max-w-[30ch] text-[13px] leading-relaxed text-muted">{children}</p>}
    </div>
  );
}
