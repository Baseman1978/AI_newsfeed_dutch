import { describe, expect, it, vi, beforeEach } from "vitest";
import { DEFAULT_SOURCES } from "./newsService";

describe("newsService", () => {
  describe("DEFAULT_SOURCES", () => {
    it("should have the correct number of default sources", () => {
      expect(DEFAULT_SOURCES).toHaveLength(6);
    });

    it("should have all required fields for each source", () => {
      for (const source of DEFAULT_SOURCES) {
        expect(source).toHaveProperty("name");
        expect(source).toHaveProperty("slug");
        expect(source).toHaveProperty("feedUrl");
        expect(source).toHaveProperty("language");
        expect(typeof source.name).toBe("string");
        expect(typeof source.slug).toBe("string");
        expect(typeof source.feedUrl).toBe("string");
        expect(["nl", "en"]).toContain(source.language);
      }
    });

    it("should have unique slugs for each source", () => {
      const slugs = DEFAULT_SOURCES.map(s => s.slug);
      const uniqueSlugs = new Set(slugs);
      expect(uniqueSlugs.size).toBe(slugs.length);
    });

    it("should have valid feed URLs", () => {
      for (const source of DEFAULT_SOURCES) {
        expect(source.feedUrl).toMatch(/^https?:\/\//);
      }
    });

    it("should include expected Dutch sources", () => {
      const dutchSources = DEFAULT_SOURCES.filter(s => s.language === "nl");
      expect(dutchSources.length).toBeGreaterThanOrEqual(2);
      
      const dutchNames = dutchSources.map(s => s.name.toLowerCase());
      expect(dutchNames.some(n => n.includes("tweakers"))).toBe(true);
    });

    it("should include expected English sources", () => {
      const englishSources = DEFAULT_SOURCES.filter(s => s.language === "en");
      expect(englishSources.length).toBeGreaterThanOrEqual(4);
      
      const englishNames = englishSources.map(s => s.name.toLowerCase());
      expect(englishNames.some(n => n.includes("techcrunch"))).toBe(true);
      expect(englishNames.some(n => n.includes("venturebeat"))).toBe(true);
    });
  });
});
