"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Controller,
  useForm,
  useWatch,
  type FieldErrors,
  type Resolver,
} from "react-hook-form";
import {
  Check,
  Coffee,
  HeartPulse,
  Loader2,
  Moon,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/app-header";
import { FormInput } from "@/components/log/form-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  calculateSleepMetrics,
  elapsedMinutes,
  formatDuration,
  getYesterdayDateString,
  isValidClockTime,
  isValidDateString,
  toLocalDateString,
} from "@/lib/cbt-i";
import {
  DAY_TYPE_META,
  formatSleepDateLong,
  getSleepQualityLabel,
  meetsEfficiencyReference,
} from "@/lib/sleep-display";
import { sleepLogInputSchema } from "@/lib/sleep-log";
import { cn } from "@/lib/utils";
import { useSleepStore } from "@/store/use-sleep-store";
import type {
  DayType,
  SleepLog,
  SleepLogInput,
  SleepMetrics,
} from "@/types/sleep";

const QUALITY_SCORES = [1, 2, 3, 4, 5] as const;
const STRESS_SCORES = Array.from({ length: 10 }, (_, index) => index + 1);
const DAY_TYPES: readonly DayType[] = ["workday", "dayOff"];
const TWO_COLUMN_GRID =
  "grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 min-[360px]:gap-x-3";

/**
 * Form state mirrors `SleepLogInput`, except optional times use `""` for the
 * native time inputs and blank numeric fields hold `NaN` (what
 * `valueAsNumber` produces for an empty input).
 */
type LogFormValues = {
  date: string;
  dayType: DayType | "";
  wentToBed: string;
  fellAsleepAt: string;
  wokeUpAt: string;
  wakeUpCount: number;
  wakeUpMinutes: number;
  gotOutOfBedAt: string;
  sleepQuality: number;
  caffeine: boolean;
  caffeineTime: string;
  napTaken: boolean;
  napMinutes: number;
  lastMealTime: string;
  screensUntil: string;
  stressLevel: number;
  beforeBedNotes: string;
};

const EMPTY_FORM_VALUES = {
  date: "",
  dayType: "",
  wentToBed: "",
  fellAsleepAt: "",
  wokeUpAt: "",
  wakeUpCount: Number.NaN,
  wakeUpMinutes: Number.NaN,
  gotOutOfBedAt: "",
  sleepQuality: Number.NaN,
  caffeine: false,
  caffeineTime: "",
  napTaken: false,
  napMinutes: Number.NaN,
  lastMealTime: "",
  screensUntil: "",
  stressLevel: Number.NaN,
  beforeBedNotes: "",
} satisfies LogFormValues;

function toFormValues(log: SleepLog | undefined, date: string): LogFormValues {
  if (!log) return { ...EMPTY_FORM_VALUES, date };

  return {
    date: log.date,
    dayType: log.dayType ?? "",
    wentToBed: log.wentToBed ?? "",
    fellAsleepAt: log.fellAsleepAt ?? "",
    wokeUpAt: log.wokeUpAt ?? "",
    wakeUpCount: log.wakeUpCount ?? Number.NaN,
    wakeUpMinutes: log.wakeUpMinutes ?? Number.NaN,
    gotOutOfBedAt: log.gotOutOfBedAt ?? "",
    sleepQuality: log.sleepQuality ?? Number.NaN,
    caffeine: log.caffeine,
    caffeineTime: log.caffeineTime ?? "",
    napTaken: log.napTaken,
    napMinutes: log.napMinutes ?? Number.NaN,
    lastMealTime: log.lastMealTime ?? "",
    screensUntil: log.screensUntil ?? "",
    stressLevel: log.stressLevel ?? Number.NaN,
    beforeBedNotes: log.beforeBedNotes ?? "",
  };
}

function emptyToNull(value: string): string | null {
  return value.trim() === "" ? null : value;
}

function finiteToNull(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function toSleepLogInput(values: LogFormValues): SleepLogInput {
  return {
    date: values.date,
    dayType: values.dayType === "" ? null : values.dayType,
    wentToBed: emptyToNull(values.wentToBed),
    fellAsleepAt: emptyToNull(values.fellAsleepAt),
    wokeUpAt: emptyToNull(values.wokeUpAt),
    wakeUpCount: finiteToNull(values.wakeUpCount),
    wakeUpMinutes: finiteToNull(values.wakeUpMinutes),
    gotOutOfBedAt: emptyToNull(values.gotOutOfBedAt),
    sleepQuality: finiteToNull(values.sleepQuality),
    caffeine: values.caffeine,
    caffeineTime: values.caffeine ? emptyToNull(values.caffeineTime) : null,
    napTaken: values.napTaken,
    napMinutes: values.napTaken ? finiteToNull(values.napMinutes) : null,
    lastMealTime: emptyToNull(values.lastMealTime),
    screensUntil: emptyToNull(values.screensUntil),
    stressLevel: finiteToNull(values.stressLevel),
    beforeBedNotes: emptyToNull(values.beforeBedNotes),
  };
}

/**
 * Bridges the form's string-friendly values to the shared Zod schema, so the
 * form and the store enforce exactly the same rules. Errors are collapsed to
 * one readable message per field.
 */
const logFormResolver: Resolver<LogFormValues> = (values) => {
  const candidate = toSleepLogInput(values);

  if (
    isValidDateString(candidate.date) &&
    candidate.date > toLocalDateString()
  ) {
    return {
      values: {},
      errors: {
        date: {
          type: "validate",
          message: "Choose today or an earlier night.",
        },
      },
    };
  }

  const parsed = sleepLogInputSchema.safeParse(candidate);
  if (parsed.success) {
    return { values, errors: {} };
  }

  const errors: Record<string, { type: string; message: string }> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field !== "string" || field in errors) continue;
    errors[field] = { type: issue.code, message: issue.message };
  }

  return {
    values: {},
    errors: errors as FieldErrors<LogFormValues>,
  };
};

/** Live preview only when the entered sleep window is internally consistent. */
function calculatePreview(values: LogFormValues): SleepMetrics | null {
  const {
    wentToBed,
    fellAsleepAt,
    wokeUpAt,
    gotOutOfBedAt,
    wakeUpMinutes,
  } = values;

  if (
    !isValidClockTime(wentToBed) ||
    !isValidClockTime(fellAsleepAt) ||
    !isValidClockTime(wokeUpAt) ||
    !isValidClockTime(gotOutOfBedAt)
  ) {
    return null;
  }

  if (!Number.isFinite(wakeUpMinutes) || wakeUpMinutes < 0) {
    return null;
  }

  const timeInBed = elapsedMinutes(wentToBed, gotOutOfBedAt);
  const sleepOffset = elapsedMinutes(wentToBed, fellAsleepAt);
  const wakeOffset = elapsedMinutes(wentToBed, wokeUpAt);
  const sleepWindow = wakeOffset - sleepOffset;

  if (
    timeInBed <= 0 ||
    sleepOffset >= timeInBed ||
    wakeOffset > timeInBed ||
    sleepWindow <= 0 ||
    wakeUpMinutes > sleepWindow
  ) {
    return null;
  }

  return calculateSleepMetrics({
    wentToBed,
    fellAsleepAt,
    wokeUpAt,
    wakeUpMinutes,
    gotOutOfBedAt,
  });
}

function resolveInitialDate(requestedDate: string | null): string {
  const yesterday = getYesterdayDateString();
  const today = toLocalDateString();

  if (
    requestedDate &&
    isValidDateString(requestedDate) &&
    requestedDate <= today
  ) {
    return requestedDate;
  }

  return yesterday;
}

function CloseLink() {
  return (
    <Link
      href="/"
      aria-label="Close and return to dashboard"
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-card/60 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <X className="size-5" aria-hidden="true" />
    </Link>
  );
}

/** Shown while search params resolve and while the local store hydrates. */
export function LogFormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading sleep log form">
      <AppHeader action={<CloseLink />} />
      <div className="space-y-3 pt-6 pb-5">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-[6.5rem] w-full rounded-[1.4rem]" />
      <div className="mt-5 space-y-5">
        <Skeleton className="h-[22rem] w-full rounded-[min(var(--radius-4xl),24px)]" />
        <Skeleton className="h-40 w-full rounded-[min(var(--radius-4xl),24px)]" />
      </div>
    </div>
  );
}

function PreviewStrip({ preview }: { preview: SleepMetrics | null }) {
  const items = [
    {
      label: "Time in bed",
      value: preview ? formatDuration(preview.timeInBedMinutes) : "—",
    },
    {
      label: "Total sleep",
      value: preview ? formatDuration(preview.totalSleepMinutes) : "—",
    },
    {
      label: "Efficiency",
      value: preview ? `${preview.sleepEfficiency.toFixed(1)}%` : "—",
      accent: preview
        ? meetsEfficiencyReference(preview.sleepEfficiency)
          ? "text-primary"
          : "text-chart-1"
        : undefined,
    },
  ];

  return (
    <div
      role="group"
      aria-label="Live CBT-I calculation"
      className="overflow-hidden rounded-[1.4rem] border border-border bg-card/85"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
        <p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">
          Live calculation
        </p>
        <p className="text-[10px] font-medium text-muted-foreground">
          {preview
            ? meetsEfficiencyReference(preview.sleepEfficiency)
              ? "85%+ reference"
              : "Below 85% reference"
            : "Fill in your sleep window"}
        </p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border">
        {items.map((item) => (
          <div key={item.label} className="min-w-0 px-3 py-3.5 sm:px-4">
            <dt className="text-[10px] font-semibold tracking-[0.1em] text-muted-foreground uppercase sm:text-[11px]">
              {item.label}
            </dt>
            <dd
              className={cn(
                "mt-1.5 text-lg leading-none font-semibold tracking-tight tabular-nums sm:text-xl",
                item.value === "—"
                  ? "text-muted-foreground"
                  : (item.accent ?? "text-foreground"),
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Moon;
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-background/50 text-primary">
        <Icon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <CardTitle className="text-base font-semibold tracking-[-0.01em] text-foreground">
          {title}
        </CardTitle>
        <CardDescription className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
          {description}
        </CardDescription>
      </div>
    </div>
  );
}

function LogFormFields({
  initialDate,
  logs,
}: {
  initialDate: string;
  logs: Record<string, SleepLog>;
}) {
  const router = useRouter();
  const saveLog = useSleepStore((state) => state.saveLog);

  // Snapshot taken once when the form mounts (after store hydration).
  const [initialLog] = useState(() => logs[initialDate]);
  const [loadedDate, setLoadedDate] = useState<string | null>(
    initialLog ? initialDate : null,
  );

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LogFormValues>({
    resolver: logFormResolver,
    defaultValues: toFormValues(initialLog, initialDate),
    mode: "onTouched",
    reValidateMode: "onChange",
    shouldFocusError: true,
  });

  // Subscribing with useWatch keeps live previews and conditional fields in
  // sync without disabling React Compiler memoization.
  const watchedValues = useWatch({ control });
  const values: LogFormValues = {
    ...toFormValues(initialLog, initialDate),
    ...watchedValues,
  };
  const today = toLocalDateString();

  const selectedDate = values.date;
  const selectedDateIsValid = isValidDateString(selectedDate);
  const existingForDate = selectedDateIsValid ? logs[selectedDate] : undefined;
  const isEditingLoaded =
    loadedDate !== null && loadedDate === selectedDate && Boolean(existingForDate);

  const preview = calculatePreview(values);
  const wakeUpCountMissing = !Number.isFinite(values.wakeUpCount);
  const noWakeUps = values.wakeUpCount === 0;
  const wakeUpMinutesLocked = wakeUpCountMissing || noWakeUps;

  const submitLabel = isEditingLoaded ? "Save changes" : "Save night";

  const dateField = register("date", {
    onChange: (event) => {
      const nextDate = event.target.value;

      if (!isValidDateString(nextDate)) {
        setLoadedDate(null);
        return;
      }

      const saved = logs[nextDate];

      if (saved) {
        // A saved night: switch to editing it immediately.
        reset(toFormValues(saved, nextDate));
        setLoadedDate(nextDate);
      } else {
        // A new night: start from a completely fresh form.
        reset({ ...EMPTY_FORM_VALUES, date: nextDate });
        setLoadedDate(null);
      }
    },
  });

  function onSubmit(formValues: LogFormValues) {
    const input = toSleepLogInput(formValues);
    const existed = Boolean(logs[input.date]);
    const inProgress = calculateSleepMetrics(input) === null;

    saveLog(input);
    setLoadedDate(input.date);

    toast.success(existed ? "Night updated" : "Night saved", {
      description: inProgress
        ? `Night of ${formatSleepDateLong(input.date)} — saved in progress. Finish the rest when you wake up.`
        : `Night of ${formatSleepDateLong(input.date)}`,
    });

    router.replace("/");
  }

  return (
    <>
      <AppHeader action={<CloseLink />} />

      <section className="pt-6 pb-5">
        <p className="text-[11px] font-semibold tracking-[0.2em] text-primary uppercase">
          {isEditingLoaded ? "Edit night" : "Sleep diary"}
        </p>
        <h1 className="mt-2.5 text-3xl leading-[1.08] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl">
          How did you sleep?
        </h1>
        <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
          {selectedDateIsValid ? (
            <>
              {isEditingLoaded ? "Editing" : "Logging"}{" "}
              <span className="font-medium text-foreground">
                {formatSleepDateLong(selectedDate)}
              </span>
              .{" "}
            </>
          ) : (
            "Choose a night to begin. "
          )}
          Fill in what you know now and finish the rest after you wake up.
        </p>
      </section>

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5"
      >
        <Card className="bg-card/85 ring-border">
          <CardContent>
            <FormInput
              id="date"
              label="Night of"
              type="date"
              max={today}
              hint="The evening you went to bed. Pick today to save before bed."
              error={errors.date?.message}
              {...dateField}
            />
          </CardContent>
        </Card>

        <PreviewStrip preview={preview} />

        <Card className="bg-card/85 ring-border">
          <CardHeader>
            <SectionHeader
              icon={Coffee}
              title="Before bedtime"
              description="Everyday factors that can shape how the night goes."
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-border bg-background/35 p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <Label
                    id="caffeine-label"
                    htmlFor="caffeine"
                    className="text-[0.9375rem] leading-snug font-medium text-foreground"
                  >
                    Caffeine
                  </Label>
                  <p
                    id="caffeine-hint"
                    className="mt-1 text-xs leading-relaxed text-muted-foreground"
                  >
                    Coffee, tea, cola, or energy drinks.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="caffeine"
                  render={({ field }) => (
                    <Switch
                      id="caffeine"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      aria-labelledby="caffeine-label"
                      aria-describedby="caffeine-hint"
                    />
                  )}
                />
              </div>

              {values.caffeine ? (
                <div className="mt-4 border-t border-border/70 pt-4">
                  <FormInput
                    id="caffeineTime"
                    label="Last caffeinated drink"
                    type="time"
                    optional
                    error={errors.caffeineTime?.message}
                    {...register("caffeineTime")}
                  />
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-border bg-background/35 p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <Label
                    id="napTaken-label"
                    htmlFor="napTaken"
                    className="text-[0.9375rem] leading-snug font-medium text-foreground"
                  >
                    Nap taken
                  </Label>
                  <p
                    id="napTaken-hint"
                    className="mt-1 text-xs leading-relaxed text-muted-foreground"
                  >
                    Any daytime nap before this night.
                  </p>
                </div>
                <Controller
                  control={control}
                  name="napTaken"
                  render={({ field }) => (
                    <Switch
                      id="napTaken"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      aria-labelledby="napTaken-label"
                      aria-describedby="napTaken-hint"
                    />
                  )}
                />
              </div>

              {values.napTaken ? (
                <div className="mt-4 border-t border-border/70 pt-4">
                  <FormInput
                    id="napMinutes"
                    label="Nap length"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={720}
                    step={1}
                    placeholder="e.g. 30"
                    unit="min"
                    error={errors.napMinutes?.message}
                    {...register("napMinutes", { valueAsNumber: true })}
                  />
                </div>
              ) : null}
            </div>

            <div className={TWO_COLUMN_GRID}>
              <FormInput
                id="lastMealTime"
                label="Last meal"
                type="time"
                optional
                error={errors.lastMealTime?.message}
                {...register("lastMealTime")}
              />
              <FormInput
                id="screensUntil"
                label="Screens until"
                type="time"
                optional
                error={errors.screensUntil?.message}
                {...register("screensUntil")}
              />
            </div>

            <div className="pt-1">
              <Controller
                control={control}
                name="stressLevel"
                render={({ field }) => {
                  const selected = Number.isFinite(field.value)
                    ? field.value
                    : null;

                  return (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <span
                          id="stressLevel-label"
                          className="block text-sm font-medium text-foreground"
                        >
                          Stress level
                        </span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {selected ? (
                            <button
                              type="button"
                              onClick={() => field.onChange(Number.NaN)}
                              aria-label="Clear stress level"
                              className="rounded-full px-2 py-1.5 text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                            >
                              Clear
                            </button>
                          ) : null}
                          <span
                            className={cn(
                              "inline-flex h-9 min-w-14 shrink-0 items-center justify-center rounded-full border px-3 tabular-nums",
                              selected
                                ? "gap-0.5 border-primary/25 bg-primary/10 text-base font-semibold text-primary"
                                : "border-border bg-background/40 text-xs font-medium text-muted-foreground",
                            )}
                          >
                            {selected ? (
                              <>
                                {selected}
                                <span className="text-xs font-medium text-muted-foreground">
                                  /10
                                </span>
                              </>
                            ) : (
                              "Choose 1–10"
                            )}
                          </span>
                        </div>
                      </div>
                      <p
                        id="stressLevel-hint"
                        className="mt-0.5 text-xs leading-relaxed text-muted-foreground"
                      >
                        How wound up did you feel before bed?
                      </p>

                      <div
                        role="radiogroup"
                        aria-labelledby="stressLevel-label"
                        aria-invalid={errors.stressLevel ? true : undefined}
                        aria-describedby={
                          errors.stressLevel
                            ? "stressLevel-error"
                            : "stressLevel-hint stressLevel-scale"
                        }
                        className="mt-3 grid grid-cols-5 gap-2"
                      >
                        {STRESS_SCORES.map((score) => {
                          const checked = selected === score;

                          return (
                            <label
                              key={score}
                              className={cn(
                                "flex h-12 cursor-pointer items-center justify-center rounded-2xl border text-base font-semibold tabular-nums transition-all has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                                checked
                                  ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/10"
                                  : "border-border bg-background/40 text-foreground hover:bg-muted",
                              )}
                            >
                              <input
                                ref={score === 1 ? field.ref : undefined}
                                type="radio"
                                name={field.name}
                                value={score}
                                checked={checked}
                                onChange={() => field.onChange(score)}
                                onBlur={field.onBlur}
                                className="sr-only"
                              />
                              {score}
                            </label>
                          );
                        })}
                      </div>

                      <div
                        id="stressLevel-scale"
                        className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-muted-foreground"
                      >
                        <span>Calm</span>
                        <span>Very stressed</span>
                      </div>

                      {errors.stressLevel ? (
                        <p
                          id="stressLevel-error"
                          role="alert"
                          className="mt-2 text-[13px] leading-snug text-destructive"
                        >
                          {errors.stressLevel.message}
                        </p>
                      ) : null}
                    </div>
                  );
                }}
              />
            </div>

            <div className="space-y-2 border-t border-border/70 pt-4">
              <div className="flex items-baseline justify-between gap-2">
                <Label
                  htmlFor="beforeBedNotes"
                  className="text-sm leading-snug font-medium text-foreground"
                >
                  More about the day / evening
                </Label>
                <span className="shrink-0 text-[10px] leading-none font-medium text-muted-foreground">
                  Optional
                </span>
              </div>
              <textarea
                id="beforeBedNotes"
                rows={3}
                maxLength={1000}
                placeholder="Anything else about the day or evening before bed?"
                aria-invalid={errors.beforeBedNotes ? true : undefined}
                aria-describedby={
                  errors.beforeBedNotes
                    ? "beforeBedNotes-error"
                    : "beforeBedNotes-hint"
                }
                className="min-h-28 w-full resize-y rounded-2xl border border-input bg-input/40 px-3.5 py-3 text-base leading-relaxed text-foreground outline-none transition-[color,box-shadow,border-color] duration-200 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"
                {...register("beforeBedNotes")}
              />
              {errors.beforeBedNotes ? (
                <p
                  id="beforeBedNotes-error"
                  role="alert"
                  className="text-[13px] leading-snug text-destructive"
                >
                  {errors.beforeBedNotes.message}
                </p>
              ) : (
                <p
                  id="beforeBedNotes-hint"
                  className="text-xs leading-relaxed text-muted-foreground"
                >
                  Optional — add anything about the day or evening before bed.
                  You can fill this in after you wake up too.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/85 ring-border">
          <CardHeader>
            <SectionHeader
              icon={Moon}
              title="Your night"
              description="When you got into bed, fell asleep, and woke up. Add what you know now and finish the rest later."
            />
          </CardHeader>
          <CardContent className="space-y-4">
            <Controller
              control={control}
              name="dayType"
              render={({ field }) => (
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                    <span
                      id="dayType-label"
                      className="text-sm font-medium text-foreground"
                    >
                      Day type
                    </span>
                    {field.value ? (
                      <button
                        type="button"
                        onClick={() => field.onChange("")}
                        aria-label="Clear day type"
                        className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        Clear
                      </button>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        Optional · for this sleep date
                      </span>
                    )}
                  </div>

                  <div
                    role="radiogroup"
                    aria-labelledby="dayType-label"
                    aria-invalid={errors.dayType ? true : undefined}
                    aria-describedby={
                      errors.dayType ? "dayType-error" : "dayType-hint"
                    }
                    className="mt-2 grid grid-cols-2 gap-2"
                  >
                    {DAY_TYPES.map((dayType) => {
                      const checked = field.value === dayType;
                      const meta = DAY_TYPE_META[dayType];

                      return (
                        <label
                          key={dayType}
                          className={cn(
                            "flex h-12 cursor-pointer items-center gap-2.5 rounded-2xl border px-3.5 text-sm font-medium transition-all has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                            checked
                              ? "border-primary bg-primary/10 text-foreground shadow-sm shadow-primary/10"
                              : "border-border bg-background/40 text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          <input
                            ref={
                              dayType === DAY_TYPES[0] ? field.ref : undefined
                            }
                            type="radio"
                            name={field.name}
                            value={dayType}
                            checked={checked}
                            onChange={() => field.onChange(dayType)}
                            onBlur={field.onBlur}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className="size-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          {meta.label}
                        </label>
                      );
                    })}
                  </div>

                  {errors.dayType ? (
                    <p
                      id="dayType-error"
                      role="alert"
                      className="mt-2 text-[13px] leading-snug text-destructive"
                    >
                      {errors.dayType.message}
                    </p>
                  ) : (
                    <p
                      id="dayType-hint"
                      className="mt-2 text-xs leading-relaxed text-muted-foreground"
                    >
                      Optional — shown in the day-type strip below your 4-week
                      charts.
                    </p>
                  )}
                </div>
              )}
            />

            <div className={TWO_COLUMN_GRID}>
              <FormInput
                id="wentToBed"
                label="Went to bed"
                type="time"
                error={errors.wentToBed?.message}
                {...register("wentToBed")}
              />
              <FormInput
                id="fellAsleepAt"
                label="Fell asleep at"
                type="time"
                error={errors.fellAsleepAt?.message}
                {...register("fellAsleepAt")}
              />
              <FormInput
                id="wokeUpAt"
                label="Final wake-up"
                type="time"
                error={errors.wokeUpAt?.message}
                {...register("wokeUpAt")}
              />
              <FormInput
                id="gotOutOfBedAt"
                label="Got out of bed"
                type="time"
                error={errors.gotOutOfBedAt?.message}
                {...register("gotOutOfBedAt")}
              />
            </div>

            <div className="h-px bg-border" role="presentation" />

            <div className={TWO_COLUMN_GRID}>
              <FormInput
                id="wakeUpCount"
                label="Night wake-ups"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                placeholder="0"
                error={errors.wakeUpCount?.message}
                {...register("wakeUpCount", {
                  valueAsNumber: true,
                  onChange: (event) => {
                    const nextCount = event.target.valueAsNumber;
                    if (Number.isNaN(nextCount)) {
                      setValue("wakeUpMinutes", Number.NaN, {
                        shouldValidate: false,
                      });
                    } else if (nextCount === 0) {
                      setValue("wakeUpMinutes", 0, { shouldValidate: false });
                    }
                  },
                })}
              />
              <FormInput
                id="wakeUpMinutes"
                label="Awake at night"
                type="number"
                inputMode="numeric"
                min={0}
                max={1440}
                step={1}
                unit="min"
                readOnly={wakeUpMinutesLocked}
                hint={
                  noWakeUps
                    ? "Stays at 0 when there are no wake-ups."
                    : wakeUpCountMissing
                      ? "Enter night wake-ups first."
                      : undefined
                }
                error={errors.wakeUpMinutes?.message}
                className={cn(wakeUpMinutesLocked && "bg-input/20")}
                {...register("wakeUpMinutes", { valueAsNumber: true })}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/85 ring-border">
          <CardHeader>
            <SectionHeader
              icon={HeartPulse}
              title="How did it feel?"
              description="Rate the quality of the night as a whole."
            />
          </CardHeader>
          <CardContent>
            <Controller
              control={control}
              name="sleepQuality"
              render={({ field }) => {
                const selected = Number.isFinite(field.value)
                  ? field.value
                  : null;

                return (
                  <div>
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span
                        id="sleepQuality-label"
                        className="text-sm font-medium text-foreground"
                      >
                        Sleep quality
                      </span>
                      <div className="flex items-center gap-1.5">
                        {selected ? (
                          <button
                            type="button"
                            onClick={() => field.onChange(Number.NaN)}
                            aria-label="Clear sleep quality"
                            className="rounded-full px-2 py-1 text-[11px] font-medium text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            Clear
                          </button>
                        ) : null}
                        <span className="text-xs font-medium text-muted-foreground">
                          {selected
                            ? `${selected}/5 · ${getSleepQualityLabel(selected)}`
                            : "Choose 1–5"}
                        </span>
                      </div>
                    </div>

                    <div
                      role="radiogroup"
                      aria-labelledby="sleepQuality-label"
                      aria-invalid={errors.sleepQuality ? true : undefined}
                      aria-describedby={
                        errors.sleepQuality
                          ? "sleepQuality-error"
                          : "sleepQuality-scale"
                      }
                      className="mt-3 grid grid-cols-5 gap-2"
                    >
                      {QUALITY_SCORES.map((score) => {
                        const checked = selected === score;

                        return (
                          <label
                            key={score}
                            className={cn(
                              "flex h-14 cursor-pointer items-center justify-center rounded-2xl border text-lg font-semibold tabular-nums transition-all has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                              checked
                                ? "border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/10"
                                : "border-border bg-background/40 text-foreground hover:bg-muted",
                            )}
                          >
                            <input
                              ref={score === 1 ? field.ref : undefined}
                              type="radio"
                              name={field.name}
                              value={score}
                              checked={checked}
                              onChange={() => field.onChange(score)}
                              onBlur={field.onBlur}
                              className="sr-only"
                            />
                            {score}
                          </label>
                        );
                      })}
                    </div>

                    <div
                      id="sleepQuality-scale"
                      className="mt-2.5 flex items-center justify-between text-[11px] font-medium text-muted-foreground"
                    >
                      <span>Very poor</span>
                      <span>Very good</span>
                    </div>

                    {errors.sleepQuality ? (
                      <p
                        id="sleepQuality-error"
                        role="alert"
                        className="mt-2 text-[13px] leading-snug text-destructive"
                      >
                        {errors.sleepQuality.message}
                      </p>
                    ) : null}
                  </div>
                );
              }}
            />
          </CardContent>
        </Card>

        <div className="space-y-3 pt-1">
          <Button
            type="submit"
            size="lg"
            disabled={isSubmitting}
            className="h-14 w-full rounded-2xl text-[0.95rem] font-semibold shadow-lg shadow-primary/10"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" strokeWidth={2.5} aria-hidden="true" />
            )}
            {submitLabel}
          </Button>
          <p className="flex items-center justify-center gap-1.5 text-center text-xs leading-relaxed text-muted-foreground">
            <ShieldCheck className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Saved only on this device. Save anytime and finish the rest later.
          </p>
        </div>
      </form>
    </>
  );
}

/**
 * Entry point for `/log`. Waits for the persisted store before mounting the
 * form so a saved night can be loaded directly into the fields.
 */
export function LogForm() {
  const searchParams = useSearchParams();
  const hasHydrated = useSleepStore((state) => state.hasHydrated);
  const logs = useSleepStore((state) => state.logs);

  if (!hasHydrated) {
    return <LogFormSkeleton />;
  }

  const initialDate = resolveInitialDate(searchParams.get("date"));

  return (
    <LogFormFields
      key={initialDate}
      initialDate={initialDate}
      logs={logs}
    />
  );
}
