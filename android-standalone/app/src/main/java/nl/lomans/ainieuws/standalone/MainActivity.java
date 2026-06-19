package nl.lomans.ainieuws.standalone;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String MODE_INBOX = "inbox";
    private static final String MODE_SAVED = "saved";
    private static final String MODE_ARCHIVE = "archive";

    private final ArrayList<Article> visibleArticles = new ArrayList<>();
    private final ArrayList<String> articleRows = new ArrayList<>();
    private final SimpleDateFormat dateFormat = new SimpleDateFormat("dd MMM HH:mm", Locale.getDefault());

    private ArticleStore store;
    private MlKitArticleTranslator translator;
    private ExecutorService executor;
    private LinearLayout root;
    private TextView statusText;
    private ArrayAdapter<String> adapter;
    private String currentMode = MODE_INBOX;
    private boolean inDetail = false;
    private boolean translating = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        store = new ArticleStore(this);
        translator = new MlKitArticleTranslator();
        executor = Executors.newSingleThreadExecutor();

        showListScreen();
        refreshFeeds(true);
    }

    private void showListScreen() {
        inDetail = false;
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(248, 250, 252));
        root.setPadding(dp(14), dp(12), dp(14), dp(10));
        setContentView(root);

        TextView title = new TextView(this);
        title.setText("AI Nieuws");
        title.setTextColor(Color.rgb(15, 23, 42));
        title.setTextSize(26);
        title.setTypeface(Typeface.DEFAULT_BOLD);
        root.addView(title, matchWrap());

        statusText = new TextView(this);
        statusText.setTextColor(Color.rgb(71, 85, 105));
        statusText.setTextSize(14);
        statusText.setPadding(0, dp(4), 0, dp(8));
        root.addView(statusText, matchWrap());

        root.addView(actionBar(), matchWrap());
        root.addView(modeBar(), matchWrap());

        ListView listView = new ListView(this);
        listView.setDividerHeight(1);
        listView.setCacheColorHint(Color.TRANSPARENT);
        adapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1, articleRows);
        listView.setAdapter(adapter);
        listView.setOnItemClickListener((parent, view, position, id) -> {
            if (position >= 0 && position < visibleArticles.size()) {
                showDetail(visibleArticles.get(position).id);
            }
        });
        root.addView(listView, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1
        ));

        loadArticles();
    }

    private HorizontalScrollView actionBar() {
        HorizontalScrollView scrollView = new HorizontalScrollView(this);
        scrollView.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);

        Button refresh = button("Vernieuwen");
        refresh.setOnClickListener(view -> refreshFeeds(false));
        row.addView(refresh, buttonLayout());

        Button translate = button("Vertaal 10");
        translate.setOnClickListener(view -> translateNextBatch());
        row.addView(translate, buttonLayout());

        scrollView.addView(row);
        return scrollView;
    }

    private HorizontalScrollView modeBar() {
        HorizontalScrollView scrollView = new HorizontalScrollView(this);
        scrollView.setHorizontalScrollBarEnabled(false);
        LinearLayout row = new LinearLayout(this);
        row.setOrientation(LinearLayout.HORIZONTAL);
        row.setPadding(0, dp(8), 0, dp(8));

        row.addView(modeButton("Inbox", MODE_INBOX), buttonLayout());
        row.addView(modeButton("Opgeslagen", MODE_SAVED), buttonLayout());
        row.addView(modeButton("Archief", MODE_ARCHIVE), buttonLayout());

        scrollView.addView(row);
        return scrollView;
    }

    private Button modeButton(String label, String mode) {
        Button button = button(label);
        button.setEnabled(!mode.equals(currentMode));
        button.setOnClickListener(view -> {
            currentMode = mode;
            showListScreen();
        });
        return button;
    }

    private void refreshFeeds(boolean onlyIfEmpty) {
        executor.execute(() -> {
            if (onlyIfEmpty && store.totalArticles() > 0) {
                runOnUiThread(() -> {
                    loadArticles();
                    setStatus(statusSummary());
                });
                return;
            }

            runOnUiThread(() -> setStatus("Nieuwe berichten ophalen..."));

            try {
                FetchResult result = RssFetcher.fetchAll();
                int added = store.insertNewArticles(result.articles);
                runOnUiThread(() -> {
                    loadArticles();
                    String message = added + " nieuwe artikelen toegevoegd. " + statusSummary();
                    if (!result.errors.isEmpty()) {
                        message += " Bronnen met fout: " + String.join("; ", result.errors);
                    }
                    setStatus(message);
                });
            } catch (Exception exception) {
                runOnUiThread(() -> setStatus("Ophalen mislukt: " + readableError(exception)));
            }
        });
    }

    private void translateNextBatch() {
        if (translating) {
            setStatus("Vertalen loopt al.");
            return;
        }

        translating = true;
        setStatus("Vertaalbare artikelen zoeken...");
        executor.execute(() -> {
            List<Article> articles = store.getUntranslatedEnglishArticles(10);
            runOnUiThread(() -> {
                if (articles.isEmpty()) {
                    translating = false;
                    setStatus("Geen Engelse artikelen meer om te vertalen. " + statusSummary());
                    return;
                }
                translateArticleAt(articles, 0, 0);
            });
        });
    }

    private void translateArticleAt(List<Article> articles, int index, int translatedCount) {
        if (index >= articles.size()) {
            translating = false;
            loadArticles();
            setStatus(translatedCount + " artikelen vertaald. " + statusSummary());
            return;
        }

        Article article = articles.get(index);
        setStatus("Vertalen " + (index + 1) + "/" + articles.size() + ": " + article.title);
        translator.translateArticle(article, new MlKitArticleTranslator.TranslationCallback() {
            @Override
            public void onSuccess(String titleNl, String summaryNl, String contentNl) {
                executor.execute(() -> {
                    store.updateTranslation(article.id, titleNl, summaryNl, contentNl);
                    runOnUiThread(() -> translateArticleAt(articles, index + 1, translatedCount + 1));
                });
            }

            @Override
            public void onFailure(Exception exception) {
                runOnUiThread(() -> {
                    translating = false;
                    loadArticles();
                    setStatus("Vertalen gestopt: " + readableError(exception) + ". Eerste keer is Wi-Fi nodig voor het taalmodel.");
                });
            }
        });
    }

    private void loadArticles() {
        visibleArticles.clear();
        articleRows.clear();
        visibleArticles.addAll(store.listArticles(currentMode));

        for (Article article : visibleArticles) {
            articleRows.add(rowText(article));
        }

        if (visibleArticles.isEmpty()) {
            articleRows.add(emptyText());
        }

        if (adapter != null) {
            adapter.notifyDataSetChanged();
        }

        setStatus(statusSummary());
    }

    private void showDetail(long articleId) {
        Article article = store.getArticle(articleId);
        if (article == null) {
            Toast.makeText(this, "Artikel niet gevonden", Toast.LENGTH_SHORT).show();
            showListScreen();
            return;
        }

        inDetail = true;
        root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(248, 250, 252));
        setContentView(root);

        ScrollView scrollView = new ScrollView(this);
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(16), dp(14), dp(16), dp(22));
        scrollView.addView(content);
        root.addView(scrollView, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            0,
            1
        ));

        TextView title = text(article.displayTitle(), 24, Color.rgb(15, 23, 42), true);
        title.setPadding(0, 0, 0, dp(8));
        content.addView(title, matchWrap());

        TextView meta = text(
            article.sourceName + " | " + formatDate(article.publishedAt) + " | " + languageBadge(article),
            14,
            Color.rgb(71, 85, 105),
            false
        );
        meta.setPadding(0, 0, 0, dp(14));
        content.addView(meta, matchWrap());

        String summary = article.displaySummary();
        if (isFilled(summary)) {
            TextView summaryView = text(summary, 17, Color.rgb(30, 41, 59), true);
            summaryView.setPadding(0, 0, 0, dp(16));
            summaryView.setLineSpacing(dp(2), 1.0f);
            content.addView(summaryView, matchWrap());
        }

        TextView body = text(article.displayContent(), 16, Color.rgb(30, 41, 59), false);
        body.setLineSpacing(dp(4), 1.0f);
        content.addView(body, matchWrap());

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.VERTICAL);
        actions.setPadding(dp(14), dp(8), dp(14), dp(12));
        root.addView(actions, matchWrap());

        LinearLayout firstRow = new LinearLayout(this);
        firstRow.setOrientation(LinearLayout.HORIZONTAL);
        actions.addView(firstRow, matchWrap());

        Button back = button("Terug");
        back.setOnClickListener(view -> showListScreen());
        firstRow.addView(back, weightedButtonLayout());

        Button save = button(article.bookmarked ? "Niet bewaren" : "Bewaar");
        save.setOnClickListener(view -> updateFlag(article.id, "bookmarked", !article.bookmarked, article.id));
        firstRow.addView(save, weightedButtonLayout());

        LinearLayout secondRow = new LinearLayout(this);
        secondRow.setOrientation(LinearLayout.HORIZONTAL);
        actions.addView(secondRow, matchWrap());

        Button archive = button(article.archived ? "Terugzetten" : "Archiveer");
        archive.setOnClickListener(view -> updateFlag(article.id, "archived", !article.archived, article.id));
        secondRow.addView(archive, weightedButtonLayout());

        Button dislike = button("Niet relevant");
        dislike.setOnClickListener(view -> {
            executor.execute(() -> {
                store.setFlag(article.id, "disliked", true);
                runOnUiThread(() -> {
                    Toast.makeText(this, "Artikel verborgen", Toast.LENGTH_SHORT).show();
                    showListScreen();
                });
            });
        });
        secondRow.addView(dislike, weightedButtonLayout());

        if (isFilled(article.originalUrl)) {
            Button open = button("Open bron");
            open.setOnClickListener(view -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(article.originalUrl))));
            actions.addView(open, matchWrap());
        }
    }

    private void updateFlag(long articleId, String flag, boolean value, long returnArticleId) {
        executor.execute(() -> {
            store.setFlag(articleId, flag, value);
            runOnUiThread(() -> showDetail(returnArticleId));
        });
    }

    private String rowText(Article article) {
        StringBuilder row = new StringBuilder();
        row.append(article.displayTitle()).append('\n');
        row.append(article.sourceName)
            .append(" | ")
            .append(formatDate(article.publishedAt))
            .append(" | ")
            .append(languageBadge(article));

        if (article.bookmarked) row.append(" | Bewaard");
        if (article.archived) row.append(" | Archief");

        String summary = article.displaySummary();
        if (isFilled(summary)) {
            row.append('\n').append(snippet(summary, 150));
        }

        return row.toString();
    }

    private String emptyText() {
        if (MODE_SAVED.equals(currentMode)) return "Nog geen opgeslagen artikelen.";
        if (MODE_ARCHIVE.equals(currentMode)) return "Nog geen gearchiveerde artikelen.";
        return "Nog geen artikelen. Tik op Vernieuwen.";
    }

    private String languageBadge(Article article) {
        if ("nl".equals(article.originalLanguage)) return "NL";
        return article.translated ? "Vertaald" : "EN";
    }

    private String statusSummary() {
        int untranslated = store.countUntranslatedEnglishArticles();
        return store.totalArticles() + " totaal, " + untranslated + " nog te vertalen.";
    }

    private void setStatus(String message) {
        if (statusText != null) {
            statusText.setText(message);
        }
    }

    private String formatDate(long millis) {
        return dateFormat.format(new Date(millis));
    }

    private TextView text(String value, int sizeSp, int color, boolean bold) {
        TextView textView = new TextView(this);
        textView.setText(value == null ? "" : value);
        textView.setTextSize(sizeSp);
        textView.setTextColor(color);
        if (bold) {
            textView.setTypeface(Typeface.DEFAULT_BOLD);
        }
        return textView;
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setMinHeight(dp(42));
        button.setGravity(Gravity.CENTER);
        return button;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
    }

    private LinearLayout.LayoutParams buttonLayout() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        params.setMargins(0, 0, dp(8), 0);
        return params;
    }

    private LinearLayout.LayoutParams weightedButtonLayout() {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
            0,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            1
        );
        params.setMargins(0, 0, dp(8), dp(8));
        return params;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private static String snippet(String value, int maxLength) {
        if (value.length() <= maxLength) return value;
        return value.substring(0, maxLength - 1).trim() + "...";
    }

    private static boolean isFilled(String value) {
        return value != null && !value.trim().isEmpty();
    }

    private static String readableError(Exception exception) {
        String message = exception.getMessage();
        return message == null || message.trim().isEmpty()
            ? exception.getClass().getSimpleName()
            : message;
    }

    @Override
    public void onBackPressed() {
        if (inDetail) {
            showListScreen();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        translator.close();
        executor.shutdownNow();
        store.close();
        super.onDestroy();
    }
}
