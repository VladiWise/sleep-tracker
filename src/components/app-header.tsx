import Link from "next/link";
import { Moon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Shared top bar: brand link back to the dashboard plus an optional action
 * (privacy badge on the dashboard, close button on the log form).
 */
export function AppHeader({ action }: { action?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <Link
        href="/"
        aria-label="Sleep Tracker — go to dashboard"
        className="-m-2 flex min-h-12 items-center gap-3 rounded-2xl p-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <span className="flex size-10 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_0_32px_-8px_var(--primary)]">
          <Moon className="size-5" strokeWidth={2.25} aria-hidden="true" />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold tracking-tight text-foreground">
            Sleep Tracker
          </span>
          <span className="block text-xs text-muted-foreground">
            CBT-I sleep diary
          </span>
        </span>
      </Link>
      {action}
    </header>
  );
}
