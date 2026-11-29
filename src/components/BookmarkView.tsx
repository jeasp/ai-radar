import type { FeedItem } from "@/lib/types";
import type { ReadMap } from "@/lib/storage";
import { EmptyState } from "@/components/EmptyState";
import { ItemRow } from "@/components/ItemRow";

interface BookmarkViewProps {
  items: FeedItem[];
  total: number;
  searching: boolean;
  query: string;
  read: ReadMap;
  mounted: boolean;
  now: number | null;
  onOpen: (id: string) => void;
  onToggleBookmark: (item: FeedItem) => void;
}

/** Saved items across every category, newest save first. */
export function BookmarkView({ items, total, searching, query, read, mounted, now, onOpen, onToggleBookmark }: BookmarkViewProps) {
  return (
    <section aria-labelledby="bookmarks-heading" className="flex min-w-0 flex-col lg:min-h-0 lg:flex-1">
      <div className="scroll-quiet lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl lg:border-x lg:border-line">
          <header className="flex items-center gap-2 border-b border-line bg-surface px-4 py-2.5 lg:px-3.5">
            <h2 id="bookmarks-heading" className="text-[15px] font-bold tracking-tight">
              북마크
            </h2>
            {mounted && (
              <span className="font-mono text-xs text-muted">{searching ? `${items.length}/${total}` : total}</span>
            )}
          </header>

          {!mounted ? null : items.length > 0 ? (
            <ul>
              {items.map((it) => (
                <ItemRow
                  key={it.id}
                  item={it}
                  isRead={!!read[it.id]}
                  isBookmarked
                  showCategory
                  now={now}
                  onOpen={onOpen}
                  onToggleBookmark={onToggleBookmark}
                />
              ))}
            </ul>
          ) : searching && total > 0 ? (
            <EmptyState title="일치하는 북마크가 없습니다">‘{query}’이(가) 들어간 북마크가 없습니다.</EmptyState>
          ) : (
            <EmptyState title="저장한 글이 없습니다">
              글 오른쪽의 북마크 버튼을 누르면 여기에 모입니다. 30일이 지나 피드에서 빠진 글도 계속 남습니다.
            </EmptyState>
          )}
        </div>
      </div>
    </section>
  );
}
