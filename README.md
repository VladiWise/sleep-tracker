# Sleep Tracker — CBT-I Sleep Diary

A private, offline-first sleep diary built around CBT-I (Cognitive Behavioral
Therapy for Insomnia). Built with Next.js App Router, TypeScript, Tailwind CSS,
shadcn/ui (Base UI, preset `b45nEg1Q0`), Zustand, and Serwist. There is no
backend: all logs stay on the device.

> This is a personal tracking tool, not a medical device or a substitute for
> care from a clinician.

## Status

**Phase 1 complete** — project foundation, PWA shell, data layer, and CBT-I
calculations. Dashboard, log form, trends, history, and CSV export arrive in
later phases.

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
- Derived CBT-I metrics are never persisted:
  - Time in Bed = `gotOutOfBedAt − wentToBed` (wrapping across midnight)
  - Total Sleep Time = Time in Bed − (`sleepLatencyMinutes` + `wakeUpMinutes`)
  - Sleep Efficiency = TST / Time in Bed × 100
- `totalSleepMinutes` is floored at zero defensively. The requested TST formula
  does not subtract the gap between final wake-up and getting out of bed.
- Logs are stored in `localStorage` under the key `sleep-tracker` via Zustand's
  `persist` middleware, with schema validation on save and rehydration.

## Project layout

```text
src/
  app/
    layout.tsx                    # dark theme default, metadata, providers
    page.tsx                      # Phase 1 foundation screen (placeholder)
    globals.css                   # Tailwind v4 + preset theme + contrast overrides
    sw.ts                         # Serwist service worker
    serwist/[path]/route.ts       # builds /serwist/sw.js at build time
    ~offline/page.tsx             # static offline fallback
  components/
    pwa/pwa-provider.tsx          # production-only Serwist registration
    store-hydrator.tsx            # rehydrates the persisted store after mount
    store-status.tsx              # live local-store status readout
    ui/                           # shadcn/ui components (Base UI)
  lib/
    cbt-i.ts                      # time/date helpers + CBT-I calculations
    sleep-log.ts                  # Zod schema + normalization/sanitization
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
- The offline page is precached; static assets and visited pages are handled by
  Serwist's `defaultCache`. Uncached document navigations fall back to
  `/~offline`.
- `next build` generates `/serwist/sw.js` from `src/app/sw.ts`.

## Roadmap

- **Phase 2:** mobile layout + dark theme, validated sleep log form, dashboard
  summary cards.
- **Phase 3:** Recharts 14-day Sleep Efficiency and Sleep Quality trends.
- **Phase 4:** history list, edit/delete, CSV export for sharing with a
  therapist.
