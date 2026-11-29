import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { load } from "cheerio/slim";

import { SOURCES, type SourceConfig } from "@/config/sources";
import type { FeedData, FeedItem, SourceStatus } from "@/lib/types";

const DATA_PATH = resolve("data/items.json");
const TIMEOUT_MS = 20_000;
const DAY_MS = 24 * 60 * 60 * 1_000;
const RETENTION_MS = 30 * DAY_MS;
const STALE_AFTER_MS = 14 * DAY_MS;
const MAX_PUBLICATION_AGE_MS = 365 * DAY_MS;
const MAX_ITEMS_PER_SOURCE = 30;
const USER_AGENT = "Mozilla/5.0 (compatible; feed-collector/1.0)";

type DraftItem = {
  title?: string;
  url?: string;
  publicationDates?: (string | undefined)[];
  excerpt?: string;
  author?: string;
  meta?: FeedItem["meta"];
};

type FetchStatus = Omit<SourceStatus, "keptCount" | "newestPublishedAt" | "stale">;
type Collection = { status: FetchStatus; items: FeedItem[] };

function cleanWhitespace(value = ""): string {
  return value.replace(/\s+/g, " ").trim();
}

function plainText(value = ""): string {
  if (/[<&]/.test(value)) {
    const $ = load(value, {}, false);
    $("script, style, template, noscript").remove();
    $("br").replaceWith(" ");
    $("p, div, li, blockquote, h1, h2, h3, h4, h5, h6").append(" ");
    value = $.root().text();
  }
  return cleanWhitespace(value);
}

function canonicalUrl(value: string | undefined, base: string): string | undefined {
  if (!value?.trim()) return undefined;

  let url: URL;
  try {
    url = new URL(value, base);
  } catch {
    return undefined;
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    return undefined;
  }

  for (const key of Array.from(url.searchParams.keys())) {
    if (/^(?:utm_|ref$)/i.test(key)) url.searchParams.delete(key);
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, "")}${url.search}`;
}

function isoDate(value: string | undefined, offset: "Z" | "+09:00", now: number): string | undefined {
  const input = cleanWhitespace(value);
  if (!input) return undefined;

  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)\s*(Z|[+-]\d{2}(?::?\d{2})?)?)?$/i.exec(input);
  let zoned: string;
  if (iso) {
    const [, day, time = "00:00:00", zone = offset] = iso;
    const fullZone = zone.length === 3 ? `${zone}:00` : zone;
    zoned = `${day}T${time}${fullZone}`;
  } else {
    const legacy = input.replace(/\s*\([^()]*\)$/, "").replace(/\bKST\b/gi, "GMT+09:00");
    const hasZone = /\b(?:Z|UT|UTC|GMT|[ECMP][SD]T)\b|\dZ\b|:\d{2}(?:\.\d+)?\s*(?:[AP]M\s*)?[+-]\d{2}(?::?\d{2})?(?:\s|$)/i.test(legacy);
    zoned = hasZone ? legacy : `${legacy} ${offset === "Z" ? "GMT" : "GMT+09:00"}`;
  }

  const milliseconds = Date.parse(zoned);
  if (!Number.isFinite(milliseconds) || milliseconds < now - MAX_PUBLICATION_AGE_MS ||
      milliseconds > now + DAY_MS) {
    return undefined;
  }
  return new Date(milliseconds).toISOString();
}

function isSnapshot(sourceId: string): boolean {
  return sourceId === "github-trending" || sourceId === "hf-models";
}

function keywordPattern(keywords: string[] | undefined): RegExp | undefined {
  if (!keywords?.length) return undefined;
  const terms = keywords.map((keyword) => {
    const term = keyword.toLowerCase();
    if (term === "ai") return "\\b(?:gen)?ais?\\b";
    if (term === "gpt" || term === "llm") return term;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return /^[a-z]{1,4}$/.test(term) ? `\\b${escaped}\\b` : escaped;
  });
  return new RegExp(terms.join("|"), "i");
}

function localName(name: string): string {
  return name.slice(name.lastIndexOf(":") + 1);
}

function parseFeed(body: string): DraftItem[] {
  const $ = load(body, { xml: true });
  const root = $.root().children().first();
  const rootName = localName(root.get(0)?.name ?? "");
  const atom = rootName === "feed";
  const feed = atom ? root : root.children("channel").first();
  if (!feed.length || (!atom && rootName !== "rss")) {
    throw new Error("Expected an RSS or Atom feed");
  }

  const entryName = atom ? "entry" : "item";
  return feed.children().filter((_, node) => localName(node.name) === entryName).map((_, entry) => {
    const children = $(entry).children();
    const field = (name: string) => children.filter((_, node) =>
      atom ? localName(node.name) === name : node.name === name,
    );
    const text = (name: string) => field(name).first().text();
    const author = field("author").first();

    if (atom) {
      const content = (name: string) => {
        const element = field(name).first();
        return element.attr("type") === "xhtml" ? element.html() ?? "" : element.text();
      };
      const alternate = field("link").filter((_, link) => {
        const rel = $(link).attr("rel");
        return !rel || rel === "alternate";
      }).first();
      const id = text("id").trim();
      return {
        title: text("title"),
        url: alternate.attr("href") || (/^https?:\/\//i.test(id) ? id : undefined),
        publicationDates: [text("published") || text("updated")],
        excerpt: content("summary") || content("content"),
        author: author.children().filter((_, node) => localName(node.name) === "name").first().text(),
      };
    }

    const guid = field("guid").first();
    const permalink = guid.text().trim();
    return {
      title: text("title"),
      url: text("link") || (
        guid.attr("isPermaLink") !== "false" && /^https?:\/\//i.test(permalink) ? permalink : undefined
      ),
      publicationDates: [text("pubDate") || text("dc:date")],
      excerpt: text("description") || text("content:encoded"),
      author: text("dc:creator") || author.text(),
    };
  }).get();
}

function stringField(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function numberField(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function huggingFaceId(value: unknown): string | undefined {
  const id = stringField(value);
  if (!id || !/^[\w.-]+(?:\/[\w.-]+)?$/.test(id)) return undefined;
  if (id.split("/").some((part) => part === "." || part === "..")) return undefined;
  return id;
}

function parseHuggingFace(body: string, sourceId: string): DraftItem[] {
  const payload: unknown = JSON.parse(body);
  if (!Array.isArray(payload)) throw new Error("Expected a JSON array");

  if (sourceId === "hf-papers") {
    return payload.map((row) => {
      const paper = row?.paper;
      const id = huggingFaceId(paper?.id);
      return {
        title: stringField(row?.title) ?? stringField(paper?.title),
        url: id ? `https://huggingface.co/papers/${id}` : undefined,
        publicationDates: [
          stringField(paper?.submittedOnDailyAt),
          stringField(row?.publishedAt),
          stringField(paper?.publishedAt),
        ],
        excerpt: stringField(row?.summary) ?? stringField(paper?.summary),
        meta: { upvotes: numberField(paper?.upvotes) },
      };
    });
  }

  if (sourceId === "hf-models") {
    return payload.map((row) => {
      const id = huggingFaceId(row?.id) ?? huggingFaceId(row?.modelId);
      return {
        title: id,
        url: id ? `https://huggingface.co/${id}` : undefined,
        excerpt: stringField(row?.description),
        meta: { likes: numberField(row?.likes), downloads: numberField(row?.downloads) },
      };
    });
  }

  throw new Error(`No JSON parser configured for ${sourceId}`);
}

function starCount(text: string): number | undefined {
  const count = text.trim().match(/^([\d,]+)(?:\s+stars? today)?$/)?.[1];
  return count ? Number(count.replace(/,/g, "")) : undefined;
}

function parsePage(body: string, sourceId: string): DraftItem[] {
  const $ = load(body);
  switch (sourceId) {
    case "anthropic":
      return $("main article:has(> header time), main li:has(time)").map((_, node) => {
        const card = $(node);
        const link = card.find("a[href]:has(h2, h3), h2 a[href], h3 a[href]").first();
        const time = card.find("time").first();
        return {
          title: link.find("h2, h3").first().text() || link.text(),
          url: link.attr("href"),
          publicationDates: [time.attr("datetime") || time.text()],
          excerpt: link.find("p").first().text() || card.find("p").first().text(),
        };
      }).get();

    case "github-trending":
      return $("article.Box-row").map((_, node) => {
        const card = $(node);
        const href = card.find("h2 a").first().attr("href");
        const repo = href?.match(/^\/([\w.-]+\/[\w.-]+)\/?$/)?.[1];
        return {
          title: repo,
          url: repo ? href : undefined,
          excerpt: card.children("p").first().text(),
          meta: {
            stars: starCount(card.find('a[href$="/stargazers"]').first().text()),
            starsToday: starCount(card.find(".float-sm-right").first().text()),
            language: cleanWhitespace(card.find('[itemprop="programmingLanguage"]').first().text()) || undefined,
          },
        };
      }).get();

    default:
      throw new Error(`No HTML parser configured for ${sourceId}`);
  }
}

function parseSource(source: SourceConfig, body: string): DraftItem[] {
  switch (source.kind) {
    case "rss": return parseFeed(body);
    case "json": return parseHuggingFace(body, source.id);
    case "html": return parsePage(body, source.id);
  }
}

function normalizeItems(
  drafts: DraftItem[],
  source: SourceConfig,
  baseUrl: string,
  now: string,
): FeedItem[] {
  const filter = keywordPattern(source.keywordFilter);
  const items = new Map<string, FeedItem>();
  const snapshot = isSnapshot(source.id);
  const offset = source.category === "korean" ? "+09:00" : "Z";
  const nowMs = Date.parse(now);
  let validCount = 0;

  for (const draft of drafts) {
    const url = canonicalUrl(draft.url, baseUrl);
    const title = cleanWhitespace(draft.title);
    const publishedAt = snapshot ? now : draft.publicationDates
      ?.map((date) => isoDate(date, offset, nowMs))
      .find((date) => date !== undefined);
    if (!url || !title || !publishedAt) continue;

    validCount++;
    const excerpt = plainText(draft.excerpt);
    if (filter && !filter.test(`${title}\n${excerpt}`)) continue;

    const id = createHash("sha1").update(url).digest("hex").slice(0, 16);
    if (items.has(id)) continue;

    items.set(id, {
      id,
      title,
      url,
      sourceId: source.id,
      sourceName: source.name,
      category: source.category,
      publishedAt,
      collectedAt: now,
      excerpt: excerpt.slice(0, 300).replace(/[\uD800-\uDBFF]$/, "").trimEnd() || undefined,
      author: cleanWhitespace(draft.author) || undefined,
      meta: draft.meta,
    });
  }

  if (validCount === 0 && (drafts.length > 0 || source.kind === "html")) {
    throw new Error("No entries with usable titles, links and dates");
  }
  if (!drafts.length && !filter) {
    throw new Error("Source returned no entries");
  }
  return Array.from(items.values());
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause.message : "";
  return (cause ? `${message}: ${cause}` : message).replace(/\s+/g, " ").trim();
}

async function collectSource(
  source: SourceConfig,
  now: string,
  previous?: SourceStatus,
): Promise<Collection> {
  const { id, name, category } = source;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let fetchedCount = 0;

  try {
    const response = await fetch(source.url, { signal, headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);

    const drafts = parseSource(source, await response.text());
    fetchedCount = drafts.length;
    const items = normalizeItems(drafts, source, response.url || source.url, now);
    return { status: { id, name, category, ok: true, fetchedCount, lastSuccessAt: now }, items };
  } catch (error) {
    return {
      status: {
        id, name, category, ok: false, fetchedCount,
        error: signal.aborted ? "Request timed out after 20s" : errorMessage(error),
        lastSuccessAt: previous?.lastSuccessAt,
      },
      items: [],
    };
  }
}

async function readPrevious(): Promise<FeedData | undefined> {
  try {
    const contents = await readFile(DATA_PATH, "utf8");
    return JSON.parse(contents.trimStart()) as FeedData;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

function mergeItems(previous: FeedItem[], collections: Collection[], now: string): FeedItem[] {
  const items = new Map(previous.map((item) => [item.id, item]));
  const seen = new Set<string>();

  for (const collection of collections) {
    for (const item of collection.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);

      const existing = items.get(item.id);
      items.set(item.id, existing ? {
        ...item,
        collectedAt: existing.collectedAt,
        publishedAt: isSnapshot(item.sourceId) ? existing.publishedAt : item.publishedAt,
        summary: existing.summary,
      } : item);
    }
  }

  const nowMs = Date.parse(now);
  const cutoff = nowMs - RETENTION_MS;
  const isCurrentSnapshot = (item: FeedItem) => isSnapshot(item.sourceId) && seen.has(item.id);
  const newestFirst = (a: FeedItem, b: FeedItem) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
  const eligible = Array.from(items.values())
    .filter((item) => {
      const publishedAt = Date.parse(item.publishedAt);
      return publishedAt <= nowMs + DAY_MS && (isCurrentSnapshot(item) || publishedAt >= cutoff);
    })
    .sort((a, b) => Number(isCurrentSnapshot(b)) - Number(isCurrentSnapshot(a)) || newestFirst(a, b));
  const counts = new Map<string, number>();
  const retained = eligible.filter(({ sourceId }) => {
    const count = counts.get(sourceId) ?? 0;
    if (count >= MAX_ITEMS_PER_SOURCE) return false;
    counts.set(sourceId, count + 1);
    return true;
  });
  return retained.sort(newestFirst);
}

function buildStatuses(collections: Collection[], items: FeedItem[], now: string): SourceStatus[] {
  const retained = new Map<string, { count: number; newestPublishedAt: string }>();
  for (const { sourceId, publishedAt } of items) {
    const source = retained.get(sourceId);
    if (source) source.count++;
    else retained.set(sourceId, { count: 1, newestPublishedAt: publishedAt });
  }

  const cutoff = Date.parse(now) - STALE_AFTER_MS;
  return collections.map(({ status }) => {
    const source = retained.get(status.id);
    return {
      ...status,
      keptCount: source?.count ?? 0,
      newestPublishedAt: source?.newestPublishedAt,
      stale: status.ok && (!source || Date.parse(source.newestPublishedAt) < cutoff),
    };
  });
}

function hasChanges(data: FeedData, previous: FeedData | undefined): boolean {
  // Write once to populate the status fields when upgrading an existing file.
  if (!previous || previous.sources.some(({ keptCount }) => typeof keptCount !== "number")) return true;

  const coreItems = ({ items }: FeedData) => new Map(items.map(({ id, title, url, publishedAt, excerpt, summary }) =>
    [id, { title, url, publishedAt, excerpt, summary }],
  ));
  const sourceHealth = ({ sources }: FeedData) => new Map(sources.map(({ id, ok, stale }) =>
    [id, { ok, stale: stale ?? false }],
  ));
  return !isDeepStrictEqual(coreItems(data), coreItems(previous)) ||
    !isDeepStrictEqual(sourceHealth(data), sourceHealth(previous));
}

async function writeData(data: FeedData): Promise<void> {
  // Replace only after the complete JSON is written so builds can read during collection.
  await mkdir(dirname(DATA_PATH), { recursive: true });
  const temporaryPath = `${DATA_PATH}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await rename(temporaryPath, DATA_PATH);
  } finally {
    await rm(temporaryPath, { force: true });
  }
}

async function main(): Promise<void> {
  const generatedAt = new Date().toISOString();
  const previous = await readPrevious();
  const previousStatuses = new Map(previous?.sources.map((status) => [status.id, status]));
  const enabledSources = SOURCES.filter((source) => source.enabled !== false);
  const collections = await Promise.all(enabledSources.map((source) =>
    collectSource(source, generatedAt, previousStatuses.get(source.id)),
  ));
  const items = mergeItems(previous?.items ?? [], collections, generatedAt);
  const sources = buildStatuses(collections, items, generatedAt);

  for (const status of sources) {
    const description = status.ok ? "ok" : `fail (${status.error})`;
    const line = `${status.id} ${description} · 원본 ${status.fetchedCount}건 · 저장 ${status.keptCount}건`;
    if (status.stale) {
      const detail = status.newestPublishedAt ? "최신 글이 14일보다 오래됨" : "저장된 글 없음";
      console.warn(`${line} · 경고 (${detail})`);
    } else {
      console.log(line);
    }
  }

  const data = { generatedAt, items, sources };
  if (hasChanges(data, previous)) {
    await writeData(data);
    console.log(`Saved ${items.length} items to data/items.json`);
  } else {
    console.log("변경 없음");
  }
  if (sources.length > 0 && sources.every((status) => !status.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Collection failed: ${errorMessage(error)}`);
  process.exitCode = 1;
});
