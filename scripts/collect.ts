import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { load } from "cheerio/slim";

import { SOURCES, type SourceConfig } from "@/config/sources";
import type { FeedData, FeedItem, SourceStatus } from "@/lib/types";

const DATA_PATH = resolve("data/items.json");
const TIMEOUT_MS = 20_000;
const RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;
const USER_AGENT = "Mozilla/5.0 (compatible; feed-collector/1.0)";

type DraftItem = {
  title?: string;
  url?: string;
  publishedAt?: string;
  excerpt?: string;
  author?: string;
  meta?: FeedItem["meta"];
};

type Collection = { status: SourceStatus; items: FeedItem[] };

function plainText(value = ""): string {
  if (/[<&]/.test(value)) {
    const $ = load(value, {}, false);
    $("script, style, template, noscript").remove();
    $("br").replaceWith(" ");
    $("p, div, li, blockquote, h1, h2, h3, h4, h5, h6").append(" ");
    value = $.root().text();
  }
  return value.replace(/\s+/g, " ").trim();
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

function isoDate(value: string | undefined, sourceId: string): string | undefined {
  if (!value?.trim()) return undefined;
  let date = value.trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(date)) {
    // AI Times publishes local Korean timestamps without an offset.
    const offset = sourceId === "aitimes" ? "+09:00" : "Z";
    date = `${date.replace(" ", "T")}${offset}`;
  } else if (/^[a-z]{3,9} \d{1,2}, \d{4}$/i.test(date)) {
    date += " UTC";
  }
  const milliseconds = Date.parse(date);
  return Number.isFinite(milliseconds) ? new Date(milliseconds).toISOString() : undefined;
}

function isSnapshot(sourceId: string): boolean {
  return sourceId === "github-trending" || sourceId === "hf-models";
}

function keywordPattern(keywords: string[] | undefined): RegExp | undefined {
  if (!keywords?.length) return undefined;
  const terms = keywords.map((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return /^[a-z]{1,4}$/i.test(term) ? `\\b${escaped}\\b` : escaped;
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
        title: content("title"),
        url: alternate.attr("href") || (/^https?:\/\//i.test(id) ? id : undefined),
        publishedAt: text("published") || text("updated"),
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
      publishedAt: text("pubDate") || text("dc:date"),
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
        publishedAt: stringField(paper?.publishedAt) ?? stringField(row?.publishedAt),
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
          publishedAt: time.attr("datetime") || time.text(),
          excerpt: link.find("p").first().text() || card.find("p").first().text(),
        };
      }).get();

    case "meta-ai":
      // The listing uses divs for cards and dates, so scope selectors to each card.
      return $("._8xiz").map((_, node) => {
        const card = $(node);
        return {
          title: card.find("._8wpz h4").first().text(),
          url: card.find('a[href^="/blog/"], a[href^="https://ai.meta.com/blog/"]').first().attr("href"),
          publishedAt: card.find("._8xkq").first().text(),
          excerpt: card.find("._8xit p").first().text(),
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
            language: plainText(card.find('[itemprop="programmingLanguage"]').first().text()) || undefined,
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
  let validCount = 0;

  for (const draft of drafts) {
    const url = canonicalUrl(draft.url, baseUrl);
    const title = plainText(draft.title);
    const publishedAt = isSnapshot(source.id) ? now : isoDate(draft.publishedAt, source.id);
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
      author: plainText(draft.author) || undefined,
      meta: draft.meta,
    });
  }

  if (validCount === 0 && (drafts.length > 0 || source.kind === "html")) {
    throw new Error("No entries with usable titles, links and dates");
  }
  return Array.from(items.values()).slice(0, source.limit);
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

  try {
    const response = await fetch(source.url, { signal, headers: { "User-Agent": USER_AGENT } });
    if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`);

    const drafts = parseSource(source, await response.text());
    const items = normalizeItems(drafts, source, response.url || source.url, now);
    return { status: { id, name, category, ok: true, fetchedCount: items.length, lastSuccessAt: now }, items };
  } catch (error) {
    return {
      status: {
        id, name, category, ok: false, fetchedCount: 0,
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

  const cutoff = Date.parse(now) - RETENTION_MS;
  return Array.from(items.values())
    .filter((item) => Date.parse(item.publishedAt) >= cutoff)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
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
  const sources = collections.map(({ status }) => status);

  for (const status of sources) {
    const description = status.ok ? "ok" : `fail (${status.error})`;
    console.log(`${status.id} ${description} · ${status.fetchedCount} items`);
  }

  const items = mergeItems(previous?.items ?? [], collections, generatedAt);
  await writeData({ generatedAt, items, sources });
  console.log(`Saved ${items.length} items to data/items.json`);
  if (sources.length > 0 && sources.every((status) => !status.ok)) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Collection failed: ${errorMessage(error)}`);
  process.exitCode = 1;
});
