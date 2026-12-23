"use client";

import { useMemo } from "react";
import Link from "next/link";
import { MoonStar, Plus, ShieldCheck } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { SummaryCard } from "@/components/dashboard/summary-card";
import { TrendCard } from "@/components/dashboard/trend-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getYesterdayDateString } from "@/lib/cbt-i";
import { cn } from "@/lib/utils";
import { useSleepStore } from "@/store/use-sleep-store";

function PrivacyBadge() {
  return (
    <Badge
      variant="outline"
      className="h-8 shrink-0 gap-1.5 rounded-full border-border bg-card/60 px-3 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase"
    >
      <ShieldCheck className="text-primary" aria-hidden="true" />
      On device
    </Badge>
  );
}

function DashboardHeading() {
  return (
    <section className="pt-8 pb-5">
      <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">
        Overview
      </p>
      <h1 className="mt-2.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
        Your sleep snapshot
      </h1>
      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        CBT-I metrics from the nights you log, kept privately on this device.
      </p>
    </section>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your sleep overview">
      <AppHeader action={<PrivacyBadge />} />
      <div className="space-y-3 pt-8 pb-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-[22rem] w-full rounded-[min(var(--radius-4xl),24px)]" />
      <Skeleton className="mt-4 h-[26rem] w-full rounded-[min(var(--radius-4xl),24px)]" />
    </div>
  );
}

function EmptyState() {
  return (
    <Card className="relative overflow-hidden bg-card ring-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 size-56 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      <CardContent className="relative flex flex-col items-center px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
          <MoonStar className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-foreground">
          No nights logged yet
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
          Start with last night. We&rsquo;ll turn your diary into sleep
          efficiency, total sleep time, and quality at a glance.
        </p>
        <Link
          href="/log"
          className={cn(
            buttonVariants({ size: "lg" }),
            "mt-6 w-full gap-2 text-[0.95rem] font-semibold",
          )}
        >
          <Plus className="size-4" aria-hidden="true" />
          Log last night
        </Link>
        <p className="mt-3 text-xs text-muted-foreground">
          About a minute. No account needed.
        </p>
      </CardContent>
    </Card>
  );
}

export function DashboardView() {
  const logs = useSleepStore((state) => state.logs);
  const hasHydrated = useSleepStore((state) => state.hasHydrated);

  const sortedLogs = useMemo(
    () =>
      Object.values(logs).sort((a, b) => b.date.localeCompare(a.date)),
    [logs],
  );

  if (!hasHydrated) {
    return <DashboardSkeleton />;
  }

  const yesterday = getYesterdayDateString();
  const latestLog = sortedLogs[0];
  const hasYesterday = Boolean(logs[yesterday]);

  return (
    <>
      <AppHeader action={<PrivacyBadge />} />
      <DashboardHeading />

      {latestLog ? (
        <>
          <SummaryCard
            log={latestLog}
            isLastNight={latestLog.date === yesterday}
          />
          {!hasYesterday ? (
            <Link
              href="/log"
              className={cn(
                buttonVariants({ size: "lg" }),
                "mt-4 w-full gap-2 text-[0.95rem] font-semibold",
              )}
            >
              <Plus className="size-4" aria-hidden="true" />
              Log last night
            </Link>
          ) : null}
          <TrendCard logs={logs} />
        </>
      ) : (
        <EmptyState />
      )}
    </>
  );
}
