import { describe, expect, it } from "vitest";
import {
  DAY_TYPE_META,
  EFFICIENCY_REFERENCE,
  formatMonthDay,
  formatSleepDate,
  formatSleepDateLong,
  getDayTypeLabel,
  getSleepQualityLabel,
  meetsEfficiencyReference,
} from "@/lib/sleep-display";

describe("sleep quality labels", () => {
  it("maps 1–5 to friendly labels and handles unknown values", () => {
    expect(getSleepQualityLabel(1)).toBe("Very poor");
    expect(getSleepQualityLabel(3)).toBe("Fair");
    expect(getSleepQualityLabel(5)).toBe("Very good");
    expect(getSleepQualityLabel(0)).toBe("Not rated");
    expect(getSleepQualityLabel(Number.NaN)).toBe("Not rated");
  });
});

describe("day type display", () => {
  it("maps work day and day off to labels and chart colors", () => {
    expect(getDayTypeLabel("workday")).toBe("Work day");
    expect(getDayTypeLabel("dayOff")).toBe("Day off");
    expect(DAY_TYPE_META.workday.color).toBe("var(--chart-5)");
    expect(DAY_TYPE_META.dayOff.color).toBe("var(--primary)");
  });
});

describe("efficiency reference", () => {
  it("treats 85% and above as meeting the reference", () => {
    expect(EFFICIENCY_REFERENCE).toBe(85);
    expect(meetsEfficiencyReference(85)).toBe(true);
    expect(meetsEfficiencyReference(89.6)).toBe(true);
    expect(meetsEfficiencyReference(84.9)).toBe(false);
  });
});

describe("sleep date formatting", () => {
  const now = new Date(2026, 11, 23, 12);

  it("formats compact and long labels for the current year", () => {
    expect(formatSleepDate("2026-12-22", now)).toBe("Tue, Dec 22");
    expect(formatSleepDateLong("2026-12-22", now)).toBe(
      "Tuesday, December 22",
    );
  });

  it("includes the year when the sleep date is from another year", () => {
    expect(formatSleepDate("2025-12-31", now)).toBe("Wed, Dec 31, 2025");
    expect(formatSleepDateLong("2025-12-31", now)).toBe(
      "Wednesday, December 31, 2025",
    );
  });

  it("formats short month/day axis labels", () => {
    expect(formatMonthDay("2026-12-22")).toBe("Dec 22");
    expect(formatMonthDay("2026-01-02")).toBe("Jan 2");
    expect(formatMonthDay("not-a-date")).toBe("not-a-date");
  });

  it("returns unparseable input unchanged", () => {
    expect(formatSleepDate("not-a-date", now)).toBe("not-a-date");
  });
});
