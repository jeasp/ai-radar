import type { FeedItem } from "@/lib/types";
import { compactNumber } from "@/lib/format";

/** Numeric signals from GitHub / Hugging Face, rendered as compact mono tags. */
export function MetaBadges({ meta }: { meta: FeedItem["meta"] }) {
  if (!meta) return null;
  const badges: { key: string; text: string; label: string; strong?: boolean }[] = [];

  if (meta.stars != null) badges.push({ key: "stars", text: `★ ${compactNumber(meta.stars)}`, label: `스타 ${meta.stars.toLocaleString("ko-KR")}개` });
  if (meta.starsToday != null)
    badges.push({ key: "today", text: `+${compactNumber(meta.starsToday)} 오늘`, label: `오늘 스타 ${meta.starsToday}개`, strong: true });
  if (meta.upvotes != null) badges.push({ key: "upvotes", text: `▲ ${compactNumber(meta.upvotes)}`, label: `추천 ${meta.upvotes}개` });
  if (meta.likes != null) badges.push({ key: "likes", text: `♥ ${compactNumber(meta.likes)}`, label: `좋아요 ${meta.likes}개` });
  if (meta.downloads != null) badges.push({ key: "downloads", text: `↓ ${compactNumber(meta.downloads)}`, label: `다운로드 ${meta.downloads}회` });
  if (meta.language) badges.push({ key: "lang", text: meta.language, label: `언어 ${meta.language}` });

  if (badges.length === 0) return null;

  return (
    <ul className="mt-1.5 flex flex-wrap gap-1 font-mono text-[11px] leading-none">
      {badges.map((b) => (
        <li
          key={b.key}
          title={b.label}
          className={
            b.strong
              ? "rounded-sm bg-accent-soft px-1.5 py-1 text-accent-ink"
              : "rounded-sm border border-line px-1.5 py-[3px] text-muted"
          }
        >
          <span aria-hidden>{b.text}</span>
          <span className="sr-only">{b.label}</span>
        </li>
      ))}
    </ul>
  );
}
