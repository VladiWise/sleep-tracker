"use client";

import { useSleepStore } from "@/store/use-sleep-store";
import { cn } from "@/lib/utils";

/**
 * Small live readout proving the local store has hydrated after mount.
 * Uses primitive selectors so Zustand never sees a new object reference.
 */
export function StoreStatus() {
  const hasHydrated = useSleepStore((state) => state.hasHydrated);
  const savedNights = useSleepStore(
    (state) => Object.keys(state.logs).length,
  );

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-sm"
    >
      <span className="inline-flex items-center gap-2.5 font-medium text-foreground">
        <span
          aria-hidden="true"
          className={cn(
            "size-2 rounded-full",
            hasHydrated
              ? "bg-primary ring-4 ring-primary/20"
              : "animate-pulse bg-muted-foreground",
          )}
        />
        {hasHydrated ? "Local store ready" : "Preparing local store…"}
      </span>
      {hasHydrated ? (
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {savedNights === 1 ? "1 night saved" : `${savedNights} nights saved`}
        </span>
      ) : null}
    </div>
  );
}
