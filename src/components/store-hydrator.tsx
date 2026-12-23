"use client";

import { useEffect } from "react";
import { useSleepStore } from "@/store/use-sleep-store";

/**
 * Rehydrates the local sleep store after mount, then flips `hasHydrated`.
 * Rendered once from the root layout.
 */
export function StoreHydrator() {
  useEffect(() => {
    let active = true;

    async function hydrate() {
      try {
        await useSleepStore.persist.rehydrate();
      } catch (error) {
        console.error("Could not read saved sleep logs.", error);
      } finally {
        if (active) {
          useSleepStore.getState().setHasHydrated(true);
        }
      }
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  return null;
}
