import { useMemo } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";
import { Link, useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Streamdown } from "streamdown";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  Newspaper,
  Globe,
  Clock,
  Moon,
  Sun,
  Bookmark,
  BookmarkCheck,
  Archive,
  ArchiveRestore,
  ThumbsDown,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { nl } from "date-fns/locale";
import { useTheme } from "@/contexts/ThemeContext";
import { useLocalArticleInteractions } from "@/hooks/useLocalArticleInteractions";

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

function ArticleDetailSkeleton() {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container py-4">
          <Skeleton className="h-8 w-32" />
        </div>
      </header>
      <main className="container py-8">
        <article className="max-w-3xl mx-auto">
          <Skeleton className="aspect-video w-full rounded-lg mb-6" />
          <Skeleton className="h-4 w-24 mb-4" />
          <Skeleton className="h-10 w-full mb-2" />
          <Skeleton className="h-10 w-3/4 mb-6" />
          <Skeleton className="h-4 w-48 mb-8" />
          <div className="space-y-4">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </article>
      </main>
    </div>
  );
}

export default function ArticleDetail() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const articleId = parseInt(params.id || "0", 10);

  const { theme, toggleTheme } = useTheme();
  const { isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const articleIds = useMemo(
    () => (articleId > 0 ? [articleId] : []),
    [articleId],
  );
  const localInteractions = useLocalArticleInteractions(articleIds);

  const {
    data: article,
    isLoading,
    error,
  } = trpc.articles.detail.useQuery(
    { id: articleId },
    { enabled: articleId > 0 },
  );

  // Get user interaction for this article
  const { data: interaction } = trpc.interactions.get.useQuery(
    { articleId },
    { enabled: isAuthenticated && articleId > 0 },
  );

  // Mutations for interactions
  const bookmarkMutation = trpc.interactions.setBookmark.useMutation({
    onSuccess: () => {
      utils.interactions.get.invalidate({ articleId });
      toast.success("Bladwijzer bijgewerkt");
    },
  });

  const archiveMutation = trpc.interactions.setArchived.useMutation({
    onSuccess: () => {
      utils.interactions.get.invalidate({ articleId });
      toast.success("Archief bijgewerkt");
    },
  });

  const dislikeMutation = trpc.interactions.setDisliked.useMutation({
    onSuccess: () => {
      utils.interactions.get.invalidate({ articleId });
      toast.success("Feedback opgeslagen");
    },
  });

  const activeInteraction = isAuthenticated
    ? interaction
    : localInteractions.interactionMap.get(articleId);

  const isBookmarked = activeInteraction?.isBookmarked ?? false;
  const isArchived = activeInteraction?.isArchived ?? false;
  const isDisliked = activeInteraction?.isDisliked ?? false;

  const handleBookmark = () => {
    const nextValue = !isBookmarked;

    if (isAuthenticated) {
      bookmarkMutation.mutate({ articleId, isBookmarked: nextValue });
      return;
    }

    localInteractions.setBookmark(articleId, nextValue);
    toast.success(
      nextValue ? "Artikel bewaard" : "Artikel verwijderd uit bewaard",
    );
  };

  const handleArchive = () => {
    const nextValue = !isArchived;

    if (isAuthenticated) {
      archiveMutation.mutate({ articleId, isArchived: nextValue });
      return;
    }

    localInteractions.setArchived(articleId, nextValue);
    toast.success(nextValue ? "Artikel gearchiveerd" : "Artikel teruggezet");
  };

  const handleDislike = () => {
    const nextValue = !isDisliked;

    if (isAuthenticated) {
      dislikeMutation.mutate({ articleId, isDisliked: nextValue });
      return;
    }

    localInteractions.setDisliked(articleId, nextValue);
    toast.success(
      nextValue
        ? "Artikel gemarkeerd als niet relevant"
        : "Markering verwijderd",
    );
  };

  if (isLoading) {
    return <ArticleDetailSkeleton />;
  }

  if (error || !article) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border bg-card">
          <div className="container py-4">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Terug naar overzicht
              </Button>
            </Link>
          </div>
        </header>
        <main className="container py-16">
          <div className="text-center">
            <Newspaper className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">
              Artikel niet gevonden
            </h1>
            <p className="text-muted-foreground mb-6">
              Dit artikel bestaat niet of is verwijderd.
            </p>
            <Link href="/">
              <Button>Terug naar overzicht</Button>
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const displayTitle = article.titleNl || article.title || "Geen titel";
  const displaySummary = article.summaryNl || article.summary || "";
  const displayContent = article.contentNl || article.content || "";
  const publishedDate = new Date(article.publishedAt);

  // Clean HTML content for display - preserve markdown if present
  const cleanContent = displayContent
    .replace(/<script[^>]*>.*?<\/script>/gi, "") // Remove scripts
    .replace(/<style[^>]*>.*?<\/style>/gi, "") // Remove styles
    .replace(/<br\s*\/?>/gi, "\n") // Convert br to newlines
    .replace(/<\/p>/gi, "\n\n") // Convert paragraph ends to double newlines
    .replace(/<\/h[1-6]>/gi, "\n\n") // Convert heading ends to double newlines
    .replace(
      /<h([1-6])[^>]*>/gi,
      (_, level) => "\n" + "#".repeat(parseInt(level)) + " ",
    ) // Convert headings to markdown
    .replace(/<li[^>]*>/gi, "\n- ") // Convert list items
    .replace(/<[^>]*>/g, "") // Remove remaining HTML tags
    .replace(/&nbsp;/g, " ") // Replace nbsp
    .replace(/&amp;/g, "&") // Replace amp
    .replace(/&lt;/g, "<") // Replace lt
    .replace(/&gt;/g, ">") // Replace gt
    .replace(/&quot;/g, '"') // Replace quot
    .replace(/\n{3,}/g, "\n\n") // Normalize multiple newlines
    .trim();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-50">
        <div className="container py-4">
          <div className="flex items-center justify-between">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Terug naar overzicht
              </Button>
            </Link>
            <div className="flex items-center gap-2">
              <Button
                variant={isBookmarked ? "default" : "outline"}
                size="icon"
                onClick={handleBookmark}
                title={isBookmarked ? "Verwijder bladwijzer" : "Bewaar artikel"}
                className={
                  isBookmarked ? "bg-yellow-500 hover:bg-yellow-600" : ""
                }
              >
                {isBookmarked ? (
                  <BookmarkCheck className="w-4 h-4" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </Button>
              <Button
                variant={isArchived ? "default" : "outline"}
                size="icon"
                onClick={handleArchive}
                title={isArchived ? "Dearchiveer artikel" : "Archiveer artikel"}
                className={isArchived ? "bg-blue-500 hover:bg-blue-600" : ""}
              >
                {isArchived ? (
                  <ArchiveRestore className="w-4 h-4" />
                ) : (
                  <Archive className="w-4 h-4" />
                )}
              </Button>
              <Button
                variant={isDisliked ? "default" : "outline"}
                size="icon"
                onClick={handleDislike}
                title={isDisliked ? "Verwijder dislike" : "Niet relevant"}
                className={isDisliked ? "bg-red-500 hover:bg-red-600" : ""}
              >
                <ThumbsDown className="w-4 h-4" />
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
              {article.originalUrl && (
                <a
                  href={article.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Button variant="outline" size="sm">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Origineel artikel
                  </Button>
                </a>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Article content */}
      <main className="container py-8">
        <article className="max-w-3xl mx-auto">
          {/* Hero image */}
          {article.imageUrl ? (
            <div className="aspect-video w-full rounded-lg overflow-hidden mb-6 bg-muted">
              <img
                src={article.imageUrl}
                alt={displayTitle}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).parentElement!.style.display =
                    "none";
                }}
              />
            </div>
          ) : (
            <div className="aspect-video w-full rounded-lg bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center mb-6">
              <Newspaper className="w-20 h-20 text-primary/20" />
            </div>
          )}

          {/* Meta info */}
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <span
              className={`news-source-badge ${getSourceBadgeClass(article.sourceSlug)}`}
            >
              {article.sourceName}
            </span>
            {article.originalLanguage === "en" && (
              <Badge variant="outline" className="flex items-center gap-1">
                <Globe className="w-3 h-3" />
                {article.isTranslated
                  ? "Vertaald uit het Engels"
                  : "Engels (niet vertaald)"}
              </Badge>
            )}
          </div>

          {/* Title */}
          <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4 text-balance">
            {displayTitle}
          </h1>

          {/* Date info */}
          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-8 pb-8 border-b border-border">
            <div className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              <time dateTime={publishedDate.toISOString()}>
                {format(publishedDate, "d MMMM yyyy", { locale: nl })}
              </time>
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              <span>
                {formatDistanceToNow(publishedDate, {
                  addSuffix: true,
                  locale: nl,
                })}
              </span>
            </div>
          </div>

          {/* Summary */}
          {displaySummary && (
            <div className="mb-8">
              <p className="text-lg text-foreground/90 leading-relaxed font-medium">
                {displaySummary}
              </p>
            </div>
          )}

          {/* Content */}
          {cleanContent && cleanContent !== displaySummary && (
            <div className="prose prose-lg max-w-none prose-headings:text-foreground prose-p:text-foreground/80 prose-strong:text-foreground prose-a:text-primary">
              <Streamdown>{cleanContent}</Streamdown>
            </div>
          )}

          {/* Call to action */}
          <Card className="mt-8 bg-muted/50">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-foreground mb-1">
                    Lees het volledige artikel
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    Bekijk het originele artikel op {article.sourceName} voor
                    meer details.
                  </p>
                </div>
                {article.originalUrl && (
                  <a
                    href={article.originalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button>
                      <ExternalLink className="w-4 h-4 mr-2" />
                      Naar {article.sourceName}
                    </Button>
                  </a>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Original title if translated */}
          {article.originalLanguage === "en" &&
            article.isTranslated &&
            article.title &&
            article.title !== displayTitle && (
              <div className="mt-6 p-4 bg-muted/30 rounded-lg">
                <p className="text-sm text-muted-foreground">
                  <strong>Oorspronkelijke titel:</strong> {article.title}
                </p>
              </div>
            )}
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-card mt-16">
        <div className="container py-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href="/">
              <Button variant="ghost" size="sm">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Terug naar alle artikelen
              </Button>
            </Link>
            <p className="text-sm text-muted-foreground">
              AI Nieuws Dashboard — Automatisch verzameld en vertaald
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
