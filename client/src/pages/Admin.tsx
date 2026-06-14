import { useState } from "react";
import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  RefreshCw, 
  Languages, 
  Database,
  Newspaper,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Image,
  FileText,
  Moon,
  Sun
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { nl } from "date-fns/locale";
import { getLoginUrl } from "@/const";
import { useTheme } from "@/contexts/ThemeContext";

export default function Admin() {
  const { user, loading: authLoading, isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isFetching, setIsFetching] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [isRetranslating, setIsRetranslating] = useState(false);
  
  const { data: stats, refetch: refetchStats } = trpc.admin.stats.useQuery();
  const { data: fetchLogs, refetch: refetchLogs } = trpc.admin.fetchLogs.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const { data: sources } = trpc.sources.list.useQuery();
  
  const initializeMutation = trpc.sources.initialize.useMutation({
    onSuccess: () => {
      toast.success("Nieuwsbronnen geïnitialiseerd!");
      refetchStats();
    },
    onError: (error) => {
      toast.error(`Fout: ${error.message}`);
    },
  });
  
  const fetchMutation = trpc.admin.fetchAllFeeds.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.totalAdded} nieuwe artikelen opgehaald!`);
      if (result.errors.length > 0) {
        toast.warning(`${result.errors.length} bronnen hadden fouten`);
      }
      refetchStats();
      refetchLogs();
    },
    onError: (error) => {
      toast.error(`Fout bij ophalen: ${error.message}`);
    },
  });
  
  const translateMutation = trpc.admin.translateArticles.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.translated} artikelen vertaald!`);
      refetchStats();
    },
    onError: (error) => {
      toast.error(`Fout bij vertalen: ${error.message}`);
    },
  });
  
  const generateImagesMutation = trpc.admin.generateImages.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.generated} afbeeldingen gegenereerd!`);
      refetchStats();
    },
    onError: (error) => {
      toast.error(`Fout bij genereren: ${error.message}`);
    },
  });
  
  const retranslateMutation = trpc.admin.retranslateContent.useMutation({
    onSuccess: (result) => {
      toast.success(`${result.retranslated} artikelen opnieuw vertaald met volledige content!`);
      refetchStats();
    },
    onError: (error) => {
      toast.error(`Fout bij hervertalen: ${error.message}`);
    },
  });
  
  const handleInitialize = async () => {
    setIsInitializing(true);
    try {
      await initializeMutation.mutateAsync();
    } finally {
      setIsInitializing(false);
    }
  };
  
  const handleFetchAll = async () => {
    setIsFetching(true);
    try {
      await fetchMutation.mutateAsync();
    } finally {
      setIsFetching(false);
    }
  };
  
  const handleTranslate = async () => {
    setIsTranslating(true);
    try {
      await translateMutation.mutateAsync({ limit: 10 });
    } finally {
      setIsTranslating(false);
    }
  };
  
  const handleGenerateImages = async () => {
    setIsGeneratingImages(true);
    try {
      await generateImagesMutation.mutateAsync({ limit: 5 });
    } finally {
      setIsGeneratingImages(false);
    }
  };
  
  const handleRetranslate = async () => {
    setIsRetranslating(true);
    try {
      await retranslateMutation.mutateAsync({ limit: 5 });
    } finally {
      setIsRetranslating(false);
    }
  };
  
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  
  if (!isAuthenticated) {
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
          <div className="text-center max-w-md mx-auto">
            <Database className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-foreground mb-2">Beheerder login vereist</h1>
            <p className="text-muted-foreground mb-6">
              Je moet ingelogd zijn om het beheerdersdashboard te gebruiken.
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
      <header className="border-b border-border bg-card">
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
                variant="outline"
                size="icon"
                onClick={toggleTheme}
                title={theme === 'dark' ? 'Lichte modus' : 'Donkere modus'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </Button>
              <span className="text-sm text-muted-foreground">Ingelogd als {user?.name || user?.email}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="container py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground mb-2">Beheerdersdashboard</h1>
          <p className="text-muted-foreground">Beheer nieuwsbronnen, haal artikelen op en vertaal content.</p>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Newspaper className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{stats?.totalArticles ?? 0}</p>
                  <p className="text-sm text-muted-foreground">Artikelen</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                  <Database className="w-5 h-5 text-green-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{stats?.activeSources ?? 0}</p>
                  <p className="text-sm text-muted-foreground">Actieve bronnen</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
                  <Languages className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{stats?.untranslatedCount ?? 0}</p>
                  <p className="text-sm text-muted-foreground">Niet vertaald</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">
                    {(stats?.totalArticles ?? 0) - (stats?.untranslatedCount ?? 0)}
                  </p>
                  <p className="text-sm text-muted-foreground">Vertaald</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                Bronnen initialiseren
              </CardTitle>
              <CardDescription>
                Voeg de standaard nieuwsbronnen toe aan de database.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleInitialize} 
                disabled={isInitializing}
                className="w-full"
              >
                {isInitializing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Bezig...
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4 mr-2" />
                    Initialiseren
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5" />
                Nieuws ophalen
              </CardTitle>
              <CardDescription>
                Haal de nieuwste artikelen op van alle actieve bronnen.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleFetchAll} 
                disabled={isFetching}
                className="w-full"
              >
                {isFetching ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Ophalen...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Nieuws ophalen
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Languages className="w-5 h-5" />
                Artikelen vertalen
              </CardTitle>
              <CardDescription>
                Vertaal Engelse artikelen naar het Nederlands (max 10).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleTranslate} 
                disabled={isTranslating || (stats?.untranslatedCount ?? 0) === 0}
                className="w-full"
              >
                {isTranslating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Vertalen...
                  </>
                ) : (
                  <>
                    <Languages className="w-4 h-4 mr-2" />
                    Vertalen ({stats?.untranslatedCount ?? 0})
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Image className="w-5 h-5" />
                Afbeeldingen genereren
              </CardTitle>
              <CardDescription>
                Genereer AI-afbeeldingen voor artikelen zonder afbeelding.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleGenerateImages} 
                disabled={isGeneratingImages || (stats?.withoutImagesCount ?? 0) === 0}
                className="w-full"
              >
                {isGeneratingImages ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Genereren...
                  </>
                ) : (
                  <>
                    <Image className="w-4 h-4 mr-2" />
                    Genereren ({stats?.withoutImagesCount ?? 0})
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5" />
                Content hervertalen
              </CardTitle>
              <CardDescription>
                Hervertaal artikelen met volledige content naar Nederlands.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleRetranslate} 
                disabled={isRetranslating || (stats?.needingContentTranslationCount ?? 0) === 0}
                className="w-full"
              >
                {isRetranslating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Hervertalen...
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 mr-2" />
                    Hervertalen ({stats?.needingContentTranslationCount ?? 0})
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Sources list */}
        {sources && sources.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Nieuwsbronnen</CardTitle>
              <CardDescription>Overzicht van alle geconfigureerde nieuwsbronnen.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {sources.map(source => (
                  <div key={source.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <Badge variant={source.isActive ? "default" : "secondary"}>
                        {source.isActive ? "Actief" : "Inactief"}
                      </Badge>
                      <span className="font-medium">{source.name}</span>
                      <Badge variant="outline">{source.language.toUpperCase()}</Badge>
                    </div>
                    <span className="text-sm text-muted-foreground truncate max-w-xs">
                      {source.feedUrl}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Fetch logs */}
        {fetchLogs && fetchLogs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recente activiteit</CardTitle>
              <CardDescription>Logboek van nieuwsophaalacties.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {fetchLogs.slice(0, 10).map(log => (
                  <div key={log.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                    <div className="flex items-center gap-3">
                      {log.status === "success" ? (
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600" />
                      )}
                      <span className="text-sm">
                        {log.articlesAdded} nieuwe artikelen toegevoegd
                        {log.articlesFound !== undefined && ` (${log.articlesFound} gevonden)`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(log.startedAt), { addSuffix: true, locale: nl })}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
