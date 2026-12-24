import type { DayType, SleepLogInput, SleepMetrics } from "@/types/sleep";

export const MINUTES_PER_DAY = 24 * 60;

const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True when `value` is a valid 24-hour wall-clock time in `HH:mm` format. */
export function isValidClockTime(value: string): boolean {
  return CLOCK_TIME_PATTERN.test(value);
}

/**
 * Convert `HH:mm` to minutes since midnight.
 * Throws a RangeError for malformed times; validate with Zod first at
 * system boundaries.
 */
export function parseTimeToMinutes(time: string): number {
  const match = CLOCK_TIME_PATTERN.exec(time);
  if (!match) {
    throw new RangeError(`Invalid time "${time}". Expected HH:mm.`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Minutes elapsed from `start` to `end`, wrapping across midnight.
 * `23:00` to `07:00` is 480; identical times produce 0.
 */
export function elapsedMinutes(start: string, end: string): number {
  return (
    (parseTimeToMinutes(end) - parseTimeToMinutes(start) + MINUTES_PER_DAY) %
    MINUTES_PER_DAY
  );
}

/** True when `value` is a real calendar date in `YYYY-MM-DD` format. */
export function isValidDateString(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1900) return false;

  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Format a Date as a `YYYY-MM-DD` string in the device's local timezone. */
export function toLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Weekday-based default used only when migrating logs saved before `dayType`
 * existed: Monday–Friday → work day, Saturday/Sunday → day off. Returns null
 * for an invalid calendar date so the sanitizer can drop the entry.
 */
export function inferDayTypeFromDate(date: string): DayType | null {
  if (!isValidDateString(date)) return null;

  const [year, month, day] = date.split("-").map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  return weekday === 0 || weekday === 6 ? "dayOff" : "workday";
}

/** Local date string shifted by a whole number of days from `now`. */
export function getLocalDateOffset(
  daysOffset: number,
  now: Date = new Date(),
): string {
  return toLocalDateString(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysOffset),
  );
}

/**
 * The default night-of date for a form opened today: yesterday's local date,
 * because last night started on the previous evening.
 */
export function getYesterdayDateString(now: Date = new Date()): string {
  return getLocalDateOffset(-1, now);
}

/** Human-friendly duration such as `7h 10m`, `8h`, `45m`, or `0m`. */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const remainder = total % 60;

  if (hours === 0) return `${remainder}m`;
  if (remainder === 0) return `${hours}h`;
  return `${hours}h ${remainder}m`;
}

/** Add minutes to an `HH:mm` clock time, wrapping around midnight. */
export function addMinutesToClockTime(time: string, minutes: number): string {
  const total =
    (((parseTimeToMinutes(time) + Math.round(minutes)) % MINUTES_PER_DAY) +
      MINUTES_PER_DAY) %
    MINUTES_PER_DAY;
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}

/** Fields needed to derive CBT-I sleep metrics. */
export type SleepTimingInput = Pick<
  SleepLogInput,
  | "wentToBed"
  | "fellAsleepAt"
  | "wokeUpAt"
  | "wakeUpMinutes"
  | "gotOutOfBedAt"
>;

/** Timing fields once every value needed for the metrics is filled in. */
export interface CompleteSleepTiming {
  wentToBed: string;
  fellAsleepAt: string;
  wokeUpAt: string;
  wakeUpMinutes: number;
  gotOutOfBedAt: string;
}

/** True when all sleep times and wake-after-sleep-onset minutes are present. */
export function hasCompleteSleepTiming(
  log: SleepTimingInput,
): log is CompleteSleepTiming {
  return (
    isValidClockTime(log.wentToBed ?? "") &&
    isValidClockTime(log.fellAsleepAt ?? "") &&
    isValidClockTime(log.wokeUpAt ?? "") &&
    isValidClockTime(log.gotOutOfBedAt ?? "") &&
    typeof log.wakeUpMinutes === "number" &&
    Number.isFinite(log.wakeUpMinutes)
  );
}

/**
 * Automatic CBT-I calculations for a single night. Returns null until all
 * four sleep times and awake-at-night minutes have been filled in, so partial
 * before-bed entries never produce misleading zeroes.
 *
 * - Sleep Latency = fell asleep at − went to bed (wrapping across midnight)
 * - Time in Bed = got out of bed − went to bed (wrapping across midnight)
 * - Total Sleep Time = (final wake-up − fell asleep at) − wake-up duration
 * - Sleep Efficiency = (Total Sleep Time / Time in Bed) × 100
 *
 * The sleep window ends at the final wake-up, not when getting out of bed:
 * lingering awake after waking is not counted as sleep. Sleep efficiency is
 * rounded to one decimal place for display. Total sleep time is floored at
 * zero defensively; valid schema-checked logs never go below zero.
 */
export function calculateSleepMetrics(
  log: SleepTimingInput,
): SleepMetrics | null {
  if (!hasCompleteSleepTiming(log)) return null;

  const timeInBedMinutes = elapsedMinutes(log.wentToBed, log.gotOutOfBedAt);
  const sleepLatencyMinutes = elapsedMinutes(log.wentToBed, log.fellAsleepAt);
  const wakeOffsetMinutes = elapsedMinutes(log.wentToBed, log.wokeUpAt);
  const sleepWindowMinutes = Math.max(
    0,
    wakeOffsetMinutes - sleepLatencyMinutes,
  );
  const totalSleepMinutes =
    timeInBedMinutes > 0
      ? Math.max(0, sleepWindowMinutes - log.wakeUpMinutes)
      : 0;

  const sleepEfficiency =
    timeInBedMinutes > 0
      ? Math.round((totalSleepMinutes / timeInBedMinutes) * 1000) / 10
      : 0;

  return {
    timeInBedMinutes,
    sleepLatencyMinutes,
    totalSleepMinutes,
    sleepEfficiency,
  };
}
