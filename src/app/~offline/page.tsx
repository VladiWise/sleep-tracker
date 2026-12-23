import type { Metadata } from "next";
import Link from "next/link";
import { Moon, WifiOff } from "lucide-react";

export const metadata: Metadata = {
  title: "Offline",
  description: "This page is not available offline yet.",
};

/**
 * Static fallback shown by the service worker when a document navigation
 * fails and the page has not been cached on this device yet.
 */
export default function OfflinePage() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center overflow-hidden px-5 py-10 text-center">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(90% 55% at 50% 0%, color-mix(in oklch, var(--primary) 13%, transparent) 0%, transparent 68%)",
        }}
      />

      <div className="mb-8 flex size-16 items-center justify-center rounded-3xl border border-primary/25 bg-primary/10 text-primary">
        <WifiOff className="size-7" aria-hidden="true" />
      </div>

      <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
        No connection
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-foreground">
        You&rsquo;re offline.
      </h1>
      <p className="mt-3 max-w-sm text-[0.95rem] leading-relaxed text-muted-foreground">
        This page isn&rsquo;t saved on your device yet. Your sleep logs are
        still here — reopen the app to keep going.
      </p>

      <Link
        href="/"
        prefetch={false}
        className="mt-7 inline-flex h-12 min-w-44 items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <Moon className="size-4" aria-hidden="true" />
        Reopen the app
      </Link>

      <p className="mt-8 text-xs text-muted-foreground">
        Sleep Tracker · CBT-I sleep diary
      </p>
    </main>
  );
}
