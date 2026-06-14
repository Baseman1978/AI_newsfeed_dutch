import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import * as db from "./db";
import * as newsService from "./newsService";

export const appRouter = router({
  system: systemRouter,
  
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // News sources
  sources: router({
    list: publicProcedure.query(async () => {
      return await db.getAllSources();
    }),
    
    initialize: protectedProcedure.mutation(async () => {
      await newsService.initializeSources();
      return { success: true };
    }),
  }),

  // News articles
  articles: router({
    list: publicProcedure
      .input(z.object({
        limit: z.number().min(1).max(100).default(20),
        offset: z.number().min(0).default(0),
        sourceIds: z.array(z.number()).optional(),
        fromDate: z.string().optional(),
        toDate: z.string().optional(),
      }).optional())
      .query(async ({ input }) => {
        const options = {
          limit: input?.limit ?? 20,
          offset: input?.offset ?? 0,
          sourceIds: input?.sourceIds,
          fromDate: input?.fromDate ? new Date(input.fromDate) : undefined,
          toDate: input?.toDate ? new Date(input.toDate) : undefined,
        };
        
        const result = await db.getArticles(options);
        const sources = await db.getAllSources();
        
        // Join source info to articles
        const articlesWithSource = result.articles.map(article => {
          const source = sources.find(s => s.id === article.sourceId);
          return {
            ...article,
            sourceName: source?.name ?? "Onbekend",
            sourceSlug: source?.slug ?? "unknown",
          };
        });
        
        return {
          articles: articlesWithSource,
          total: result.total,
          hasMore: result.total > (input?.offset ?? 0) + result.articles.length,
        };
      }),
    
    detail: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const article = await db.getArticleById(input.id);
        if (!article) {
          return null;
        }
        
        const sources = await db.getAllSources();
        const source = sources.find(s => s.id === article.sourceId);
        
        return {
          ...article,
          sourceName: source?.name ?? "Onbekend",
          sourceSlug: source?.slug ?? "unknown",
        };
      }),
  }),

  // User article interactions (bookmarks, archive, dislikes)
  interactions: router({
    // Get interactions for a list of articles
    getForArticles: protectedProcedure
      .input(z.object({ articleIds: z.array(z.number()) }))
      .query(async ({ ctx, input }) => {
        const interactions = await db.getUserInteractionsForArticles(ctx.user.id, input.articleIds);
        return interactions;
      }),
    
    // Get single interaction
    get: protectedProcedure
      .input(z.object({ articleId: z.number() }))
      .query(async ({ ctx, input }) => {
        const interaction = await db.getUserInteraction(ctx.user.id, input.articleId);
        return interaction ?? { isBookmarked: false, isArchived: false, isDisliked: false };
      }),
    
    // Toggle bookmark
    setBookmark: protectedProcedure
      .input(z.object({ articleId: z.number(), isBookmarked: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await db.setBookmark(ctx.user.id, input.articleId, input.isBookmarked);
        return { success: true };
      }),
    
    // Toggle archive
    setArchived: protectedProcedure
      .input(z.object({ articleId: z.number(), isArchived: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await db.setArchived(ctx.user.id, input.articleId, input.isArchived);
        return { success: true };
      }),
    
    // Toggle dislike
    setDisliked: protectedProcedure
      .input(z.object({ articleId: z.number(), isDisliked: z.boolean() }))
      .mutation(async ({ ctx, input }) => {
        await db.setDisliked(ctx.user.id, input.articleId, input.isDisliked);
        return { success: true };
      }),
    
    // Get all bookmarked article IDs
    getBookmarkedIds: protectedProcedure.query(async ({ ctx }) => {
      return await db.getBookmarkedArticles(ctx.user.id);
    }),
    
    // Get all archived article IDs
    getArchivedIds: protectedProcedure.query(async ({ ctx }) => {
      return await db.getArchivedArticleIds(ctx.user.id);
    }),
    
    // Get all disliked article IDs
    getDislikedIds: protectedProcedure.query(async ({ ctx }) => {
      return await db.getDislikedArticleIds(ctx.user.id);
    }),
  }),

  // Admin operations for fetching and translating
  admin: router({
    fetchAllFeeds: protectedProcedure.mutation(async () => {
      const result = await newsService.fetchAllFeeds();
      return result;
    }),
    
    translateArticles: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(20).default(5) }).optional())
      .mutation(async ({ input }) => {
        const translated = await newsService.translateUntranslatedArticles(input?.limit ?? 5);
        return { translated };
      }),
    
    fetchLogs: protectedProcedure.query(async () => {
      return await db.getRecentFetchLogs(20);
    }),
    
    generateImages: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(10).default(5) }).optional())
      .mutation(async ({ input }) => {
        const generated = await newsService.generateImagesForArticlesWithoutImages(input?.limit ?? 5);
        return { generated };
      }),
    
    retranslateContent: protectedProcedure
      .input(z.object({ limit: z.number().min(1).max(10).default(5) }).optional())
      .mutation(async ({ input }) => {
        const retranslated = await newsService.retranslateArticlesWithoutContent(input?.limit ?? 5);
        return { retranslated };
      }),
    
    stats: publicProcedure.query(async () => {
      const { total } = await db.getArticles({ limit: 1 });
      const sources = await db.getAllSources();
      const untranslated = await db.getUntranslatedArticles(100);
      const withoutImages = await db.getArticlesWithoutImages(100);
      const needingContentTranslation = await db.countArticlesNeedingContentTranslation();
      
      return {
        totalArticles: total,
        totalSources: sources.length,
        activeSources: sources.filter(s => s.isActive).length,
        untranslatedCount: untranslated.length,
        withoutImagesCount: withoutImages.length,
        needingContentTranslationCount: needingContentTranslation,
      };
    }),
  }),
});

export type AppRouter = typeof appRouter;
