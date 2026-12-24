import { describe, expect, it } from "vitest";
import {
  addMinutesToClockTime,
  calculateSleepMetrics,
  elapsedMinutes,
  formatDuration,
  getLocalDateOffset,
  getYesterdayDateString,
  hasCompleteSleepTiming,
  inferDayTypeFromDate,
  isValidClockTime,
  isValidDateString,
  parseTimeToMinutes,
  toLocalDateString,
  type SleepTimingInput,
} from "@/lib/cbt-i";
import type { SleepMetrics } from "@/types/sleep";

describe("clock time helpers", () => {
  it("parses HH:mm into minutes since midnight", () => {
    expect(parseTimeToMinutes("00:00")).toBe(0);
    expect(parseTimeToMinutes("09:30")).toBe(570);
    expect(parseTimeToMinutes("23:59")).toBe(1439);
  });

  it("accepts only 24-hour HH:mm times", () => {
    expect(isValidClockTime("00:00")).toBe(true);
    expect(isValidClockTime("23:59")).toBe(true);
    expect(isValidClockTime("24:00")).toBe(false);
    expect(isValidClockTime("9:30")).toBe(false);
    expect(isValidClockTime("12:60")).toBe(false);
    expect(isValidClockTime("12:30 PM")).toBe(false);
  });

  it("throws a RangeError for malformed times", () => {
    expect(() => parseTimeToMinutes("24:00")).toThrow(RangeError);
    expect(() => parseTimeToMinutes("noon")).toThrow(RangeError);
  });

  it("measures elapsed time across midnight", () => {
    expect(elapsedMinutes("23:00", "07:00")).toBe(480);
    expect(elapsedMinutes("01:00", "08:00")).toBe(420);
    expect(elapsedMinutes("23:00", "23:30")).toBe(30);
    expect(elapsedMinutes("23:00", "23:00")).toBe(0);
  });

  it("adds minutes to a clock time and wraps across midnight", () => {
    expect(addMinutesToClockTime("23:00", 20)).toBe("23:20");
    expect(addMinutesToClockTime("23:50", 25)).toBe("00:15");
    expect(addMinutesToClockTime("23:00", 0)).toBe("23:00");
    expect(addMinutesToClockTime("23:00", 60)).toBe("00:00");
  });
});

describe("date helpers", () => {
  it("validates real calendar dates in YYYY-MM-DD format", () => {
    expect(isValidDateString("2026-12-22")).toBe(true);
    expect(isValidDateString("2024-02-29")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("2026-13-01")).toBe(false);
    expect(isValidDateString("2026-2-3")).toBe(false);
    expect(isValidDateString("not-a-date")).toBe(false);
  });

  it("computes local dates without UTC shifting", () => {
    const newYearsEve = new Date(2025, 11, 31, 23, 30);
    expect(toLocalDateString(newYearsEve)).toBe("2025-12-31");
    expect(getLocalDateOffset(1, newYearsEve)).toBe("2026-01-01");
    expect(getLocalDateOffset(-1, newYearsEve)).toBe("2025-12-30");
  });

  it("defaults the previous night's date to yesterday locally", () => {
    expect(getYesterdayDateString(new Date(2026, 2, 1, 8, 0))).toBe(
      "2026-02-28",
    );
    expect(getYesterdayDateString(new Date(2026, 0, 1, 8, 0))).toBe(
      "2025-12-31",
    );
  });

  it("infers work days on Mon–Fri and days off on weekends for migrations", () => {
    expect(inferDayTypeFromDate("2026-12-21")).toBe("workday"); // Monday
    expect(inferDayTypeFromDate("2026-12-24")).toBe("workday"); // Thursday
    expect(inferDayTypeFromDate("2026-12-25")).toBe("workday"); // Friday
    expect(inferDayTypeFromDate("2026-12-19")).toBe("dayOff"); // Saturday
    expect(inferDayTypeFromDate("2026-12-20")).toBe("dayOff"); // Sunday
    expect(inferDayTypeFromDate("2026-02-30")).toBeNull();
    expect(inferDayTypeFromDate("not-a-date")).toBeNull();
  });
});

describe("formatDuration", () => {
  it("formats minutes as hours and minutes", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(60)).toBe("1h");
    expect(formatDuration(430)).toBe("7h 10m");
    expect(formatDuration(-10)).toBe("0m");
  });
});

describe("calculateSleepMetrics", () => {
  function requireMetrics(log: SleepTimingInput): SleepMetrics {
    const metrics = calculateSleepMetrics(log);
    expect(metrics).not.toBeNull();
    if (!metrics) throw new Error("Expected complete sleep metrics");
    return metrics;
  }

  it("returns null until all sleep times and awake minutes are present", () => {
    const complete = {
      wentToBed: "23:00",
      fellAsleepAt: "23:20",
      wokeUpAt: "06:30",
      wakeUpMinutes: 30,
      gotOutOfBedAt: "07:00",
    };

    expect(hasCompleteSleepTiming(complete)).toBe(true);
    expect(calculateSleepMetrics(complete)).not.toBeNull();
    expect(calculateSleepMetrics(complete)).toEqual({
      timeInBedMinutes: 480,
      sleepLatencyMinutes: 20,
      totalSleepMinutes: 400,
      sleepEfficiency: 83.3,
    });

    expect(
      calculateSleepMetrics({
        wentToBed: null,
        fellAsleepAt: null,
        wokeUpAt: null,
        wakeUpMinutes: null,
        gotOutOfBedAt: null,
      }),
    ).toBeNull();
    expect(
      calculateSleepMetrics({
        wentToBed: "23:00",
        fellAsleepAt: "23:20",
        wokeUpAt: null,
        wakeUpMinutes: null,
        gotOutOfBedAt: null,
      }),
    ).toBeNull();
    expect(
      calculateSleepMetrics({ ...complete, wakeUpMinutes: null }),
    ).toBeNull();
    expect(hasCompleteSleepTiming({ ...complete, wokeUpAt: null })).toBe(false);
    expect(
      hasCompleteSleepTiming({ ...complete, wakeUpMinutes: Number.NaN }),
    ).toBe(false);
  });

  it("ends the sleep window at final wake-up instead of getting out of bed", () => {
    const metrics = requireMetrics({
      wentToBed: "23:00",
      fellAsleepAt: "23:20",
      wokeUpAt: "06:30",
      wakeUpMinutes: 30,
      gotOutOfBedAt: "07:00",
    });

    // Sleep window 23:20 → 06:30 = 430m; minus 30m WASO = 400m. The
    // 06:30 → 07:00 gap in bed is not counted as sleep.
    expect(metrics).toEqual({
      timeInBedMinutes: 480,
      sleepLatencyMinutes: 20,
      totalSleepMinutes: 400,
      sleepEfficiency: 83.3,
    });
  });

  it("handles a bedtime and sleep onset after midnight", () => {
    const metrics = requireMetrics({
      wentToBed: "01:00",
      fellAsleepAt: "01:15",
      wokeUpAt: "07:45",
      wakeUpMinutes: 10,
      gotOutOfBedAt: "08:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 420,
      sleepLatencyMinutes: 15,
      totalSleepMinutes: 380,
      sleepEfficiency: 90.5,
    });
  });

  it("handles falling asleep before midnight after a late bedtime", () => {
    const metrics = requireMetrics({
      wentToBed: "23:50",
      fellAsleepAt: "00:15",
      wokeUpAt: "06:45",
      wakeUpMinutes: 20,
      gotOutOfBedAt: "07:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 430,
      sleepLatencyMinutes: 25,
      totalSleepMinutes: 370,
      sleepEfficiency: 86,
    });
  });

  it("counts all time as awake when WASO equals the sleep window", () => {
    const metrics = requireMetrics({
      wentToBed: "23:00",
      fellAsleepAt: "23:20",
      wokeUpAt: "06:30",
      wakeUpMinutes: 430,
      gotOutOfBedAt: "07:00",
    });

    expect(metrics.totalSleepMinutes).toBe(0);
    expect(metrics.sleepEfficiency).toBe(0);
  });

  it("reports zero efficiency when time in bed is zero", () => {
    const metrics = requireMetrics({
      wentToBed: "23:00",
      fellAsleepAt: "23:20",
      wokeUpAt: "06:30",
      wakeUpMinutes: 30,
      gotOutOfBedAt: "23:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 0,
      sleepLatencyMinutes: 20,
      totalSleepMinutes: 0,
      sleepEfficiency: 0,
    });
  });

  it("never returns negative total sleep or efficiency for bad inputs", () => {
    const metrics = requireMetrics({
      wentToBed: "23:00",
      fellAsleepAt: "23:50",
      wokeUpAt: "23:55",
      wakeUpMinutes: 30,
      gotOutOfBedAt: "00:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 60,
      sleepLatencyMinutes: 50,
      totalSleepMinutes: 0,
      sleepEfficiency: 0,
    });
  });
});
