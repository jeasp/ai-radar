import type { Category } from "@/lib/types";

// Single place to add or remove sources. URLs below are starting candidates;
// the collector verifies each one and may switch `kind`/`url` if a source has no feed.
export type SourceKind = "rss" | "json" | "html";

export interface SourceConfig {
  id: string;
  name: string;
  category: Category;
  kind: SourceKind;
  url: string;
  homepage: string;
  /** Only keep items whose title/excerpt matches one of these (case-insensitive). For general-tech sources. */
  keywordFilter?: string[];
  /** Max items to take from this source per run. */
  limit?: number;
  enabled?: boolean;
}

export const AI_KEYWORDS = [
  "ai", "인공지능", "llm", "gpt", "claude", "gemini", "llama", "모델", "에이전트", "agent",
  "openai", "anthropic", "딥러닝", "머신러닝", "machine learning", "deep learning", "생성형",
  "transformer", "diffusion", "rag", "mcp",
];

export const SOURCES: SourceConfig[] = [
  // 뉴스·블로그
  { id: "openai", name: "OpenAI", category: "news", kind: "rss", url: "https://openai.com/news/rss.xml", homepage: "https://openai.com/news/" },
  { id: "anthropic", name: "Anthropic", category: "news", kind: "html", url: "https://www.anthropic.com/news", homepage: "https://www.anthropic.com/news" },
  { id: "deepmind", name: "Google DeepMind", category: "news", kind: "rss", url: "https://deepmind.google/blog/rss.xml", homepage: "https://deepmind.google/discover/blog/" },
  { id: "meta-ai", name: "Meta AI", category: "news", kind: "html", url: "https://ai.meta.com/blog/", homepage: "https://ai.meta.com/blog/" },
  { id: "hf-blog", name: "Hugging Face Blog", category: "news", kind: "rss", url: "https://huggingface.co/blog/feed.xml", homepage: "https://huggingface.co/blog" },
  { id: "techcrunch-ai", name: "TechCrunch AI", category: "news", kind: "rss", url: "https://techcrunch.com/category/artificial-intelligence/feed/", homepage: "https://techcrunch.com/category/artificial-intelligence/" },
  { id: "verge-ai", name: "The Verge AI", category: "news", kind: "rss", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", homepage: "https://www.theverge.com/ai-artificial-intelligence" },

  // 논문
  { id: "hf-papers", name: "HF Daily Papers", category: "papers", kind: "json", url: "https://huggingface.co/api/daily_papers", homepage: "https://huggingface.co/papers", limit: 30 },

  // 오픈소스
  { id: "github-trending", name: "GitHub Trending", category: "opensource", kind: "html", url: "https://github.com/trending?since=daily", homepage: "https://github.com/trending", keywordFilter: AI_KEYWORDS, limit: 25 },
  { id: "hf-models", name: "HF Trending Models", category: "opensource", kind: "json", url: "https://huggingface.co/api/models?sort=trendingScore&limit=30", homepage: "https://huggingface.co/models", limit: 30 },

  // 한국어
  { id: "geeknews", name: "GeekNews", category: "korean", kind: "rss", url: "https://news.hada.io/rss/news", homepage: "https://news.hada.io/", keywordFilter: AI_KEYWORDS },
  { id: "aitimes", name: "AI타임스", category: "korean", kind: "rss", url: "https://www.aitimes.com/rss/allArticle.xml", homepage: "https://www.aitimes.com/" },
];
