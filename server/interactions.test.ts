import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// Mock the db module
vi.mock("./db", () => ({
  getUserInteractionsForArticles: vi.fn(),
  getUserInteraction: vi.fn(),
  setBookmark: vi.fn(),
  setArchived: vi.fn(),
  setDisliked: vi.fn(),
  getBookmarkedArticles: vi.fn(),
  getArchivedArticleIds: vi.fn(),
  getDislikedArticleIds: vi.fn(),
}));

import * as db from "./db";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-user",
    email: "test@example.com",
    name: "Test User",
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  return {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

function createUnauthContext(): TrpcContext {
  return {
    user: null,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: vi.fn(),
    } as unknown as TrpcContext["res"],
  };
}

describe("interactions router", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("setBookmark", () => {
    it("should set bookmark for authenticated user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.setBookmark).mockResolvedValue(undefined);

      const result = await caller.interactions.setBookmark({
        articleId: 1,
        isBookmarked: true,
      });

      expect(result).toEqual({ success: true });
      expect(db.setBookmark).toHaveBeenCalledWith(1, 1, true);
    });

    it("should remove bookmark when isBookmarked is false", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.setBookmark).mockResolvedValue(undefined);

      const result = await caller.interactions.setBookmark({
        articleId: 1,
        isBookmarked: false,
      });

      expect(result).toEqual({ success: true });
      expect(db.setBookmark).toHaveBeenCalledWith(1, 1, false);
    });
  });

  describe("setArchived", () => {
    it("should archive article for authenticated user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.setArchived).mockResolvedValue(undefined);

      const result = await caller.interactions.setArchived({
        articleId: 2,
        isArchived: true,
      });

      expect(result).toEqual({ success: true });
      expect(db.setArchived).toHaveBeenCalledWith(1, 2, true);
    });
  });

  describe("setDisliked", () => {
    it("should dislike article for authenticated user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.setDisliked).mockResolvedValue(undefined);

      const result = await caller.interactions.setDisliked({
        articleId: 3,
        isDisliked: true,
      });

      expect(result).toEqual({ success: true });
      expect(db.setDisliked).toHaveBeenCalledWith(1, 3, true);
    });
  });

  describe("get", () => {
    it("should return interaction for authenticated user", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.getUserInteraction).mockResolvedValue({
        id: 1,
        userId: 1,
        articleId: 1,
        isBookmarked: true,
        isArchived: false,
        isDisliked: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await caller.interactions.get({ articleId: 1 });

      expect(result.isBookmarked).toBe(true);
      expect(result.isArchived).toBe(false);
      expect(result.isDisliked).toBe(false);
    });

    it("should return default values when no interaction exists", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.getUserInteraction).mockResolvedValue(undefined);

      const result = await caller.interactions.get({ articleId: 999 });

      expect(result).toEqual({
        isBookmarked: false,
        isArchived: false,
        isDisliked: false,
      });
    });
  });

  describe("getBookmarkedIds", () => {
    it("should return bookmarked article IDs", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.getBookmarkedArticles).mockResolvedValue([1, 2, 3]);

      const result = await caller.interactions.getBookmarkedIds();

      expect(result).toEqual([1, 2, 3]);
      expect(db.getBookmarkedArticles).toHaveBeenCalledWith(1);
    });
  });

  describe("getArchivedIds", () => {
    it("should return archived article IDs", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.getArchivedArticleIds).mockResolvedValue([4, 5]);

      const result = await caller.interactions.getArchivedIds();

      expect(result).toEqual([4, 5]);
      expect(db.getArchivedArticleIds).toHaveBeenCalledWith(1);
    });
  });

  describe("getDislikedIds", () => {
    it("should return disliked article IDs", async () => {
      const ctx = createAuthContext();
      const caller = appRouter.createCaller(ctx);
      
      vi.mocked(db.getDislikedArticleIds).mockResolvedValue([6]);

      const result = await caller.interactions.getDislikedIds();

      expect(result).toEqual([6]);
      expect(db.getDislikedArticleIds).toHaveBeenCalledWith(1);
    });
  });
});
