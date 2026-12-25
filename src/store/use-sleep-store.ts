"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  migrateV1SleepLogs,
  migrateV2SleepLogs,
  migrateV3SleepLogs,
  migrateV4SleepLogs,
  parseSleepLogInput,
  sanitizePersistedSleepLogs,
} from "@/lib/sleep-log";
import type { SleepLog, SleepLogInput } from "@/types/sleep";

export const SLEEP_STORE_NAME = "sleep-tracker";
/**
 * v2 replaced stored sleep latency minutes with a `fellAsleepAt` clock time.
 * v3 adds the work-day / day-off marker (`dayType`).
 * v4 adds optional before-bed notes (`beforeBedNotes`).
 * v5 rescales optional stress ratings from the old 1–10 scale to 1–5.
 */
export const SLEEP_STORE_VERSION = 5;

export interface SleepState {
  /** All saved nights, keyed by their night-of `date`. Never contains metrics. */
  logs: Record<string, SleepLog>;
  /** False during SSR and until the persisted store has been read on the client. */
  hasHydrated: boolean;
  setHasHydrated: (hasHydrated: boolean) => void;
  /**
   * Validate and upsert one night, keyed by `date`.
   * Preserves `createdAt` when updating an existing night.
   * Throws ZodError when the input is invalid.
   */
  saveLog: (input: SleepLogInput) => void;
  removeLog: (date: string) => void;
  clearLogs: () => void;
}

type PersistedSleepState = Pick<SleepState, "logs">;

/**
 * Local-only sleep log store persisted to localStorage.
 *
 * Hydration is manual (`skipHydration`) and triggered by `<StoreHydrator />`
 * after mount so server-rendered markup and the first client render match.
 * Selectors should return primitives or stable references; derive sorted
 * arrays and metrics inside components with `useMemo`.
 */
export const useSleepStore = create<SleepState>()(
  persist<SleepState, [], [], PersistedSleepState>(
    (set) => ({
      logs: {},
      hasHydrated: false,
      setHasHydrated: (hasHydrated) => set({ hasHydrated }),

      saveLog: (input) => {
        const parsed = parseSleepLogInput(input);

        set((state) => {
          const existing = state.logs[parsed.date];
          const now = new Date().toISOString();

          return {
            logs: {
              ...state.logs,
              [parsed.date]: {
                ...parsed,
                createdAt: existing?.createdAt ?? now,
                updatedAt: now,
              },
            },
          };
        });
      },

      removeLog: (date) =>
        set((state) => {
          if (!(date in state.logs)) return state;

          const logs = { ...state.logs };
          delete logs[date];
          return { logs };
        }),

      clearLogs: () => set({ logs: {} }),
    }),
    {
      name: SLEEP_STORE_NAME,
      version: SLEEP_STORE_VERSION,
      storage: createJSONStorage(() => window.localStorage),
      skipHydration: true,
      partialize: (state) => ({ logs: state.logs }),
      migrate: (persistedState, version) => {
        const persisted = persistedState as
          | Partial<PersistedSleepState>
          | undefined;

        let logs: unknown = persisted?.logs;

        if (version < 2) logs = migrateV1SleepLogs(logs);
        if (version < 3) logs = migrateV2SleepLogs(logs);
        if (version < 4) logs = migrateV3SleepLogs(logs);
        if (version < 5) logs = migrateV4SleepLogs(logs);

        return { logs } as PersistedSleepState;
      },
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<PersistedSleepState>
          | undefined;

        return {
          ...currentState,
          logs: sanitizePersistedSleepLogs(persisted?.logs),
        };
      },
    },
  ),
);
