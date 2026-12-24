import type { SleepLogInput } from "@/types/sleep";

/** A valid baseline log: bed 23:00, asleep 23:20, final wake 06:30, up 07:00. */
export function makeSleepLogInput(
  overrides: Partial<SleepLogInput> = {},
): SleepLogInput {
  return {
    date: "2026-12-22",
    dayType: "workday",
    wentToBed: "23:00",
    fellAsleepAt: "23:20",
    wokeUpAt: "06:30",
    wakeUpCount: 2,
    wakeUpMinutes: 30,
    gotOutOfBedAt: "07:00",
    sleepQuality: 4,
    caffeine: true,
    caffeineTime: "14:00",
    napTaken: false,
    napMinutes: null,
    lastMealTime: "19:30",
    screensUntil: "22:30",
    stressLevel: 5,
    beforeBedNotes: null,
    ...overrides,
  };
}
