package nl.lomans.ainieuws.standalone;

import android.text.Html;

import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserFactory;

import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;

final class RssFetcher {
    private static final int CONNECT_TIMEOUT_MS = 15000;
    private static final int READ_TIMEOUT_MS = 20000;
    private static final String USER_AGENT = "AI Nieuws Solo Android/1.0";

    private RssFetcher() {
    }

    static FetchResult fetchAll() {
        ArrayList<Article> articles = new ArrayList<>();
        ArrayList<String> errors = new ArrayList<>();

        for (NewsSource source : defaultSources()) {
            try {
                articles.addAll(fetchSource(source));
            } catch (Exception exception) {
                errors.add(source.name + ": " + readableError(exception));
            }
        }

        return new FetchResult(articles, errors);
    }

    static List<NewsSource> defaultSources() {
        return Arrays.asList(
            new NewsSource("Tweakers", "tweakers", "https://feeds.feedburner.com/tweakers/mixed", "nl"),
            new NewsSource("AI Wereld", "ai-wereld", "https://aiwereld.nl/feed/", "nl"),
            new NewsSource("TechCrunch AI", "techcrunch-ai", "https://techcrunch.com/category/artificial-intelligence/feed/", "en"),
            new NewsSource("VentureBeat AI", "venturebeat-ai", "https://venturebeat.com/category/ai/feed/", "en"),
            new NewsSource("The Verge AI", "the-verge-ai", "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", "en"),
            new NewsSource("MIT Technology Review AI", "mit-technology-review-ai", "https://www.technologyreview.com/topic/artificial-intelligence/feed", "en")
        );
    }

    private static List<Article> fetchSource(NewsSource source) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) new URL(source.feedUrl).openConnection();
        connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
        connection.setReadTimeout(READ_TIMEOUT_MS);
        connection.setInstanceFollowRedirects(true);
        connection.setRequestProperty("Accept", "application/rss+xml, application/xml, text/xml, */*");
        connection.setRequestProperty("User-Agent", USER_AGENT);

        int status = connection.getResponseCode();
        if (status < 200 || status >= 300) {
            throw new IllegalStateException("HTTP " + status);
        }

        try (InputStream input = connection.getInputStream()) {
            return parseFeed(input, source);
        } finally {
            connection.disconnect();
        }
    }

    private static List<Article> parseFeed(InputStream input, NewsSource source) throws Exception {
        XmlPullParserFactory factory = XmlPullParserFactory.newInstance();
        factory.setNamespaceAware(false);
        XmlPullParser parser = factory.newPullParser();
        parser.setInput(new InputStreamReader(input, StandardCharsets.UTF_8));

        ArrayList<Article> articles = new ArrayList<>();
        boolean inEntry = false;
        String entryTag = "";
        String title = null;
        String link = null;
        String guid = null;
        String published = null;
        String summary = null;
        String content = null;

        int event = parser.getEventType();
        while (event != XmlPullParser.END_DOCUMENT) {
            if (event == XmlPullParser.START_TAG) {
                String tag = normalizedTag(parser.getName());
                if (isEntryTag(tag)) {
                    inEntry = true;
                    entryTag = tag;
                    title = null;
                    link = null;
                    guid = null;
                    published = null;
                    summary = null;
                    content = null;
                } else if (inEntry) {
                    if ("title".equals(tag)) {
                        title = cleanText(readText(parser));
                    } else if ("link".equals(tag)) {
                        String href = parser.getAttributeValue(null, "href");
                        link = cleanText(href != null ? href : readText(parser));
                    } else if ("guid".equals(tag) || "id".equals(tag)) {
                        guid = cleanText(readText(parser));
                    } else if ("pubdate".equals(tag) || "published".equals(tag) || "updated".equals(tag)) {
                        published = cleanText(readText(parser));
                    } else if ("description".equals(tag) || "summary".equals(tag)) {
                        summary = cleanText(readText(parser));
                    } else if ("encoded".equals(tag) || "content".equals(tag)) {
                        content = cleanText(readText(parser));
                    }
                }
            } else if (event == XmlPullParser.END_TAG && inEntry && entryTag.equals(normalizedTag(parser.getName()))) {
                Article article = createArticle(source, title, link, guid, published, summary, content);
                if (article != null) {
                    articles.add(article);
                }
                inEntry = false;
            }

            event = parser.next();
        }

        return articles;
    }

    private static Article createArticle(
        NewsSource source,
        String title,
        String link,
        String guid,
        String published,
        String summary,
        String content
    ) {
        String articleTitle = firstFilled(title, "Geen titel");
        String externalId = firstFilled(guid, link, articleTitle);
        if (externalId == null || externalId.trim().isEmpty()) {
            return null;
        }

        Article article = new Article();
        article.sourceName = source.name;
        article.sourceSlug = source.slug;
        article.externalId = source.slug + ":" + externalId;
        article.title = articleTitle;
        article.summary = summary;
        article.content = firstFilled(content, summary);
        article.originalUrl = link;
        article.originalLanguage = source.language;
        article.publishedAt = parseDateMillis(published);
        article.fetchedAt = System.currentTimeMillis();
        return article;
    }

    private static String readText(XmlPullParser parser) throws Exception {
        StringBuilder result = new StringBuilder();
        int depth = 1;

        while (depth > 0) {
            int event = parser.next();
            if (event == XmlPullParser.START_TAG) {
                depth += 1;
                result.append(' ');
            } else if (event == XmlPullParser.END_TAG) {
                depth -= 1;
            } else if (event == XmlPullParser.TEXT || event == XmlPullParser.CDSECT) {
                result.append(parser.getText());
            }
        }

        return result.toString();
    }

    private static String normalizedTag(String tag) {
        if (tag == null) return "";
        int namespaceSeparator = tag.indexOf(':');
        String local = namespaceSeparator >= 0 ? tag.substring(namespaceSeparator + 1) : tag;
        return local.toLowerCase(Locale.ROOT);
    }

    private static boolean isEntryTag(String tag) {
        return "item".equals(tag) || "entry".equals(tag);
    }

    private static long parseDateMillis(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return System.currentTimeMillis();
        }

        String value = raw.trim();
        try {
            return ZonedDateTime.parse(value, DateTimeFormatter.RFC_1123_DATE_TIME).toInstant().toEpochMilli();
        } catch (DateTimeParseException ignored) {
        }
        try {
            return OffsetDateTime.parse(value).toInstant().toEpochMilli();
        } catch (DateTimeParseException ignored) {
        }
        try {
            return Instant.parse(value).toEpochMilli();
        } catch (DateTimeParseException ignored) {
            return System.currentTimeMillis();
        }
    }

    private static String cleanText(String value) {
        if (value == null) return null;
        String withoutScripts = value.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ");
        String decoded = Html.fromHtml(withoutScripts, Html.FROM_HTML_MODE_LEGACY).toString();
        String cleaned = decoded.replace('\u00a0', ' ').replaceAll("\\s+", " ").trim();
        return cleaned.isEmpty() ? null : cleaned;
    }

    private static String firstFilled(String... values) {
        for (String value : values) {
            if (value != null && !value.trim().isEmpty()) {
                return value;
            }
        }
        return null;
    }

    private static String readableError(Exception exception) {
        String message = exception.getMessage();
        return message == null || message.trim().isEmpty()
            ? exception.getClass().getSimpleName()
            : message;
    }
}

final class FetchResult {
    final List<Article> articles;
    final List<String> errors;

    FetchResult(List<Article> articles, List<String> errors) {
        this.articles = articles;
        this.errors = errors;
    }
}
