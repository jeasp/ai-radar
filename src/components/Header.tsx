"use client";

import { useEffect, useRef } from "react";
import { BookmarkIcon, CloseIcon } from "@/components/icons";
import { RadarMark } from "@/components/RadarMark";
import { RelativeTime } from "@/components/RelativeTime";
import { ThemeToggle } from "@/components/ThemeToggle";
import { fullDate, isNeverRun } from "@/lib/format";

export type View = "feed" | "bookmarks";

interface HeaderProps {
  generatedAt: string;
  isSample: boolean;
  now: number | null;
  query: string;
  onQueryChange: (q: string) => void;
  /** Matches in the current view while searching. */
  matchCount: number;
  view: View;
  onViewChange: (v: View) => void;
  bookmarkCount: number;
  mounted: boolean;
}

export function Header({
  generatedAt,
  isSample,
  now,
  query,
  onQueryChange,
  matchCount,
  view,
  onViewChange,
  bookmarkCount,
  mounted,
}: HeaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  // "/" jumps to search from anywhere, as in most scan-heavy tools.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const neverRun = isNeverRun(generatedAt);
  const searching = query.trim().length > 0;

  return (
    <header className="scanlines border-b border-line bg-surface">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 px-4 py-2.5 lg:flex-nowrap lg:px-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <RadarMark />
          <h1 className="text-[17px] leading-none font-extrabold tracking-tight whitespace-nowrap">AI 레이더</h1>
          <p className="min-w-0 truncate font-mono text-[11px] text-muted">
            {neverRun ? (
              "수집 기록 없음"
            ) : (
              <>
                <span className="sr-only">마지막 수집 </span>
                <span aria-hidden>갱신 </span>
                <RelativeTime iso={generatedAt} now={now} />
                {now !== null && <span className="hidden sm:inline"> ({fullDate(generatedAt)})</span>}
              </>
            )}
          </p>
          {isSample && (
            <span
              className="shrink-0 rounded-sm border border-dashed border-danger/60 px-1.5 py-0.5 font-mono text-[10px] text-danger"
              title="data/items.json이 비어 있어 개발용 샘플을 보여 주는 중"
            >
              샘플 데이터
            </span>
          )}
        </div>

        <div className="order-last w-full lg:order-none lg:ml-auto lg:w-auto lg:max-w-md lg:flex-1">
          <div className="flex h-9 items-center gap-2 rounded-md border border-line-strong bg-bg px-2.5 transition-colors focus-within:border-accent">
            <label htmlFor="radar-search" className="flex shrink-0 cursor-text items-center">
              <span aria-hidden className="font-mono text-sm text-accent">
                &gt;
              </span>
              <span className="sr-only">모든 분류에서 검색</span>
            </label>
            <input
              id="radar-search"
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  onQueryChange("");
                  e.currentTarget.blur();
                }
              }}
              placeholder="제목, 요약, 소스 검색"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-sm text-fg placeholder:text-faint focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {/* Outside the label so they do not join the input's accessible name. */}
            <output htmlFor="radar-search" aria-live="polite" className="shrink-0 font-mono text-[11px] text-accent-ink empty:hidden">
              {searching && (
                <>
                  <span className="sr-only">검색 결과 </span>
                  {matchCount}건
                </>
              )}
            </output>
            {searching ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange("");
                    inputRef.current?.focus();
                  }}
                  aria-label="검색어 지우기"
                  className="-mr-1 grid size-6 place-items-center rounded text-muted hover:text-fg"
                >
                  <CloseIcon width={12} height={12} />
                </button>
              </>
            ) : (
              <kbd className="hidden shrink-0 rounded-sm border border-line px-1 font-mono text-[10px] text-faint sm:block">/</kbd>
            )}
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1 lg:ml-0">
          <div role="group" aria-label="보기" className="flex rounded-md border border-line-strong p-0.5 text-[13px]">
            <button
              type="button"
              aria-pressed={view === "feed"}
              onClick={() => onViewChange("feed")}
              className={`h-7 rounded-[5px] px-2.5 transition-colors ${view === "feed" ? "bg-raised font-semibold text-fg" : "text-muted hover:text-fg"}`}
            >
              피드
            </button>
            <button
              type="button"
              aria-pressed={view === "bookmarks"}
              title="북마크"
              onClick={() => onViewChange("bookmarks")}
              className={`flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 transition-colors ${
                view === "bookmarks" ? "bg-raised font-semibold text-fg" : "text-muted hover:text-fg"
              }`}
            >
              <BookmarkIcon width={13} height={13} filled={view === "bookmarks"} className={view === "bookmarks" ? "text-accent" : ""} />
              <span className="sr-only sm:not-sr-only">북마크</span>
              {mounted && bookmarkCount > 0 && <span className="font-mono text-[11px] text-accent-ink">{bookmarkCount}</span>}
            </button>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
