import { SOURCES } from "@/config/sources";
import { CATEGORY_LABELS, type FeedItem, type SourceStatus } from "@/lib/types";
import { RelativeTime } from "@/components/RelativeTime";

const homepageById = new Map(SOURCES.map((s) => [s.id, s.homepage]));

type Health = "ok" | "stale" | "failed";

function healthOf(s: SourceStatus): Health {
  if (!s.ok) return "failed";
  return s.stale ? "stale" : "ok";
}

const DOT: Record<Health, string> = { ok: "bg-accent", stale: "bg-warn", failed: "bg-danger" };
const STATE_LABEL: Record<Health, string> = { ok: "정상", stale: "오래됨", failed: "실패" };

/**
 * Collector health from the last run. Collapsed to one line; expands to the
 * per-source list with stored counts, "오래됨" warnings and error messages.
 */
export function SourceFooter({ sources, items, now }: { sources: SourceStatus[]; items: FeedItem[]; now: number | null }) {
  // Older items.json files predate keptCount: fall back to counting stored items.
  const counted = new Map<string, number>();
  for (const it of items) counted.set(it.sourceId, (counted.get(it.sourceId) ?? 0) + 1);
  const keptOf = (s: SourceStatus) => (typeof s.keptCount === "number" ? s.keptCount : (counted.get(s.id) ?? 0));

  const failed = sources.filter((s) => healthOf(s) === "failed");
  const stale = sources.filter((s) => healthOf(s) === "stale");
  const okCount = sources.length - failed.length - stale.length;
  const summaryDot = sources.length === 0 ? "border border-rule" : failed.length ? "bg-danger" : stale.length ? "bg-warn" : "bg-accent";

  return (
    <footer className="border-t border-line bg-surface font-mono text-[11px] text-faint">
      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2 select-none hover:text-muted lg:px-3.5 [&::-webkit-details-marker]:hidden">
          <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${summaryDot}`} />
          {sources.length === 0 ? (
            <span>소스 상태 기록 없음</span>
          ) : (
            <span className="min-w-0 truncate">
              소스 {okCount}/{sources.length} 정상
              {failed.length > 0 && <span className="text-danger"> · 실패: {failed.map((s) => s.name).join(", ")}</span>}
              {stale.length > 0 && <span className="text-warn"> · 오래됨: {stale.map((s) => s.name).join(", ")}</span>}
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
              const health = healthOf(s);
              const kept = keptOf(s);
              return (
                <li key={s.id} className="flex min-w-0 items-baseline gap-2" title={s.error ?? undefined}>
                  <span aria-hidden className={`size-1.5 shrink-0 translate-y-[-1px] rounded-full ${DOT[health]}`} />
                  <span className="sr-only">{STATE_LABEL[health]}</span>
                  {home ? (
                    <a href={home} target="_blank" rel="noopener noreferrer" className="truncate text-muted hover:text-fg hover:underline">
                      {s.name}
                    </a>
                  ) : (
                    <span className="truncate text-muted">{s.name}</span>
                  )}
                  <span className="shrink-0">{CATEGORY_LABELS[s.category]}</span>
                  {health === "failed" ? (
                    <span className="ml-auto min-w-0 truncate text-danger">
                      {s.error ?? "실패"}
                      {s.lastSuccessAt && (
                        <span className="text-faint">
                          {" "}
                          · 마지막 성공 <RelativeTime iso={s.lastSuccessAt} now={now} />
                        </span>
                      )}
                    </span>
                  ) : health === "stale" ? (
                    <span className="ml-auto min-w-0 truncate text-warn">
                      오래됨
                      {kept === 0 ? (
                        " · 저장된 글 없음"
                      ) : s.newestPublishedAt ? (
                        <>
                          {" "}
                          · 최신 글 <RelativeTime iso={s.newestPublishedAt} now={now} />
                        </>
                      ) : (
                        ` · ${kept}건`
                      )}
                    </span>
                  ) : (
                    <span className="ml-auto shrink-0">{kept}건</span>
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
