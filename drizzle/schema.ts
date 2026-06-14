import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * News sources configuration
 */
export const newsSources = mysqlTable("news_sources", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 128 }).notNull(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  feedUrl: text("feedUrl").notNull(),
  language: mysqlEnum("language", ["nl", "en"]).notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type NewsSource = typeof newsSources.$inferSelect;
export type InsertNewsSource = typeof newsSources.$inferInsert;

/**
 * News articles table
 */
export const newsArticles = mysqlTable("news_articles", {
  id: int("id").autoincrement().primaryKey(),
  sourceId: int("sourceId").notNull(),
  externalId: varchar("externalId", { length: 512 }).notNull(),
  title: text("title").notNull(),
  titleNl: text("titleNl"),
  summary: text("summary"),
  summaryNl: text("summaryNl"),
  content: text("content"),
  contentNl: text("contentNl"),
  originalUrl: text("originalUrl").notNull(),
  imageUrl: text("imageUrl"),
  originalLanguage: mysqlEnum("originalLanguage", ["nl", "en"]).notNull(),
  isTranslated: boolean("isTranslated").default(false).notNull(),
  publishedAt: timestamp("publishedAt").notNull(),
  fetchedAt: timestamp("fetchedAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type NewsArticle = typeof newsArticles.$inferSelect;
export type InsertNewsArticle = typeof newsArticles.$inferInsert;

/**
 * Fetch logs for tracking RSS fetches
 */
export const fetchLogs = mysqlTable("fetch_logs", {
  id: int("id").autoincrement().primaryKey(),
  sourceId: int("sourceId"),
  status: mysqlEnum("status", ["success", "error"]).notNull(),
  articlesFound: int("articlesFound").default(0),
  articlesAdded: int("articlesAdded").default(0),
  errorMessage: text("errorMessage"),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  completedAt: timestamp("completedAt"),
});

export type FetchLog = typeof fetchLogs.$inferSelect;
export type InsertFetchLog = typeof fetchLogs.$inferInsert;

/**
 * User article interactions (bookmarks, archive, dislikes)
 */
export const userArticleInteractions = mysqlTable("user_article_interactions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  articleId: int("articleId").notNull(),
  isBookmarked: boolean("isBookmarked").default(false).notNull(),
  isArchived: boolean("isArchived").default(false).notNull(),
  isDisliked: boolean("isDisliked").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserArticleInteraction = typeof userArticleInteractions.$inferSelect;
export type InsertUserArticleInteraction = typeof userArticleInteractions.$inferInsert;
