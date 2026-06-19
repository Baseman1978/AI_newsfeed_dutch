package nl.lomans.ainieuws.standalone;

final class Article {
    long id;
    String sourceName;
    String sourceSlug;
    String externalId;
    String title;
    String titleNl;
    String summary;
    String summaryNl;
    String content;
    String contentNl;
    String originalUrl;
    String originalLanguage;
    boolean translated;
    boolean bookmarked;
    boolean archived;
    boolean disliked;
    long publishedAt;
    long fetchedAt;

    String displayTitle() {
        return isFilled(titleNl) ? titleNl : title;
    }

    String displaySummary() {
        return isFilled(summaryNl) ? summaryNl : summary;
    }

    String displayContent() {
        if (isFilled(contentNl)) return contentNl;
        if (isFilled(content)) return content;
        return displaySummary();
    }

    private static boolean isFilled(String value) {
        return value != null && !value.trim().isEmpty();
    }
}
