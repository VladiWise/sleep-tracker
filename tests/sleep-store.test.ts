import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { makeSleepLogInput } from "./sleep-fixtures";

type SleepStoreHook = (typeof import("@/store/use-sleep-store"))["useSleepStore"];

const storage = new Map<string, string>();

const localStorageMock = {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => {
    storage.set(key, value);
  },
  removeItem: (key: string) => {
    storage.delete(key);
  },
};

let useSleepStore: SleepStoreHook;
let storeName: string;

beforeAll(async () => {
  vi.stubGlobal("window", { localStorage: localStorageMock });
  const storeModule = await import("@/store/use-sleep-store");
  useSleepStore = storeModule.useSleepStore;
  storeName = storeModule.SLEEP_STORE_NAME;
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(() => {
  useSleepStore.setState({ logs: {}, hasHydrated: false });
  storage.clear();
});

describe("useSleepStore", () => {
  it("saves a normalized log keyed by its sleep date", () => {
    useSleepStore.getState().saveLog(
      makeSleepLogInput({
        caffeine: false,
        caffeineTime: "14:00",
        napTaken: false,
        napMinutes: 30,
      }),
    );

    const saved = useSleepStore.getState().logs["2026-12-22"];

    expect(saved).toBeDefined();
    expect(saved.sleepQuality).toBe(4);
    expect(saved.caffeineTime).toBeNull();
    expect(saved.napMinutes).toBeNull();
    expect(Number.isNaN(Date.parse(saved.createdAt))).toBe(false);
    expect(Number.isNaN(Date.parse(saved.updatedAt))).toBe(false);
  });

  it("saves a before-bed draft with blank fields left null", () => {
    useSleepStore.getState().saveLog(
      makeSleepLogInput({
        date: "2026-12-24",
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
        beforeBedNotes: "Calm evening, early dinner.",
      }),
    );

    const saved = useSleepStore.getState().logs["2026-12-24"];

    expect(saved).toBeDefined();
    expect(saved.date).toBe("2026-12-24");
    expect(saved.wentToBed).toBeNull();
    expect(saved.dayType).toBeNull();
    expect(saved.sleepQuality).toBeNull();
    expect(saved.stressLevel).toBe(4);
    expect(saved.beforeBedNotes).toBe("Calm evening, early dinner.");
  });

  it("updates an existing night in place and preserves createdAt", () => {
    const input = makeSleepLogInput();
    useSleepStore.getState().saveLog(input);
    const first = useSleepStore.getState().logs[input.date];

    useSleepStore.getState().saveLog({ ...input, sleepQuality: 5 });
    const updated = useSleepStore.getState().logs[input.date];

    expect(Object.keys(useSleepStore.getState().logs)).toHaveLength(1);
    expect(updated.sleepQuality).toBe(5);
    expect(updated.createdAt).toBe(first.createdAt);
    expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(
      Date.parse(first.updatedAt),
    );
  });

  it("rejects invalid logs without changing state", () => {
    expect(() =>
      useSleepStore.getState().saveLog(makeSleepLogInput({ sleepQuality: 9 })),
    ).toThrow();
    expect(useSleepStore.getState().logs).toEqual({});
  });

  it("removes a night and safely ignores unknown dates", () => {
    const input = makeSleepLogInput();
    useSleepStore.getState().saveLog(input);
    useSleepStore.getState().removeLog("1999-01-01");
    expect(Object.keys(useSleepStore.getState().logs)).toHaveLength(1);

    useSleepStore.getState().removeLog(input.date);
    expect(useSleepStore.getState().logs).toEqual({});
  });

  it("clears all nights", () => {
    useSleepStore.getState().saveLog(makeSleepLogInput());
    useSleepStore
      .getState()
      .saveLog(makeSleepLogInput({ date: "2026-12-21" }));
    expect(Object.keys(useSleepStore.getState().logs)).toHaveLength(2);

    useSleepStore.getState().clearLogs();
    expect(useSleepStore.getState().logs).toEqual({});
  });

  it("persists only the logs to localStorage", () => {
    const input = makeSleepLogInput();
    useSleepStore.getState().saveLog(input);

    const raw = storage.get(storeName);
    expect(raw).toBeDefined();

    const persisted = JSON.parse(raw as string) as {
      state: Record<string, unknown>;
      version: number;
    };
    expect(Object.keys(persisted.state)).toEqual(["logs"]);
    expect(persisted.version).toBe(5);
    expect(
      (persisted.state.logs as Record<string, { date: string }>)[input.date]
        .date,
    ).toBe(input.date);
  });

  it("migrates v1 logs through both v2 (onset time) and v3 (day type)", async () => {
    const current = makeSleepLogInput({ wentToBed: "23:50" });
    const { fellAsleepAt, dayType, ...withoutV2Fields } = current;
    expect(fellAsleepAt).toBe("23:20"); // fixture value, intentionally replaced
    expect(dayType).toBe("workday");

    const v1Entry = {
      ...withoutV2Fields,
      date: "2026-12-21", // Monday
      sleepLatencyMinutes: 25,
      createdAt: "2026-12-22T07:05:00.000Z",
      updatedAt: "2026-12-22T07:05:00.000Z",
    };

    storage.set(
      storeName,
      JSON.stringify({
        state: { logs: { [v1Entry.date]: v1Entry } },
        version: 1,
      }),
    );

    await useSleepStore.persist.rehydrate();
    const migrated = useSleepStore.getState().logs["2026-12-21"];

    expect(migrated).toBeDefined();
    expect(migrated.fellAsleepAt).toBe("00:15");
    expect(migrated.dayType).toBe("workday");
    expect(migrated.beforeBedNotes).toBeNull();
    expect(migrated.wentToBed).toBe("23:50");
    expect(migrated).not.toHaveProperty("sleepLatencyMinutes");
    expect(migrated.createdAt).toBe(v1Entry.createdAt);
  });

  it("migrates v2 logs by inferring day type from the night-of weekday", async () => {
    const base = makeSleepLogInput({ date: "2026-12-20" });
    const { dayType, ...withoutDayType } = base;
    expect(dayType).toBe("workday"); // fixture default, removed for the v2 shape

    const v2Sunday = {
      ...withoutDayType,
      date: "2026-12-20", // Sunday
      createdAt: "2026-12-21T07:05:00.000Z",
      updatedAt: "2026-12-21T07:05:00.000Z",
    };

    storage.set(
      storeName,
      JSON.stringify({
        state: { logs: { [v2Sunday.date]: v2Sunday } },
        version: 2,
      }),
    );

    await useSleepStore.persist.rehydrate();
    const migrated = useSleepStore.getState().logs["2026-12-20"];

    expect(migrated).toBeDefined();
    expect(migrated.dayType).toBe("dayOff");
    expect(migrated.fellAsleepAt).toBe("23:20");
    expect(migrated.beforeBedNotes).toBeNull();
    expect(migrated.createdAt).toBe(v2Sunday.createdAt);
  });

  it("migrates v4 stress ratings from 1–10 to 1–5", async () => {
    const high = makeSleepLogInput({ stressLevel: 9 });
    const low = makeSleepLogInput({
      date: "2026-12-21",
      stressLevel: 4,
    });
    const v4High = {
      ...high,
      createdAt: "2026-12-23T07:05:00.000Z",
      updatedAt: "2026-12-23T07:05:00.000Z",
    };
    const v4Low = {
      ...low,
      createdAt: "2026-12-22T07:05:00.000Z",
      updatedAt: "2026-12-22T07:05:00.000Z",
    };

    storage.set(
      storeName,
      JSON.stringify({
        state: {
          logs: {
            [v4High.date]: v4High,
            [v4Low.date]: v4Low,
          },
        },
        version: 4,
      }),
    );

    await useSleepStore.persist.rehydrate();
    const logs = useSleepStore.getState().logs;

    expect(logs["2026-12-22"]?.stressLevel).toBe(5);
    expect(logs["2026-12-21"]?.stressLevel).toBe(4);
  });

  it("migrates v3 logs by adding an empty before-bed note", async () => {
    const current = makeSleepLogInput({ beforeBedNotes: null });
    const { beforeBedNotes, ...withoutNotes } = current;
    expect(beforeBedNotes).toBeNull();

    const v3Entry = {
      ...withoutNotes,
      createdAt: "2026-12-24T07:05:00.000Z",
      updatedAt: "2026-12-24T07:05:00.000Z",
    };

    storage.set(
      storeName,
      JSON.stringify({
        state: { logs: { [v3Entry.date]: v3Entry } },
        version: 3,
      }),
    );

    await useSleepStore.persist.rehydrate();
    const migrated = useSleepStore.getState().logs["2026-12-22"];

    expect(migrated).toBeDefined();
    expect(migrated.beforeBedNotes).toBeNull();
    expect(migrated.dayType).toBe("workday");
    expect(migrated.fellAsleepAt).toBe("23:20");
  });
});
