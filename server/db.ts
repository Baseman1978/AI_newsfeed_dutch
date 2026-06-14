import { eq, desc, and, gte, lte, sql, inArray, isNull } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { 
  InsertUser, users, 
  newsArticles, InsertNewsArticle, NewsArticle,
  newsSources, InsertNewsSource, NewsSource,
  fetchLogs, InsertFetchLog, FetchLog,
  userArticleInteractions, InsertUserArticleInteraction, UserArticleInteraction
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ============ USER FUNCTIONS ============

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ============ NEWS SOURCE FUNCTIONS ============

export async function getAllSources(): Promise<NewsSource[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(newsSources).orderBy(newsSources.name);
}

export async function getActiveSources(): Promise<NewsSource[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(newsSources)
    .where(eq(newsSources.isActive, true))
    .orderBy(newsSources.name);
}

export async function getSourceBySlug(slug: string): Promise<NewsSource | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(newsSources)
    .where(eq(newsSources.slug, slug))
    .limit(1);
  
  return result[0];
}

export async function upsertSource(source: InsertNewsSource): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  await db.insert(newsSources).values(source).onDuplicateKeyUpdate({
    set: {
      name: source.name,
      feedUrl: source.feedUrl,
      language: source.language,
      isActive: source.isActive,
    }
  });
}

// ============ NEWS ARTICLE FUNCTIONS ============

export async function getArticles(options: {
  limit?: number;
  offset?: number;
  sourceIds?: number[];
  fromDate?: Date;
  toDate?: Date;
}): Promise<{ articles: NewsArticle[]; total: number }> {
  const db = await getDb();
  if (!db) return { articles: [], total: 0 };
  
  const { limit = 20, offset = 0, sourceIds, fromDate, toDate } = options;
  
  const conditions = [];
  
  if (sourceIds && sourceIds.length > 0) {
    conditions.push(inArray(newsArticles.sourceId, sourceIds));
  }
  
  if (fromDate) {
    conditions.push(gte(newsArticles.publishedAt, fromDate));
  }
  
  if (toDate) {
    conditions.push(lte(newsArticles.publishedAt, toDate));
  }
  
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  
  const articles = await db.select().from(newsArticles)
    .where(whereClause)
    .orderBy(desc(newsArticles.publishedAt))
    .limit(limit)
    .offset(offset);
  
  const countResult = await db.select({ count: sql<number>`count(*)` })
    .from(newsArticles)
    .where(whereClause);
  
  const total = Number(countResult[0]?.count ?? 0);
  
  return { articles, total };
}

export async function getArticleById(id: number): Promise<NewsArticle | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(newsArticles)
    .where(eq(newsArticles.id, id))
    .limit(1);
  
  return result[0];
}

export async function getArticleByExternalId(externalId: string): Promise<NewsArticle | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(newsArticles)
    .where(eq(newsArticles.externalId, externalId))
    .limit(1);
  
  return result[0];
}

export async function insertArticle(article: InsertNewsArticle): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.insert(newsArticles).values(article);
  return result[0].insertId;
}

export async function updateArticleTranslation(
  id: number, 
  titleNl: string, 
  summaryNl: string | null,
  contentNl: string | null
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  await db.update(newsArticles)
    .set({ 
      titleNl, 
      summaryNl, 
      contentNl,
      isTranslated: true 
    })
    .where(eq(newsArticles.id, id));
}

export async function getUntranslatedArticles(limit: number = 10): Promise<NewsArticle[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(newsArticles)
    .where(and(
      eq(newsArticles.isTranslated, false),
      eq(newsArticles.originalLanguage, "en")
    ))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(limit);
}

// ============ FETCH LOG FUNCTIONS ============

export async function createFetchLog(log: InsertFetchLog): Promise<number | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.insert(fetchLogs).values(log);
  return result[0].insertId;
}

export async function updateFetchLog(
  id: number, 
  updates: Partial<InsertFetchLog>
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  await db.update(fetchLogs).set(updates).where(eq(fetchLogs.id, id));
}

export async function getRecentFetchLogs(limit: number = 20): Promise<FetchLog[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(fetchLogs)
    .orderBy(desc(fetchLogs.startedAt))
    .limit(limit);
}

// ============ IMAGE FUNCTIONS ============

export async function updateArticleImage(id: number, imageUrl: string): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  await db.update(newsArticles)
    .set({ imageUrl })
    .where(eq(newsArticles.id, id));
}

export async function getArticlesWithoutImages(limit: number = 10): Promise<NewsArticle[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(newsArticles)
    .where(isNull(newsArticles.imageUrl))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(limit);
}

// Reset articles for re-translation (to get full content translated)
export async function resetArticlesForRetranslation(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  
  // Reset English articles that were translated but don't have contentNl
  const result = await db.update(newsArticles)
    .set({ 
      isTranslated: false,
      titleNl: null,
      summaryNl: null,
      contentNl: null
    })
    .where(and(
      eq(newsArticles.originalLanguage, "en"),
      eq(newsArticles.isTranslated, true),
      isNull(newsArticles.contentNl)
    ));
  
  return result[0].affectedRows || 0;
}

// Get articles that need content translation (translated but no contentNl)
export async function getArticlesNeedingContentTranslation(limit: number = 10): Promise<NewsArticle[]> {
  const db = await getDb();
  if (!db) return [];
  
  return await db.select().from(newsArticles)
    .where(and(
      eq(newsArticles.originalLanguage, "en"),
      eq(newsArticles.isTranslated, true),
      isNull(newsArticles.contentNl)
    ))
    .orderBy(desc(newsArticles.publishedAt))
    .limit(limit);
}

export async function countArticlesNeedingContentTranslation(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  
  const result = await db.select({ count: sql<number>`count(*)` }).from(newsArticles)
    .where(and(
      eq(newsArticles.originalLanguage, "en"),
      eq(newsArticles.isTranslated, true),
      isNull(newsArticles.contentNl)
    ));
  
  return result[0]?.count || 0;
}

// ============ USER ARTICLE INTERACTION FUNCTIONS ============

export async function getUserInteraction(userId: number, articleId: number): Promise<UserArticleInteraction | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(userArticleInteractions)
    .where(and(
      eq(userArticleInteractions.userId, userId),
      eq(userArticleInteractions.articleId, articleId)
    ))
    .limit(1);
  
  return result[0];
}

export async function getUserInteractionsForArticles(userId: number, articleIds: number[]): Promise<UserArticleInteraction[]> {
  const db = await getDb();
  if (!db || articleIds.length === 0) return [];
  
  return await db.select().from(userArticleInteractions)
    .where(and(
      eq(userArticleInteractions.userId, userId),
      inArray(userArticleInteractions.articleId, articleIds)
    ));
}

export async function setBookmark(userId: number, articleId: number, isBookmarked: boolean): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  const existing = await getUserInteraction(userId, articleId);
  
  if (existing) {
    await db.update(userArticleInteractions)
      .set({ isBookmarked })
      .where(eq(userArticleInteractions.id, existing.id));
  } else {
    await db.insert(userArticleInteractions).values({
      userId,
      articleId,
      isBookmarked,
      isArchived: false,
      isDisliked: false,
    });
  }
}

export async function setArchived(userId: number, articleId: number, isArchived: boolean): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  const existing = await getUserInteraction(userId, articleId);
  
  if (existing) {
    await db.update(userArticleInteractions)
      .set({ isArchived })
      .where(eq(userArticleInteractions.id, existing.id));
  } else {
    await db.insert(userArticleInteractions).values({
      userId,
      articleId,
      isBookmarked: false,
      isArchived,
      isDisliked: false,
    });
  }
}

export async function setDisliked(userId: number, articleId: number, isDisliked: boolean): Promise<void> {
  const db = await getDb();
  if (!db) return;
  
  const existing = await getUserInteraction(userId, articleId);
  
  if (existing) {
    await db.update(userArticleInteractions)
      .set({ isDisliked })
      .where(eq(userArticleInteractions.id, existing.id));
  } else {
    await db.insert(userArticleInteractions).values({
      userId,
      articleId,
      isBookmarked: false,
      isArchived: false,
      isDisliked,
    });
  }
}

export async function getBookmarkedArticles(userId: number): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({ articleId: userArticleInteractions.articleId })
    .from(userArticleInteractions)
    .where(and(
      eq(userArticleInteractions.userId, userId),
      eq(userArticleInteractions.isBookmarked, true)
    ));
  
  return result.map(r => r.articleId);
}

export async function getArchivedArticleIds(userId: number): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({ articleId: userArticleInteractions.articleId })
    .from(userArticleInteractions)
    .where(and(
      eq(userArticleInteractions.userId, userId),
      eq(userArticleInteractions.isArchived, true)
    ));
  
  return result.map(r => r.articleId);
}

export async function getDislikedArticleIds(userId: number): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({ articleId: userArticleInteractions.articleId })
    .from(userArticleInteractions)
    .where(and(
      eq(userArticleInteractions.userId, userId),
      eq(userArticleInteractions.isDisliked, true)
    ));
  
  return result.map(r => r.articleId);
}
