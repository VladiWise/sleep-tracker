import { describe, expect, it } from "vitest";
import {
  buildSleepCsvDownload,
  escapeCsvValue,
  SLEEP_CSV_HEADERS,
  sleepLogsToCsv,
} from "@/lib/csv-export";
import type { SleepLog, SleepLogInput } from "@/types/sleep";
import { makeSleepLogInput } from "./sleep-fixtures";

function makeStoredLog(overrides: Partial<SleepLogInput> = {}): SleepLog {
  return {
    ...makeSleepLogInput(overrides),
    createdAt: "2026-12-23T07:05:00.000Z",
    updatedAt: "2026-12-23T07:05:00.000Z",
  };
}

const dec22 = makeStoredLog({
  date: "2026-12-22",
  napTaken: true,
  napMinutes: 30,
});

// Bed 23:30 → asleep 23:50 (20m), wake 07:00 (TIB 450), no wake-ups:
// Sleep window 430m, TST 430, efficiency 95.6. Optional factors left blank.
const dec20 = makeStoredLog({
  date: "2026-12-20",
  dayType: "dayOff",
  wentToBed: "23:30",
  fellAsleepAt: "23:50",
  wokeUpAt: "07:00",
  gotOutOfBedAt: "07:00",
  wakeUpCount: 0,
  wakeUpMinutes: 0,
  sleepQuality: 5,
  caffeine: false,
  caffeineTime: null,
  napTaken: false,
  napMinutes: null,
  lastMealTime: null,
  screensUntil: null,
  stressLevel: 7,
});

const dec10 = makeStoredLog({
  date: "2026-12-10",
  wentToBed: "00:00",
  fellAsleepAt: "00:30",
  wokeUpAt: "06:00",
  gotOutOfBedAt: "06:30",
  wakeUpCount: 1,
  wakeUpMinutes: 30,
  sleepQuality: 2,
  caffeine: true,
  caffeineTime: null,
  napTaken: false,
  napMinutes: null,
  lastMealTime: "21:15",
  screensUntil: "23:30",
  stressLevel: 9,
});

describe("escapeCsvValue", () => {
  it("leaves plain values untouched", () => {
    expect(escapeCsvValue("2026-12-22")).toBe("2026-12-22");
    expect(escapeCsvValue(89.6)).toBe("89.6");
    expect(escapeCsvValue(null)).toBe("");
  });

  it("quotes commas, quotes, and line breaks per RFC 4180", () => {
    expect(escapeCsvValue("a,b")).toBe('"a,b"');
    expect(escapeCsvValue('He said "hi"')).toBe('"He said ""hi"""');
    expect(escapeCsvValue("line1\nline2")).toBe('"line1\nline2"');
    expect(escapeCsvValue("line1\r\nline2")).toBe('"line1\r\nline2"');
  });
});

describe("sleepLogsToCsv", () => {
  it("writes a header row even when no nights are logged", () => {
    const csv = sleepLogsToCsv({});

    expect(csv).toBe(`${SLEEP_CSV_HEADERS.join(",")}\r\n`);
    expect(csv.endsWith("\r\n")).toBe(true);
  });

  it("sorts nights oldest first and includes raw plus calculated values", () => {
    const logs = { [dec22.date]: dec22, [dec10.date]: dec10, [dec20.date]: dec20 };
    const lines = sleepLogsToCsv(logs).trimEnd().split("\r\n");

    expect(lines).toHaveLength(4);
    expect(lines[0]).toBe(SLEEP_CSV_HEADERS.join(","));

    // Order: Dec 10, Dec 20, Dec 22 regardless of insertion order.
    // Dec 10: asleep 00:30 → wake 06:00 = 330m window − 30m WASO = 300m TST.
    expect(lines[1]?.split(",")).toEqual([
      "2026-12-10",
      "Work day",
      "00:00",
      "00:30",
      "30",
      "06:00",
      "06:30",
      "390",
      "300",
      "76.9",
      "1",
      "30",
      "2",
      "Yes",
      "",
      "No",
      "",
      "21:15",
      "23:30",
      "9",
      "",
    ]);

    expect(lines[2]?.split(",")).toEqual([
      "2026-12-20",
      "Day off",
      "23:30",
      "23:50",
      "20",
      "07:00",
      "07:00",
      "450",
      "430",
      "95.6",
      "0",
      "0",
      "5",
      "No",
      "",
      "No",
      "",
      "",
      "",
      "7",
      "",
    ]);

    // Dec 22: asleep 23:20 → wake 06:30 = 430m window − 30m WASO = 400m TST.
    // The 06:30 → 07:00 gap before getting out of bed is not counted as sleep.
    expect(lines[3]?.split(",")).toEqual([
      "2026-12-22",
      "Work day",
      "23:00",
      "23:20",
      "20",
      "06:30",
      "07:00",
      "480",
      "400",
      "83.3",
      "2",
      "30",
      "4",
      "Yes",
      "14:00",
      "Yes",
      "30",
      "19:30",
      "22:30",
      "5",
      "",
    ]);
  });

  it("has one column per header for every row", () => {
    const logs = { [dec22.date]: dec22, [dec10.date]: dec10, [dec20.date]: dec20 };
    const lines = sleepLogsToCsv(logs).trimEnd().split("\r\n");

    for (const line of lines) {
      expect(line.split(",")).toHaveLength(SLEEP_CSV_HEADERS.length);
    }
  });

  it("does not export optional details that belong to disabled toggles", () => {
    const staleDetails = makeStoredLog({
      date: "2026-12-18",
      caffeine: false,
      caffeineTime: "14:00",
      napTaken: false,
      napMinutes: 45,
    });
    const lines = sleepLogsToCsv({ [staleDetails.date]: staleDetails })
      .trimEnd()
      .split("\r\n");
    const row = lines[1]?.split(",") ?? [];

    // Columns 14–17 are caffeine, caffeine time, nap taken, nap duration.
    expect(row.slice(13, 17)).toEqual(["No", "", "No", ""]);
  });

  it("exports blanks for values that are missing in a partial night", () => {
    const draft = makeStoredLog({
      date: "2026-12-19",
      dayType: null,
      wentToBed: null,
      fellAsleepAt: null,
      wokeUpAt: null,
      wakeUpCount: null,
      wakeUpMinutes: null,
      gotOutOfBedAt: null,
      sleepQuality: null,
      caffeine: true,
      caffeineTime: "14:00",
      napTaken: false,
      napMinutes: null,
      lastMealTime: null,
      screensUntil: null,
      stressLevel: 7,
      beforeBedNotes: "Calm evening",
    });
    const lines = sleepLogsToCsv({ [draft.date]: draft })
      .trimEnd()
      .split("\r\n");
    const row = lines[1]?.split(",") ?? [];

    expect(row).toHaveLength(SLEEP_CSV_HEADERS.length);
    // Date is kept; day type, sleep times, and calculated metrics stay blank.
    expect(row.slice(0, 12)).toEqual([
      "2026-12-19",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
    ]);
    // Quality blank, caffeine kept, nap blank, stress + notes kept.
    expect(row.slice(12)).toEqual([
      "",
      "Yes",
      "14:00",
      "No",
      "",
      "",
      "",
      "7",
      "Calm evening",
    ]);
  });

  it("leaves calculated fields blank when sleep timing is incomplete", () => {
    const partialTiming = makeStoredLog({
      date: "2026-12-20",
      dayType: "workday",
      wentToBed: "23:00",
      fellAsleepAt: "23:20",
      wokeUpAt: "06:30",
      gotOutOfBedAt: "07:00",
      wakeUpCount: 2,
      wakeUpMinutes: null,
      sleepQuality: 4,
    });
    const row =
      sleepLogsToCsv({ [partialTiming.date]: partialTiming })
        .trimEnd()
        .split("\r\n")[1]
        ?.split(",") ?? [];

    // Raw times export as entered; latency/TIB/TST/efficiency need complete data.
    expect(row.slice(2, 10)).toEqual([
      "23:00",
      "23:20",
      "",
      "06:30",
      "07:00",
      "",
      "",
      "",
    ]);
    expect(row[10]).toBe("2");
    expect(row[11]).toBe("");
    expect(row[12]).toBe("4");
  });

  it("exports before-bed notes in the final column with CSV escaping", () => {
    const noted = makeStoredLog({
      date: "2026-12-21",
      beforeBedNotes: 'Late meal, "big" argument; screens until late.',
    });
    const lines = sleepLogsToCsv({ [noted.date]: noted })
      .trimEnd()
      .split("\r\n");

    // The quoted note stays intact as the final CSV field.
    expect(
      lines[1]?.endsWith(',"Late meal, ""big"" argument; screens until late."'),
    ).toBe(true);
    expect(SLEEP_CSV_HEADERS[SLEEP_CSV_HEADERS.length - 1]).toBe(
      "Before-bed notes",
    );

    const multiline = makeStoredLog({
      date: "2026-12-20",
      beforeBedNotes: "Line one\nLine two",
    });
    const csv = sleepLogsToCsv({ [multiline.date]: multiline });
    expect(csv).toContain('"Line one\nLine two"\r\n');
  });
});

describe("buildSleepCsvDownload", () => {
  it("adds a UTF-8 BOM and a date-stamped filename", () => {
    const download = buildSleepCsvDownload(
      { [dec22.date]: dec22 },
      new Date(2026, 11, 23, 12),
    );

    expect(download.filename).toBe("sleep-diary-2026-12-23.csv");
    expect(download.content.startsWith("\uFEFF")).toBe(true);
    expect(download.content.slice(1)).toBe(
      sleepLogsToCsv({ [dec22.date]: dec22 }),
    );
  });
});
