import { describe, expect, it } from "vitest";
import { getTrendMetricValue, buildTrendWindow } from "@/lib/sleep-trends";
import type { SleepLog, SleepLogInput } from "@/types/sleep";
import { makeSleepLogInput } from "./sleep-fixtures";

function makeStoredLog(overrides: Partial<SleepLogInput>): SleepLog {
  return {
    ...makeSleepLogInput(overrides),
    createdAt: "2026-12-23T07:05:00.000Z",
    updatedAt: "2026-12-23T07:05:00.000Z",
  };
}

// now is Dec 23, 2026, so the 28-night window is Nov 25 … Dec 22, 2026.
const NOW = new Date(2026, 11, 23, 12);

const logs: Record<string, SleepLog> = {
  // Asleep 23:20 → wake 06:30 = 430m window − 30m WASO = 400m TST.
  // TIB 480m → efficiency 83.3%, 6.67h, quality 4, work day.
  "2026-12-22": makeStoredLog({ date: "2026-12-22", dayType: "workday" }),
  // Bed 23:30 → asleep 23:50 (20m), wake 07:00 = out of bed (TIB 450):
  // window 430m, TST 430, efficiency 95.6, 7.17h, quality 5, day off.
  "2026-12-20": makeStoredLog({
    date: "2026-12-20",
    dayType: "dayOff",
    wentToBed: "23:30",
    fellAsleepAt: "23:50",
    wokeUpAt: "07:00",
    gotOutOfBedAt: "07:00",
    wakeUpCount: 0,
    wakeUpMinutes: 0,
    sleepQuality: 5,
  }),
  // Bed 00:00 → asleep 00:30, wake 06:00 (window 330m) − 30m WASO = 300m
  // TST; TIB 390m → efficiency 76.9%, 5h, quality 2, work day.
  "2026-12-10": makeStoredLog({
    date: "2026-12-10",
    dayType: "workday",
    wentToBed: "00:00",
    fellAsleepAt: "00:30",
    wokeUpAt: "06:00",
    gotOutOfBedAt: "06:30",
    wakeUpCount: 1,
    wakeUpMinutes: 30,
    sleepQuality: 2,
  }),
  // Just outside the 4-week window (Nov 24) — must be excluded.
  "2026-11-24": makeStoredLog({ date: "2026-11-24" }),
};

describe("buildTrendWindow", () => {
  it("builds 28 consecutive nights (4 weeks) ending yesterday", () => {
    const trend = buildTrendWindow(logs, NOW);

    expect(trend.points).toHaveLength(28);
    expect(trend.points[0]?.date).toBe("2026-11-25");
    expect(trend.points[0]?.label).toBe("Nov 25");
    expect(trend.points[27]?.date).toBe("2026-12-22");
    expect(trend.points[27]?.label).toBe("Dec 22");
    expect(trend.points.map((point) => point.date)).not.toContain(
      "2026-11-24",
    );
  });

  it("includes values and day types for logged nights and null gaps otherwise", () => {
    const trend = buildTrendWindow(logs, NOW);
    const dec22 = trend.points.find((point) => point.date === "2026-12-22");
    const dec21 = trend.points.find((point) => point.date === "2026-12-21");
    const dec10 = trend.points.find((point) => point.date === "2026-12-10");

    expect(dec22).toEqual({
      date: "2026-12-22",
      label: "Dec 22",
      efficiency: 83.3,
      totalSleepMinutes: 400,
      totalSleepHours: 6.67,
      quality: 4,
      dayType: "workday",
    });
    expect(dec21).toEqual({
      date: "2026-12-21",
      label: "Dec 21",
      efficiency: null,
      totalSleepMinutes: null,
      totalSleepHours: null,
      quality: null,
      dayType: null,
    });
    expect(dec10).toMatchObject({
      efficiency: 76.9,
      totalSleepMinutes: 300,
      totalSleepHours: 5,
      quality: 2,
      dayType: "workday",
    });
    expect(
      trend.points.find((point) => point.date === "2026-12-20")?.dayType,
    ).toBe("dayOff");
  });

  it("counts logged nights and averages only those nights", () => {
    const trend = buildTrendWindow(logs, NOW);

    expect(trend.loggedNights).toBe(3);
    expect(trend.averages).toEqual({
      // (83.3 + 95.6 + 76.9) / 3 = 85.2666… → 85.3
      efficiency: 85.3,
      // (400 + 430 + 300) / 3 = 376.666… → 377
      totalSleepMinutes: 377,
      // (4 + 5 + 2) / 3 = 3.66… → 3.7
      quality: 3.7,
    });
  });

  it("returns all gaps and null averages when nothing is logged in the window", () => {
    const trend = buildTrendWindow({}, NOW);

    expect(trend.points).toHaveLength(28);
    expect(trend.loggedNights).toBe(0);
    expect(trend.averages).toEqual({
      efficiency: null,
      totalSleepMinutes: null,
      quality: null,
    });
    expect(trend.points.every((point) => point.efficiency === null)).toBe(true);
    expect(trend.points.every((point) => point.dayType === null)).toBe(true);
  });

  it("supports custom window sizes", () => {
    const trend = buildTrendWindow(logs, NOW, 7);

    expect(trend.points).toHaveLength(7);
    expect(trend.points[0]?.date).toBe("2026-12-16");
    expect(trend.points[6]?.date).toBe("2026-12-22");
    expect(trend.loggedNights).toBe(2);
  });

  it("keeps partial drafts as gaps for missing metrics and averages only real values", () => {
    const withDraft: Record<string, SleepLog> = {
      ...logs,
      // Quality rated, but no sleep timing yet (an in-progress night).
      "2026-12-21": makeStoredLog({
        date: "2026-12-21",
        dayType: "dayOff",
        wentToBed: null,
        fellAsleepAt: null,
        wokeUpAt: null,
        wakeUpCount: null,
        wakeUpMinutes: null,
        gotOutOfBedAt: null,
        sleepQuality: 2,
        caffeine: false,
        caffeineTime: null,
        napTaken: false,
        napMinutes: null,
        lastMealTime: null,
        screensUntil: null,
        stressLevel: 4,
        beforeBedNotes: null,
      }),
    };

    const trend = buildTrendWindow(withDraft, NOW);
    const dec21 = trend.points.find((point) => point.date === "2026-12-21");

    expect(trend.loggedNights).toBe(4);
    expect(dec21).toEqual({
      date: "2026-12-21",
      label: "Dec 21",
      efficiency: null,
      totalSleepMinutes: null,
      totalSleepHours: null,
      quality: 2,
      dayType: "dayOff",
    });
    expect(trend.averages).toEqual({
      // Efficiency and TST ignore the draft; quality includes its rating.
      efficiency: 85.3,
      totalSleepMinutes: 377,
      // (4 + 5 + 2 + 2) / 4 = 3.25 → 3.3
      quality: 3.3,
    });
  });

  it("counts a date-only draft as logged without inventing metric values", () => {
    const withBlankDraft: Record<string, SleepLog> = {
      ...logs,
      "2026-12-21": makeStoredLog({
        date: "2026-12-21",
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
    };

    const trend = buildTrendWindow(withBlankDraft, NOW);

    expect(trend.loggedNights).toBe(4);
    expect(trend.averages).toEqual({
      efficiency: 85.3,
      totalSleepMinutes: 377,
      quality: 3.7,
    });
    expect(
      trend.points.find((point) => point.date === "2026-12-21"),
    ).toMatchObject({
      efficiency: null,
      totalSleepMinutes: null,
      totalSleepHours: null,
      quality: null,
      dayType: null,
    });
  });

  it("maps each point to the value plotted for a metric", () => {
    const trend = buildTrendWindow(logs, NOW);
    const dec22 = trend.points.find((point) => point.date === "2026-12-22");
    const dec21 = trend.points.find((point) => point.date === "2026-12-21");

    expect(dec22).toBeDefined();
    expect(dec21).toBeDefined();
    if (!dec22 || !dec21) return;

    expect(getTrendMetricValue(dec22, "efficiency")).toBe(83.3);
    expect(getTrendMetricValue(dec22, "totalSleep")).toBe(6.67);
    expect(getTrendMetricValue(dec22, "quality")).toBe(4);
    expect(getTrendMetricValue(dec21, "efficiency")).toBeNull();
    expect(getTrendMetricValue(dec21, "totalSleep")).toBeNull();
    expect(getTrendMetricValue(dec21, "quality")).toBeNull();
  });
});
