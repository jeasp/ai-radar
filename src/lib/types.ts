// Shared data contract between the collector (scripts/) and the UI (src/app, src/components).
// Changing this file affects both sides — coordinate before editing.

export type Category = "news" | "papers" | "opensource" | "korean";

export const CATEGORY_LABELS: Record<Category, string> = {
  news: "뉴스·블로그",
  papers: "논문",
  opensource: "오픈소스",
  korean: "한국어",
};

export interface FeedItem {
  /** Stable id: hash of the canonical URL. Same article => same id across runs. */
  id: string;
  title: string;
  /** Canonical link to the original article / paper / repo / model. */
  url: string;
  sourceId: string;
  sourceName: string;
  category: Category;
  /** ISO 8601. For snapshot sources (trending repos/models) use the first time it was seen. */
  publishedAt: string;
  /** ISO 8601, first time the collector saw this item. Never overwritten on later runs. */
  collectedAt: string;
  /** Plain text (no HTML), at most ~300 chars. */
  excerpt?: string;
  author?: string;
  imageUrl?: string;
  /** Extra numbers for opensource / papers items. */
  meta?: {
    stars?: number;
    starsToday?: number;
    likes?: number;
    downloads?: number;
    upvotes?: number;
    language?: string;
  };
  /** Filled in phase 4 (AI summary). Absent until an API key is configured. */
  summary?: {
    titleKo?: string;
    summaryKo: string;
    model: string;
    generatedAt: string;
  };
}

export interface SourceStatus {
  id: string;
  name: string;
  category: Category;
  ok: boolean;
  /** Raw items returned by this source in the latest run (before retention/cap). */
  fetchedCount: number;
  /** Items from this source actually stored in items.json after retention and the per-source cap. */
  keptCount: number;
  /** publishedAt of the newest stored item from this source. */
  newestPublishedAt?: string;
  /** ok, but nothing stored or the newest item is older than 14 days — the source may be silently broken. */
  stale?: boolean;
  error?: string;
  lastSuccessAt?: string;
}

export interface FeedData {
  /** ISO 8601 time of the latest collector run. */
  generatedAt: string;
  /** Sorted by publishedAt, newest first. Only the last 30 days. */
  items: FeedItem[];
  sources: SourceStatus[];
}
