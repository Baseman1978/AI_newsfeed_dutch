import { useState, useMemo } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  type ArticleInteraction,
  useLocalArticleInteractions,
} from "@/hooks/useLocalArticleInteractions";
import {
  Calendar,
  Newspaper,
  RefreshCw,
  Filter,
  ChevronLeft,
  ChevronRight,
  Settings,
  Moon,
  Sun,
  Bookmark,
  BookmarkCheck,
  Archive,
  ArchiveRestore,
  ThumbsDown,
  Eye,
  EyeOff,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { nl } from "date-fns/locale";
import { useTheme } from "@/contexts/ThemeContext";

const ITEMS_PER_PAGE = 12;

function getSourceBadgeClass(slug: string): string {
  const classes: Record<string, string> = {
    tweakers: "source-tweakers",
    "ai-wereld": "source-ai-wereld",
    techcrunch: "source-techcrunch",
    venturebeat: "source-venturebeat",
    "the-verge": "source-the-verge",
    "mit-tech-review": "source-mit-tech-review",
  };
  return classes[slug] || "source-unknown";
}

function NewsCardSkeleton() {
  return (
    <Card className="news-card overflow-hidden">
      <Skeleton className="aspect-video w-full" />
      <CardContent className="p-4 space-y-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-24" />
      </CardContent>
    </Card>
  );
}

interface NewsArticle {
  id: number;
  title: string | null;
  titleNl: string | null;
  summary: string | null;
  summaryNl: string | null;
  imageUrl: string | null;
  originalUrl: string | null;
  publishedAt: Date;
  sourceName: string;
  sourceSlug: string;
  originalLanguage: "nl" | "en";
  isTranslated: boolean;
}

interface NewsCardProps {
  article: NewsArticle;
  interaction?: ArticleInteraction;
  onBookmark: (articleId: number, isBookmarked: boolean) => void;
  onArchive: (articleId: number, isArchived: boolean) => void;
  onDislike: (articleId: number, isDisliked: boolean) => void;
}

function NewsCard({
  article,
  interaction,
  onBookmark,
  onArchive,
  onDislike,
}: NewsCardProps) {
  const displayTitle = article.titleNl || article.title || "Geen titel";
  const displaySummary = article.summaryNl || article.summary || "";
  const publishedDate = new Date(article.publishedAt);

  const isBookmarked = interaction?.isBookmarked ?? false;
  const isArchived = interaction?.isArchived ?? false;
  const isDisliked = interaction?.isDisliked ?? false;

  return (
    <Card
      className={`news-card overflow-hidden h-full flex flex-col ${isArchived ? "opacity-60" : ""} ${isDisliked ? "opacity-40 grayscale" : ""}`}
    >
      <Link href={`/artikel/${article.id}`} className="flex-grow-0">
        {article.imageUrl ? (
          <img
            src={article.imageUrl}
            alt={displayTitle}
            className="news-card-image cursor-pointer"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
        ) : (
          <div className="aspect-video w-full bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center cursor-pointer">
            <Newspaper className="w-12 h-12 text-primary/30" />
          </div>
        )}
      </Link>
      <CardContent className="p-4 flex flex-col flex-1">
        <div className="flex items-center gap-2 mb-2">
          <span
            className={`news-source-badge ${getSourceBadgeClass(article.sourceSlug)}`}
          >
            {article.sourceName}
          </span>
          {article.originalLanguage === "en" && article.isTranslated && (
            <Badge variant="outline" className="text-xs">
              Vertaald
            </Badge>
          )}
        </div>
        <Link href={`/artikel/${article.id}`}>
          <h3 className="font-semibold text-foreground line-clamp-2 mb-2 flex-grow-0 cursor-pointer hover:text-primary transition-colors">
            {displayTitle}
          </h3>
        </Link>
        <p className="text-sm text-muted-foreground line-clamp-3 mb-3 flex-1">
          {displaySummary}
        </p>
        <div className="flex items-center justify-between mt-auto pt-2 border-t border-border">
          <div className="flex items-center text-xs text-muted-foreground">
            <Calendar className="w-3 h-3 mr-1" />
            <time dateTime={publishedDate.toISOString()}>
              {formatDistanceToNow(publishedDate, {
                addSuffix: true,
                locale: nl,
              })}
            </time>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onBookmark(article.id, !isBookmarked);
              }}
              className={`p-1.5 rounded-md transition-colors ${isBookmarked ? "text-yellow-500 bg-yellow-500/10" : "text-muted-foreground hover:text-yellow-500 hover:bg-yellow-500/10"}`}
              title={isBookmarked ? "Verwijder bladwijzer" : "Bewaar artikel"}
            >
              {isBookmarked ? (
                <BookmarkCheck className="w-4 h-4" />
              ) : (
                <Bookmark className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onArchive(article.id, !isArchived);
              }}
              className={`p-1.5 rounded-md transition-colors ${isArchived ? "text-blue-500 bg-blue-500/10" : "text-muted-foreground hover:text-blue-500 hover:bg-blue-500/10"}`}
              title={isArchived ? "Dearchiveer artikel" : "Archiveer artikel"}
            >
              {isArchived ? (
                <ArchiveRestore className="w-4 h-4" />
              ) : (
                <Archive className="w-4 h-4" />
              )}
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDislike(article.id, !isDisliked);
              }}
              className={`p-1.5 rounded-md transition-colors ${isDisliked ? "text-red-500 bg-red-500/10" : "text-muted-foreground hover:text-red-500 hover:bg-red-500/10"}`}
              title={isDisliked ? "Verwijder dislike" : "Niet relevant"}
            >
              <ThumbsDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Home() {
  const [page, setPage] = useState(0);
  const [selectedSources, setSelectedSources] = useState<number[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [showDisliked, setShowDisliked] = useState(false);

  const { user, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const utils = trpc.useUtils();

  const { data: sourcesData } = trpc.sources.list.useQuery();

  const { data, isLoading, refetch, isFetching } = trpc.articles.list.useQuery({
    limit: 100, // Fetch more to filter client-side (max 100 per API)
    offset: 0,
    sourceIds: selectedSources.length > 0 ? selectedSources : undefined,
  });

  const { data: stats } = trpc.admin.stats.useQuery();

  // Get user interactions for all articles
  const articleIds = useMemo(
    () => data?.articles?.map((a) => a.id) ?? [],
    [data?.articles],
  );
  const localInteractions = useLocalArticleInteractions(articleIds);
  const { data: interactions } = trpc.interactions.getForArticles.useQuery(
    { articleIds },
    { enabled: isAuthenticated && articleIds.length > 0 },
  );

  // Create a map of interactions for quick lookup
  const serverInteractionMap = useMemo(() => {
    const map = new Map<number, ArticleInteraction>();
    interactions?.forEach((i) => {
      map.set(i.articleId, {
        articleId: i.articleId,
        isBookmarked: i.isBookmarked,
        isArchived: i.isArchived,
        isDisliked: i.isDisliked,
      });
    });
    return map;
  }, [interactions]);

  const interactionMap = isAuthenticated
    ? serverInteractionMap
    : localInteractions.interactionMap;

  // Mutations for interactions
  const bookmarkMutation = trpc.interactions.setBookmark.useMutation({
    onSuccess: () => {
      utils.interactions.getForArticles.invalidate();
      toast.success("Bladwijzer bijgewerkt");
    },
  });

  const archiveMutation = trpc.interactions.setArchived.useMutation({
    onSuccess: () => {
      utils.interactions.getForArticles.invalidate();
      toast.success("Archief bijgewerkt");
    },
  });

  const dislikeMutation = trpc.interactions.setDisliked.useMutation({
    onSuccess: () => {
      utils.interactions.getForArticles.invalidate();
      toast.success("Feedback opgeslagen");
    },
  });

  const handleBookmark = (articleId: number, isBookmarked: boolean) => {
    if (isAuthenticated) {
      bookmarkMutation.mutate({ articleId, isBookmarked });
      return;
    }

    localInteractions.setBookmark(articleId, isBookmarked);
    toast.success(
      isBookmarked ? "Artikel bewaard" : "Artikel verwijderd uit bewaard",
    );
  };

  const handleArchive = (articleId: number, isArchived: boolean) => {
    if (isAuthenticated) {
      archiveMutation.mutate({ articleId, isArchived });
      return;
    }

    localInteractions.setArchived(articleId, isArchived);
    toast.success(isArchived ? "Artikel gearchiveerd" : "Artikel teruggezet");
  };

  const handleDislike = (articleId: number, isDisliked: boolean) => {
    if (isAuthenticated) {
      dislikeMutation.mutate({ articleId, isDisliked });
      return;
    }

    localInteractions.setDisliked(articleId, isDisliked);
    toast.success(
      isDisliked
        ? "Artikel gemarkeerd als niet relevant"
        : "Markering verwijderd",
    );
  };

  const sources = sourcesData ?? [];

  // Filter articles based on user preferences
  const filteredArticles = useMemo(() => {
    let articles = data?.articles ?? [];

    // Hide bookmarked articles from inbox (they go to Opgeslagen page)
    articles = articles.filter((a) => !interactionMap.get(a.id)?.isBookmarked);

    // Hide archived unless explicitly shown
    if (!showArchived) {
      articles = articles.filter((a) => !interactionMap.get(a.id)?.isArchived);
    }
    // Hide disliked unless explicitly shown
    if (!showDisliked) {
      articles = articles.filter((a) => !interactionMap.get(a.id)?.isDisliked);
    }

    return articles;
  }, [data?.articles, interactionMap, showArchived, showDisliked]);

  // Paginate filtered articles
  const paginatedArticles = useMemo(() => {
    const start = page * ITEMS_PER_PAGE;
    return filteredArticles.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredArticles, page]);

  const totalPages = Math.ceil(filteredArticles.length / ITEMS_PER_PAGE);

  const toggleSource = (sourceId: number) => {
    setSelectedSources((prev) =>
      prev.includes(sourceId)
        ? prev.filter((id) => id !== sourceId)
        : [...prev, sourceId],
    );
    setPage(0);
  };

  const clearFilters = () => {
    setSelectedSources([]);
    setPage(0);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <Newspaper className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">AI Nieuws</h1>
                <p className="text-xs text-muted-foreground">
                  Dagelijks AI-nieuws in het Nederlands
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/opgeslagen">
                <Button variant="outline" size="sm">
                  <Bookmark className="w-4 h-4 mr-2" />
                  Opgeslagen
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                className={showFilters ? "bg-secondary" : ""}
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
                {selectedSources.length > 0 && (
                  <Badge variant="secondary" className="ml-2">
                    {selectedSources.length}
                  </Badge>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => refetch()}
                disabled={isFetching}
              >
                <RefreshCw
                  className={`w-4 h-4 mr-2 ${isFetching ? "animate-spin" : ""}`}
                />
                Vernieuwen
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                title={theme === "dark" ? "Lichte modus" : "Donkere modus"}
              >
                {theme === "dark" ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </Button>
              {user && (
                <Link href="/admin">
                  <Button variant="outline" size="sm">
                    <Settings className="w-4 h-4 mr-2" />
                    Beheer
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* Filter bar */}
          {showFilters && (
            <div className="mt-4 pt-4 border-t border-border space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm text-muted-foreground mr-2">
                  Bronnen:
                </span>
                {sources.map((source) => (
                  <button
                    key={source.id}
                    onClick={() => toggleSource(source.id)}
                    className={`filter-button ${selectedSources.includes(source.id) ? "filter-button-active" : ""}`}
                  >
                    {source.name}
                  </button>
                ))}
                {selectedSources.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearFilters}>
                    Wis filters
                  </Button>
                )}
              </div>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => {
                      setShowArchived(e.target.checked);
                      setPage(0);
                    }}
                    className="rounded border-border"
                  />
                  <Eye className="w-4 h-4" />
                  Toon gearchiveerd
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDisliked}
                    onChange={(e) => {
                      setShowDisliked(e.target.checked);
                      setPage(0);
                    }}
                    className="rounded border-border"
                  />
                  <EyeOff className="w-4 h-4" />
                  Toon niet-relevant
                </label>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Stats bar */}
      {stats && (
        <div className="bg-muted/50 border-b border-border">
          <div className="container py-2">
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <span>
                <strong className="text-foreground">
                  {filteredArticles.length}
                </strong>{" "}
                artikelen
              </span>
              <span>
                <strong className="text-foreground">
                  {stats.activeSources}
                </strong>{" "}
                bronnen
              </span>
              {stats.untranslatedCount > 0 && (
                <span className="text-orange-600">
                  {stats.untranslatedCount} wachten op vertaling
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main content */}
      <main className="container py-8">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <NewsCardSkeleton key={i} />
            ))}
          </div>
        ) : paginatedArticles.length === 0 ? (
          <div className="text-center py-16">
            <Newspaper className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">
              Geen artikelen gevonden
            </h2>
            <p className="text-muted-foreground mb-4">
              {selectedSources.length > 0
                ? "Probeer andere filters of wis de huidige selectie."
                : "Er zijn nog geen nieuwsartikelen opgehaald."}
            </p>
            {selectedSources.length > 0 && (
              <Button variant="outline" onClick={clearFilters}>
                Wis filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedArticles.map((article) => (
                <NewsCard
                  key={article.id}
                  article={article as NewsArticle}
                  interaction={interactionMap.get(article.id)}
                  onBookmark={handleBookmark}
                  onArchive={handleArchive}
                  onDislike={handleDislike}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                >
                  <ChevronLeft className="w-4 h-4 mr-1" />
                  Vorige
                </Button>
                <span className="text-sm text-muted-foreground px-4">
                  Pagina {page + 1} van {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setPage((p) => Math.min(totalPages - 1, p + 1))
                  }
                  disabled={page >= totalPages - 1}
                >
                  Volgende
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-auto">
        <div className="container py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              AI Nieuws Dashboard — Automatisch verzameld en vertaald
            </p>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span>
                Bronnen: Tweakers, AI Wereld, TechCrunch, VentureBeat, The
                Verge, MIT Tech Review
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
