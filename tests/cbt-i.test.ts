import { describe, expect, it } from "vitest";
import {
  calculateSleepMetrics,
  elapsedMinutes,
  formatDuration,
  getLocalDateOffset,
  getYesterdayDateString,
  isValidClockTime,
  isValidDateString,
  parseTimeToMinutes,
  toLocalDateString,
} from "@/lib/cbt-i";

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
  it("calculates TIB, TST, and SE for a typical night across midnight", () => {
    const metrics = calculateSleepMetrics({
      wentToBed: "23:00",
      sleepLatencyMinutes: 20,
      wakeUpMinutes: 30,
      gotOutOfBedAt: "07:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 480,
      totalSleepMinutes: 430,
      sleepEfficiency: 89.6,
    });
  });

  it("handles a bedtime after midnight", () => {
    const metrics = calculateSleepMetrics({
      wentToBed: "01:00",
      sleepLatencyMinutes: 15,
      wakeUpMinutes: 10,
      gotOutOfBedAt: "08:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 420,
      totalSleepMinutes: 395,
      sleepEfficiency: 94,
    });
  });

  it("reports zero efficiency when time in bed is zero", () => {
    const metrics = calculateSleepMetrics({
      wentToBed: "23:00",
      sleepLatencyMinutes: 20,
      wakeUpMinutes: 30,
      gotOutOfBedAt: "23:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 0,
      totalSleepMinutes: 0,
      sleepEfficiency: 0,
    });
  });

  it("never returns negative total sleep or efficiency for bad inputs", () => {
    const metrics = calculateSleepMetrics({
      wentToBed: "23:00",
      sleepLatencyMinutes: 50,
      wakeUpMinutes: 30,
      gotOutOfBedAt: "00:00",
    });

    expect(metrics).toEqual({
      timeInBedMinutes: 60,
      totalSleepMinutes: 0,
      sleepEfficiency: 0,
    });
  });
});
