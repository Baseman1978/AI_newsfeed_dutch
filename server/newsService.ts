import Parser from "rss-parser";
import { invokeLLM, isLLMConfigured } from "./_core/llm";
import {
  isLibreTranslateConfigured,
  translateArticleWithLibreTranslate,
} from "./_core/libreTranslate";
import { generateImage } from "./_core/imageGeneration";
import * as db from "./db";
import { InsertNewsArticle, NewsSource } from "../drizzle/schema";

const parser = new Parser({
  timeout: 10000,
  headers: {
    "User-Agent": "AI-Nieuws-Dashboard/1.0",
  },
});

const isTranslationConfigured = () =>
  isLLMConfigured() || isLibreTranslateConfigured();

// Default news sources configuration
export const DEFAULT_SOURCES = [
  {
    name: "Tweakers",
    slug: "tweakers",
    feedUrl: "https://feeds.feedburner.com/tweakers/mixed",
    language: "nl" as const,
  },
  {
    name: "AI Wereld",
    slug: "ai-wereld",
    feedUrl: "https://aiwereld.nl/feed/",
    language: "nl" as const,
  },
  {
    name: "TechCrunch AI",
    slug: "techcrunch",
    feedUrl: "https://techcrunch.com/category/artificial-intelligence/feed/",
    language: "en" as const,
  },
  {
    name: "VentureBeat AI",
    slug: "venturebeat",
    feedUrl: "https://venturebeat.com/category/ai/feed/",
    language: "en" as const,
  },
  {
    name: "The Verge AI",
    slug: "the-verge",
    feedUrl:
      "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    language: "en" as const,
  },
  {
    name: "MIT Technology Review AI",
    slug: "mit-tech-review",
    feedUrl:
      "https://www.technologyreview.com/topic/artificial-intelligence/feed",
    language: "en" as const,
  },
];

export async function initializeSources(): Promise<void> {
  console.log("[NewsService] Initializing default news sources...");

  for (const source of DEFAULT_SOURCES) {
    await db.upsertSource({
      ...source,
      isActive: true,
    });
  }

  console.log(`[NewsService] Initialized ${DEFAULT_SOURCES.length} sources`);
}

export async function fetchFeedFromSource(source: NewsSource): Promise<{
  success: boolean;
  articlesFound: number;
  articlesAdded: number;
  articlesTranslated: number;
  error?: string;
}> {
  console.log(`[NewsService] Fetching feed from ${source.name}...`);

  const logId = await db.createFetchLog({
    sourceId: source.id,
    status: "success",
    startedAt: new Date(),
  });

  try {
    const feed = await parser.parseURL(source.feedUrl);
    const articlesFound = feed.items?.length ?? 0;
    let articlesAdded = 0;
    let articlesTranslated = 0;

    for (const item of feed.items ?? []) {
      const externalId = item.guid || item.link || item.title || "";

      // Check if article already exists
      const existing = await db.getArticleByExternalId(externalId);
      if (existing) continue;

      // Parse publication date
      let publishedAt = new Date();
      if (item.pubDate) {
        const parsed = new Date(item.pubDate);
        if (!isNaN(parsed.getTime())) {
          publishedAt = parsed;
        }
      } else if (item.isoDate) {
        const parsed = new Date(item.isoDate);
        if (!isNaN(parsed.getTime())) {
          publishedAt = parsed;
        }
      }

      // Extract image URL from various possible locations in RSS feeds
      let imageUrl: string | null = null;

      // Try enclosure first (common in podcasts and some news feeds)
      if (item.enclosure?.url && item.enclosure.type?.startsWith("image")) {
        imageUrl = item.enclosure.url;
      }
      // Try media:content (common in many news feeds)
      else if ((item as any)["media:content"]?.["$"]?.url) {
        imageUrl = (item as any)["media:content"]["$"].url;
      }
      // Try media:thumbnail
      else if ((item as any)["media:thumbnail"]?.["$"]?.url) {
        imageUrl = (item as any)["media:thumbnail"]["$"].url;
      }
      // Try itunes:image (podcasts)
      else if ((item as any)["itunes:image"]?.["$"]?.href) {
        imageUrl = (item as any)["itunes:image"]["$"].href;
      }
      // Try to extract from content/description HTML
      else {
        const htmlContent =
          item["content:encoded"] || item.content || item.description || "";
        const imgMatch = htmlContent.match(/<img[^>]+src=["']([^"']+)["']/i);
        if (imgMatch && imgMatch[1]) {
          imageUrl = imgMatch[1];
        }
      }
      // Also try enclosure without type check as fallback
      if (!imageUrl && item.enclosure?.url) {
        imageUrl = item.enclosure.url;
      }

      // Clean up content/summary
      const summary = item.contentSnippet || item.content || item.summary || "";
      const content = item["content:encoded"] || item.content || "";

      const article: InsertNewsArticle = {
        sourceId: source.id,
        externalId,
        title: item.title || "Geen titel",
        summary: summary.substring(0, 1000),
        content: content.substring(0, 10000),
        originalUrl: item.link || "",
        imageUrl,
        originalLanguage: source.language,
        isTranslated: source.language === "nl",
        publishedAt,
      };

      // For Dutch sources, copy to NL fields directly
      if (source.language === "nl") {
        article.titleNl = article.title;
        article.summaryNl = article.summary;
        article.contentNl = article.content;
      }

      const insertedArticleId = await db.insertArticle(article);
      articlesAdded++;

      if (
        insertedArticleId &&
        source.language === "en" &&
        isTranslationConfigured()
      ) {
        const translated = await translateArticle(insertedArticleId);
        if (translated) {
          articlesTranslated++;
        }
      }
    }

    if (logId) {
      await db.updateFetchLog(logId, {
        status: "success",
        articlesFound,
        articlesAdded,
        completedAt: new Date(),
      });
    }

    console.log(
      `[NewsService] ${source.name}: Found ${articlesFound}, added ${articlesAdded}, translated ${articlesTranslated}`,
    );

    return { success: true, articlesFound, articlesAdded, articlesTranslated };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown error";
    console.error(`[NewsService] Error fetching ${source.name}:`, errorMessage);

    if (logId) {
      await db.updateFetchLog(logId, {
        status: "error",
        errorMessage,
        completedAt: new Date(),
      });
    }

    return {
      success: false,
      articlesFound: 0,
      articlesAdded: 0,
      articlesTranslated: 0,
      error: errorMessage,
    };
  }
}

export async function fetchAllFeeds(): Promise<{
  totalFound: number;
  totalAdded: number;
  totalTranslated: number;
  errors: string[];
}> {
  console.log("[NewsService] Starting full feed fetch...");

  const sources = await db.getActiveSources();
  let totalFound = 0;
  let totalAdded = 0;
  let totalTranslated = 0;
  const errors: string[] = [];

  if (!isTranslationConfigured()) {
    console.warn(
      "[NewsService] No translation provider configured; English article translation will be skipped.",
    );
  } else if (!isLLMConfigured() && isLibreTranslateConfigured()) {
    console.log(
      "[NewsService] LLM API key is not configured; using LibreTranslate fallback.",
    );
  }

  for (const source of sources) {
    const result = await fetchFeedFromSource(source);
    totalFound += result.articlesFound;
    totalAdded += result.articlesAdded;
    totalTranslated += result.articlesTranslated;
    if (result.error) {
      errors.push(`${source.name}: ${result.error}`);
    }
  }

  console.log(
    `[NewsService] Fetch complete: ${totalFound} found, ${totalAdded} added, ${errors.length} errors`,
  );

  const backlogTranslated = await translateUntranslatedArticles(1000);
  totalTranslated += backlogTranslated;
  console.log(
    `[NewsService] Auto-translation complete: ${totalTranslated} articles translated`,
  );

  return { totalFound, totalAdded, totalTranslated, errors };
}

export async function translateArticle(articleId: number): Promise<boolean> {
  const article = await db.getArticleById(articleId);
  if (!article || article.isTranslated || article.originalLanguage === "nl") {
    return false;
  }

  if (!isTranslationConfigured()) {
    console.warn(
      "[NewsService] Cannot translate article: no translation provider is configured.",
    );
    return false;
  }

  console.log(
    `[NewsService] Translating article ${articleId}: ${article.title?.substring(0, 50)}...`,
  );

  try {
    if (!isLLMConfigured() && isLibreTranslateConfigured()) {
      const translation = await translateArticleWithLibreTranslate({
        title: article.title,
        summary: article.summary,
        content: article.content || article.summary || "",
      });

      await db.updateArticleTranslation(
        articleId,
        translation.titleNl,
        translation.summaryNl,
        translation.contentNl,
      );

      console.log(
        `[NewsService] Successfully translated article ${articleId} with LibreTranslate`,
      );
      return true;
    }

    // Prepare content for translation - include full content
    const contentToTranslate = article.content || article.summary || "";

    const textToTranslate = [
      `TITLE: ${article.title}`,
      article.summary ? `SUMMARY: ${article.summary}` : "",
      contentToTranslate
        ? `CONTENT: ${contentToTranslate.substring(0, 8000)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `Je bent een professionele vertaler en redacteur. Vertaal de volgende Engelse tekst naar het Nederlands.

Instructies:
1. Vertaal alles naar vloeiend Nederlands
2. Behoud de oorspronkelijke betekenis en toon
3. Voor de CONTENT: structureer de tekst met duidelijke paragrafen
4. Voeg waar relevant kopjes toe in Markdown formaat (## voor hoofdkopjes, ### voor subkopjes)
5. Zorg voor goede leesbaarheid met witregels tussen paragrafen

Geef je antwoord ALLEEN als een JSON object in dit exacte formaat:
{"titleNl": "vertaalde titel", "summaryNl": "vertaalde samenvatting", "contentNl": "vertaalde en gestructureerde content met markdown"}`,
        },
        {
          role: "user",
          content: textToTranslate,
        },
      ],
    });

    const content = response?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      console.error(
        `[NewsService] No translation response for article ${articleId}`,
        response,
      );
      return false;
    }

    // Try to extract JSON from the response
    let translation;
    try {
      // Try direct parse first
      translation = JSON.parse(content);
    } catch {
      // Try to find JSON in the response - handle multi-line JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          translation = JSON.parse(jsonMatch[0]);
        } catch {
          console.error(
            `[NewsService] Could not parse translation JSON for article ${articleId}:`,
            content,
          );
          return false;
        }
      } else {
        console.error(
          `[NewsService] Could not find JSON in translation response for article ${articleId}:`,
          content,
        );
        return false;
      }
    }

    await db.updateArticleTranslation(
      articleId,
      translation.titleNl,
      translation.summaryNl,
      translation.contentNl || null,
    );

    console.log(`[NewsService] Successfully translated article ${articleId}`);
    return true;
  } catch (error) {
    console.error(
      `[NewsService] Translation error for article ${articleId}:`,
      error,
    );
    return false;
  }
}

export async function translateUntranslatedArticles(
  limit: number = 5,
): Promise<number> {
  if (!isTranslationConfigured()) {
    console.warn(
      "[NewsService] Skipping translation: no translation provider is configured.",
    );
    return 0;
  }

  const articles = await db.getUntranslatedArticles(limit);
  let translated = 0;

  for (const article of articles) {
    const success = await translateArticle(article.id);
    if (success) translated++;

    // Small delay between translations to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return translated;
}

export async function generateArticleImage(
  articleId: number,
): Promise<boolean> {
  const article = await db.getArticleById(articleId);
  if (!article || article.imageUrl) {
    return false; // Already has image or article not found
  }

  const title = article.titleNl || article.title || "AI Nieuws";
  console.log(
    `[NewsService] Generating image for article ${articleId}: ${title.substring(0, 50)}...`,
  );

  try {
    // Create a prompt based on the article title
    const prompt = `A professional, modern news article header image for: "${title}". Style: clean, minimalist tech illustration with blue and white tones, abstract geometric shapes representing AI and technology. No text in the image.`;

    const result = await generateImage({ prompt });

    if (result?.url) {
      await db.updateArticleImage(articleId, result.url);
      console.log(
        `[NewsService] Successfully generated image for article ${articleId}`,
      );
      return true;
    }

    return false;
  } catch (error) {
    console.error(
      `[NewsService] Image generation error for article ${articleId}:`,
      error,
    );
    return false;
  }
}

export async function generateImagesForArticlesWithoutImages(
  limit: number = 5,
): Promise<number> {
  const articles = await db.getArticlesWithoutImages(limit);
  let generated = 0;

  for (const article of articles) {
    const success = await generateArticleImage(article.id);
    if (success) generated++;

    // Delay between generations to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  return generated;
}

// Re-translate articles that were translated but don't have contentNl
export async function retranslateArticleWithContent(
  articleId: number,
): Promise<boolean> {
  const article = await db.getArticleById(articleId);
  if (!article) {
    return false;
  }

  // Skip if already has contentNl or is Dutch
  if (article.contentNl || article.originalLanguage === "nl") {
    return false;
  }

  if (!isTranslationConfigured()) {
    console.warn(
      "[NewsService] Cannot re-translate article: no translation provider is configured.",
    );
    return false;
  }

  console.log(
    `[NewsService] Re-translating article ${articleId} with full content: ${article.title?.substring(0, 50)}...`,
  );

  try {
    if (!isLLMConfigured() && isLibreTranslateConfigured()) {
      const translation = await translateArticleWithLibreTranslate({
        title: article.title,
        summary: article.summary,
        content: article.content || article.summary || "",
      });

      await db.updateArticleTranslation(
        articleId,
        translation.titleNl || article.titleNl || article.title,
        translation.summaryNl || article.summaryNl,
        translation.contentNl,
      );

      console.log(
        `[NewsService] Successfully re-translated article ${articleId} with LibreTranslate`,
      );
      return true;
    }

    // Prepare content for translation - include full content
    const contentToTranslate = article.content || article.summary || "";

    const textToTranslate = [
      `TITLE: ${article.title}`,
      article.summary ? `SUMMARY: ${article.summary}` : "",
      contentToTranslate
        ? `CONTENT: ${contentToTranslate.substring(0, 8000)}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content: `Je bent een professionele vertaler en redacteur. Vertaal de volgende Engelse tekst naar het Nederlands.

Instructies:
1. Vertaal alles naar vloeiend Nederlands
2. Behoud de oorspronkelijke betekenis en toon
3. Voor de CONTENT: structureer de tekst met duidelijke paragrafen
4. Voeg waar relevant kopjes toe in Markdown formaat (## voor hoofdkopjes, ### voor subkopjes)
5. Zorg voor goede leesbaarheid met witregels tussen paragrafen

Geef je antwoord ALLEEN als een JSON object in dit exacte formaat:
{"titleNl": "vertaalde titel", "summaryNl": "vertaalde samenvatting", "contentNl": "vertaalde en gestructureerde content met markdown"}`,
        },
        {
          role: "user",
          content: textToTranslate,
        },
      ],
    });

    const content = response?.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      console.error(
        `[NewsService] No translation response for article ${articleId}`,
        response,
      );
      return false;
    }

    // Try to extract JSON from the response
    let translation;
    try {
      translation = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          translation = JSON.parse(jsonMatch[0]);
        } catch {
          console.error(
            `[NewsService] Could not parse translation JSON for article ${articleId}:`,
            content,
          );
          return false;
        }
      } else {
        console.error(
          `[NewsService] Could not find JSON in translation response for article ${articleId}:`,
          content,
        );
        return false;
      }
    }

    await db.updateArticleTranslation(
      articleId,
      translation.titleNl || article.titleNl,
      translation.summaryNl || article.summaryNl,
      translation.contentNl || null,
    );

    console.log(
      `[NewsService] Successfully re-translated article ${articleId} with full content`,
    );
    return true;
  } catch (error) {
    console.error(
      `[NewsService] Re-translation error for article ${articleId}:`,
      error,
    );
    return false;
  }
}

export async function retranslateArticlesWithoutContent(
  limit: number = 5,
): Promise<number> {
  const articles = await db.getArticlesNeedingContentTranslation(limit);
  let retranslated = 0;

  for (const article of articles) {
    const success = await retranslateArticleWithContent(article.id);
    if (success) retranslated++;

    // Small delay between translations to avoid rate limiting
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return retranslated;
}
