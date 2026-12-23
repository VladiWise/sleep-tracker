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
    expect(persisted.version).toBe(2);
    expect(
      (persisted.state.logs as Record<string, { date: string }>)[input.date]
        .date,
    ).toBe(input.date);
  });

  it("migrates v1 logs from sleep latency minutes to fellAsleepAt", async () => {
    const current = makeSleepLogInput({ wentToBed: "23:50" });
    const { fellAsleepAt, ...withoutFellAsleepAt } = current;
    expect(fellAsleepAt).toBe("23:20"); // fixture value, intentionally replaced

    const v1Entry = {
      ...withoutFellAsleepAt,
      date: "2026-12-21",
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
    expect(migrated.wentToBed).toBe("23:50");
    expect(migrated).not.toHaveProperty("sleepLatencyMinutes");
    expect(migrated.createdAt).toBe(v1Entry.createdAt);
  });
});
