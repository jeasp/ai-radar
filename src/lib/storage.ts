import { useSyncExternalStore } from "react";
import type { FeedItem } from "@/lib/types";

// Every localStorage access goes through these two helpers: storage can be
// disabled, full, or throw on access (Safari private mode, blocked cookies).
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Keep working from memory for this session.
  }
}

export interface Store<T> {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => T;
  getServerSnapshot: () => T;
  set: (update: (prev: T) => T) => void;
}

/**
 * A tiny external store backed by localStorage. The server snapshot is always
 * `initial`, so the prerendered HTML and the hydration pass agree; the stored
 * value is applied right after hydration.
 */
export function createStore<T>(
  key: string,
  initial: T,
  parse: (raw: unknown) => T | null,
  serialize: (value: T) => string = JSON.stringify,
): Store<T> {
  let value: T | undefined;
  const listeners = new Set<() => void>();

  function load(): T {
    if (value === undefined) {
      let parsed: T | null = null;
      const raw = readStorage(key);
      if (raw !== null) {
        try {
          parsed = parse(raw.startsWith("{") || raw.startsWith("[") ? JSON.parse(raw) : raw);
        } catch {
          parsed = null;
        }
      }
      value = parsed ?? initial;
    }
    return value;
  }

  function emit() {
    listeners.forEach((l) => l());
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) {
          value = undefined;
          listener();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: load,
    getServerSnapshot: () => initial,
    set(update) {
      value = update(load());
      writeStorage(key, serialize(value));
      emit();
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

/* ---------- concrete stores ---------- */

export type Theme = "dark" | "light";
export const THEME_KEY = "ai-radar:theme";

export const themeStore = createStore<Theme>(
  THEME_KEY,
  "dark",
  (raw) => (raw === "light" || raw === "dark" ? raw : null),
  (v) => v,
);

/** id -> 1. Pruned to ids that still exist whenever it is written. */
export type ReadMap = Record<string, 1>;

export const readStore = createStore<ReadMap>("ai-radar:read", {}, (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: ReadMap = {};
  for (const k of Object.keys(raw)) out[k] = 1;
  return out;
});

export interface Bookmark {
  /** Full snapshot, so the bookmark outlives the 30-day data window. */
  item: FeedItem;
  savedAt: string;
}
export type BookmarkMap = Record<string, Bookmark>;

function isBookmark(v: unknown): v is Bookmark {
  if (!v || typeof v !== "object") return false;
  const b = v as Partial<Bookmark>;
  const it = b.item as Partial<FeedItem> | undefined;
  return (
    typeof b.savedAt === "string" &&
    !!it &&
    typeof it.id === "string" &&
    typeof it.title === "string" &&
    typeof it.url === "string" &&
    /^https?:\/\//i.test(it.url) &&
    typeof it.category === "string" &&
    typeof it.publishedAt === "string"
  );
}

export const bookmarkStore = createStore<BookmarkMap>("ai-radar:bookmarks", {}, (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: BookmarkMap = {};
  for (const [k, v] of Object.entries(raw)) if (isBookmark(v)) out[k] = v;
  return out;
});

/* ---------- mount / clock ---------- */

const noopSubscribe = () => () => {};

/** false during prerender and hydration, true afterwards. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

function subscribeMinute(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  const onVisible = () => document.visibilityState === "visible" && cb();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

function currentMinute() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

/** Current time rounded to the minute; null until after hydration. */
export function useNow(): number | null {
  return useSyncExternalStore(subscribeMinute, currentMinute, () => null);
}

/* ---------- layout ---------- */

/** Matches Tailwind's `lg` breakpoint: 4 columns at and above it, tabs below. */
const DESKTOP_QUERY = "(min-width: 1024px)";

function subscribeDesktop(cb: () => void) {
  const m = window.matchMedia(DESKTOP_QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}

/** true at lg and above, false below, null during prerender/hydration. */
export function useIsDesktop(): boolean | null {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => null,
  );
}
