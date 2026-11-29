import type { FeedItem } from "@/lib/types";

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

/** "방금 전", "12분 전", "3시간 전", "2일 전", then a short date. */
export function relativeTime(iso: string, now: number): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const diff = now - t;
  if (diff < MIN) return "방금 전";
  if (diff < HOUR) return `${Math.floor(diff / MIN)}분 전`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`;
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}일 전`;
  return shortDate(iso);
}

const shortDateFmt = new Intl.DateTimeFormat("ko-KR", {
  month: "numeric",
  day: "numeric",
  timeZone: "Asia/Seoul",
});

const fullFmt = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Seoul",
});

export function shortDate(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : shortDateFmt.format(t);
}

export function fullDate(iso: string): string {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? "" : fullFmt.format(t);
}

/** True for the collector's placeholder (epoch) or a missing time. */
export function isNeverRun(iso: string | undefined): boolean {
  if (!iso) return true;
  const t = Date.parse(iso);
  return Number.isNaN(t) || t < Date.UTC(2000, 0, 1);
}

/** 1234 -> "1.2k", 2400000 -> "2.4M". Deterministic, locale-free. */
export function compactNumber(n: number): string {
  const abs = Math.abs(n);
  const fmt = (v: number, unit: string) => `${v >= 100 ? Math.round(v) : Math.round(v * 10) / 10}${unit}`;
  if (abs >= 1_000_000) return fmt(n / 1_000_000, "M");
  if (abs >= 1_000) return fmt(n / 1_000, "k");
  return String(n);
}

/* ---------- search ---------- */

export function toTerms(query: string): string[] {
  return query.toLowerCase().split(/\s+/).filter(Boolean);
}

export function haystack(item: FeedItem): string {
  return [item.title, item.excerpt, item.sourceName, item.summary?.titleKo, item.summary?.summaryKo]
    .filter(Boolean)
    .join("\n")
    .toLowerCase();
}

export function matches(item: FeedItem, terms: string[], cache?: Map<string, string>): boolean {
  if (terms.length === 0) return true;
  let text = cache?.get(item.id);
  if (text === undefined) {
    text = haystack(item);
    cache?.set(item.id, text);
  }
  return terms.every((t) => text.includes(t));
}
