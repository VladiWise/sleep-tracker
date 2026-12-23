import { describe, expect, it } from "vitest";
import {
  normalizeSleepLogInput,
  parseSleepLogInput,
  sanitizePersistedSleepLogs,
  sleepLogInputSchema,
} from "@/lib/sleep-log";
import type { SleepLog, SleepLogInput } from "@/types/sleep";
import { makeSleepLogInput } from "./sleep-fixtures";

function expectInvalidAt(
  overrides: Partial<SleepLogInput>,
  expectedPath: string,
) {
  const result = sleepLogInputSchema.safeParse(
    makeSleepLogInput(overrides),
  );

  expect(result.success).toBe(false);
  if (result.success) return;

  const paths = result.error.issues.map((issue) => issue.path.join("."));
  expect(paths).toContain(expectedPath);
}

describe("sleepLogInputSchema", () => {
  it("accepts a complete valid log", () => {
    const parsed = parseSleepLogInput(makeSleepLogInput());

    expect(parsed).toEqual(makeSleepLogInput());
  });

  it("accepts a minimal log with optional pre-bed factors left empty", () => {
    const log = makeSleepLogInput({
      caffeine: false,
      caffeineTime: null,
      napTaken: false,
      napMinutes: null,
      lastMealTime: null,
      screensUntil: null,
    });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("rejects out-of-range scales and malformed scalar values", () => {
    expectInvalidAt({ sleepQuality: 0 }, "sleepQuality");
    expectInvalidAt({ sleepQuality: 6 }, "sleepQuality");
    expectInvalidAt({ sleepQuality: 3.5 }, "sleepQuality");
    expectInvalidAt({ stressLevel: 0 }, "stressLevel");
    expectInvalidAt({ stressLevel: 11 }, "stressLevel");
    expectInvalidAt({ date: "2026-02-30" }, "date");
    expectInvalidAt({ wentToBed: "24:00" }, "wentToBed");
    expectInvalidAt({ sleepLatencyMinutes: -1 }, "sleepLatencyMinutes");
    expectInvalidAt({ sleepLatencyMinutes: 12.5 }, "sleepLatencyMinutes");
    expectInvalidAt({ wakeUpCount: -1 }, "wakeUpCount");
    expectInvalidAt({ wakeUpCount: 1.5 }, "wakeUpCount");
    expectInvalidAt({ wakeUpMinutes: 1441 }, "wakeUpMinutes");
    expectInvalidAt({ screensUntil: "9pm" }, "screensUntil");
  });

  it("rejects getting out of bed at the same time as going to bed", () => {
    expectInvalidAt({ gotOutOfBedAt: "23:00" }, "gotOutOfBedAt");
  });

  it("rejects a final wake-up after getting out of bed", () => {
    expectInvalidAt({ wokeUpAt: "07:30" }, "wokeUpAt");
  });

  it("rejects a final wake-up earlier than the sleep latency", () => {
    expectInvalidAt(
      { wokeUpAt: "23:10", sleepLatencyMinutes: 20 },
      "wokeUpAt",
    );
  });

  it("rejects sleep latency plus WASO exceeding time in bed", () => {
    expectInvalidAt(
      { sleepLatencyMinutes: 470, wakeUpMinutes: 20 },
      "wakeUpMinutes",
    );
  });

  it("rejects sleep latency plus WASO exceeding the bedtime-to-wake interval", () => {
    expectInvalidAt(
      {
        wokeUpAt: "06:00",
        gotOutOfBedAt: "07:00",
        sleepLatencyMinutes: 30,
        wakeUpMinutes: 400,
      },
      "wakeUpMinutes",
    );
  });

  it("requires a nap duration when a nap was taken", () => {
    expectInvalidAt({ napTaken: true, napMinutes: null }, "napMinutes");
    expectInvalidAt({ napTaken: true, napMinutes: 0 }, "napMinutes");
  });

  it("rejects awake minutes when there were no wake-ups", () => {
    expectInvalidAt({ wakeUpCount: 0, wakeUpMinutes: 30 }, "wakeUpMinutes");
  });

  it("accepts zero wake-ups with zero awake minutes", () => {
    const log = makeSleepLogInput({ wakeUpCount: 0, wakeUpMinutes: 0 });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("gives readable errors for blank numeric fields", () => {
    const result = sleepLogInputSchema.safeParse(
      makeSleepLogInput({ sleepLatencyMinutes: Number.NaN }),
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toBe(
      "Enter a whole number of minutes.",
    );
  });

  it("accepts a nap with a valid duration", () => {
    const log = makeSleepLogInput({ napTaken: true, napMinutes: 25 });

    expect(parseSleepLogInput(log).napMinutes).toBe(25);
  });
});

describe("normalizeSleepLogInput", () => {
  it("clears caffeine time and nap duration when their toggles are off", () => {
    const normalized = normalizeSleepLogInput(
      makeSleepLogInput({
        caffeine: false,
        caffeineTime: "14:00",
        napTaken: false,
        napMinutes: 45,
      }),
    );

    expect(normalized.caffeineTime).toBeNull();
    expect(normalized.napMinutes).toBeNull();
  });

  it("keeps caffeine time and nap duration when their toggles are on", () => {
    const normalized = normalizeSleepLogInput(
      makeSleepLogInput({
        caffeine: true,
        caffeineTime: "14:00",
        napTaken: true,
        napMinutes: 30,
      }),
    );

    expect(normalized.caffeineTime).toBe("14:00");
    expect(normalized.napMinutes).toBe(30);
  });
});

describe("sanitizePersistedSleepLogs", () => {
  const valid = parseSleepLogInput(makeSleepLogInput());
  const stored: SleepLog = {
    ...valid,
    createdAt: "2026-12-23T07:05:00.000Z",
    updatedAt: "2026-12-23T07:05:00.000Z",
  };

  it("returns an empty record for non-object input", () => {
    expect(sanitizePersistedSleepLogs(null)).toEqual({});
    expect(sanitizePersistedSleepLogs("nope")).toEqual({});
    expect(sanitizePersistedSleepLogs([])).toEqual({});
    expect(sanitizePersistedSleepLogs(undefined)).toEqual({});
  });

  it("keeps valid entries, re-keys them by date, and drops malformed entries", () => {
    const result = sanitizePersistedSleepLogs({
      "wrong-key": stored,
      outOfRange: {
        ...stored,
        date: "2026-12-21",
        sleepQuality: 9,
      },
      missingTimestamps: {
        ...stored,
        date: "2026-12-20",
        createdAt: undefined,
      },
      notAnObject: "nope",
    });

    expect(Object.keys(result)).toEqual(["2026-12-22"]);
    expect(result["2026-12-22"]).toEqual(stored);
  });

  it("normalizes toggle-irrelevant fields in persisted entries", () => {
    const result = sanitizePersistedSleepLogs({
      entry: {
        ...stored,
        caffeine: false,
        caffeineTime: "14:00",
        napTaken: false,
        napMinutes: 40,
      },
    });

    expect(result["2026-12-22"].caffeineTime).toBeNull();
    expect(result["2026-12-22"].napMinutes).toBeNull();
  });
});
