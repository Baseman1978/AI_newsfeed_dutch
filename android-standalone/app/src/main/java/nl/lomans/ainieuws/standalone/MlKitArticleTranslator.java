package nl.lomans.ainieuws.standalone;

import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import java.io.Closeable;
import java.util.ArrayList;
import java.util.List;

final class MlKitArticleTranslator implements Closeable {
    private static final int CHUNK_SIZE = 3500;

    private final Translator translator;

    MlKitArticleTranslator() {
        TranslatorOptions options = new TranslatorOptions.Builder()
            .setSourceLanguage(TranslateLanguage.ENGLISH)
            .setTargetLanguage(TranslateLanguage.DUTCH)
            .build();
        translator = Translation.getClient(options);
    }

    void translateArticle(Article article, TranslationCallback callback) {
        DownloadConditions conditions = new DownloadConditions.Builder()
            .requireWifi()
            .build();

        translator.downloadModelIfNeeded(conditions)
            .addOnSuccessListener(unused -> translateFields(article, callback))
            .addOnFailureListener(callback::onFailure);
    }

    private void translateFields(Article article, TranslationCallback callback) {
        translateText(article.title, new TextCallback() {
            @Override
            public void onSuccess(String titleNl) {
                translateText(article.summary, new TextCallback() {
                    @Override
                    public void onSuccess(String summaryNl) {
                        translateText(article.content, new TextCallback() {
                            @Override
                            public void onSuccess(String contentNl) {
                                callback.onSuccess(titleNl, summaryNl, contentNl);
                            }

                            @Override
                            public void onFailure(Exception exception) {
                                callback.onFailure(exception);
                            }
                        });
                    }

                    @Override
                    public void onFailure(Exception exception) {
                        callback.onFailure(exception);
                    }
                });
            }

            @Override
            public void onFailure(Exception exception) {
                callback.onFailure(exception);
            }
        });
    }

    private void translateText(String text, TextCallback callback) {
        if (text == null || text.trim().isEmpty()) {
            callback.onSuccess(text);
            return;
        }

        List<String> chunks = splitIntoChunks(text.trim());
        translateChunk(chunks, 0, new StringBuilder(), callback);
    }

    private void translateChunk(List<String> chunks, int index, StringBuilder result, TextCallback callback) {
        if (index >= chunks.size()) {
            callback.onSuccess(result.toString().trim());
            return;
        }

        translator.translate(chunks.get(index))
            .addOnSuccessListener(translatedChunk -> {
                if (result.length() > 0) {
                    result.append("\n\n");
                }
                result.append(translatedChunk);
                translateChunk(chunks, index + 1, result, callback);
            })
            .addOnFailureListener(callback::onFailure);
    }

    private static List<String> splitIntoChunks(String text) {
        ArrayList<String> chunks = new ArrayList<>();
        int start = 0;

        while (start < text.length()) {
            int end = Math.min(start + CHUNK_SIZE, text.length());
            if (end < text.length()) {
                int sentenceEnd = Math.max(text.lastIndexOf(". ", end), text.lastIndexOf("\n", end));
                if (sentenceEnd > start + 500) {
                    end = sentenceEnd + 1;
                }
            }
            chunks.add(text.substring(start, end).trim());
            start = end;
        }

        return chunks;
    }

    @Override
    public void close() {
        translator.close();
    }

    interface TranslationCallback {
        void onSuccess(String titleNl, String summaryNl, String contentNl);

        void onFailure(Exception exception);
    }

    private interface TextCallback {
        void onSuccess(String text);

        void onFailure(Exception exception);
    }
}
