export interface DailyNewsRefreshConfig {
  enabled: boolean;
  time: string;
  timeZone: string;
}

export interface DailyNewsRefreshHandle {
  getNextRun: () => Date | undefined;
  stop: () => void;
}

interface TimeOfDay {
  hour: number;
  minute: number;
}

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

type TimerHandle = ReturnType<typeof setTimeout>;
type RefreshResult = { totalAdded: number; totalTranslated: number };

const DEFAULT_REFRESH_TIME = "06:00";
const DEFAULT_REFRESH_TIME_ZONE = "Europe/Amsterdam";
const MAX_TIMER_DELAY_MS = 2_147_483_647;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

export function resolveDailyNewsRefreshConfig(
  env: NodeJS.ProcessEnv = process.env,
): DailyNewsRefreshConfig {
  return {
    enabled: env.NEWS_REFRESH_SCHEDULE_ENABLED !== "false",
    time: env.NEWS_REFRESH_TIME || DEFAULT_REFRESH_TIME,
    timeZone: env.NEWS_REFRESH_TIME_ZONE || DEFAULT_REFRESH_TIME_ZONE,
  };
}

export function parseTimeOfDay(time: string): TimeOfDay {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);

  if (!match) {
    throw new Error(
      `Invalid NEWS_REFRESH_TIME "${time}". Use 24-hour HH:mm, for example 06:00.`,
    );
  }

  return {
    hour: Number(match[1]),
    minute: Number(match[2]),
  };
}

function getFormatter(timeZone: string) {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  formatterCache.set(timeZone, formatter);
  return formatter;
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  const values = new Map(parts.map((part) => [part.type, part.value]));

  return {
    year: Number(values.get("year")),
    month: Number(values.get("month")),
    day: Number(values.get("day")),
    hour: Number(values.get("hour")),
    minute: Number(values.get("minute")),
    second: Number(values.get("second")),
  };
}

function addLocalDays(
  { year, month, day }: Pick<ZonedParts, "year" | "month" | "day">,
  days: number,
) {
  const date = new Date(Date.UTC(year, month - 1, day + days, 0, 0, 0, 0));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function zonedLocalTimeToUtc({
  year,
  month,
  day,
  hour,
  minute,
  timeZone,
}: Pick<ZonedParts, "year" | "month" | "day" | "hour" | "minute"> & {
  timeZone: string;
}) {
  const desiredLocalUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let utcMillis = desiredLocalUtc;

  for (let iteration = 0; iteration < 3; iteration += 1) {
    const currentParts = getZonedParts(new Date(utcMillis), timeZone);
    const currentLocalUtc = Date.UTC(
      currentParts.year,
      currentParts.month - 1,
      currentParts.day,
      currentParts.hour,
      currentParts.minute,
      currentParts.second,
      0,
    );

    utcMillis += desiredLocalUtc - currentLocalUtc;
  }

  return new Date(utcMillis);
}

export function getNextDailyNewsRefreshRun(
  now: Date,
  config: Pick<DailyNewsRefreshConfig, "time" | "timeZone">,
) {
  const time = parseTimeOfDay(config.time);
  const nowLocal = getZonedParts(now, config.timeZone);
  const hasPassedToday =
    nowLocal.hour > time.hour ||
    (nowLocal.hour === time.hour && nowLocal.minute >= time.minute);

  const targetDate = addLocalDays(nowLocal, hasPassedToday ? 1 : 0);

  return zonedLocalTimeToUtc({
    ...targetDate,
    hour: time.hour,
    minute: time.minute,
    timeZone: config.timeZone,
  });
}

async function fetchAllFeedsForScheduler(): Promise<RefreshResult> {
  const { fetchAllFeeds } = await import("../newsService");
  return fetchAllFeeds();
}

export function startDailyNewsRefreshScheduler(
  config = resolveDailyNewsRefreshConfig(),
  runRefresh: () => Promise<RefreshResult> = fetchAllFeedsForScheduler,
): DailyNewsRefreshHandle {
  let timer: TimerHandle | undefined;
  let stopped = false;
  let running = false;
  let nextRun: Date | undefined;

  if (!config.enabled) {
    console.log("[Scheduler] Daily news refresh scheduler is disabled.");
    return {
      getNextRun: () => undefined,
      stop: () => {
        stopped = true;
      },
    };
  }

  parseTimeOfDay(config.time);

  const scheduleNext = () => {
    if (stopped) return;

    nextRun = getNextDailyNewsRefreshRun(new Date(), config);
    const delayMs = Math.min(
      Math.max(0, nextRun.getTime() - Date.now()),
      MAX_TIMER_DELAY_MS,
    );

    timer = setTimeout(runScheduledRefresh, delayMs);
    timer.unref?.();

    console.log(
      `[Scheduler] Next news refresh scheduled for ${nextRun.toISOString()} (${config.time} ${config.timeZone})`,
    );
  };

  const runScheduledRefresh = async () => {
    if (stopped) return;

    if (running) {
      console.warn(
        "[Scheduler] Previous news refresh is still running; skipping.",
      );
      scheduleNext();
      return;
    }

    running = true;
    console.log("[Scheduler] Starting daily news refresh...");

    try {
      const result = await runRefresh();
      console.log(`[Scheduler] Fetched ${result.totalAdded} new articles`);
      console.log(`[Scheduler] Translated ${result.totalTranslated} articles`);
    } catch (error) {
      console.error("[Scheduler] Daily news refresh failed:", error);
    } finally {
      running = false;
      scheduleNext();
    }
  };

  scheduleNext();

  return {
    getNextRun: () => nextRun,
    stop: () => {
      stopped = true;
      if (timer) {
        clearTimeout(timer);
      }
    },
  };
}
