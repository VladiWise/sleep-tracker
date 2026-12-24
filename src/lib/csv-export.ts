import { calculateSleepMetrics, toLocalDateString } from "@/lib/cbt-i";
import { getDayTypeLabel } from "@/lib/sleep-display";
import type { SleepLog } from "@/types/sleep";

/**
 * CSV column order for the therapist export. Raw diary entries come first,
 * followed by pre-bed factors, with calculated CBT-I metrics alongside the
 * relevant times. Units live in the headers so values stay spreadsheet-friendly.
 */
export const SLEEP_CSV_HEADERS = [
  "Sleep date (night of)",
  "Day type",
  "Went to bed",
  "Fell asleep at",
  "Sleep latency (min)",
  "Final wake-up",
  "Got out of bed",
  "Time in bed (min)",
  "Total sleep time (min)",
  "Sleep efficiency (%)",
  "Wake-ups (count)",
  "Wake after sleep onset (min)",
  "Sleep quality (1-5)",
  "Caffeine",
  "Last caffeine (time)",
  "Nap taken",
  "Nap duration (min)",
  "Last meal (time)",
  "Screens until (time)",
  "Stress level (1-10)",
  "Before-bed notes",
] as const;

type CsvValue = string | number | null;

/** Escape one CSV field according to RFC 4180 (quote when needed, double quotes). */
export function escapeCsvValue(value: CsvValue): string {
  if (value === null) return "";

  const text = String(value);
  if (!/[",\r\n]/.test(text)) return text;

  return `"${text.replace(/"/g, '""')}"`;
}

function logToCsvRow(log: SleepLog): CsvValue[] {
  const metrics = calculateSleepMetrics(log);

  return [
    log.date,
    log.dayType ? getDayTypeLabel(log.dayType) : null,
    log.wentToBed,
    log.fellAsleepAt,
    metrics?.sleepLatencyMinutes ?? null,
    log.wokeUpAt,
    log.gotOutOfBedAt,
    metrics?.timeInBedMinutes ?? null,
    metrics?.totalSleepMinutes ?? null,
    metrics?.sleepEfficiency ?? null,
    log.wakeUpCount,
    log.wakeUpMinutes,
    log.sleepQuality,
    log.caffeine ? "Yes" : "No",
    log.caffeine ? log.caffeineTime : null,
    log.napTaken ? "Yes" : "No",
    log.napTaken ? log.napMinutes : null,
    log.lastMealTime,
    log.screensUntil,
    log.stressLevel,
    log.beforeBedNotes,
  ];
}

/**
 * Serialize every logged night, oldest first, to a clean CSV string without a
 * byte-order mark. Rows are ordered by sleep date so a therapist can chart or
 * scan them chronologically.
 */
export function sleepLogsToCsv(logs: Record<string, SleepLog>): string {
  const sortedLogs = Object.values(logs).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  const lines = [
    SLEEP_CSV_HEADERS.map(escapeCsvValue).join(","),
    ...sortedLogs.map((log) =>
      logToCsvRow(log).map(escapeCsvValue).join(","),
    ),
  ];

  return `${lines.join("\r\n")}\r\n`;
}

/**
 * Ready-to-download CSV with a UTF-8 byte-order mark for spreadsheet apps and a
 * filename based on the local export date, e.g. `sleep-diary-2026-12-23.csv`.
 */
export function buildSleepCsvDownload(
  logs: Record<string, SleepLog>,
  now: Date = new Date(),
): { filename: string; content: string } {
  return {
    filename: `sleep-diary-${toLocalDateString(now)}.csv`,
    content: `\uFEFF${sleepLogsToCsv(logs)}`,
  };
}
