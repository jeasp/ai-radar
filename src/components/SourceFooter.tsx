import { SOURCES } from "@/config/sources";
import { CATEGORY_LABELS, type SourceStatus } from "@/lib/types";
import { RelativeTime } from "@/components/RelativeTime";

const homepageById = new Map(SOURCES.map((s) => [s.id, s.homepage]));

/**
 * Collector health from the last run. Collapsed to one line; expands to the
 * per-source list with counts and error messages.
 */
export function SourceFooter({ sources, now }: { sources: SourceStatus[]; now: number | null }) {
  const failed = sources.filter((s) => !s.ok);
  const okCount = sources.length - failed.length;

  return (
    <footer className="border-t border-line bg-surface font-mono text-[11px] text-faint">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 select-none hover:text-muted lg:px-3.5 [&::-webkit-details-marker]:hidden">
          <span
            aria-hidden
            className={`size-1.5 shrink-0 rounded-full ${sources.length === 0 ? "border border-faint" : failed.length ? "bg-danger" : "bg-accent"}`}
          />
          {sources.length === 0 ? (
            <span>소스 상태 기록 없음</span>
          ) : (
            <span className="min-w-0 truncate">
              소스 {okCount}/{sources.length} 정상
              {failed.length > 0 && <span className="text-danger"> · 실패: {failed.map((s) => s.name).join(", ")}</span>}
            </span>
          )}
          <span aria-hidden className="ml-auto shrink-0 transition-transform group-open:rotate-180">
            ▾
          </span>
        </summary>

        {sources.length > 0 && (
          <ul className="grid gap-x-6 gap-y-1 px-4 pt-1 pb-3 sm:grid-cols-2 lg:grid-cols-4 lg:px-3.5">
            {sources.map((s) => {
              const home = homepageById.get(s.id);
              return (
                <li key={s.id} className="flex min-w-0 items-baseline gap-2" title={s.error ?? undefined}>
                  <span aria-hidden className={`size-1.5 shrink-0 translate-y-[-1px] rounded-full ${s.ok ? "bg-accent" : "bg-danger"}`} />
                  <span className="sr-only">{s.ok ? "정상" : "실패"}</span>
                  {home ? (
                    <a href={home} target="_blank" rel="noopener noreferrer" className="truncate text-muted hover:text-fg hover:underline">
                      {s.name}
                    </a>
                  ) : (
                    <span className="truncate text-muted">{s.name}</span>
                  )}
                  <span className="shrink-0">{CATEGORY_LABELS[s.category]}</span>
                  {s.ok ? (
                    <span className="ml-auto shrink-0">{s.fetchedCount}건</span>
                  ) : (
                    <span className="ml-auto min-w-0 truncate text-danger">
                      {s.error ?? "실패"}
                      {s.lastSuccessAt && (
                        <span className="text-faint">
                          {" "}
                          · 마지막 성공 <RelativeTime iso={s.lastSuccessAt} now={now} />
                        </span>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </details>
    </footer>
  );
}
