# Sleep Tracker — CBT-I Sleep Diary

A private, offline-first sleep diary built around CBT-I (Cognitive Behavioral
Therapy for Insomnia). Built with Next.js App Router, TypeScript, Tailwind CSS,
shadcn/ui (Base UI, preset `b45nEg1Q0`), Zustand, and Serwist. There is no
backend: all logs stay on the device.

> This is a personal tracking tool, not a medical device or a substitute for
> care from a clinician.

## Status

**Phases 1–4 complete** — project foundation, PWA shell, data layer, CBT-I
calculations, mobile app shell, dashboard summary, sleep log form with optional
fields and before-bed drafts, 4-week Recharts trends with a day-type marker
strip, history with edit/delete, and therapist CSV export.

## What works now

- **Dashboard (`/`)** — last night's Sleep Efficiency, Total Sleep Time, and
  quality, with time in bed, sleep latency, WASO, and wake-up count. A night
  saved before bed shows an **In progress** card with a **Finish this log**
  button instead of unavailable metrics. Empty state when no nights are logged
  yet.
- **Log form (`/log`)** — mobile-first entry. **Night of** is chosen at the top,
  followed by Live calculation → Before bedtime → Your night → How did it
  feel? Only the date is required, so you can add pre-bedtime factors and save,
  then finish sleep times and ratings after waking. Tracks optional work-day /
  day-off marker, bed time, time you fell asleep, final wake-up, getting out of
  bed, wake-ups, quality (1–5 buttons), pre-bedtime factors (caffeine, nap,
  last meal, screens, stress 1–5 buttons), and optional **before-bed notes**
  about the day or evening (up to 1,000 characters). Shows Time in Bed, TST,
  and Sleep Efficiency live once the sleep window is complete.
- **Dates in the form** — `Night of` accepts today or earlier (defaults to
  yesterday). Changing the date switches to that night: a date without a saved
  log resets the whole form to empty; a date with a saved log loads it
  immediately for editing. Pick today to save before bed.
- **4-week trends** — Recharts line chart on the dashboard with tabs for
  Sleep Efficiency (with the 85% reference line), Total Sleep Time, and Sleep
  Quality. Missing nights and unfilled values stay as gaps, the last 28 nights
  ending yesterday are included, and each average uses only nights where that
  metric has a value. Chart points keep the metric color; a slim strip below
  the x-axis marks each logged night as **lime (`--primary`) for a day off** or
  **magenta (`--chart-5`) for a work day**, with blank slots for unlogged
  nights or nights without a day type. Legend and tooltip explain the day
  type. Tooltips work with mouse, keyboard, and touch.
- **History (`/history`)** — every saved night, newest first, with efficiency,
  total sleep, time in bed, latency, quality, and wake-up summary when
  available. Partial entries show **In progress** and missing extras show as
  absent instead of zero. Each entry has edit and delete actions; deleting asks
  for confirmation and removes the night from local storage.
- **CSV export** — “Export CSV” on the History screen downloads every night,
  oldest first, as `sleep-diary-YYYY-MM-DD.csv`. The file is UTF-8 with a BOM
  and CRLF line endings for spreadsheets, with raw inputs, Yes/No factors, and
  calculated CBT-I columns; unavailable values stay blank.
  - Sleep date (night of), Day type, Went to bed, Fell asleep at, Sleep latency
    (min), Final wake-up, Got out of bed
  - Time in bed (min), Total sleep time (min), Sleep efficiency (%)
  - Wake-ups (count), Wake after sleep onset (min), Sleep quality (1-5)
  - Caffeine, Last caffeine (time), Nap taken, Nap duration (min), Last meal
    (time), Screens until (time), Stress level (1-5), Before-bed notes
- **Edit a night** — open `/log?date=YYYY-MM-DD` or use a dashboard/history edit
  button. Changing the date field to a night that already has a log loads it
  for editing; an unsaved date clears the form for a fresh entry; `/log` defaults
  to yesterday.
- **Installable offline PWA** — dark, high-contrast UI with a floating bottom
  tab bar; `~offline` fallback for pages that aren't available offline. History
  and CSV export keep working offline.

## Commands

```bash
npm run dev        # start the development server (no service worker)
npm run build      # production build, including the Serwist service worker
npm run start      # serve the production build
npm run lint       # ESLint
npm run test       # Vitest unit tests (run once)
npm run test:watch # Vitest in watch mode
npm run icons      # regenerate PWA icons from scripts/generate-icons.mjs
```

The service worker is registered only in production builds. To verify offline
behaviour, run `npm run build && npm run start`, open the app, then go offline
in the browser's DevTools Network panel and reload. On a phone, installation
requires the app to be served over HTTPS (or localhost).

## Data model

- One `SleepLog` per night, keyed by its **night-of date**: the evening the
  night starts. The log form defaults to yesterday's local date and accepts up
  to today for pre-bed entries.
- Only `date` is required. Raw inputs are flat and nullable (`HH:mm` clock
  times, integer minutes, booleans, optional `dayType`, 1–5 quality, 1–5
  stress, `beforeBedNotes` text) so partial before-bed drafts can be saved and
  finished later without fake zeroes.
- `dayType` is `workday`, `dayOff`, or `null` for the night-of date. Older logs
  without it get a weekday-based value during migration.
- Sleep onset is recorded as **`fellAsleepAt`** (a clock time), not as a
  latency in minutes. Sleep latency is derived from `wentToBed` → `fellAsleepAt`.
- Derived CBT-I metrics are never persisted and are `null` until all four sleep
  times and `wakeUpMinutes` are present:
  - Sleep Latency = `fellAsleepAt − wentToBed` (wrapping across midnight)
  - Time in Bed = `gotOutOfBedAt − wentToBed` (wrapping across midnight)
  - Sleep Window = `wokeUpAt − fellAsleepAt` (ends at final wake-up)
  - Total Sleep Time = Sleep Window − `wakeUpMinutes`
  - Sleep Efficiency = TST / Time in Bed × 100
- The gap between final wake-up and getting out of bed is **not** counted as
  sleep. `totalSleepMinutes` is floored at zero defensively.
- Logs are stored in `localStorage` under the key `sleep-tracker` via Zustand's
  `persist` middleware, with schema validation on save and rehydration.
- Persisted store version 5 migrations run automatically on load:
  - v1 → v2: `fellAsleepAt = wentToBed + sleepLatencyMinutes`
  - v2 → v3: infer `dayType` from the night-of weekday (Mon–Fri work day,
    Sat–Sun day off); edit any migrated night to correct it.
  - v3 → v4: add empty `beforeBedNotes` (`null`) to existing logs.
  - v4 → v5: rescale stress ratings from 1–10 to 1–5 (old 1–5 stay exact;
    6→3, 7→4, 8→4, 9→5, 10→5).
- App UI text is non-selectable; form fields (including the notes textarea)
  remain selectable/editable.

## Project layout

```text
src/
  app/
    layout.tsx                    # dark theme default, metadata, providers, toaster
    globals.css                   # Tailwind v4 + preset theme + contrast overrides
    sw.ts                         # Serwist service worker + route-aware offline fallbacks
    serwist/[path]/route.ts       # builds /serwist/sw.js and precaches app shells
    ~offline/page.tsx             # static offline fallback
    (app)/
      layout.tsx                  # mobile app shell with bottom navigation
      page.tsx                    # dashboard
      log/page.tsx                # sleep log form
      history/page.tsx            # history + CSV export + delete
  components/
    app-shell.tsx                 # page frame, backgrounds, bottom nav
    app-header.tsx                # brand header + optional action
    bottom-nav.tsx                # floating Dashboard / Log sleep / History tabs
    privacy-badge.tsx             # shared “On device” header badge
    dashboard/
      dashboard-view.tsx          # hydrated dashboard, empty state, skeleton
      summary-card.tsx            # last night's efficiency ring, TST, quality
      trend-card.tsx              # 28-night Recharts trends, day-type strip, tabs
    history/
      history-view.tsx            # sorted history list, export, delete dialog
    log/
      form-input.tsx              # labelled input with units, hints, errors
      log-form.tsx                # validated form, live preview, edit flow
    pwa/pwa-provider.tsx          # production-only Serwist registration
    store-hydrator.tsx            # rehydrates the persisted store after mount
    ui/                           # shadcn/ui components (Base UI)
  lib/
    cbt-i.ts                      # time/date helpers + CBT-I calculations
    csv-export.ts                 # CSV escaping, row mapping, download bundle
    sleep-display.ts              # date, quality, and efficiency display helpers
    sleep-log.ts                  # Zod schema + normalization/sanitization + migration
    sleep-trends.ts               # 28-night trend window, gaps, and averages
    utils.ts                      # shadcn cn re-export
  store/
    use-sleep-store.ts            # Zustand store + persist middleware
  types/
    sleep.ts                      # SleepLog, SleepLogInput, SleepMetrics
tests/                            # Vitest unit tests
scripts/generate-icons.mjs        # deterministic PWA icon generation
public/
  manifest.json                   # static web app manifest
  icons/                          # generated PNG/SVG icons
```

## PWA notes

- `@serwist/turbopack` is Serwist's Turbopack integration for Next.js. Version
  9.6 currently requires Next.js's previous caching model, so `cacheComponents`
  is disabled in `next.config.ts`.
- The `/`, `/log`, `/history`, and `/~offline` routes are precached, so the
  dashboard, log form, and history open offline even on a fresh install.
  Query-string deep links such as `/log?date=2026-12-22` resolve to the
  precached `/log` shell, and unknown pages fall back to `/~offline`.
- Static assets and runtime data are handled by Serwist's `defaultCache`.
- `next build` generates `/serwist/sw.js` from `src/app/sw.ts`.

## Data ownership & storage capacity

Everything is stored locally on the device running the app. Clearing browser
storage or uninstalling the PWA removes the diary; export a CSV regularly if you
want a separate backup to share with your therapist.

Logs live in one JSON blob in `localStorage` under `sleep-tracker`. A typical
night is roughly 400 characters before optional notes (up to 1,000 characters
each), so even a conservative 5 MB browser quota holds several thousand nights
(roughly 15+ years of daily logs); browser quotas and encoding vary. PWA asset
caches use Cache Storage separately.

## Possible next steps

- Import/restore from a CSV backup.
- Reminders or home-screen shortcuts for the nightly log.
- Optional passcode/biometric lock for the app.
