"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import type { Category, FeedData, FeedItem } from "@/lib/types";
import { bookmarkStore, readStore, useIsDesktop, useMounted, useNow, useStore } from "@/lib/storage";
import { matches, toTerms } from "@/lib/format";
import { BookmarkView } from "@/components/BookmarkView";
import { CategoryColumn, PAGE_SIZE } from "@/components/CategoryColumn";
import { CategoryTabs } from "@/components/CategoryTabs";
import { Header, type View } from "@/components/Header";
import { SourceFooter } from "@/components/SourceFooter";

const CATEGORIES: Category[] = ["news", "papers", "opensource", "korean"];

function byNewest(a: FeedItem, b: FeedItem) {
  return (Date.parse(b.publishedAt) || 0) - (Date.parse(a.publishedAt) || 0);
}

/**
 * Client shell: owns search, view, tab, read state and bookmarks. Everything
 * storage- or clock-dependent starts from the server snapshot (nothing read, no
 * bookmarks, no relative times) and fills in after hydration.
 */
export function Dashboard({ data, isSample }: { data: FeedData; isSample: boolean }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("feed");
  const [tab, setTab] = useState<Category>("news");

  const read = useStore(readStore);
  const bookmarks = useStore(bookmarkStore);
  const mounted = useMounted();
  const now = useNow();
  const isDesktop = useIsDesktop();

  // Per-column render limit ("더 보기"). Tied to the query it was raised for, so
  // a new search starts every column back at one page without an effect.
  const [paging, setPaging] = useState<{ query: string; limits: Partial<Record<Category, number>> }>({ query: "", limits: {} });

  const deferredQuery = useDeferredValue(query);
  const terms = useMemo(() => toTerms(deferredQuery), [deferredQuery]);
  const searching = terms.length > 0;
  const textCache = useMemo(() => new Map<string, string>(), []);

  const grouped = useMemo(() => {
    const out = Object.fromEntries(CATEGORIES.map((c) => [c, [] as FeedItem[]])) as Record<Category, FeedItem[]>;
    for (const it of data.items) out[it.category]?.push(it);
    for (const c of CATEGORIES) out[c].sort(byNewest);
    return out;
  }, [data.items]);

  const filtered = useMemo(() => {
    const out = {} as Record<Category, FeedItem[]>;
    for (const c of CATEGORIES) out[c] = searching ? grouped[c].filter((it) => matches(it, terms, textCache)) : grouped[c];
    return out;
  }, [grouped, terms, searching, textCache]);

  const liveById = useMemo(() => new Map(data.items.map((it) => [it.id, it])), [data.items]);

  // Bookmarks keep their own snapshot; prefer the fresh copy while it is still in the feed.
  const bookmarkItems = useMemo(
    () =>
      Object.values(bookmarks)
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
        .map((b) => liveById.get(b.item.id) ?? b.item),
    [bookmarks, liveById],
  );
  const shownBookmarks = useMemo(
    () => (searching ? bookmarkItems.filter((it) => matches(it, terms)) : bookmarkItems),
    [bookmarkItems, searching, terms],
  );

  const markRead = useCallback(
    (ids: string[]) => {
      readStore.set((prev) => {
        // Prune ids that left both the feed and the bookmarks, so storage stays small.
        const next: Record<string, 1> = {};
        const bm = bookmarkStore.getSnapshot();
        for (const id of Object.keys(prev)) if (liveById.has(id) || bm[id]) next[id] = 1;
        for (const id of ids) next[id] = 1;
        return next;
      });
    },
    [liveById],
  );
  const openItem = useCallback((id: string) => markRead([id]), [markRead]);

  const toggleBookmark = useCallback((item: FeedItem) => {
    bookmarkStore.set((prev) => {
      const next = { ...prev };
      if (next[item.id]) delete next[item.id];
      else next[item.id] = { item, savedAt: new Date().toISOString() };
      return next;
    });
  }, []);

  const limitFor = (c: Category) => (paging.query === deferredQuery ? (paging.limits[c] ?? PAGE_SIZE) : PAGE_SIZE);
  const showMore = useCallback(
    (c: Category) =>
      setPaging((prev) => {
        const limits = prev.query === deferredQuery ? prev.limits : {};
        return { query: deferredQuery, limits: { ...limits, [c]: (limits[c] ?? PAGE_SIZE) + PAGE_SIZE } };
      }),
    [deferredQuery],
  );

  // Mobile: the page itself scrolls, so a new tab starts at the top of its panel
  // (the sticky header + tabs sit at scrollY 0).
  const changeTab = useCallback((c: Category) => {
    setTab(c);
    try {
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, 0);
    }
  }, []);

  const counts = useMemo(
    () => Object.fromEntries(CATEGORIES.map((c) => [c, filtered[c].length])) as Record<Category, number>,
    [filtered],
  );
  const matchCount = view === "bookmarks" ? shownBookmarks.length : CATEGORIES.reduce((n, c) => n + counts[c], 0);

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <div className="sticky top-0 z-30 lg:static">
        <Header
          generatedAt={data.generatedAt}
          isSample={isSample}
          now={now}
          query={query}
          onQueryChange={setQuery}
          matchCount={matchCount}
          view={view}
          onViewChange={setView}
          bookmarkCount={bookmarkItems.length}
          mounted={mounted}
        />
        {view === "feed" && <CategoryTabs categories={CATEGORIES} active={tab} counts={counts} onChange={changeTab} />}
      </div>

      <main className="flex flex-1 flex-col lg:min-h-0">
        {view === "feed" ? (
          <div className="flex flex-1 flex-col lg:grid lg:min-h-0 lg:grid-cols-4 lg:grid-rows-1 lg:divide-x lg:divide-line">
            {CATEGORIES.map((c) => (
              <CategoryColumn
                key={c}
                category={c}
                items={filtered[c]}
                total={grouped[c].length}
                limit={limitFor(c)}
                searching={searching}
                query={deferredQuery.trim()}
                read={read}
                bookmarks={bookmarks}
                mounted={mounted}
                now={now}
                active={tab === c}
                asTabPanel={isDesktop === false}
                onOpen={openItem}
                onToggleBookmark={toggleBookmark}
                onMarkAllRead={markRead}
                onShowMore={showMore}
              />
            ))}
          </div>
        ) : (
          <BookmarkView
            items={shownBookmarks}
            total={bookmarkItems.length}
            searching={searching}
            query={deferredQuery.trim()}
            read={read}
            mounted={mounted}
            now={now}
            onOpen={openItem}
            onToggleBookmark={toggleBookmark}
          />
        )}
      </main>

      <SourceFooter sources={data.sources} items={data.items} now={now} />
    </div>
  );
}
