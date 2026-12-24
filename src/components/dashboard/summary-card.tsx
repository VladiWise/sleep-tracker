import Link from "next/link";
import { MoonStar, Pencil } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { calculateSleepMetrics, formatDuration } from "@/lib/cbt-i";
import {
  EFFICIENCY_REFERENCE,
  formatSleepDate,
  getSleepQualityLabel,
  meetsEfficiencyReference,
} from "@/lib/sleep-display";
import { cn } from "@/lib/utils";
import type { SleepLog } from "@/types/sleep";

interface SummaryCardProps {
  log: SleepLog;
  isLastNight: boolean;
}

/** Circular sleep-efficiency gauge rendered with a conic gradient. */
function EfficiencyRing({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const meets = meetsEfficiencyReference(value);
  const ringColor = meets ? "var(--primary)" : "var(--chart-1)";
  const displayValue = Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1);

  return (
    <div
      role="img"
      aria-label={`Sleep efficiency ${value.toFixed(1)} percent`}
      className="relative flex size-28 shrink-0 items-center justify-center rounded-full sm:size-32"
      style={{
        background: `conic-gradient(${ringColor} ${clamped * 3.6}deg, color-mix(in oklch, var(--foreground) 12%, transparent) 0deg)`,
      }}
    >
      <div className="flex size-[5.5rem] flex-col items-center justify-center rounded-full bg-card sm:size-[6.5rem]">
        <span className="text-[1.6rem] leading-none font-semibold tracking-[-0.04em] text-foreground tabular-nums sm:text-3xl">
          {displayValue}
          <span className="ml-0.5 text-sm font-medium text-muted-foreground sm:text-base">
            %
          </span>
        </span>
        <span className="mt-1.5 text-[9px] font-semibold tracking-[0.16em] text-muted-foreground uppercase sm:text-[10px]">
          Efficiency
        </span>
      </div>
    </div>
  );
}

/** Five-segment sleep quality indicator; empty when not rated yet. */
function QualityMeter({ value }: { value: number | null }) {
  const filled =
    value === null ? 0 : Math.max(1, Math.min(5, Math.round(value)));
  const label =
    value === null
      ? "Sleep quality not rated yet"
      : `Sleep quality ${filled} out of 5 — ${getSleepQualityLabel(filled)}`;

  return (
    <div role="img" aria-label={label} className="flex gap-1.5">
      {Array.from({ length: 5 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={cn(
            "h-1.5 flex-1 rounded-full",
            index < filled ? "bg-primary" : "bg-foreground/10",
          )}
        />
      ))}
    </div>
  );
}

function Metric({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string | number;
  suffix?: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] leading-tight font-semibold tracking-[0.12em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1.5 text-lg leading-none font-semibold tracking-tight text-foreground tabular-nums sm:text-xl">
        {value}
        {suffix ? (
          <span className="ml-1 text-xs font-medium text-muted-foreground">
            {suffix}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

/**
 * Summary for a partial entry (typically saved before bed): no fake zeroes,
 * just the date and a clear prompt to finish it after waking.
 */
function InProgressSummary({ log, isLastNight }: SummaryCardProps) {
  return (
    <Card className="relative overflow-hidden bg-card ring-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 size-56 rounded-full bg-primary/10 blur-3xl"
      />

      <CardHeader className="relative">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">
              {isLastNight ? "Last night" : "Latest saved night"}
            </p>
            <CardTitle className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
              {formatSleepDate(log.date)}
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="h-7 shrink-0 gap-1.5 rounded-full border-border bg-background/40 px-2.5 text-[11px] font-medium text-muted-foreground"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-chart-1" />
            In progress
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="relative">
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-border bg-background/30 p-4">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card/70 text-chart-1">
            <MoonStar className="size-[18px]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Saved for now</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Add your sleep times and wake-ups after you wake up to see
              efficiency and total sleep.
            </p>
          </div>
        </div>
      </CardContent>

      <CardFooter className="relative border-t border-border">
        <Link
          href={`/log?date=${log.date}`}
          className={cn(
            buttonVariants({ variant: "default", size: "lg" }),
            "w-full gap-2",
          )}
        >
          <Pencil className="size-4" aria-hidden="true" />
          Finish this log
        </Link>
      </CardFooter>
    </Card>
  );
}

/**
 * Hero summary for the most recent night: sleep efficiency, total sleep time,
 * and quality up front, with the supporting CBT-I numbers underneath. Partial
 * entries show an in-progress card instead of unavailable metrics.
 */
export function SummaryCard({ log, isLastNight }: SummaryCardProps) {
  const metrics = calculateSleepMetrics(log);
  if (!metrics) {
    return <InProgressSummary log={log} isLastNight={isLastNight} />;
  }

  const meets = meetsEfficiencyReference(metrics.sleepEfficiency);
  const quality = log.sleepQuality;
  const qualityLabel = quality === null ? null : getSleepQualityLabel(quality);

  return (
    <Card className="relative overflow-hidden bg-card ring-border">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-20 size-56 rounded-full bg-primary/10 blur-3xl"
      />

      <CardHeader className="relative">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">
              {isLastNight ? "Last night" : "Latest logged night"}
            </p>
            <CardTitle className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
              {formatSleepDate(log.date)}
            </CardTitle>
          </div>
          <Badge
            variant="outline"
            className="h-7 shrink-0 gap-1.5 rounded-full border-border bg-background/40 px-2.5 text-[11px] font-medium text-muted-foreground"
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 rounded-full",
                meets ? "bg-primary" : "bg-chart-1",
              )}
            />
            {meets ? `${EFFICIENCY_REFERENCE}%+ reference` : "Below 85%"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="relative space-y-6">
        <div className="flex items-center gap-4 sm:gap-5">
          <EfficiencyRing value={metrics.sleepEfficiency} />

          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Total sleep
              </p>
              <p className="mt-1 text-[1.7rem] leading-none font-semibold tracking-[-0.03em] text-foreground tabular-nums sm:text-3xl">
                {formatDuration(metrics.totalSleepMinutes)}
              </p>
            </div>

            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <p className="text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                  Quality
                </p>
                <p className="text-xs font-medium text-foreground">
                  {quality === null
                    ? "Not rated yet"
                    : `${quality}/5 · ${qualityLabel}`}
                </p>
              </div>
              <QualityMeter value={quality} />
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-5 sm:grid-cols-4">
          <Metric
            label="Time in bed"
            value={formatDuration(metrics.timeInBedMinutes)}
          />
          <Metric
            label="Fell asleep in"
            value={formatDuration(metrics.sleepLatencyMinutes)}
          />
          <Metric
            label="Awake at night"
            value={
              log.wakeUpMinutes === null
                ? "—"
                : formatDuration(log.wakeUpMinutes)
            }
          />
          <Metric label="Night wake-ups" value={log.wakeUpCount ?? "—"} />
        </dl>
      </CardContent>

      <CardFooter className="relative border-t border-border">
        <Link
          href={`/log?date=${log.date}`}
          className={cn(
            buttonVariants({
              variant: isLastNight ? "default" : "outline",
              size: "lg",
            }),
            "w-full gap-2",
          )}
        >
          <Pencil className="size-4" aria-hidden="true" />
          {isLastNight ? "Edit last night's log" : "Edit this night"}
        </Link>
      </CardFooter>
    </Card>
  );
}
