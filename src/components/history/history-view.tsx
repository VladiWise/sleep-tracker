"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Download,
  FileDown,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { PrivacyBadge } from "@/components/privacy-badge";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { calculateSleepMetrics, formatDuration } from "@/lib/cbt-i";
import { buildSleepCsvDownload } from "@/lib/csv-export";
import {
  formatSleepDate,
  formatSleepDateLong,
  getSleepQualityLabel,
  meetsEfficiencyReference,
} from "@/lib/sleep-display";
import { cn } from "@/lib/utils";
import { useSleepStore } from "@/store/use-sleep-store";
import type { SleepLog, SleepMetrics } from "@/types/sleep";

interface HistoryEntry {
  log: SleepLog;
  /** Null while the night is still missing sleep times or wake minutes. */
  metrics: SleepMetrics | null;
}

function HistorySkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading sleep history">
      <AppHeader action={<PrivacyBadge />} />
      <div className="space-y-3 pt-6 pb-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="mb-4 h-32 w-full rounded-[min(var(--radius-4xl),24px)]" />
      <div className="space-y-3">
        <Skeleton className="h-48 w-full rounded-[min(var(--radius-4xl),24px)]" />
        <Skeleton className="h-48 w-full rounded-[min(var(--radius-4xl),24px)]" />
        <Skeleton className="h-48 w-full rounded-[min(var(--radius-4xl),24px)]" />
      </div>
    </div>
  );
}

function EmptyHistory() {
  return (
    <Card className="relative overflow-hidden bg-card ring-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 size-56 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      <CardContent className="relative flex flex-col items-center px-6 py-10 text-center">
        <div className="flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
          <ClipboardList className="size-6" aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em] text-foreground">
          No nights logged yet
        </h2>
        <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted-foreground">
          Once you log a night, it will appear here. You can edit past entries
          or export the full diary as a CSV for your therapist.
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
      </CardContent>
    </Card>
  );
}

function ExportCard({
  count,
  onExport,
}: {
  count: number;
  onExport: () => void;
}) {
  return (
    <Card className="mb-4 bg-card/85 ring-border">
      <CardContent className="flex flex-col gap-4 min-[440px]:flex-row min-[440px]:items-center min-[440px]:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-background/50 text-primary">
            <FileDown className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">
              Therapist export
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Download all {count} {count === 1 ? "night" : "nights"} as a clean
              CSV, oldest first, with your calculated CBT-I metrics.
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={onExport}
          className="h-12 w-full shrink-0 gap-2 px-5 font-semibold min-[440px]:w-auto"
        >
          <Download className="size-4" aria-hidden="true" />
          Export CSV
        </Button>
      </CardContent>
    </Card>
  );
}

function HistoryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1.5 text-lg leading-none font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function HistoryCard({
  entry,
  onDelete,
}: {
  entry: HistoryEntry;
  onDelete: () => void;
}) {
  const { log, metrics } = entry;
  const meets = metrics
    ? meetsEfficiencyReference(metrics.sleepEfficiency)
    : false;
  const dateLabel = formatSleepDate(log.date);
  const quality = log.sleepQuality;
  const qualityLabel = quality === null ? null : getSleepQualityLabel(quality);
  const wakeSummary =
    log.wakeUpCount === null
      ? null
      : log.wakeUpCount === 0
        ? "no night wake-ups"
        : log.wakeUpMinutes === null
          ? `${log.wakeUpCount} ${log.wakeUpCount === 1 ? "wake-up" : "wake-ups"}`
          : `${log.wakeUpCount} ${log.wakeUpCount === 1 ? "wake-up" : "wake-ups"}, ${formatDuration(log.wakeUpMinutes)} awake`;
  const detailParts = [
    metrics
      ? `Fell asleep in ${formatDuration(metrics.sleepLatencyMinutes)}`
      : null,
    wakeSummary,
  ].filter((part): part is string => part !== null);

  return (
    <Card size="sm" className="bg-card/85 ring-border">
      <CardContent>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-[-0.01em] text-foreground">
              {dateLabel}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {quality === null ? (
                "Quality not rated"
              ) : (
                <>
                  Quality{" "}
                  <span className="font-medium text-foreground">
                    {quality}/5
                  </span>{" "}
                  · {qualityLabel}
                </>
              )}
            </p>
          </div>
          {metrics ? (
            <div className="shrink-0 text-right">
              <p className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">
                Efficiency
              </p>
              <p
                className={cn(
                  "mt-0.5 text-lg leading-none font-semibold tracking-tight tabular-nums",
                  meets ? "text-primary" : "text-chart-1",
                )}
              >
                {metrics.sleepEfficiency.toFixed(1)}%
              </p>
            </div>
          ) : (
            <Badge
              variant="outline"
              className="h-7 shrink-0 gap-1.5 rounded-full border-border bg-background/40 px-2.5 text-[11px] font-medium text-muted-foreground"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-chart-1"
              />
              In progress
            </Badge>
          )}
        </div>

        {metrics ? (
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-border/70 bg-background/30 px-3.5 py-3">
            <HistoryStat
              label="Total sleep"
              value={formatDuration(metrics.totalSleepMinutes)}
            />
            <HistoryStat
              label="Time in bed"
              value={formatDuration(metrics.timeInBedMinutes)}
            />
          </dl>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-border bg-background/30 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
            Saved for now. Add your sleep times and wake-ups after you wake up
            to see efficiency and total sleep.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {detailParts.length > 0 ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {detailParts.join(" · ")}
            </p>
          ) : null}
          <div className="ml-auto flex items-center gap-1">
            <Link
              href={`/log?date=${log.date}`}
              aria-label={`Edit night of ${dateLabel}`}
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "text-muted-foreground hover:text-foreground",
              )}
            >
              <Pencil className="size-[18px]" aria-hidden="true" />
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onDelete}
              aria-label={`Delete night of ${dateLabel}`}
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="size-[18px]" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * History list (newest first) plus therapist CSV export and confirmed delete.
 * Everything runs locally; the export is generated from the persisted logs.
 */
export function HistoryView() {
  const logs = useSleepStore((state) => state.logs);
  const hasHydrated = useSleepStore((state) => state.hasHydrated);
  const removeLog = useSleepStore((state) => state.removeLog);
  const [pendingDelete, setPendingDelete] = useState<SleepLog | null>(null);

  const entries = useMemo<HistoryEntry[]>(
    () =>
      Object.values(logs)
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((log) => ({ log, metrics: calculateSleepMetrics(log) })),
    [logs],
  );

  if (!hasHydrated) {
    return <HistorySkeleton />;
  }

  function handleExport() {
    const { filename, content } = buildSleepCsvDownload(logs);
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = "noopener";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);

    toast.success("CSV exported", {
      description: `${entries.length} ${entries.length === 1 ? "night" : "nights"} · ${filename}`,
    });
  }

  function handleConfirmDelete() {
    if (!pendingDelete) return;

    const date = pendingDelete.date;
    removeLog(date);
    setPendingDelete(null);
    toast.success("Night deleted", {
      description: formatSleepDateLong(date),
    });
  }

  return (
    <>
      <AppHeader action={<PrivacyBadge />} />

      <section className="pt-6 pb-5">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">
          Sleep diary
        </p>
        <h1 className="mt-2.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
          History
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
          Every night you&rsquo;ve logged, newest first. Edit a night or export
          the full diary for your therapist.
        </p>
      </section>

      {entries.length === 0 ? (
        <EmptyHistory />
      ) : (
        <>
          <ExportCard count={entries.length} onExport={handleExport} />
          <ul aria-label="Logged nights" className="space-y-3">
            {entries.map((entry) => (
              <li key={entry.log.date}>
                <HistoryCard
                  entry={entry}
                  onDelete={() => setPendingDelete(entry.log)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogContent className="w-[calc(100vw-2rem)]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this night?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `${formatSleepDateLong(pendingDelete.date)} will be permanently removed from this device. This can’t be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row">
            <AlertDialogCancel className="h-12">Keep it</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="h-12 font-semibold"
              onClick={handleConfirmDelete}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Delete night
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
