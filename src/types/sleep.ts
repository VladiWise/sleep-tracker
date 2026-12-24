/** Whether the night-of date was a working day or a day off. */
export type DayType = "workday" | "dayOff";

/**
 * Raw, user-entered sleep diary row.
 *
 * Everything is a flat scalar (or nullable scalar) so the store can be
 * serialized directly to CSV later. Derived values live in `SleepMetrics`.
 * Clock times are local wall-clock values in 24-hour `HH:mm` format, or null
 * when that field has not been filled in yet. Only `date` is required, so a
 * night can be saved before bed and completed later.
 */
export interface SleepLogInput {
  /**
   * Night-of sleep date (`YYYY-MM-DD`): the calendar date of the evening the
   * night starts. For example, the night of Monday the 22nd is `2026-12-22`,
   * even if you got into bed after midnight or woke up on the 23rd.
   */
  date: string;

  /** Work day or day off, for the same night-of date, if chosen. */
  dayType: DayType | null;

  /** Time you got into bed and tried to sleep. */
  wentToBed: string | null;

  /** Estimated time you fell asleep. Sleep latency is derived from this. */
  fellAsleepAt: string | null;

  /** Final wake-up time for the day. */
  wokeUpAt: string | null;

  /** Number of times you woke up after initially falling asleep. */
  wakeUpCount: number | null;

  /** Total minutes spent awake during those awakenings (WASO). */
  wakeUpMinutes: number | null;

  /** Time you got out of bed for the day. */
  gotOutOfBedAt: string | null;

  /** Self-rated sleep quality, integer 1 (very poor) to 5 (very good). */
  sleepQuality: number | null;

  // Pre-bedtime factors, all for the same night-of date.
  caffeine: boolean;
  /** Time of the last caffeinated drink; optional even when caffeine is true. */
  caffeineTime: string | null;
  napTaken: boolean;
  /** Nap duration in minutes; optional even when `napTaken` is true. */
  napMinutes: number | null;
  /** Time of the last meal; optional. */
  lastMealTime: string | null;
  /** Time screens were last used before bed; optional. */
  screensUntil: string | null;
  /** Self-rated stress level, integer 1 (low) to 10 (high). */
  stressLevel: number | null;
  /** Optional free-text note about the day/evening before bed, up to 1000 chars. */
  beforeBedNotes: string | null;
}

/** A persisted sleep log: the raw inputs plus local timestamps. */
export interface SleepLog extends SleepLogInput {
  /** ISO timestamp of when this night was first saved. */
  createdAt: string;
  /** ISO timestamp of the most recent save for this night. */
  updatedAt: string;
}

/** CBT-I calculations derived from the raw inputs (never persisted). */
export interface SleepMetrics {
  /** Time from getting into bed to getting out of bed, in minutes. */
  timeInBedMinutes: number;
  /** Minutes from getting into bed to falling asleep (`wentToBed` → `fellAsleepAt`). */
  sleepLatencyMinutes: number;
  /**
   * Minutes asleep: `(wokeUpAt − fellAsleepAt) − wakeUpMinutes`.
   * Time awake after the final wake-up (before getting out of bed) is excluded.
   */
  totalSleepMinutes: number;
  /** Total sleep time divided by time in bed, as a percentage (1 decimal). */
  sleepEfficiency: number;
}
