import { CATEGORY_LABELS, type Category, type FeedItem } from "@/lib/types";
import type { BookmarkMap, ReadMap } from "@/lib/storage";
import { CheckAllIcon } from "@/components/icons";
import { EmptyState } from "@/components/EmptyState";
import { ItemRow } from "@/components/ItemRow";

export const PAGE_SIZE = 30;

interface CategoryColumnProps {
  category: Category;
  /** Every item in this column after search filtering (not just the rendered page). */
  items: FeedItem[];
  total: number;
  /** How many of `items` to render. */
  limit: number;
  searching: boolean;
  query: string;
  read: ReadMap;
  bookmarks: BookmarkMap;
  mounted: boolean;
  now: number | null;
  /** Hidden below lg unless it is the active tab. */
  active: boolean;
  /** Below lg this column is a tabpanel; at lg+ (or before hydration) a plain section. */
  asTabPanel: boolean;
  onOpen: (id: string) => void;
  onToggleBookmark: (item: FeedItem) => void;
  onMarkAllRead: (ids: string[]) => void;
  onShowMore: (category: Category) => void;
}

/** One category as an independently scrolling column (a tab panel on mobile). */
export function CategoryColumn({
  category,
  items,
  total,
  limit,
  searching,
  query,
  read,
  bookmarks,
  mounted,
  now,
  active,
  asTabPanel,
  onOpen,
  onToggleBookmark,
  onMarkAllRead,
  onShowMore,
}: CategoryColumnProps) {
  const label = CATEGORY_LABELS[category];
  const unread = items.reduce((n, it) => (read[it.id] ? n : n + 1), 0);
  const headingId = `col-${category}`;
  const shown = items.length > limit ? items.slice(0, limit) : items;
  const remaining = items.length - shown.length;

  return (
    <section
      id={`panel-${category}`}
      {...(asTabPanel ? { role: "tabpanel", "aria-labelledby": `tab-${category}` } : { "aria-labelledby": headingId })}
      className={`${active ? "flex" : "hidden"} min-w-0 flex-col lg:flex lg:min-h-0`}
    >
      <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line bg-surface px-4 py-2.5 lg:px-3.5">
        <h2 id={headingId} className="shrink-0 text-[15px] font-bold tracking-tight">
          {label}
        </h2>
        <span
          className="shrink-0 font-mono text-xs text-muted"
          aria-label={searching ? `전체 ${total}건 중 ${items.length}건 일치` : `${total}건`}
        >
          {searching ? `${items.length}/${total}` : total}
        </span>
        {mounted && unread > 0 && unread < items.length && (
          <span className="shrink-0 font-mono text-[11px] text-accent-ink" aria-label={`읽지 않은 글 ${unread}건`}>
            새 글 {unread}
          </span>
        )}
        <button
          type="button"
          disabled={!mounted || unread === 0}
          onClick={() => onMarkAllRead(items.map((it) => it.id))}
          className="ml-auto flex h-7 min-w-0 items-center gap-1 rounded-md px-2 text-xs whitespace-nowrap text-muted transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-60"
        >
          <CheckAllIcon width={14} height={14} className="shrink-0" />
          {searching ? "검색 결과 모두 읽음" : "모두 읽음"}
        </button>
      </header>

      <div data-column-scroller className="scroll-quiet lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {shown.length > 0 ? (
          <>
            <ul>
              {shown.map((it) => (
                <ItemRow
                  key={it.id}
                  item={it}
                  isRead={!!read[it.id]}
                  isBookmarked={!!bookmarks[it.id]}
                  now={now}
                  onOpen={onOpen}
                  onToggleBookmark={onToggleBookmark}
                />
              ))}
            </ul>
            {remaining > 0 && (
              <div className="p-3">
                <button
                  type="button"
                  onClick={() => onShowMore(category)}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-line-strong text-[13px] text-muted transition-colors hover:border-accent hover:text-fg"
                >
                  더 보기
                  <span className="font-mono text-[11px] text-faint">
                    남은 글 {remaining}
                  </span>
                </button>
              </div>
            )}
          </>
        ) : searching ? (
          <EmptyState title="일치하는 글이 없습니다">
            ‘{query}’이(가) 들어간 {label} 글이 없습니다. 다른 단어로 검색해 보세요.
          </EmptyState>
        ) : (
          <EmptyState title="아직 수집된 글이 없습니다">다음 수집 때 최근 30일 안의 {label} 글이 여기에 표시됩니다.</EmptyState>
        )}
      </div>
    </section>
  );
}
