import { CATEGORY_LABELS, type Category, type FeedItem } from "@/lib/types";
import type { BookmarkMap, ReadMap } from "@/lib/storage";
import { CheckAllIcon } from "@/components/icons";
import { EmptyState } from "@/components/EmptyState";
import { ItemRow } from "@/components/ItemRow";

interface CategoryColumnProps {
  category: Category;
  items: FeedItem[];
  total: number;
  searching: boolean;
  query: string;
  read: ReadMap;
  bookmarks: BookmarkMap;
  mounted: boolean;
  now: number | null;
  /** Hidden below lg unless it is the active tab. */
  active: boolean;
  onOpen: (id: string) => void;
  onToggleBookmark: (item: FeedItem) => void;
  onMarkAllRead: (ids: string[]) => void;
}

/** One category as an independently scrolling column (a tab panel on mobile). */
export function CategoryColumn({
  category,
  items,
  total,
  searching,
  query,
  read,
  bookmarks,
  mounted,
  now,
  active,
  onOpen,
  onToggleBookmark,
  onMarkAllRead,
}: CategoryColumnProps) {
  const label = CATEGORY_LABELS[category];
  const unread = items.reduce((n, it) => (read[it.id] ? n : n + 1), 0);
  const headingId = `col-${category}`;

  return (
    <section
      id={`panel-${category}`}
      role="tabpanel"
      aria-labelledby={headingId}
      className={`${active ? "flex" : "hidden"} min-w-0 flex-col lg:flex lg:min-h-0`}
    >
      <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2.5 lg:px-3.5">
        <h2 id={headingId} className="text-[15px] font-bold tracking-tight">
          {label}
        </h2>
        <span className="font-mono text-xs text-muted" aria-label={searching ? `전체 ${total}건 중 ${items.length}건 일치` : `${total}건`}>
          {searching ? `${items.length}/${total}` : total}
        </span>
        {mounted && unread > 0 && unread < items.length && (
          <span className="font-mono text-[11px] text-accent-ink" aria-label={`읽지 않은 글 ${unread}건`}>
            새 글 {unread}
          </span>
        )}
        <button
          type="button"
          disabled={!mounted || unread === 0}
          onClick={() => onMarkAllRead(items.map((it) => it.id))}
          className="ml-auto flex h-7 items-center gap-1 rounded-md px-2 text-xs text-muted transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40"
        >
          <CheckAllIcon width={14} height={14} />
          모두 읽음
        </button>
      </header>

      <div className="scroll-quiet lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {items.length > 0 ? (
          <ul>
            {items.map((it) => (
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
