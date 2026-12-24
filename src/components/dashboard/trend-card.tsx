"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
} from "recharts";
import { CalendarDays, TrendingUp } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatDuration } from "@/lib/cbt-i";
import {
  DAY_TYPE_META,
  EFFICIENCY_REFERENCE,
  formatSleepDate,
  getSleepQualityLabel,
} from "@/lib/sleep-display";
import {
  buildTrendWindow,
  getTrendMetricValue,
  TREND_METRICS,
  type TrendMetric,
  type TrendPoint,
  type TrendWindow,
} from "@/lib/sleep-trends";
import { cn } from "@/lib/utils";
import type { SleepLog } from "@/types/sleep";

interface MetricMeta {
  label: string;
  tabLabel: string;
  description: string;
  tooltipLabel: string;
  color: string;
}

const METRIC_META: Record<TrendMetric, MetricMeta> = {
  efficiency: {
    label: "Sleep efficiency",
    tabLabel: "Efficiency",
    description: "Share of time in bed spent asleep, with the 85% reference line.",
    tooltipLabel: "Sleep efficiency",
    color: "var(--primary)",
  },
  totalSleep: {
    label: "Total sleep time",
    tabLabel: "Total sleep",
    description: "Total time asleep each night, in hours.",
    tooltipLabel: "Total sleep",
    color: "var(--chart-1)",
  },
  quality: {
    label: "Sleep quality",
    tabLabel: "Quality",
    description: "Self-rated sleep quality from 1 (very poor) to 5 (very good).",
    tooltipLabel: "Sleep quality",
    color: "var(--primary)",
  },
};

const CHART_CONFIG: ChartConfig = {
  efficiency: {
    label: METRIC_META.efficiency.label,
    color: METRIC_META.efficiency.color,
  },
  totalSleepHours: {
    label: METRIC_META.totalSleep.label,
    color: METRIC_META.totalSleep.color,
  },
  quality: {
    label: METRIC_META.quality.label,
    color: METRIC_META.quality.color,
  },
};

/** Property on `TrendPoint` that each metric tab plots. */
const METRIC_DATA_KEY: Record<
  TrendMetric,
  "efficiency" | "totalSleepHours" | "quality"
> = {
  efficiency: "efficiency",
  totalSleep: "totalSleepHours",
  quality: "quality",
};

const QUALITY_DOMAIN: [number, number] = [1, 5];
const QUALITY_TICKS = [1, 2, 3, 4, 5];

/** Shared plot geometry so the day-type marker strip lines up with chart points. */
const Y_AXIS_WIDTH: Record<TrendMetric, number> = {
  efficiency: 46,
  totalSleep: 38,
  quality: 30,
};
const CHART_RIGHT_MARGIN = 10;

function formatMetricValue(point: TrendPoint, metric: TrendMetric): string {
  if (metric === "efficiency") {
    return point.efficiency === null ? "—" : `${point.efficiency.toFixed(1)}%`;
  }

  if (metric === "totalSleep") {
    return point.totalSleepMinutes === null
      ? "—"
      : formatDuration(point.totalSleepMinutes);
  }

  return point.quality === null
    ? "—"
    : `${point.quality}/5 · ${getSleepQualityLabel(point.quality)}`;
}

function formatAverage(trend: TrendWindow, metric: TrendMetric): string | null {
  if (metric === "efficiency") {
    return trend.averages.efficiency === null
      ? null
      : `Average ${trend.averages.efficiency.toFixed(1)}%`;
  }

  if (metric === "totalSleep") {
    return trend.averages.totalSleepMinutes === null
      ? null
      : `Average ${formatDuration(trend.averages.totalSleepMinutes)}`;
  }

  return trend.averages.quality === null
    ? null
    : `Average ${trend.averages.quality.toFixed(1)} / 5`;
}

function TrendChart({
  trend,
  metric,
}: {
  trend: TrendWindow;
  metric: TrendMetric;
}) {
  const meta = METRIC_META[metric];

  // Efficiency is usually 50%+, so start the axis at 50 when every logged
  // night supports it. This makes night-to-night changes readable while the
  // tick labels still show the exact scale.
  const efficiencyValues = trend.points.flatMap((point) =>
    point.efficiency === null ? [] : [point.efficiency],
  );
  const zoomEfficiency =
    efficiencyValues.length > 0 && Math.min(...efficiencyValues) >= 50;
  const efficiencyDomain: [number, number] = [zoomEfficiency ? 50 : 0, 100];
  const efficiencyTicks = zoomEfficiency
    ? [50, 60, 70, 80, 90, 100]
    : [0, 25, 50, 75, 100];

  const maxTotalSleepHours = trend.points.reduce(
    (highest, point) => Math.max(highest, point.totalSleepHours ?? 0),
    0,
  );
  const totalSleepDomain: [number, number] = [
    0,
    Math.max(8, Math.ceil(maxTotalSleepHours)),
  ];

  return (
    <ChartContainer
      config={CHART_CONFIG}
      className="aspect-auto h-[232px] w-full"
    >
      <LineChart
        data={trend.points}
        margin={{ top: 10, right: CHART_RIGHT_MARGIN, bottom: 0, left: 0 }}
        accessibilityLayer
      >
        <CartesianGrid vertical={false} strokeDasharray="3 4" />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tickMargin={10}
          minTickGap={20}
          interval="preserveStartEnd"
        />
        <YAxis
          width={Y_AXIS_WIDTH[metric]}
          tickLine={false}
          axisLine={false}
          tickMargin={6}
          allowDecimals={false}
          domain={
            metric === "efficiency"
              ? efficiencyDomain
              : metric === "quality"
                ? QUALITY_DOMAIN
                : totalSleepDomain
          }
          ticks={
            metric === "efficiency"
              ? efficiencyTicks
              : metric === "quality"
                ? QUALITY_TICKS
                : undefined
          }
          tickFormatter={
            metric === "efficiency"
              ? (value: number) => `${value}%`
              : metric === "totalSleep"
                ? (value: number) => `${value}h`
                : undefined
          }
        />

        <ChartTooltip
          cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
          content={
            <ChartTooltipContent
              indicator="dot"
              labelFormatter={(_value, payload) => {
                const point = payload?.[0]?.payload as TrendPoint | undefined;
                return point ? formatSleepDate(point.date) : "";
              }}
              formatter={(_value, _name, item) => {
                const point = item.payload as TrendPoint;
                const dayMeta = point.dayType
                  ? DAY_TYPE_META[point.dayType]
                  : null;

                return (
                  <div className="w-full space-y-1.5">
                    <div className="flex w-full items-center justify-between gap-4">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        {meta.tooltipLabel}
                      </span>
                      <span className="font-mono font-semibold text-foreground tabular-nums">
                        {formatMetricValue(point, metric)}
                      </span>
                    </div>
                    {dayMeta ? (
                      <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="size-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dayMeta.color }}
                        />
                        {dayMeta.label}
                      </div>
                    ) : null}
                  </div>
                );
              }}
            />
          }
        />

        {metric === "efficiency" ? (
          <ReferenceLine
            y={EFFICIENCY_REFERENCE}
            stroke="var(--chart-1)"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            ifOverflow="extendDomain"
            label={{
              value: "85%",
              position: "insideTopRight",
              fill: "var(--muted-foreground)",
              fontSize: 10,
            }}
          />
        ) : null}

        <Line
          dataKey={METRIC_DATA_KEY[metric]}
          name={METRIC_DATA_KEY[metric]}
          type={metric === "quality" ? "linear" : "monotone"}
          stroke={meta.color}
          strokeWidth={2.5}
          dot={{
            r: 2.75,
            fill: "var(--card)",
            stroke: meta.color,
            strokeWidth: 1.75,
          }}
          activeDot={{
            r: 5.5,
            fill: meta.color,
            stroke: "var(--card)",
            strokeWidth: 2,
          }}
          connectNulls={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ChartContainer>
  );
}

/**
 * Slim row of 28 day-type markers directly beneath the x-axis, aligned to
 * the plotted nights. Lime = day off, magenta = work day, blank = no log.
 */
function DayTypeStrip({
  trend,
  metric,
}: {
  trend: TrendWindow;
  metric: TrendMetric;
}) {
  const lastIndex = Math.max(1, trend.points.length - 1);

  return (
    <div className="mt-2">
      <div
        aria-hidden="true"
        className="relative h-2.5"
        style={{
          marginLeft: Y_AXIS_WIDTH[metric],
          marginRight: CHART_RIGHT_MARGIN,
        }}
      >
        {trend.points.map((point, index) =>
          point.dayType ? (
            <span
              key={point.date}
              data-day-type={point.dayType}
              className="absolute top-1/2 size-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: `${(index / lastIndex) * 100}%`,
                backgroundColor: DAY_TYPE_META[point.dayType].color,
              }}
            />
          ) : null,
        )}
      </div>

      <div
        role="group"
        aria-label="Chart day-type markers"
        className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] font-medium text-muted-foreground"
      >
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
          Day off
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2 rounded-full bg-chart-5"
          />
          Work day
        </span>
      </div>
    </div>
  );
}

function TrendEmptyState() {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-border bg-background/30 px-4 py-8 text-center">
      <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground">
        <CalendarDays className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-medium text-foreground">
        No nights in this window yet
      </p>
      <p className="mt-1 max-w-[30ch] text-xs leading-relaxed text-muted-foreground">
        Log a night to start seeing your 4-week trend. Only the last 28 nights
        are shown.
      </p>
      <Link
        href="/log"
        className={cn(
          buttonVariants({ variant: "outline", size: "sm" }),
          "mt-4 h-11 gap-2 border-border bg-background/50 px-4",
        )}
      >
        Log a night
      </Link>
    </div>
  );
}

/**
 * 28-night (4-week) trend card with accessible metric tabs. One line is shown
 * at a time so the chart stays readable on a phone; missing nights stay as
 * gaps. Work-day / day-off markers sit in a strip below the x-axis instead of
 * coloring the plotted points.
 */
export function TrendCard({ logs }: { logs: Record<string, SleepLog> }) {
  const [metric, setMetric] = useState<TrendMetric>("efficiency");
  const tabRefs = useRef<Record<TrendMetric, HTMLButtonElement | null>>({
    efficiency: null,
    totalSleep: null,
    quality: null,
  });

  const trend = buildTrendWindow(logs);
  const meta = METRIC_META[metric];
  const averageLabel = formatAverage(trend, metric);
  const hasMetricData = trend.points.some(
    (point) => getTrendMetricValue(point, metric) !== null,
  );
  const firstPoint = trend.points[0];
  const lastPoint = trend.points[trend.points.length - 1];
  const rangeLabel =
    firstPoint && lastPoint ? `${firstPoint.label} – ${lastPoint.label}` : "";
  const dayTypeCounts = trend.points.reduce(
    (counts, point) => {
      if (point.dayType) counts[point.dayType] += 1;
      return counts;
    },
    { workday: 0, dayOff: 0 },
  );

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const lastIndex = TREND_METRICS.length - 1;
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") nextIndex = (index + 1) % TREND_METRICS.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TREND_METRICS.length) % TREND_METRICS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = lastIndex;

    if (nextIndex === null) return;

    event.preventDefault();
    const nextMetric = TREND_METRICS[nextIndex];
    setMetric(nextMetric);
    tabRefs.current[nextMetric]?.focus();
  }

  return (
    <Card className="mt-4 bg-card/85 ring-border">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-primary uppercase">
              Last 4 weeks
            </p>
            <CardTitle className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-foreground sm:text-2xl">
              Sleep trends
            </CardTitle>
            <CardDescription className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {trend.loggedNights === 0
                ? `Your 4-week window covers ${rangeLabel}.`
                : `${meta.description} ${rangeLabel}.`}
            </CardDescription>
          </div>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-background/50 text-primary">
            <TrendingUp
              className="size-[18px]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </div>
      </CardHeader>

      <CardContent>
        {trend.loggedNights === 0 ? (
          <TrendEmptyState />
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Sleep trend metric"
              className="grid grid-cols-3 gap-1 rounded-2xl border border-border bg-background/40 p-1"
            >
              {TREND_METRICS.map((key, index) => {
                const active = metric === key;

                return (
                  <button
                    key={key}
                    ref={(node) => {
                      tabRefs.current[key] = node;
                    }}
                    type="button"
                    role="tab"
                    id={`trend-tab-${key}`}
                    aria-selected={active}
                    aria-controls="trend-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => setMetric(key)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={cn(
                      "h-11 rounded-xl px-1 text-[11px] font-semibold whitespace-nowrap transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none min-[360px]:px-1.5 min-[360px]:text-xs",
                      active
                        ? "bg-primary text-primary-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {METRIC_META[key].tabLabel}
                  </button>
                );
              })}
            </div>

            <div
              id="trend-panel"
              role="tabpanel"
              aria-labelledby={`trend-tab-${metric}`}
              className="mt-4"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                <p className="font-medium text-foreground">
                  {averageLabel ?? "No average yet"}
                </p>
                <p className="text-muted-foreground">
                  {trend.loggedNights} of {trend.points.length} nights logged
                </p>
              </div>

              {hasMetricData ? (
                <>
                  {/* Remounting per metric clears any active tooltip on tab change. */}
                  <TrendChart key={metric} trend={trend} metric={metric} />

                  <DayTypeStrip trend={trend} metric={metric} />

                  <p className="sr-only">
                    Line chart of {meta.label.toLowerCase()} across the last{" "}
                    {trend.points.length} nights, {rangeLabel}.{" "}
                    {averageLabel ?? "No average yet"}.{" "}
                    {trend.loggedNights} of {trend.points.length} nights logged.
                    Below the chart, a marker strip colors each logged
                    night&rsquo;s day type: lime for day off and magenta for
                    work day. {dayTypeCounts.workday}{" "}
                    {dayTypeCounts.workday === 1 ? "work day" : "work days"} and{" "}
                    {dayTypeCounts.dayOff}{" "}
                    {dayTypeCounts.dayOff === 1 ? "day off" : "days off"} in this
                    window.
                  </p>
                </>
              ) : (
                <div
                  data-trend-empty={metric}
                  className="flex min-h-[232px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-background/30 px-4 py-8 text-center"
                >
                  <span className="flex size-11 items-center justify-center rounded-2xl border border-border bg-card text-muted-foreground">
                    <TrendingUp className="size-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-medium text-foreground">
                    No{" "}
                    {metric === "quality"
                      ? "sleep quality"
                      : metric === "efficiency"
                        ? "sleep efficiency"
                        : "total sleep"}{" "}
                    values yet
                  </p>
                  <p className="mt-1 max-w-[30ch] text-xs leading-relaxed text-muted-foreground">
                    {metric === "quality"
                      ? "Rate how a night felt to start this trend."
                      : "Finish a night’s sleep times and wake-ups to see this trend."}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
