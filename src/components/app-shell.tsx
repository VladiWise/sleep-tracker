import type { ReactNode } from "react";
import { BottomNav } from "@/components/bottom-nav";

/**
 * Mobile-first shell for app pages (dashboard, log form, and later history).
 * Content is centered in a single comfortable column with room for the
 * floating bottom navigation.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            "radial-gradient(110% 48% at 50% -6%, color-mix(in oklch, var(--primary) 12%, transparent) 0%, transparent 62%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-40 left-1/2 -z-10 h-72 w-[34rem] -translate-x-1/2 rounded-full bg-chart-1/[0.07] blur-3xl"
      />

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-32 sm:px-6">
        {children}
      </div>

      <BottomNav />
    </div>
  );
}
