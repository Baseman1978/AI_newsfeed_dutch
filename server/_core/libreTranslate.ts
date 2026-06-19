import { ENV } from "./env";

export interface ArticleTranslation {
  titleNl: string;
  summaryNl: string | null;
  contentNl: string | null;
}

export interface LibreTranslateConfig {
  enabled: boolean;
  url: string;
  apiKey: string;
  timeoutMs: number;
  contentMaxChars: number;
}

const MAX_TRANSLATION_CHUNK_LENGTH = 4500;

export function resolveLibreTranslateConfig(): LibreTranslateConfig {
  return {
    enabled: ENV.libreTranslateEnabled,
    url: ENV.libreTranslateUrl.trim().replace(/\/$/, ""),
    apiKey: ENV.libreTranslateApiKey,
    timeoutMs: Number.isFinite(ENV.libreTranslateTimeoutMs)
      ? ENV.libreTranslateTimeoutMs
      : 120000,
    contentMaxChars: Number.isFinite(ENV.libreTranslateContentMaxChars)
      ? ENV.libreTranslateContentMaxChars
      : 4000,
  };
}

export function isLibreTranslateConfigured(
  config = resolveLibreTranslateConfig(),
) {
  return config.enabled && config.url.length > 0;
}

export function cleanTextForTranslation(value: string | null | undefined) {
  if (!value) return "";

  return value
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function chunkTextForTranslation(
  text: string,
  maxLength = MAX_TRANSLATION_CHUNK_LENGTH,
) {
  const normalizedText = cleanTextForTranslation(text);
  if (!normalizedText) return [];

  const chunks: string[] = [];
  let remaining = normalizedText;

  while (remaining.length > maxLength) {
    const slice = remaining.slice(0, maxLength);
    const paragraphBreak = slice.lastIndexOf("\n\n");
    const sentenceBreak = slice.lastIndexOf(". ");
    const spaceBreak = slice.lastIndexOf(" ");
    const splitAt =
      paragraphBreak > maxLength * 0.5
        ? paragraphBreak + 2
        : sentenceBreak > maxLength * 0.5
          ? sentenceBreak + 1
          : spaceBreak > maxLength * 0.5
            ? spaceBreak
            : maxLength;

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }

  if (remaining) {
    chunks.push(remaining);
  }

  return chunks;
}

async function translateText(
  text: string,
  config: LibreTranslateConfig,
): Promise<string> {
  const cleaned = cleanTextForTranslation(text);
  if (!cleaned) return "";

  const payload: Record<string, string> = {
    q: cleaned,
    source: "en",
    target: "nl",
    format: "text",
  };

  if (config.apiKey) {
    payload.api_key = config.apiKey;
  }

  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), config.timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${config.url}/translate`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: abortController.signal,
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const body = await response.text();
    throw new Error(
      `LibreTranslate failed: ${response.status} ${response.statusText} - ${body}`,
    );
  }

  const data = (await response.json()) as { translatedText?: unknown };
  if (typeof data.translatedText !== "string") {
    throw new Error("LibreTranslate response did not include translatedText");
  }

  return data.translatedText.trim();
}

async function translateLongText(
  text: string | null | undefined,
  config: LibreTranslateConfig,
) {
  const chunks = chunkTextForTranslation(text ?? "");
  if (chunks.length === 0) return null;

  const translatedChunks: string[] = [];
  for (const chunk of chunks) {
    translatedChunks.push(await translateText(chunk, config));
  }

  return translatedChunks.join("\n\n").trim();
}

function limitContentForLibreTranslate(
  content: string | null | undefined,
  config: LibreTranslateConfig,
) {
  const cleanedContent = cleanTextForTranslation(content);
  if (!cleanedContent) return "";

  const maxChars = Math.max(0, config.contentMaxChars);
  if (maxChars === 0 || cleanedContent.length <= maxChars) {
    return cleanedContent;
  }

  return `${cleanedContent.slice(0, maxChars).trim()}\n\n[Lokale vertaling ingekort. Open het originele artikel voor de volledige tekst.]`;
}

export async function translateArticleWithLibreTranslate(
  article: {
    title: string;
    summary: string | null;
    content: string | null;
  },
  config = resolveLibreTranslateConfig(),
): Promise<ArticleTranslation> {
  if (!isLibreTranslateConfigured(config)) {
    throw new Error("LibreTranslate is not configured");
  }

  const titleNl = await translateText(article.title, config);
  const summaryNl = await translateLongText(article.summary, config);
  const contentNl = await translateLongText(
    limitContentForLibreTranslate(article.content, config),
    config,
  );

  return {
    titleNl,
    summaryNl,
    contentNl,
  };
}
