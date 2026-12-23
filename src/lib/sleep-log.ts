import { z } from "zod";
import {
  elapsedMinutes,
  isValidClockTime,
  isValidDateString,
} from "@/lib/cbt-i";
import type { SleepLog, SleepLogInput } from "@/types/sleep";

const clockTimeSchema = z
  .string()
  .refine(isValidClockTime, {
    message: "Use 24-hour time in HH:mm format.",
  });

const minutesSchema = z
  .number({ error: "Enter a whole number of minutes." })
  .int("Use whole minutes.")
  .min(0, "Cannot be negative.")
  .max(1440, "Cannot exceed 24 hours.");

/**
 * Runtime validation for a raw sleep log. Cross-field checks mirror the
 * calculation: all clock times are interpreted within the 24-hour window that
 * starts when the user went to bed.
 */
export const sleepLogInputSchema = z
  .object({
    date: z.string().refine(isValidDateString, {
      message: "Enter a valid date in YYYY-MM-DD format.",
    }),
    wentToBed: clockTimeSchema,
    sleepLatencyMinutes: minutesSchema,
    wokeUpAt: clockTimeSchema,
    wakeUpCount: z
      .number({ error: "Enter the number of wake-ups." })
      .int("Use a whole number.")
      .min(0, "Cannot be negative.")
      .max(100, "Cannot exceed 100 wake-ups."),
    wakeUpMinutes: minutesSchema,
    gotOutOfBedAt: clockTimeSchema,
    sleepQuality: z
      .number({ error: "Choose a sleep quality from 1 to 5." })
      .int("Use a whole number.")
      .min(1, "Choose a sleep quality from 1 to 5.")
      .max(5, "Choose a sleep quality from 1 to 5."),
    caffeine: z.boolean(),
    caffeineTime: clockTimeSchema.nullable(),
    napTaken: z.boolean(),
    napMinutes: z
      .number({ error: "Enter the nap duration in minutes." })
      .int("Use whole minutes.")
      .min(1, "Nap duration must be at least 1 minute.")
      .max(720, "Nap duration cannot exceed 12 hours.")
      .nullable(),
    lastMealTime: clockTimeSchema.nullable(),
    screensUntil: clockTimeSchema.nullable(),
    stressLevel: z
      .number({ error: "Choose a stress level from 1 to 10." })
      .int("Use a whole number.")
      .min(1, "Choose a stress level from 1 to 10.")
      .max(10, "Choose a stress level from 1 to 10."),
  })
  .superRefine((log, ctx) => {
    // Field-level checks can fail before this refinement runs (for example a
    // malformed clock time). Skip cross-field math until every time is valid.
    if (
      !isValidClockTime(log.wentToBed) ||
      !isValidClockTime(log.wokeUpAt) ||
      !isValidClockTime(log.gotOutOfBedAt)
    ) {
      return;
    }

    const timeInBed = elapsedMinutes(log.wentToBed, log.gotOutOfBedAt);
    const wakeOffset = elapsedMinutes(log.wentToBed, log.wokeUpAt);
    const awakeMinutes = log.sleepLatencyMinutes + log.wakeUpMinutes;

    if (timeInBed === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["gotOutOfBedAt"],
        message:
          "Getting out of bed must be later than going to bed, within 24 hours.",
      });
      return;
    }

    if (wakeOffset > timeInBed) {
      ctx.addIssue({
        code: "custom",
        path: ["wokeUpAt"],
        message: "Final wake-up must be before getting out of bed.",
      });
    }

    if (wakeOffset < log.sleepLatencyMinutes) {
      ctx.addIssue({
        code: "custom",
        path: ["wokeUpAt"],
        message: "Final wake-up is too early for this sleep latency.",
      });
    }

    if (awakeMinutes > timeInBed) {
      ctx.addIssue({
        code: "custom",
        path: ["wakeUpMinutes"],
        message:
          "Sleep latency plus wake-up time cannot exceed time in bed.",
      });
    } else if (awakeMinutes > wakeOffset) {
      ctx.addIssue({
        code: "custom",
        path: ["wakeUpMinutes"],
        message:
          "Sleep latency plus wake-up time cannot exceed the time from bed to final wake-up.",
      });
    }

    if (log.wakeUpCount === 0 && log.wakeUpMinutes > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["wakeUpMinutes"],
        message:
          "Set awake minutes to 0 when there are no wake-ups, or add the wake-ups above.",
      });
    }

    if (log.napTaken && log.napMinutes === null) {
      ctx.addIssue({
        code: "custom",
        path: ["napMinutes"],
        message: "Enter the nap duration, or turn off “Nap taken”.",
      });
    }
  }) satisfies z.ZodType<SleepLogInput>;

/**
 * Clear fields that are irrelevant for the selected toggles so persisted data
 * and future CSV columns stay clean (for example, no nap minutes when no nap
 * was taken).
 */
export function normalizeSleepLogInput(input: SleepLogInput): SleepLogInput {
  return {
    ...input,
    caffeineTime: input.caffeine ? input.caffeineTime : null,
    napMinutes: input.napTaken ? input.napMinutes : null,
  };
}

/** Normalize, validate, and return a clean raw log. Throws ZodError if invalid. */
export function parseSleepLogInput(input: SleepLogInput): SleepLogInput {
  return sleepLogInputSchema.parse(normalizeSleepLogInput(input));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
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
