import { calculateSleepMetrics, getLocalDateOffset } from "@/lib/cbt-i";
import { formatMonthDay } from "@/lib/sleep-display";
import type { DayType, SleepLog } from "@/types/sleep";

/** Rolling window shown in the dashboard trend card: 4 weeks. */
export const TREND_WINDOW_DAYS = 28;

export type TrendMetric = "efficiency" | "totalSleep" | "quality";

export const TREND_METRICS: readonly TrendMetric[] = [
  "efficiency",
  "totalSleep",
  "quality",
];

/** One calendar night in the trend window. Missing nights hold null values. */
export interface TrendPoint {
  date: string;
  /** Short x-axis label, e.g. `Dec 22`. */
  label: string;
  /** Sleep efficiency percentage, 0–100, or null when not logged. */
  efficiency: number | null;
  /** Total sleep time rounded to the nearest minute, or null. */
  totalSleepMinutes: number | null;
  /** Total sleep time in hours (2 decimals) for charting, or null. */
  totalSleepHours: number | null;
  /** Sleep quality 1–5, or null when not logged. */
  quality: number | null;
  /** Work day / day off for the night-of date, or null when not logged. */
  dayType: DayType | null;
}

export interface TrendAverages {
  efficiency: number | null;
  totalSleepMinutes: number | null;
  quality: number | null;
}

export interface TrendWindow {
  /** Calendar nights in ascending order, ending yesterday local time. */
  points: TrendPoint[];
  /** How many of the nights in the window have a log. */
  loggedNights: number;
  /** Averages across logged nights only, or null when nothing was logged. */
  averages: TrendAverages;
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

/**
 * Build the chart series for the last `days` calendar nights ending yesterday.
 * Every night is present (so missing logs show as gaps instead of being
 * connected across), and only logs inside the window contribute to averages.
 */
export function buildTrendWindow(
  logs: Record<string, SleepLog>,
  now: Date = new Date(),
  days: number = TREND_WINDOW_DAYS,
): TrendWindow {
  const safeDays = Math.max(1, Math.floor(days));

  const points: TrendPoint[] = [];

  for (let index = 0; index < safeDays; index += 1) {
    // Offsets run from -safeDays … -1: the window ends yesterday, not today.
    const date = getLocalDateOffset(index - safeDays, now);
    const log = logs[date];

    if (!log) {
      points.push({
        date,
        label: formatMonthDay(date),
        efficiency: null,
        totalSleepMinutes: null,
        totalSleepHours: null,
        quality: null,
        dayType: null,
      });
      continue;
    }

    const metrics = calculateSleepMetrics(log);
    points.push({
      date,
      label: formatMonthDay(date),
      efficiency: metrics.sleepEfficiency,
      totalSleepMinutes: metrics.totalSleepMinutes,
      totalSleepHours: roundTo(metrics.totalSleepMinutes / 60, 2),
      quality: log.sleepQuality,
      dayType: log.dayType,
    });
  }

  const loggedPoints = points.filter((point) => point.totalSleepMinutes !== null);
  const efficiencyValues = loggedPoints.flatMap((point) =>
    point.efficiency === null ? [] : [point.efficiency],
  );
  const totalSleepValues = loggedPoints.flatMap((point) =>
    point.totalSleepMinutes === null ? [] : [point.totalSleepMinutes],
  );
  const qualityValues = loggedPoints.flatMap((point) =>
    point.quality === null ? [] : [point.quality],
  );

  const averageEfficiency = average(efficiencyValues);
  const averageTotalSleep = average(totalSleepValues);
  const averageQuality = average(qualityValues);

  return {
    points,
    loggedNights: loggedPoints.length,
    averages: {
      efficiency:
        averageEfficiency === null ? null : roundTo(averageEfficiency, 1),
      totalSleepMinutes:
        averageTotalSleep === null ? null : Math.round(averageTotalSleep),
      quality: averageQuality === null ? null : roundTo(averageQuality, 1),
    },
  };
}

/** Value plotted for a metric at a given point (null leaves a gap). */
export function getTrendMetricValue(
  point: TrendPoint,
  metric: TrendMetric,
): number | null {
  if (metric === "efficiency") return point.efficiency;
  if (metric === "totalSleep") return point.totalSleepHours;
  return point.quality;
}
