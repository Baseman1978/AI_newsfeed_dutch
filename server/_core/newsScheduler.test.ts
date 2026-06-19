import { describe, expect, it } from "vitest";
import {
  getNextDailyNewsRefreshRun,
  parseTimeOfDay,
  resolveDailyNewsRefreshConfig,
} from "./newsScheduler";

describe("newsScheduler", () => {
  describe("getNextDailyNewsRefreshRun", () => {
    it("schedules today's run when Amsterdam time is before 06:00 in summer", () => {
      const nextRun = getNextDailyNewsRefreshRun(
        new Date("2026-06-19T03:30:00.000Z"),
        { time: "06:00", timeZone: "Europe/Amsterdam" },
      );

      expect(nextRun.toISOString()).toBe("2026-06-19T04:00:00.000Z");
    });

    it("schedules tomorrow's run when Amsterdam time is already after 06:00", () => {
      const nextRun = getNextDailyNewsRefreshRun(
        new Date("2026-06-19T05:01:00.000Z"),
        { time: "06:00", timeZone: "Europe/Amsterdam" },
      );

      expect(nextRun.toISOString()).toBe("2026-06-20T04:00:00.000Z");
    });

    it("uses the correct UTC offset in Amsterdam winter time", () => {
      const nextRun = getNextDailyNewsRefreshRun(
        new Date("2026-01-10T04:30:00.000Z"),
        { time: "06:00", timeZone: "Europe/Amsterdam" },
      );

      expect(nextRun.toISOString()).toBe("2026-01-10T05:00:00.000Z");
    });
  });

  describe("parseTimeOfDay", () => {
    it("accepts 24-hour HH:mm values", () => {
      expect(parseTimeOfDay("06:00")).toEqual({ hour: 6, minute: 0 });
      expect(parseTimeOfDay("23:59")).toEqual({ hour: 23, minute: 59 });
    });

    it("rejects invalid times", () => {
      expect(() => parseTimeOfDay("6:00")).toThrow("Invalid NEWS_REFRESH_TIME");
      expect(() => parseTimeOfDay("24:00")).toThrow(
        "Invalid NEWS_REFRESH_TIME",
      );
    });
  });

  describe("resolveDailyNewsRefreshConfig", () => {
    it("defaults to an enabled 06:00 Europe/Amsterdam schedule", () => {
      expect(resolveDailyNewsRefreshConfig({})).toEqual({
        enabled: true,
        time: "06:00",
        timeZone: "Europe/Amsterdam",
      });
    });

    it("allows disabling the schedule", () => {
      expect(
        resolveDailyNewsRefreshConfig({
          NEWS_REFRESH_SCHEDULE_ENABLED: "false",
        }).enabled,
      ).toBe(false);
    });
  });
});
