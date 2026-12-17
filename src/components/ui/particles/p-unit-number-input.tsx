"use client"

import * as React from "react"
import { AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export type CommonSIUnit =
  | "V"
  | "Ω"
  | "m"
  | "m/s²"
  | "°"
  | "mol/L"
  | "L"
  | "A"
  | "s"
  | "Hz"
  | "pH"
  | (string & {})

export interface PUnitNumberInputProps {
  id?: string
  label?: string
  value: number
  onValueChange: (value: number) => void
  unit: CommonSIUnit
  min?: number
  max?: number
  step?: number
  decimals?: number
  allowScientific?: boolean
  error?: string | null
  onValidityChange?: (isValid: boolean, errorMessage: string | null) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  helperText?: string
  className?: string
  inputClassName?: string
}

function formatInitialDraft(value: number, decimals?: number, allowScientific?: boolean): string {
  if (!Number.isFinite(value)) return ""
  if (allowScientific && value !== 0) {
    const abs = Math.abs(value)
    if (abs < 0.1) {
      return abs < 1e-4 ? value.toExponential(1) : Number(value.toPrecision(3)).toString()
    }
    if (abs >= 1e5) {
      return value.toExponential(decimals ?? 2)
    }
  }
  if (typeof decimals === "number") {
    return Number(value.toFixed(decimals)).toString()
  }
  return String(value)
}

function validateNumericDraft(
  raw: string,
  options: { min?: number; max?: number; unit: string; allowScientific?: boolean },
): { parsed: number | null; error: string | null } {
  const normalized = raw.trim().replace(",", ".")
  if (normalized.length === 0) {
    return { parsed: null, error: "Vui lòng nhập giá trị số hợp lệ." }
  }

  const pattern = options.allowScientific
    ? /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/
    : /^[+-]?(\d+(\.\d*)?|\.\d+)$/

  if (!pattern.test(normalized)) {
    return { parsed: null, error: "Định dạng số không hợp lệ." }
  }

  const parsed = Number(normalized)
  if (!Number.isFinite(parsed)) {
    return { parsed: null, error: "Giá trị phải là số hữu hạn." }
  }

  if (typeof options.min === "number" && parsed < options.min) {
    return {
      parsed: null,
      error: `Giá trị tối thiểu là ${options.min} ${options.unit}.`.trim(),
    }
  }

  if (typeof options.max === "number" && parsed > options.max) {
    return {
      parsed: null,
      error: `Giá trị tối đa là ${options.max} ${options.unit}.`.trim(),
    }
  }

  return { parsed, error: null }
}

/**
 * Direct numeric measurement input locked to an immutable SI unit suffix,
 * surfacing inline domain constraint violations via role="alert" (BR06).
 */
export function PUnitNumberInput({
  id,
  label,
  value,
  onValueChange,
  unit,
  min,
  max,
  step,
  decimals,
  allowScientific = false,
  error,
  onValidityChange,
  placeholder,
  disabled = false,
  required = false,
  helperText,
  className,
  inputClassName,
}: PUnitNumberInputProps) {
  const generatedId = React.useId()
  const inputId = id ?? generatedId
  const unitId = `${inputId}-unit`
  const feedbackId = `${inputId}-feedback`

  const [editSession, setEditSession] = React.useState<{
    raw: string
    forValue: number
    error: string | null
  } | null>(null)

  const activeSession =
    editSession && Object.is(editSession.forValue, value) ? editSession : null

  const displayedValue = activeSession
    ? activeSession.raw
    : formatInitialDraft(value, decimals, allowScientific)

  const localError = activeSession?.error ?? null
  const activeError = error ?? localError

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextRaw = event.target.value
    const result = validateNumericDraft(nextRaw, { min, max, unit, allowScientific })

    if (result.parsed !== null) {
      setEditSession({ raw: nextRaw, forValue: result.parsed, error: null })
      onValidityChange?.(true, null)
      onValueChange(result.parsed)
    } else {
      setEditSession({ raw: nextRaw, forValue: value, error: result.error })
      onValidityChange?.(false, result.error)
    }
  }

  const handleFocus = () => {
    if (!activeSession) {
      setEditSession({
        raw: formatInitialDraft(value, decimals, allowScientific),
        forValue: value,
        error: null,
      })
    }
  }

  const handleBlur = () => {
    const rawToValidate = activeSession
      ? activeSession.raw
      : formatInitialDraft(value, decimals, allowScientific)
    const result = validateNumericDraft(rawToValidate, { min, max, unit, allowScientific })
    onValidityChange?.(result.error === null, result.error)
    if (result.parsed !== null) {
      setEditSession(null)
    } else {
      setEditSession({ raw: rawToValidate, forValue: value, error: result.error })
    }
  }

  const describedBy = [unitId, activeError || helperText ? feedbackId : null]
    .filter(Boolean)
    .join(" ")

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      {label ? (
        <label htmlFor={inputId} className="text-xs font-medium text-foreground">
          {label}
          {required ? (
            <span className="ml-0.5 text-destructive" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div
        className={cn(
          "flex h-10 w-full items-stretch overflow-hidden rounded-lg border bg-card transition-colors focus-within:ring-2 focus-within:ring-ring",
          activeError ? "border-destructive focus-within:ring-destructive" : "border-input",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={displayedValue}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          data-step={step}
          aria-invalid={Boolean(activeError)}
          aria-describedby={describedBy || undefined}
          className={cn(
            "metric-value tabular-nums min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed",
            inputClassName,
          )}
        />
        <span
          id={unitId}
          className="metric-value inline-flex shrink-0 select-none items-center border-l border-border bg-muted/60 px-2.5 text-xs font-semibold text-muted-foreground"
        >
          {unit}
        </span>
      </div>

      {activeError ? (
        <p
          id={feedbackId}
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{activeError}</span>
        </p>
      ) : helperText ? (
        <p id={feedbackId} className="text-xs text-muted-foreground">
          {helperText}
        </p>
      ) : null}
    </div>
  )
}
