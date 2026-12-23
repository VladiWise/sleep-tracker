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

// now is Dec 23, 2026, so the 14-night window is Dec 9 … Dec 22, 2026.
const NOW = new Date(2026, 11, 23, 12);

const logs: Record<string, SleepLog> = {
  // Efficiency 89.6, TST 430 (7.17h), quality 4
  "2026-12-22": makeStoredLog({ date: "2026-12-22" }),
  // Bed 23:30 → asleep 23:50 (20m), up 07:00 (TIB 450), no wake-ups:
  // TST 430, efficiency 95.6, quality 5
  "2026-12-20": makeStoredLog({
    date: "2026-12-20",
    wentToBed: "23:30",
    fellAsleepAt: "23:50",
    wokeUpAt: "07:00",
    gotOutOfBedAt: "07:00",
    wakeUpCount: 0,
    wakeUpMinutes: 0,
    sleepQuality: 5,
  }),
  // Bed 00:00 → asleep 00:30 (30m), up 06:30 (TIB 390), WASO 30:
  // TST 330, efficiency 84.6, quality 2
  "2026-12-10": makeStoredLog({
    date: "2026-12-10",
    wentToBed: "00:00",
    fellAsleepAt: "00:30",
    wokeUpAt: "06:00",
    gotOutOfBedAt: "06:30",
    wakeUpCount: 1,
    wakeUpMinutes: 30,
    sleepQuality: 2,
  }),
  // Just outside the window (Dec 8) — must be excluded.
  "2026-12-08": makeStoredLog({ date: "2026-12-08" }),
};

describe("buildTrendWindow", () => {
  it("builds 14 consecutive nights ending yesterday", () => {
    const trend = buildTrendWindow(logs, NOW);

    expect(trend.points).toHaveLength(14);
    expect(trend.points[0]?.date).toBe("2026-12-09");
    expect(trend.points[0]?.label).toBe("Dec 9");
    expect(trend.points[13]?.date).toBe("2026-12-22");
    expect(trend.points[13]?.label).toBe("Dec 22");
    expect(trend.points.map((point) => point.date)).not.toContain("2026-12-08");
  });

  it("includes values for logged nights and null gaps for missing nights", () => {
    const trend = buildTrendWindow(logs, NOW);
    const dec22 = trend.points.find((point) => point.date === "2026-12-22");
    const dec21 = trend.points.find((point) => point.date === "2026-12-21");
    const dec10 = trend.points.find((point) => point.date === "2026-12-10");

    expect(dec22).toEqual({
      date: "2026-12-22",
      label: "Dec 22",
      efficiency: 89.6,
      totalSleepMinutes: 430,
      totalSleepHours: 7.17,
      quality: 4,
    });
    expect(dec21).toEqual({
      date: "2026-12-21",
      label: "Dec 21",
      efficiency: null,
      totalSleepMinutes: null,
      totalSleepHours: null,
      quality: null,
    });
    expect(dec10).toMatchObject({
      efficiency: 84.6,
      totalSleepMinutes: 330,
      totalSleepHours: 5.5,
      quality: 2,
    });
  });

  it("counts logged nights and averages only those nights", () => {
    const trend = buildTrendWindow(logs, NOW);

    expect(trend.loggedNights).toBe(3);
    expect(trend.averages).toEqual({
      // (89.6 + 95.6 + 84.6) / 3 = 89.9333… → 89.9
      efficiency: 89.9,
      // (430 + 430 + 330) / 3 = 396.66… → 397
      totalSleepMinutes: 397,
      // (4 + 5 + 2) / 3 = 3.66… → 3.7
      quality: 3.7,
    });
  });

  it("returns all gaps and null averages when nothing is logged in the window", () => {
    const trend = buildTrendWindow({}, NOW);

    expect(trend.points).toHaveLength(14);
    expect(trend.loggedNights).toBe(0);
    expect(trend.averages).toEqual({
      efficiency: null,
      totalSleepMinutes: null,
      quality: null,
    });
    expect(trend.points.every((point) => point.efficiency === null)).toBe(true);
  });

  it("supports custom window sizes", () => {
    const trend = buildTrendWindow(logs, NOW, 7);

    expect(trend.points).toHaveLength(7);
    expect(trend.points[0]?.date).toBe("2026-12-16");
    expect(trend.points[6]?.date).toBe("2026-12-22");
    expect(trend.loggedNights).toBe(2);
  });

  it("maps each point to the value plotted for a metric", () => {
    const trend = buildTrendWindow(logs, NOW);
    const dec22 = trend.points.find((point) => point.date === "2026-12-22");
    const dec21 = trend.points.find((point) => point.date === "2026-12-21");

    expect(dec22).toBeDefined();
    expect(dec21).toBeDefined();
    if (!dec22 || !dec21) return;

    expect(getTrendMetricValue(dec22, "efficiency")).toBe(89.6);
    expect(getTrendMetricValue(dec22, "totalSleep")).toBe(7.17);
    expect(getTrendMetricValue(dec22, "quality")).toBe(4);
    expect(getTrendMetricValue(dec21, "efficiency")).toBeNull();
    expect(getTrendMetricValue(dec21, "totalSleep")).toBeNull();
    expect(getTrendMetricValue(dec21, "quality")).toBeNull();
  });
});
