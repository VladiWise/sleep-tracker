import { describe, expect, it } from "vitest";
import {
  migrateV1SleepLogs,
  migrateV2SleepLogs,
  migrateV3SleepLogs,
  migrateV4SleepLogs,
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
    expectInvalidAt({ stressLevel: 6 }, "stressLevel");
    expectInvalidAt({ stressLevel: 3.5 }, "stressLevel");
    expectInvalidAt({ date: "2026-02-30" }, "date");
    expectInvalidAt({ wentToBed: "24:00" }, "wentToBed");
    expectInvalidAt({ fellAsleepAt: "25:00" }, "fellAsleepAt");
    expectInvalidAt({ fellAsleepAt: "11:30 PM" }, "fellAsleepAt");
    expectInvalidAt({ wakeUpCount: -1 }, "wakeUpCount");
    expectInvalidAt({ wakeUpCount: 1.5 }, "wakeUpCount");
    expectInvalidAt({ wakeUpMinutes: 1441 }, "wakeUpMinutes");
    expectInvalidAt({ screensUntil: "9pm" }, "screensUntil");
    expectInvalidAt(
      { dayType: "holiday" as SleepLogInput["dayType"] },
      "dayType",
    );
  });

  it("accepts a before-bed draft without sleep times or a day type", () => {
    const log = makeSleepLogInput({
      dayType: null,
      wentToBed: null,
      fellAsleepAt: null,
      wokeUpAt: null,
      wakeUpCount: null,
      wakeUpMinutes: null,
      gotOutOfBedAt: null,
      sleepQuality: null,
      caffeine: false,
      caffeineTime: null,
      napTaken: false,
      napMinutes: null,
      lastMealTime: null,
      screensUntil: null,
      stressLevel: 4,
      beforeBedNotes: "Early night, calming tea.",
    });

    const parsed = parseSleepLogInput(log);

    expect(parsed.dayType).toBeNull();
    expect(parsed.wentToBed).toBeNull();
    expect(parsed.sleepQuality).toBeNull();
    expect(parsed.stressLevel).toBe(4);
    expect(parsed.beforeBedNotes).toBe("Early night, calming tea.");
  });

  it("accepts a blank draft with only the date filled in", () => {
    const log = makeSleepLogInput({
      dayType: null,
      wentToBed: null,
      fellAsleepAt: null,
      wokeUpAt: null,
      wakeUpCount: null,
      wakeUpMinutes: null,
      gotOutOfBedAt: null,
      sleepQuality: null,
      caffeine: false,
      caffeineTime: null,
      napTaken: false,
      napMinutes: null,
      lastMealTime: null,
      screensUntil: null,
      stressLevel: null,
      beforeBedNotes: null,
    });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("allows partial sleep times and checks consistency only when values meet", () => {
    // Bedtime and sleep onset alone are enough for a partial save.
    expect(() =>
      parseSleepLogInput(
        makeSleepLogInput({
          wentToBed: "23:00",
          fellAsleepAt: "23:20",
          wokeUpAt: null,
          gotOutOfBedAt: null,
          wakeUpCount: null,
          wakeUpMinutes: null,
        }),
      ),
    ).not.toThrow();

    // Awake minutes can be saved while the wake-up count is still blank.
    expect(() =>
      parseSleepLogInput(
        makeSleepLogInput({
          wentToBed: null,
          fellAsleepAt: null,
          wokeUpAt: null,
          gotOutOfBedAt: null,
          wakeUpCount: null,
          wakeUpMinutes: 20,
        }),
      ),
    ).not.toThrow();

    // Entered values still have to agree with each other.
    expectInvalidAt(
      {
        wentToBed: "23:00",
        fellAsleepAt: "07:00",
        gotOutOfBedAt: "06:00",
        wokeUpAt: null,
      },
      "fellAsleepAt",
    );
    expectInvalidAt(
      {
        wentToBed: "23:00",
        fellAsleepAt: "23:20",
        wokeUpAt: "06:30",
        wakeUpMinutes: 500,
        gotOutOfBedAt: null,
      },
      "wakeUpMinutes",
    );
  });

  it("rejects getting out of bed at the same time as going to bed", () => {
    expectInvalidAt({ gotOutOfBedAt: "23:00" }, "gotOutOfBedAt");
  });

  it("rejects a final wake-up after getting out of bed", () => {
    expectInvalidAt({ wokeUpAt: "07:30" }, "wokeUpAt");
  });

  it("rejects a fell-asleep time at or after the final wake-up", () => {
    expectInvalidAt(
      { wokeUpAt: "02:00", fellAsleepAt: "02:30" },
      "fellAsleepAt",
    );
    expectInvalidAt({ fellAsleepAt: "06:30" }, "fellAsleepAt");
  });

  it("rejects a fell-asleep time at or after getting out of bed", () => {
    expectInvalidAt({ fellAsleepAt: "07:00" }, "fellAsleepAt");
    expectInvalidAt({ fellAsleepAt: "07:10" }, "fellAsleepAt");
  });

  it("rejects time awake at night exceeding the sleep window", () => {
    // Baseline sleep window: 23:20 → 06:30 = 430 minutes.
    expectInvalidAt({ wakeUpMinutes: 431 }, "wakeUpMinutes");
  });

  it("rejects WASO exceeding a sleep window that ends before getting out of bed", () => {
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

  it("accepts WASO equal to the sleep window (zero total sleep)", () => {
    const log = makeSleepLogInput({ wakeUpMinutes: 430 });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("allows a nap without a duration and validates duration only when entered", () => {
    expect(() =>
      parseSleepLogInput(makeSleepLogInput({ napTaken: true, napMinutes: null })),
    ).not.toThrow();
    expectInvalidAt({ napTaken: true, napMinutes: 0 }, "napMinutes");
  });

  it("rejects awake minutes when there were no wake-ups", () => {
    expectInvalidAt({ wakeUpCount: 0, wakeUpMinutes: 30 }, "wakeUpMinutes");
  });

  it("accepts zero wake-ups with zero awake minutes", () => {
    const log = makeSleepLogInput({ wakeUpCount: 0, wakeUpMinutes: 0 });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("converts NaN placeholders left by an unmet numeric field into errors", () => {
    const result = sleepLogInputSchema.safeParse(
      makeSleepLogInput({ wakeUpMinutes: Number.NaN }),
    );

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toBe(
      "Enter a whole number of minutes.",
    );
  });

  it("treats null numeric fields as intentionally blank", () => {
    const log = makeSleepLogInput({
      wakeUpCount: null,
      wakeUpMinutes: null,
      sleepQuality: null,
      stressLevel: null,
      napTaken: true,
      napMinutes: null,
    });

    expect(() => parseSleepLogInput(log)).not.toThrow();
  });

  it("accepts a nap with a valid duration", () => {
    const log = makeSleepLogInput({ napTaken: true, napMinutes: 25 });

    expect(parseSleepLogInput(log).napMinutes).toBe(25);
  });

  it("accepts and trims before-bed notes up to 1000 characters", () => {
    const log = makeSleepLogInput({
      beforeBedNotes: "  Stressful day, late dinner.  ",
    });

    expect(parseSleepLogInput(log).beforeBedNotes).toBe(
      "Stressful day, late dinner.",
    );
    expect(() =>
      parseSleepLogInput(makeSleepLogInput({ beforeBedNotes: "x".repeat(1000) })),
    ).not.toThrow();
  });

  it("rejects before-bed notes longer than 1000 characters", () => {
    expectInvalidAt({ beforeBedNotes: "x".repeat(1001) }, "beforeBedNotes");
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

  it("trims notes and converts blank notes to null", () => {
    const trimmed = normalizeSleepLogInput(
      makeSleepLogInput({ beforeBedNotes: "  Late coffee  " }),
    );
    const blank = normalizeSleepLogInput(
      makeSleepLogInput({ beforeBedNotes: "   \n  " }),
    );

    expect(trimmed.beforeBedNotes).toBe("Late coffee");
    expect(blank.beforeBedNotes).toBeNull();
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
      missingDayType: {
        ...stored,
        date: "2026-12-19",
        dayType: undefined,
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

  it("keeps valid partial drafts with null optional values", () => {
    const draft: SleepLog = {
      ...makeSleepLogInput({
        dayType: null,
        wentToBed: null,
        fellAsleepAt: null,
        wokeUpAt: null,
        wakeUpCount: null,
        wakeUpMinutes: null,
        gotOutOfBedAt: null,
        sleepQuality: null,
        caffeine: false,
        caffeineTime: null,
        napTaken: false,
        napMinutes: null,
        lastMealTime: null,
        screensUntil: null,
        stressLevel: null,
        beforeBedNotes: null,
      }),
      createdAt: "2026-12-23T21:05:00.000Z",
      updatedAt: "2026-12-23T21:05:00.000Z",
    };

    const result = sanitizePersistedSleepLogs({ entry: draft });

    expect(result["2026-12-22"]).toEqual(draft);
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

    const sanitized = sanitizePersistedSleepLogs(
      migrateV3SleepLogs(migrateV2SleepLogs(migrated)),
    );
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

    expect(
      sanitizePersistedSleepLogs(
        migrateV3SleepLogs(migrateV2SleepLogs(migrated)),
      ),
    ).toEqual({});
    expect(migrateV1SleepLogs(null)).toBeNull();
    expect(migrateV1SleepLogs("nope")).toBe("nope");
  });
});

describe("migrateV2SleepLogs", () => {
  const current = parseSleepLogInput(makeSleepLogInput());
  const timestamps = {
    createdAt: "2026-12-23T07:05:00.000Z",
    updatedAt: "2026-12-23T07:05:00.000Z",
  };
  const { dayType, date, ...withoutDayType } = current;

  it("infers day type from weekday for pre-marker logs", () => {
    expect(dayType).toBe("workday");
    expect(date).toBe("2026-12-22");

    const migrated = migrateV2SleepLogs({
      friday: {
        ...withoutDayType,
        date: "2026-12-18",
        ...timestamps,
      },
      sunday: {
        ...withoutDayType,
        date: "2026-12-20",
        ...timestamps,
      },
      saturday: {
        ...withoutDayType,
        date: "2026-12-19",
        ...timestamps,
      },
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.friday.dayType).toBe("workday");
    expect(migrated.saturday.dayType).toBe("dayOff");
    expect(migrated.sunday.dayType).toBe("dayOff");

    const sanitized = sanitizePersistedSleepLogs(
      migrateV3SleepLogs(migrated),
    );
    expect(sanitized["2026-12-18"]?.dayType).toBe("workday");
    expect(sanitized["2026-12-19"]?.dayType).toBe("dayOff");
    expect(sanitized["2026-12-20"]?.dayType).toBe("dayOff");
  });

  it("keeps an explicit day type instead of overwriting it", () => {
    const migrated = migrateV2SleepLogs({
      entry: {
        ...withoutDayType,
        date: "2026-12-21", // Monday, but explicitly marked as a day off
        dayType: "dayOff",
        ...timestamps,
      },
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.entry.dayType).toBe("dayOff");
  });

  it("leaves invalid dates without a marker so the sanitizer drops them", () => {
    const migrated = migrateV2SleepLogs({
      badDate: { ...withoutDayType, date: "2026-02-30", ...timestamps },
      missingDate: { ...withoutDayType, ...timestamps },
    });

    expect(
      sanitizePersistedSleepLogs(migrateV3SleepLogs(migrated)),
    ).toEqual({});
    expect(migrateV2SleepLogs(null)).toBeNull();
    expect(migrateV2SleepLogs("nope")).toBe("nope");
  });
});

describe("migrateV3SleepLogs", () => {
  const current = parseSleepLogInput(makeSleepLogInput());
  const timestamps = {
    createdAt: "2026-12-24T07:05:00.000Z",
    updatedAt: "2026-12-24T07:05:00.000Z",
  };
  const { beforeBedNotes, ...withoutNotes } = current;

  it("adds an empty before-bed note to pre-notes logs", () => {
    expect(beforeBedNotes).toBeNull();

    const migrated = migrateV3SleepLogs({
      entry: { ...withoutNotes, ...timestamps },
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.entry.beforeBedNotes).toBeNull();
    expect(migrated.entry.dayType).toBe("workday");

    const sanitized = sanitizePersistedSleepLogs(migrated);
    expect(sanitized["2026-12-22"]).toEqual({ ...current, ...timestamps });
  });

  it("keeps existing notes untouched", () => {
    const stored = {
      ...current,
      beforeBedNotes: "Late coffee and a stressful call",
      ...timestamps,
    };
    const migrated = migrateV3SleepLogs({
      entry: stored,
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.entry).toEqual(stored);
  });

  it("passes non-records through unchanged", () => {
    expect(migrateV3SleepLogs(null)).toBeNull();
    expect(migrateV3SleepLogs("nope")).toBe("nope");
  });
});

describe("migrateV4SleepLogs", () => {
  const current = parseSleepLogInput(makeSleepLogInput());
  const timestamps = {
    createdAt: "2026-12-24T21:05:00.000Z",
    updatedAt: "2026-12-24T21:05:00.000Z",
  };

  it("keeps old 1–5 stress values exact and rescales 6–10", () => {
    const entries = Object.fromEntries(
      Array.from({ length: 10 }, (_, index) => {
        const stressLevel = index + 1;
        return [
          `entry-${stressLevel}`,
          {
            ...current,
            date: `2026-12-${String(stressLevel).padStart(2, "0")}`,
            stressLevel,
            ...timestamps,
          },
        ];
      }),
    );

    const migrated = migrateV4SleepLogs(entries) as Record<
      string,
      Record<string, unknown>
    >;

    // 1–5 stay exact; 6→3, 7→4, 8→4, 9→5, 10→5.
    expect(Object.values(migrated).map((entry) => entry.stressLevel)).toEqual([
      1, 2, 3, 4, 5, 3, 4, 4, 5, 5,
    ]);
    expect(Object.keys(sanitizePersistedSleepLogs(migrated))).toHaveLength(10);
  });

  it("leaves blank or invalid stress values for the sanitizer to handle", () => {
    const migrated = migrateV4SleepLogs({
      blank: { ...current, stressLevel: null, ...timestamps },
      invalid: {
        ...current,
        date: "2026-12-21",
        stressLevel: 11,
        ...timestamps,
      },
    }) as Record<string, Record<string, unknown>>;

    expect(migrated.blank.stressLevel).toBeNull();
    expect(migrated.invalid.stressLevel).toBe(11);

    const sanitized = sanitizePersistedSleepLogs(migrated);
    expect(Object.keys(sanitized)).toEqual(["2026-12-22"]);
    expect(sanitized["2026-12-22"]?.stressLevel).toBeNull();
  });

  it("passes non-records through unchanged", () => {
    expect(migrateV4SleepLogs(null)).toBeNull();
    expect(migrateV4SleepLogs("nope")).toBe("nope");
  });
});
