import { z } from "zod";
import {
  addMinutesToClockTime,
  elapsedMinutes,
  inferDayTypeFromDate,
  isValidClockTime,
  isValidDateString,
} from "@/lib/cbt-i";
import type { SleepLog, SleepLogInput } from "@/types/sleep";

const clockTimeSchema = z
  .string()
  .refine(isValidClockTime, {
    message: "Use 24-hour time in HH:mm format.",
  });

const optionalClockTimeSchema = clockTimeSchema.nullable();

const optionalMinutesSchema = z
  .number({ error: "Enter a whole number of minutes." })
  .int("Use whole minutes.")
  .min(0, "Cannot be negative.")
  .max(1440, "Cannot exceed 24 hours.")
  .nullable();

const beforeBedNotesSchema = z
  .string()
  .trim()
  .max(1000, "Keep notes to 1,000 characters or fewer.")
  .nullable();

/**
 * Runtime validation for a raw sleep log. Only `date` is required so a night
 * can be saved before bed and finished after waking. Entered values are still
 * validated, and timing consistency is checked whenever the needed values are
 * present together.
 */
export const sleepLogInputSchema = z
  .object({
    date: z.string().refine(isValidDateString, {
      message: "Enter a valid date in YYYY-MM-DD format.",
    }),
    dayType: z
      .enum(["workday", "dayOff"], {
        error: "Choose whether this was a work day or a day off.",
      })
      .nullable(),
    wentToBed: optionalClockTimeSchema,
    fellAsleepAt: optionalClockTimeSchema,
    wokeUpAt: optionalClockTimeSchema,
    wakeUpCount: z
      .number({ error: "Enter the number of wake-ups." })
      .int("Use a whole number.")
      .min(0, "Cannot be negative.")
      .max(100, "Cannot exceed 100 wake-ups.")
      .nullable(),
    wakeUpMinutes: optionalMinutesSchema,
    gotOutOfBedAt: optionalClockTimeSchema,
    sleepQuality: z
      .number({ error: "Choose a sleep quality from 1 to 5." })
      .int("Use a whole number.")
      .min(1, "Choose a sleep quality from 1 to 5.")
      .max(5, "Choose a sleep quality from 1 to 5.")
      .nullable(),
    caffeine: z.boolean(),
    caffeineTime: optionalClockTimeSchema,
    napTaken: z.boolean(),
    napMinutes: z
      .number({ error: "Enter the nap duration in minutes." })
      .int("Use whole minutes.")
      .min(1, "Nap duration must be at least 1 minute.")
      .max(720, "Nap duration cannot exceed 12 hours.")
      .nullable(),
    lastMealTime: optionalClockTimeSchema,
    screensUntil: optionalClockTimeSchema,
    stressLevel: z
      .number({ error: "Choose a stress level from 1 to 5." })
      .int("Use a whole number.")
      .min(1, "Choose a stress level from 1 to 5.")
      .max(5, "Choose a stress level from 1 to 5.")
      .nullable(),
    beforeBedNotes: beforeBedNotesSchema,
  })
  .superRefine((log, ctx) => {
    // Field-level checks can fail before this refinement runs (for example a
    // malformed clock time). Only check consistency for valid, present values.
    const wentToBed =
      log.wentToBed !== null && isValidClockTime(log.wentToBed)
        ? log.wentToBed
        : null;
    const fellAsleepAt =
      log.fellAsleepAt !== null && isValidClockTime(log.fellAsleepAt)
        ? log.fellAsleepAt
        : null;
    const wokeUpAt =
      log.wokeUpAt !== null && isValidClockTime(log.wokeUpAt)
        ? log.wokeUpAt
        : null;
    const gotOutOfBedAt =
      log.gotOutOfBedAt !== null && isValidClockTime(log.gotOutOfBedAt)
        ? log.gotOutOfBedAt
        : null;

    let timeInBed: number | null = null;
    if (wentToBed && gotOutOfBedAt) {
      timeInBed = elapsedMinutes(wentToBed, gotOutOfBedAt);
      if (timeInBed === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["gotOutOfBedAt"],
          message:
            "Getting out of bed must be later than going to bed, within 24 hours.",
        });
      } else if (wokeUpAt) {
        const wakeOffset = elapsedMinutes(wentToBed, wokeUpAt);
        if (wakeOffset > timeInBed) {
          ctx.addIssue({
            code: "custom",
            path: ["wokeUpAt"],
            message: "Final wake-up must be before getting out of bed.",
          });
        }
      }
    }

    if (timeInBed !== 0) {
      const asleepAfterOut =
        wentToBed !== null &&
        fellAsleepAt !== null &&
        timeInBed !== null &&
        timeInBed > 0 &&
        elapsedMinutes(wentToBed, fellAsleepAt) >= timeInBed;

      if (asleepAfterOut) {
        ctx.addIssue({
          code: "custom",
          path: ["fellAsleepAt"],
          message: "Fell asleep time must be before getting out of bed.",
        });
      }

      if (wentToBed && fellAsleepAt && wokeUpAt) {
        const sleepOffset = elapsedMinutes(wentToBed, fellAsleepAt);
        const wakeOffset = elapsedMinutes(wentToBed, wokeUpAt);
        const sleepWindow = wakeOffset - sleepOffset;

        if (!asleepAfterOut) {
          if (sleepWindow <= 0 && (timeInBed === null || wakeOffset <= timeInBed)) {
            ctx.addIssue({
              code: "custom",
              path: ["fellAsleepAt"],
              message: "Fell asleep time must be before your final wake-up.",
            });
          } else if (
            sleepWindow > 0 &&
            log.wakeUpMinutes !== null &&
            log.wakeUpMinutes > sleepWindow
          ) {
            ctx.addIssue({
              code: "custom",
              path: ["wakeUpMinutes"],
              message:
                "Time awake at night cannot exceed the time from falling asleep to final wake-up.",
            });
          }
        }
      }
    }

    if (
      log.wakeUpCount === 0 &&
      log.wakeUpMinutes !== null &&
      log.wakeUpMinutes > 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["wakeUpMinutes"],
        message:
          "Set awake minutes to 0 when there are no wake-ups, or add the wake-ups above.",
      });
    }
  }) satisfies z.ZodType<SleepLogInput>;

/**
 * Clear fields that are irrelevant for the selected toggles so persisted data
 * and future CSV columns stay clean (for example, no nap minutes when no nap
 * was taken).
 */
export function normalizeSleepLogInput(input: SleepLogInput): SleepLogInput {
  const trimmedNotes = input.beforeBedNotes?.trim() ?? "";

  return {
    ...input,
    caffeineTime: input.caffeine ? input.caffeineTime : null,
    napMinutes: input.napTaken ? input.napMinutes : null,
    beforeBedNotes: trimmedNotes === "" ? null : trimmedNotes,
  };
}

/** Normalize, validate, and return a clean raw log. Throws ZodError if invalid. */
export function parseSleepLogInput(input: SleepLogInput): SleepLogInput {
  return sleepLogInputSchema.parse(normalizeSleepLogInput(input));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function migrateV1LogEntry(entry: unknown): unknown {
  if (!isRecord(entry) || !("sleepLatencyMinutes" in entry)) return entry;

  const { sleepLatencyMinutes, ...rest } = entry;
  if (
    typeof sleepLatencyMinutes !== "number" ||
    !Number.isFinite(sleepLatencyMinutes) ||
    sleepLatencyMinutes < 0 ||
    typeof rest.wentToBed !== "string" ||
    !isValidClockTime(rest.wentToBed)
  ) {
    return entry;
  }

  return {
    ...rest,
    fellAsleepAt: addMinutesToClockTime(rest.wentToBed, sleepLatencyMinutes),
  };
}

/**
 * Upgrade version 1 logs (which stored `sleepLatencyMinutes`) to the current
 * shape by deriving `fellAsleepAt` from bedtime + latency. Entries that can't
 * be converted are passed through for the sanitizer to drop.
 */
export function migrateV1SleepLogs(value: unknown): unknown {
  if (!isRecord(value)) return value;

  const migrated: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    migrated[key] = migrateV1LogEntry(entry);
  }
  return migrated;
}

function migrateV2LogEntry(entry: unknown): unknown {
  if (!isRecord(entry) || entry.dayType !== undefined) return entry;
  if (typeof entry.date !== "string") return entry;

  const dayType = inferDayTypeFromDate(entry.date);
  return dayType ? { ...entry, dayType } : entry;
}

/**
 * Upgrade version 2 logs (saved before the work-day / day-off marker) by
 * inferring it from the night-of date's weekday: Mon–Fri work day, Sat–Sun
 * day off. Entries with an invalid/missing date pass through to be sanitized.
 */
export function migrateV2SleepLogs(value: unknown): unknown {
  if (!isRecord(value)) return value;

  const migrated: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    migrated[key] = migrateV2LogEntry(entry);
  }
  return migrated;
}

function migrateV3LogEntry(entry: unknown): unknown {
  if (!isRecord(entry) || entry.beforeBedNotes !== undefined) return entry;
  return { ...entry, beforeBedNotes: null };
}

/**
 * Upgrade version 3 logs (saved before the optional before-bed notes field)
 * by adding an empty note. Existing notes are kept as-is.
 */
export function migrateV3SleepLogs(value: unknown): unknown {
  if (!isRecord(value)) return value;

  const migrated: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    migrated[key] = migrateV3LogEntry(entry);
  }
  return migrated;
}

function rescaleStressLevel(value: unknown): unknown {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  if (value > 5 && value <= 10) return Math.round(value / 2);
  return value;
}

function migrateV4LogEntry(entry: unknown): unknown {
  if (!isRecord(entry) || !("stressLevel" in entry)) return entry;

  const stressLevel = rescaleStressLevel(entry.stressLevel);
  if (stressLevel === entry.stressLevel) return entry;
  return { ...entry, stressLevel };
}

/**
 * Upgrade version 4 logs (saved when stress was rated 1–10) to the 1–5 scale.
 * Old 1–5 values stay exact; 6–10 are rescaled proportionally (6→3, 7→4,
 * 8→4, 9→5, 10→5). Blank and unchanged values pass through as-is.
 */
export function migrateV4SleepLogs(value: unknown): unknown {
  if (!isRecord(value)) return value;

  const migrated: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    migrated[key] = migrateV4LogEntry(entry);
  }
  return migrated;
}

/**
 * Validate logs read back from persistence. Malformed entries are dropped
 * instead of crashing the app, and entries are re-keyed by their sleep date.
 */
export function sanitizePersistedSleepLogs(
  value: unknown,
): Record<string, SleepLog> {
  if (!isRecord(value)) return {};

  const logs: Record<string, SleepLog> = {};

  for (const entry of Object.values(value)) {
    if (!isRecord(entry)) continue;

    const { createdAt, updatedAt } = entry;
    if (typeof createdAt !== "string" || typeof updatedAt !== "string") {
      continue;
    }

    const parsed = sleepLogInputSchema.safeParse(entry);
    if (!parsed.success) continue;

    const normalized = normalizeSleepLogInput(parsed.data);
    logs[normalized.date] = { ...normalized, createdAt, updatedAt };
  }

  return logs;
}
