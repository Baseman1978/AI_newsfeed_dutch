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
  Calendar, 
  Newspaper, 
  ChevronLeft, 
  ChevronRight, 
  Moon, 
  Sun,
  Bookmark,
  BookmarkCheck,
  Archive,
  ArchiveRestore,
  ThumbsDown,
  ArrowLeft,
  Inbox
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { nl } from "date-fns/locale";
import { useTheme } from "@/contexts/ThemeContext";
import { getLoginUrl } from "@/const";

const ITEMS_PER_PAGE = 12;

function getSourceBadgeClass(slug: string): string {
  const classes: Record<string, string> = {
    "tweakers": "source-tweakers",
    "ai-wereld": "source-ai-wereld",
    "techcrunch": "source-techcrunch",
    "venturebeat": "source-venturebeat",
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

interface ArticleInteraction {
  articleId: number;
  isBookmarked: boolean;
  isArchived: boolean;
  isDisliked: boolean;
}

interface NewsCardProps {
  article: NewsArticle;
  interaction?: ArticleInteraction;
  onBookmark: (articleId: number, isBookmarked: boolean) => void;
  onArchive: (articleId: number, isArchived: boolean) => void;
  onDislike: (articleId: number, isDisliked: boolean) => void;
}

function NewsCard({ article, interaction, onBookmark, onArchive, onDislike }: NewsCardProps) {
  const displayTitle = article.titleNl || article.title || "Geen titel";
  const displaySummary = article.summaryNl || article.summary || "";
  const publishedDate = new Date(article.publishedAt);
  
  const isBookmarked = interaction?.isBookmarked ?? false;
  const isArchived = interaction?.isArchived ?? false;
  const isDisliked = interaction?.isDisliked ?? false;
  
  return (
    <Card className={`news-card overflow-hidden h-full flex flex-col ${isArchived ? 'opacity-60' : ''} ${isDisliked ? 'opacity-40 grayscale' : ''}`}>
      <Link href={`/artikel/${article.id}`} className="flex-grow-0">
        {article.imageUrl ? (
          <img 
            src={article.imageUrl} 
            alt={displayTitle}
            className="news-card-image cursor-pointer"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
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
          <span className={`news-source-badge ${getSourceBadgeClass(article.sourceSlug)}`}>
            {article.sourceName}
          </span>
          {article.originalLanguage === "en" && article.isTranslated && (
            <Badge variant="outline" className="text-xs">Vertaald</Badge>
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
              {formatDistanceToNow(publishedDate, { addSuffix: true, locale: nl })}
            </time>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onBookmark(article.id, !isBookmarked);
              }}
              className={`p-1.5 rounded-md transition-colors ${isBookmarked ? 'text-yellow-500 bg-yellow-500/10' : 'text-muted-foreground hover:text-yellow-500 hover:bg-yellow-500/10'}`}
              title={isBookmarked ? "Verwijder bladwijzer" : "Bewaar artikel"}
            >
              {isBookmarked ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onArchive(article.id, !isArchived);
              }}
              className={`p-1.5 rounded-md transition-colors ${isArchived ? 'text-blue-500 bg-blue-500/10' : 'text-muted-foreground hover:text-blue-500 hover:bg-blue-500/10'}`}
              title={isArchived ? "Dearchiveer artikel" : "Archiveer artikel"}
            >
              {isArchived ? <ArchiveRestore className="w-4 h-4" /> : <Archive className="w-4 h-4" />}
            </button>
            <button
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onDislike(article.id, !isDisliked);
              }}
              className={`p-1.5 rounded-md transition-colors ${isDisliked ? 'text-red-500 bg-red-500/10' : 'text-muted-foreground hover:text-red-500 hover:bg-red-500/10'}`}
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

export default function Saved() {
  const [page, setPage] = useState(0);
  
  const { user, isAuthenticated, loading } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const utils = trpc.useUtils();
  
  // Get all bookmarked article IDs first
  const { data: bookmarkedIds } = trpc.interactions.getBookmarkedIds.useQuery(
    undefined,
    { enabled: isAuthenticated }
  );
  
  // Fetch all articles
  const { data, isLoading } = trpc.articles.list.useQuery({
    limit: 100,
    offset: 0,
  });
  
  // Get user interactions for all articles
  const articleIds = useMemo(() => data?.articles?.map(a => a.id) ?? [], [data?.articles]);
  const { data: interactions } = trpc.interactions.getForArticles.useQuery(
    { articleIds },
    { enabled: isAuthenticated && articleIds.length > 0 }
  );
  
  // Create a map of interactions for quick lookup
  const interactionMap = useMemo(() => {
    const map = new Map<number, ArticleInteraction>();
    interactions?.forEach(i => {
      map.set(i.articleId, {
        articleId: i.articleId,
        isBookmarked: i.isBookmarked,
        isArchived: i.isArchived,
        isDisliked: i.isDisliked,
      });
    });
    return map;
  }, [interactions]);
  
  // Filter to only show bookmarked articles
  const bookmarkedArticles = useMemo(() => {
    if (!data?.articles || !bookmarkedIds) return [];
    return data.articles.filter(a => bookmarkedIds.includes(a.id));
  }, [data?.articles, bookmarkedIds]);
  
  // Paginate
  const paginatedArticles = useMemo(() => {
    const start = page * ITEMS_PER_PAGE;
    return bookmarkedArticles.slice(start, start + ITEMS_PER_PAGE);
  }, [bookmarkedArticles, page]);
  
  const totalPages = Math.ceil(bookmarkedArticles.length / ITEMS_PER_PAGE);
  
  // Mutations for interactions
  const bookmarkMutation = trpc.interactions.setBookmark.useMutation({
    onSuccess: () => {
      utils.interactions.getForArticles.invalidate();
      utils.interactions.getBookmarkedIds.invalidate();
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
    bookmarkMutation.mutate({ articleId, isBookmarked });
  };
  
  const handleArchive = (articleId: number, isArchived: boolean) => {
    archiveMutation.mutate({ articleId, isArchived });
  };
  
  const handleDislike = (articleId: number, isDisliked: boolean) => {
    dislikeMutation.mutate({ articleId, isDisliked });
  };

  // Show login prompt if not authenticated
  if (!loading && !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card sticky top-0 z-50">
          <div className="container py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                  <BookmarkCheck className="w-6 h-6 text-primary-foreground" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-foreground">Opgeslagen</h1>
                  <p className="text-xs text-muted-foreground">Je bewaarde artikelen</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link href="/">
                  <Button variant="outline" size="sm">
                    <Inbox className="w-4 h-4 mr-2" />
                    Inbox
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={toggleTheme}
                  title={theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </Button>
              </div>
            </div>
          </div>
        </header>
        <main className="container py-16">
          <div className="text-center">
            <BookmarkCheck className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Log in om artikelen te bewaren</h2>
            <p className="text-muted-foreground mb-6">
              Je moet ingelogd zijn om artikelen te kunnen opslaan en later terug te lezen.
            </p>
            <a href={getLoginUrl()}>
              <Button>Inloggen</Button>
            </a>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-yellow-500 flex items-center justify-center">
                <BookmarkCheck className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-foreground">Opgeslagen</h1>
                <p className="text-xs text-muted-foreground">Je bewaarde artikelen</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/">
                <Button variant="outline" size="sm">
                  <Inbox className="w-4 h-4 mr-2" />
                  Inbox
                </Button>
              </Link>
              <Button
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Stats bar */}
      <div className="bg-muted/50 border-b border-border">
        <div className="container py-2">
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span><strong className="text-foreground">{bookmarkedArticles.length}</strong> opgeslagen artikelen</span>
          </div>
        </div>
      </div>

      {/* Main content */}
      <main className="container py-8">
        {isLoading || loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <NewsCardSkeleton key={i} />
            ))}
          </div>
        ) : paginatedArticles.length === 0 ? (
          <div className="text-center py-16">
            <Bookmark className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-foreground mb-2">Geen opgeslagen artikelen</h2>
            <p className="text-muted-foreground mb-4">
              Je hebt nog geen artikelen opgeslagen. Klik op het bladwijzer-icoon bij een artikel om het hier te bewaren.
            </p>
            <Link href="/">
              <Button variant="outline">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Ga naar inbox
              </Button>
            </Link>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {paginatedArticles.map(article => (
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
                  onClick={() => setPage(p => Math.max(0, p - 1))}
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
                  onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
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
          </div>
        </div>
      </footer>
    </div>
  );
}
