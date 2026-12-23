import { describe, expect, it } from "vitest";
import {
  migrateV1SleepLogs,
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
    expectInvalidAt({ fellAsleepAt: "25:00" }, "fellAsleepAt");
    expectInvalidAt({ fellAsleepAt: "11:30 PM" }, "fellAsleepAt");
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

  it("rejects a fell-asleep time after the final wake-up", () => {
    expectInvalidAt(
      { wokeUpAt: "02:00", fellAsleepAt: "02:30" },
      "fellAsleepAt",
    );
  });

  it("rejects a fell-asleep time at or after getting out of bed", () => {
    expectInvalidAt({ fellAsleepAt: "07:00" }, "fellAsleepAt");
    expectInvalidAt({ fellAsleepAt: "07:10" }, "fellAsleepAt");
  });

  it("rejects sleep latency plus WASO exceeding time in bed", () => {
    expectInvalidAt(
      {
        wentToBed: "23:00",
        fellAsleepAt: "06:50",
        wokeUpAt: "06:50",
        gotOutOfBedAt: "07:00",
        wakeUpMinutes: 20,
      },
      "wakeUpMinutes",
    );
  });

  it("rejects sleep latency plus WASO exceeding the bedtime-to-wake interval", () => {
    expectInvalidAt(
      {
        wentToBed: "23:00",
        fellAsleepAt: "05:00",
        wokeUpAt: "06:00",
        gotOutOfBedAt: "07:00",
        wakeUpMinutes: 70,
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
      makeSleepLogInput({ wakeUpMinutes: Number.NaN }),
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

describe("migrateV1SleepLogs", () => {
  const current = parseSleepLogInput(makeSleepLogInput());
  const timestamps = {
    createdAt: "2026-12-23T07:05:00.000Z",
    updatedAt: "2026-12-23T07:05:00.000Z",
  };
  const { fellAsleepAt, ...withoutFellAsleepAt } = current;

  it("derives fellAsleepAt from bedtime plus latency", () => {
    const v1Entry = {
      ...withoutFellAsleepAt,
      sleepLatencyMinutes: 20,
      ...timestamps,
    };

    expect(fellAsleepAt).toBe("23:20");

    const migrated = migrateV1SleepLogs({
      [v1Entry.date]: v1Entry,
    }) as Record<string, Record<string, unknown>>;
    const entry = migrated[v1Entry.date];

    expect(entry.fellAsleepAt).toBe("23:20");
    expect(entry).not.toHaveProperty("sleepLatencyMinutes");
    expect(entry.wentToBed).toBe("23:00");

    const sanitized = sanitizePersistedSleepLogs(migrated);
    expect(sanitized["2026-12-22"]).toEqual({ ...current, ...timestamps });
  });

  it("wraps derived sleep time across midnight", () => {
    const migrated = migrateV1SleepLogs({
      entry: {
        ...withoutFellAsleepAt,
        date: "2026-12-21",
        wentToBed: "23:50",
        sleepLatencyMinutes: 25,
        ...timestamps,
      },
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.entry.fellAsleepAt).toBe("00:15");
  });

  it("leaves current entries untouched", () => {
    const stored = { ...current, ...timestamps };
    const migrated = migrateV1SleepLogs({
      entry: stored,
    }) as Record<string, unknown>;

    expect(migrated.entry).toEqual(stored);
  });

  it("passes unconvertible entries through for the sanitizer to drop", () => {
    const migrated = migrateV1SleepLogs({
      negative: {
        ...withoutFellAsleepAt,
        sleepLatencyMinutes: -5,
        ...timestamps,
      },
      missingBedtime: {
        ...withoutFellAsleepAt,
        wentToBed: "",
        sleepLatencyMinutes: 20,
        ...timestamps,
      },
      notAnObject: "nope",
    });

    expect(sanitizePersistedSleepLogs(migrated)).toEqual({});
    expect(migrateV1SleepLogs(null)).toBeNull();
    expect(migrateV1SleepLogs("nope")).toBe("nope");
  });
});
