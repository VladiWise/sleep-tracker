# Sleep Tracker — CBT-I Sleep Diary

A private, offline-first sleep diary built around CBT-I (Cognitive Behavioral
Therapy for Insomnia). Built with Next.js App Router, TypeScript, Tailwind CSS,
shadcn/ui (Base UI, preset `b45nEg1Q0`), Zustand, and Serwist. There is no
backend: all logs stay on the device.

> This is a personal tracking tool, not a medical device or a substitute for
> care from a clinician.

## Status

**Phases 1–3 complete** — project foundation, PWA shell, data layer, CBT-I
calculations, mobile app shell, dashboard summary, validated sleep log form,
and 14-day Recharts trends. History and CSV export arrive in Phase 4.

## What works now

- **Dashboard (`/`)** — last night's Sleep Efficiency, Total Sleep Time, and
  quality, with time in bed, sleep latency, WASO, and wake-up count. Empty
  state when no nights are logged yet.
- **Log form (`/log`)** — mobile-first entry for the night-of date, bed time,
  time you fell asleep, wake-up times, wake-ups, quality (1–5), and pre-bedtime
  factors (caffeine, nap, last meal, screens, stress 1–10). Shows Time in Bed,
  TST, and Sleep Efficiency live as you type.
- **14-day trends** — Recharts line chart on the dashboard with tabs for
  Sleep Efficiency (with the 85% reference line), Total Sleep Time, and Sleep
  Quality. Missing nights stay as gaps, only the last 14 nights ending
  yesterday are included, and each tab shows the logged-night average.
  Tooltips work with mouse, keyboard, and touch.
- **Edit a night** — open `/log?date=YYYY-MM-DD` or use the dashboard edit
  button. Changing the date field to a night that already has a log warns
  before replacing it and offers to load the saved entry instead.
- **Installable offline PWA** — dark, high-contrast UI with a floating bottom
  tab bar; `~offline` fallback for pages that aren't available offline.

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
  night starts. The log form defaults to yesterday's local date.
- Raw inputs are flat (`HH:mm` clock times, integer minutes, boolean/count
  flags, 1–5 quality, 1–10 stress) for clean CSV export later.
- Sleep onset is recorded as **`fellAsleepAt`** (a clock time), not as a
  latency in minutes. Sleep latency is derived from `wentToBed` → `fellAsleepAt`.
- Derived CBT-I metrics are never persisted:
  - Sleep Latency = `fellAsleepAt − wentToBed` (wrapping across midnight)
  - Time in Bed = `gotOutOfBedAt − wentToBed` (wrapping across midnight)
  - Total Sleep Time = Time in Bed − (Sleep Latency + `wakeUpMinutes`)
  - Sleep Efficiency = TST / Time in Bed × 100
- `totalSleepMinutes` is floored at zero defensively. The requested TST formula
  does not subtract the gap between final wake-up and getting out of bed.
- Logs are stored in `localStorage` under the key `sleep-tracker` via Zustand's
  `persist` middleware, with schema validation on save and rehydration.
- Persisted version 1 logs (which stored `sleepLatencyMinutes`) are migrated
  automatically on load: `fellAsleepAt = wentToBed + sleepLatencyMinutes`.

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
  components/
    app-shell.tsx                 # page frame, backgrounds, bottom nav
    app-header.tsx                # brand header + optional action
    bottom-nav.tsx                # floating Dashboard / Log sleep tabs
    dashboard/
      dashboard-view.tsx          # hydrated dashboard, empty state, skeleton
      summary-card.tsx            # last night's efficiency ring, TST, quality
      trend-card.tsx              # 14-night Recharts trends + accessible tabs
    log/
      form-input.tsx              # labelled input with units, hints, errors
      log-form.tsx                # validated form, live preview, edit flow
    pwa/pwa-provider.tsx          # production-only Serwist registration
    store-hydrator.tsx            # rehydrates the persisted store after mount
    ui/                           # shadcn/ui components (Base UI)
  lib/
    cbt-i.ts                      # time/date helpers + CBT-I calculations
    sleep-display.ts              # date, quality, and efficiency display helpers
    sleep-log.ts                  # Zod schema + normalization/sanitization + migration
    sleep-trends.ts               # 14-night trend window, gaps, and averages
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
- The `/`, `/log`, and `/~offline` routes are precached, so the dashboard and
  log form open offline even on a fresh install. Query-string deep links such
  as `/log?date=2026-12-22` resolve to the precached `/log` shell, and unknown
  pages fall back to `/~offline`.
- Static assets and runtime data are handled by Serwist's `defaultCache`.
- `next build` generates `/serwist/sw.js` from `src/app/sw.ts`.

## Roadmap

- **Phase 4:** history list, delete, CSV export for sharing with a therapist.
