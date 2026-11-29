import itemsJson from "../../data/items.json";
import sampleJson from "../../data/sample-items.json";
import type { FeedData } from "@/lib/types";

export interface LoadedFeed {
  data: FeedData;
  /** True only in `next dev` when data/items.json has no items yet. */
  isSample: boolean;
}

/**
 * Build-time load of the collector output. The JSON is bundled into the
 * prerendered page, so the site stays fully static.
 *
 * In development the collector may not have produced anything yet, so an empty
 * items.json falls back to the hand-written fixture. Production never does.
 */
export function getFeed(): LoadedFeed {
  const real = itemsJson as unknown as FeedData;
  if (real.items.length === 0 && process.env.NODE_ENV === "development") {
    return { data: sampleJson as unknown as FeedData, isSample: true };
  }
  return { data: real, isSample: false };
}
