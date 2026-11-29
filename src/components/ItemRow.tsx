import { memo } from "react";
import { CATEGORY_LABELS, type FeedItem } from "@/lib/types";
import { BookmarkIcon } from "@/components/icons";
import { MetaBadges } from "@/components/MetaBadges";
import { RelativeTime } from "@/components/RelativeTime";

interface ItemRowProps {
  item: FeedItem;
  isRead: boolean;
  isBookmarked: boolean;
  now: number | null;
  /** Show the category next to the source (mixed lists such as bookmarks). */
  showCategory?: boolean;
  onOpen: (id: string) => void;
  onToggleBookmark: (item: FeedItem) => void;
}

/**
 * One feed entry. The lit blip marks unread items; opening the link marks the
 * item read, which turns the blip off and quiets the title.
 */
export const ItemRow = memo(function ItemRow({
  item,
  isRead,
  isBookmarked,
  now,
  showCategory,
  onOpen,
  onToggleBookmark,
}: ItemRowProps) {
  const summary = item.summary;
  const body = summary?.summaryKo ?? item.excerpt;
  const open = () => onOpen(item.id);

  return (
    <li
      data-read={isRead || undefined}
      className="group relative border-b border-line px-4 py-3 transition-colors hover:bg-raised/60 lg:px-3.5"
    >
      <div className="flex items-center gap-2 pr-8 font-mono text-[11px] leading-4">
        <span
          aria-hidden
          className={
            isRead ? "size-1.5 shrink-0 rounded-full border border-rule" : "size-1.5 shrink-0 rounded-full bg-accent shadow-glow"
          }
        />
        <span className={`min-w-0 truncate ${isRead ? "text-muted" : "text-accent-ink"}`}>{item.sourceName}</span>
        {showCategory && <span className="shrink-0 text-faint">{CATEGORY_LABELS[item.category] ?? item.category}</span>}
        <RelativeTime iso={item.publishedAt} now={now} className="ml-auto shrink-0 text-faint" />
      </div>

      <h3 className="mt-1 pr-8 text-[15px] leading-snug font-semibold [overflow-wrap:anywhere]">
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={open}
          onAuxClick={(e) => e.button === 1 && open()}
          className={`before:absolute before:inset-0 before:content-[''] focus-visible:outline-none focus-visible:before:outline-2 focus-visible:before:-outline-offset-2 focus-visible:before:outline-accent ${
            isRead ? "font-medium text-muted" : "text-fg"
          }`}
        >
          {item.title}
        </a>
      </h3>

      {summary?.titleKo && (
        <p className={`mt-0.5 text-[14px] leading-snug ${isRead ? "text-faint" : "text-fg/85"}`}>{summary.titleKo}</p>
      )}

      {body && (
        <p className={`mt-1 line-clamp-2 text-[13px] leading-relaxed ${isRead ? "text-faint" : "text-muted"}`}>
          {summary && (
            <span className="mr-1.5 rounded-sm bg-accent-soft px-1 py-px align-[1px] font-mono text-[10px] text-accent-ink" title={`${summary.model} 요약`}>
              AI 요약
            </span>
          )}
          {body}
        </p>
      )}

      <MetaBadges meta={item.meta} />

      <button
        type="button"
        onClick={() => onToggleBookmark(item)}
        aria-pressed={isBookmarked}
        aria-label={isBookmarked ? "북마크 해제" : "북마크에 추가"}
        title={isBookmarked ? "북마크 해제" : "북마크에 추가"}
        className={`absolute top-2 right-2 z-10 grid size-8 place-items-center rounded-md transition-colors hover:bg-raised ${
          isBookmarked
            ? "text-accent"
            : "text-faint hover:text-fg can-hover:opacity-0 can-hover:group-hover:opacity-100 can-hover:group-focus-within:opacity-100"
        }`}
      >
        <BookmarkIcon filled={isBookmarked} />
      </button>
    </li>
  );
});
