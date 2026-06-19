import { useCallback, useEffect, useMemo, useState } from "react";

export interface ArticleInteraction {
  articleId: number;
  isBookmarked: boolean;
  isArchived: boolean;
  isDisliked: boolean;
}

type StoredInteraction = Omit<ArticleInteraction, "articleId">;
type StoredInteractions = Record<string, StoredInteraction>;

const STORAGE_KEY = "ai-news-local-article-interactions";

const emptyInteraction: StoredInteraction = {
  isBookmarked: false,
  isArchived: false,
  isDisliked: false,
};

function readStoredInteractions(): StoredInteractions {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

function writeStoredInteractions(interactions: StoredInteractions) {
  if (typeof window === "undefined") return;

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(interactions));
}

function hasActiveInteraction(interaction: StoredInteraction) {
  return (
    interaction.isBookmarked || interaction.isArchived || interaction.isDisliked
  );
}

export function useLocalArticleInteractions(articleIds: number[] = []) {
  const [storedInteractions, setStoredInteractions] =
    useState<StoredInteractions>(readStoredInteractions);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setStoredInteractions(readStoredInteractions());
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const updateInteraction = useCallback(
    (articleId: number, patch: Partial<StoredInteraction>) => {
      setStoredInteractions((previous) => {
        const current = previous[String(articleId)] ?? emptyInteraction;
        const nextInteraction = { ...current, ...patch };
        const next = { ...previous };

        if (hasActiveInteraction(nextInteraction)) {
          next[String(articleId)] = nextInteraction;
        } else {
          delete next[String(articleId)];
        }

        writeStoredInteractions(next);
        return next;
      });
    },
    [],
  );

  const interactionMap = useMemo(() => {
    const map = new Map<number, ArticleInteraction>();

    for (const articleId of articleIds) {
      const interaction = storedInteractions[String(articleId)];
      if (!interaction) continue;

      map.set(articleId, {
        articleId,
        ...interaction,
      });
    }

    return map;
  }, [articleIds, storedInteractions]);

  const bookmarkedIds = useMemo(
    () =>
      Object.entries(storedInteractions)
        .filter(([, interaction]) => interaction.isBookmarked)
        .map(([articleId]) => Number(articleId)),
    [storedInteractions],
  );

  return {
    interactionMap,
    bookmarkedIds,
    setBookmark: (articleId: number, isBookmarked: boolean) =>
      updateInteraction(articleId, { isBookmarked }),
    setArchived: (articleId: number, isArchived: boolean) =>
      updateInteraction(articleId, { isArchived }),
    setDisliked: (articleId: number, isDisliked: boolean) =>
      updateInteraction(articleId, { isDisliked }),
  };
}
