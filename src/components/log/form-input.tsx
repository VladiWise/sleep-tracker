import type { ComponentProps, ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FormInputProps = Omit<ComponentProps<typeof Input>, "id"> & {
  id: string;
  label: string;
  /** Validation message for this field; takes precedence over `hint`. */
  error?: string;
  hint?: ReactNode;
  optional?: boolean;
  /** Short unit shown inside the field on the right, e.g. `min`. */
  unit?: string;
  /** Classes for the outer field wrapper (useful inside grids). */
  containerClassName?: string;
};

/**
 * Label + input + helper/error text with the aria wiring every field needs.
 * Works with native inputs, including date/time pickers and numeric keypads.
 */
export function FormInput({
  id,
  label,
  error,
  hint,
  optional = false,
  unit,
  className,
  containerClassName,
  ...inputProps
}: FormInputProps) {
  const describedBy = error
    ? `${id}-error`
    : hint
      ? `${id}-hint`
      : undefined;

  return (
    <div className={cn("min-w-0 space-y-2", containerClassName)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label
          htmlFor={id}
          className="text-sm leading-snug font-medium text-foreground"
        >
          {label}
        </Label>
        {optional ? (
          <span className="shrink-0 text-[10px] leading-none font-medium text-muted-foreground">
            Optional
          </span>
        ) : null}
      </div>

      <div className="relative">
        <Input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(unit && "pr-12", className)}
          {...inputProps}
        />
        {unit ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground"
          >
            {unit}
          </span>
        ) : null}
      </div>

      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[13px] leading-snug text-destructive"
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-hint`}
          className="text-xs leading-relaxed text-muted-foreground"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
