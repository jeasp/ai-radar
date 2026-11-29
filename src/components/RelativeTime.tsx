import { fullDate, relativeTime } from "@/lib/format";

/**
 * Relative timestamp. `now` is null during prerender/hydration, so the server
 * HTML carries only the machine-readable dateTime and the text fills in after mount.
 */
export function RelativeTime({ iso, now, className }: { iso: string; now: number | null; className?: string }) {
  return (
    <time dateTime={iso} title={now === null ? undefined : fullDate(iso)} className={className}>
      {now === null ? "" : relativeTime(iso, now)}
    </time>
  );
}
