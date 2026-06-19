package nl.lomans.ainieuws.standalone;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import java.util.ArrayList;
import java.util.List;

final class ArticleStore extends SQLiteOpenHelper {
    private static final String DB_NAME = "ai_nieuws_solo.db";
    private static final int DB_VERSION = 1;

    ArticleStore(Context context) {
        super(context, DB_NAME, null, DB_VERSION);
    }

    @Override
    public void onCreate(SQLiteDatabase db) {
        db.execSQL(
            "CREATE TABLE articles (" +
                "id INTEGER PRIMARY KEY AUTOINCREMENT," +
                "sourceName TEXT NOT NULL," +
                "sourceSlug TEXT NOT NULL," +
                "externalId TEXT NOT NULL UNIQUE," +
                "title TEXT NOT NULL," +
                "titleNl TEXT," +
                "summary TEXT," +
                "summaryNl TEXT," +
                "content TEXT," +
                "contentNl TEXT," +
                "originalUrl TEXT," +
                "originalLanguage TEXT NOT NULL," +
                "translated INTEGER NOT NULL DEFAULT 0," +
                "bookmarked INTEGER NOT NULL DEFAULT 0," +
                "archived INTEGER NOT NULL DEFAULT 0," +
                "disliked INTEGER NOT NULL DEFAULT 0," +
                "publishedAt INTEGER NOT NULL," +
                "fetchedAt INTEGER NOT NULL" +
                ")"
        );
    }

    @Override
    public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
        db.execSQL("DROP TABLE IF EXISTS articles");
        onCreate(db);
    }

    int insertNewArticles(List<Article> articles) {
        SQLiteDatabase db = getWritableDatabase();
        int added = 0;
        db.beginTransaction();
        try {
            for (Article article : articles) {
                ContentValues values = new ContentValues();
                values.put("sourceName", article.sourceName);
                values.put("sourceSlug", article.sourceSlug);
                values.put("externalId", article.externalId);
                values.put("title", valueOrFallback(article.title, "Geen titel"));
                values.put("summary", article.summary);
                values.put("content", article.content);
                values.put("originalUrl", article.originalUrl);
                values.put("originalLanguage", article.originalLanguage);
                values.put("translated", "nl".equals(article.originalLanguage) ? 1 : 0);
                values.put("titleNl", "nl".equals(article.originalLanguage) ? article.title : null);
                values.put("summaryNl", "nl".equals(article.originalLanguage) ? article.summary : null);
                values.put("contentNl", "nl".equals(article.originalLanguage) ? article.content : null);
                values.put("publishedAt", article.publishedAt);
                values.put("fetchedAt", System.currentTimeMillis());

                long id = db.insertWithOnConflict("articles", null, values, SQLiteDatabase.CONFLICT_IGNORE);
                if (id > 0) added += 1;
            }
            db.setTransactionSuccessful();
        } finally {
            db.endTransaction();
        }
        return added;
    }

    List<Article> listArticles(String mode) {
        String where = null;
        String[] args = null;
        if ("saved".equals(mode)) {
            where = "bookmarked = 1";
        } else if ("archive".equals(mode)) {
            where = "archived = 1";
        } else {
            where = "archived = 0 AND disliked = 0";
        }

        return queryArticles(where, args, "publishedAt DESC, id DESC", 200);
    }

    Article getArticle(long id) {
        List<Article> articles = queryArticles("id = ?", new String[]{String.valueOf(id)}, "id DESC", 1);
        return articles.isEmpty() ? null : articles.get(0);
    }

    List<Article> getUntranslatedEnglishArticles(int limit) {
        return queryArticles(
            "originalLanguage = ? AND translated = 0",
            new String[]{"en"},
            "publishedAt DESC, id DESC",
            limit
        );
    }

    int countUntranslatedEnglishArticles() {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.rawQuery(
            "SELECT COUNT(*) FROM articles WHERE originalLanguage = 'en' AND translated = 0",
            null
        )) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    int totalArticles() {
        SQLiteDatabase db = getReadableDatabase();
        try (Cursor cursor = db.rawQuery("SELECT COUNT(*) FROM articles", null)) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    void updateTranslation(long id, String titleNl, String summaryNl, String contentNl) {
        ContentValues values = new ContentValues();
        values.put("titleNl", titleNl);
        values.put("summaryNl", summaryNl);
        values.put("contentNl", contentNl);
        values.put("translated", 1);
        getWritableDatabase().update("articles", values, "id = ?", new String[]{String.valueOf(id)});
    }

    void setFlag(long id, String flag, boolean value) {
        if (!"bookmarked".equals(flag) && !"archived".equals(flag) && !"disliked".equals(flag)) {
            return;
        }

        ContentValues values = new ContentValues();
        values.put(flag, value ? 1 : 0);
        getWritableDatabase().update("articles", values, "id = ?", new String[]{String.valueOf(id)});
    }

    private List<Article> queryArticles(String where, String[] args, String orderBy, int limit) {
        SQLiteDatabase db = getReadableDatabase();
        ArrayList<Article> articles = new ArrayList<>();
        try (Cursor cursor = db.query(
            "articles",
            null,
            where,
            args,
            null,
            null,
            orderBy,
            String.valueOf(limit)
        )) {
            while (cursor.moveToNext()) {
                articles.add(fromCursor(cursor));
            }
        }
        return articles;
    }

    private Article fromCursor(Cursor cursor) {
        Article article = new Article();
        article.id = cursor.getLong(cursor.getColumnIndexOrThrow("id"));
        article.sourceName = cursor.getString(cursor.getColumnIndexOrThrow("sourceName"));
        article.sourceSlug = cursor.getString(cursor.getColumnIndexOrThrow("sourceSlug"));
        article.externalId = cursor.getString(cursor.getColumnIndexOrThrow("externalId"));
        article.title = cursor.getString(cursor.getColumnIndexOrThrow("title"));
        article.titleNl = cursor.getString(cursor.getColumnIndexOrThrow("titleNl"));
        article.summary = cursor.getString(cursor.getColumnIndexOrThrow("summary"));
        article.summaryNl = cursor.getString(cursor.getColumnIndexOrThrow("summaryNl"));
        article.content = cursor.getString(cursor.getColumnIndexOrThrow("content"));
        article.contentNl = cursor.getString(cursor.getColumnIndexOrThrow("contentNl"));
        article.originalUrl = cursor.getString(cursor.getColumnIndexOrThrow("originalUrl"));
        article.originalLanguage = cursor.getString(cursor.getColumnIndexOrThrow("originalLanguage"));
        article.translated = cursor.getInt(cursor.getColumnIndexOrThrow("translated")) == 1;
        article.bookmarked = cursor.getInt(cursor.getColumnIndexOrThrow("bookmarked")) == 1;
        article.archived = cursor.getInt(cursor.getColumnIndexOrThrow("archived")) == 1;
        article.disliked = cursor.getInt(cursor.getColumnIndexOrThrow("disliked")) == 1;
        article.publishedAt = cursor.getLong(cursor.getColumnIndexOrThrow("publishedAt"));
        article.fetchedAt = cursor.getLong(cursor.getColumnIndexOrThrow("fetchedAt"));
        return article;
    }

    private static String valueOrFallback(String value, String fallback) {
        return value == null || value.trim().isEmpty() ? fallback : value;
    }
}
