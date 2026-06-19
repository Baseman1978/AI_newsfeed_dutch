package nl.lomans.ainieuws.standalone;

final class NewsSource {
    final String name;
    final String slug;
    final String feedUrl;
    final String language;

    NewsSource(String name, String slug, String feedUrl, String language) {
        this.name = name;
        this.slug = slug;
        this.feedUrl = feedUrl;
        this.language = language;
    }
}
