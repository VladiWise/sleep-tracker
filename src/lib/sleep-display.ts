import type { DayType } from "@/types/sleep";

/** Common CBT-I reference point for sleep efficiency (in percent). */
export const EFFICIENCY_REFERENCE = 85;

/** Labels and chart colors for the work-day / day-off marker. */
export const DAY_TYPE_META: Record<
  DayType,
  { label: string; color: string }
> = {
  workday: { label: "Work day", color: "var(--chart-5)" },
  dayOff: { label: "Day off", color: "var(--primary)" },
};

/** Human-readable label for a day type. */
export function getDayTypeLabel(dayType: DayType): string {
  return DAY_TYPE_META[dayType].label;
}

const SLEEP_QUALITY_LABELS = [
  "Very poor",
  "Poor",
  "Fair",
  "Good",
  "Very good",
] as const;

/** Human-readable label for a 1–5 sleep quality score. */
export function getSleepQualityLabel(value: number): string {
  return SLEEP_QUALITY_LABELS[value - 1] ?? "Not rated";
}

/** True when sleep efficiency meets or exceeds the common 85% reference. */
export function meetsEfficiencyReference(sleepEfficiency: number): boolean {
  return sleepEfficiency >= EFFICIENCY_REFERENCE;
}

function parseSleepDate(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12);
}

function formatDateValue(
  date: string,
  now: Date,
  options: Intl.DateTimeFormatOptions,
): string {
  const parsed = parseSleepDate(date);
  if (!parsed) return date;

  const withYear =
    parsed.getFullYear() === now.getFullYear()
      ? options
      : { ...options, year: "numeric" as const };

  return new Intl.DateTimeFormat("en-US", withYear).format(parsed);
}

/** Compact label such as `Tue, Dec 22` (adds the year when it differs from now). */
export function formatSleepDate(date: string, now: Date = new Date()): string {
  return formatDateValue(date, now, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

/** Short axis label such as `Dec 22`, without a weekday or year. */
export function formatMonthDay(date: string): string {
  const parsed = parseSleepDate(date);
  if (!parsed) return date;

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(parsed);
}

/** Long label such as `Tuesday, December 22` for headings and confirmations. */
export function formatSleepDateLong(
  date: string,
  now: Date = new Date(),
): string {
  return formatDateValue(date, now, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}
