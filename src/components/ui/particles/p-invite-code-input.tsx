"use client"

import * as React from "react"
import { AlertCircle, Check, ClipboardPaste, Copy, KeyRound } from "lucide-react"
import { cn } from "@/lib/utils"

export function normalizeInviteCode(raw: string, maxLength = 8): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, Math.max(1, maxLength))
}

export interface PInviteCodeInputProps {
  id?: string
  label?: string
  value: string
  onValueChange: (normalizedCode: string) => void
  minLength?: number
  maxLength?: number
  readOnly?: boolean
  allowCopy?: boolean
  allowPaste?: boolean
  error?: string | null
  helperText?: string
  placeholder?: string
  disabled?: boolean
  onSubmitCode?: (code: string) => void
  className?: string
}

/**
 * Clean 6-8 character uppercase class invite code entry (UC13)
 * with automatic alphanumeric normalization and clipboard copy/paste triggers.
 */
export function PInviteCodeInput({
  id,
  label = "Mã mời lớp học",
  value,
  onValueChange,
  minLength = 6,
  maxLength = 8,
  readOnly = false,
  allowCopy = true,
  allowPaste = true,
  error,
  helperText,
  placeholder = "VD: VL10A1",
  disabled = false,
  onSubmitCode,
  className,
}: PInviteCodeInputProps) {
  const autoId = React.useId()
  const inputId = id ?? autoId
  const feedbackId = `${inputId}-feedback`

  const [copied, setCopied] = React.useState(false)
  const [touched, setTouched] = React.useState(false)
  const [clipboardError, setClipboardError] = React.useState<string | null>(null)
  const copyTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const normalized = normalizeInviteCode(value, maxLength)
  const isLengthValid = normalized.length >= minLength && normalized.length <= maxLength

  const lengthError =
    touched && !readOnly && normalized.length > 0 && normalized.length < minLength
      ? `Mã mời lớp cần từ ${minLength} đến ${maxLength} ký tự chữ in hoa hoặc chữ số.`
      : null

  const activeError = error ?? clipboardError ?? lengthError

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly || disabled) return
    setClipboardError(null)
    onValueChange(normalizeInviteCode(event.target.value, maxLength))
  }

  const handlePasteEvent = (event: React.ClipboardEvent<HTMLInputElement>) => {
    if (readOnly || disabled) return
    const text = event.clipboardData.getData("text")
    if (!text) return
    event.preventDefault()
    setClipboardError(null)
    onValueChange(normalizeInviteCode(text, maxLength))
  }

  const handlePasteButton = async () => {
    if (readOnly || disabled) return
    setClipboardError(null)
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
        setClipboardError("Trình duyệt chưa hỗ trợ dán tự động. Hãy nhấn Ctrl+V trong ô nhập.")
        return
      }
      const clipText = await navigator.clipboard.readText()
      const cleaned = normalizeInviteCode(clipText, maxLength)
      if (!cleaned) {
        setClipboardError("Bộ nhớ tạm không chứa mã lớp hợp lệ.")
        return
      }
      onValueChange(cleaned)
    } catch {
      setClipboardError("Không thể đọc bộ nhớ tạm. Hãy nhấn Ctrl+V trực tiếp vào ô mã.")
    }
  }

  const handleCopyButton = async () => {
    if (!normalized) return
    setClipboardError(null)
    try {
      if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
        setClipboardError("Trình duyệt không hỗ trợ sao chép tự động.")
        return
      }
      await navigator.clipboard.writeText(normalized)
      setCopied(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800)
    } catch {
      setClipboardError("Không thể sao chép mã vào bộ nhớ tạm.")
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && isLengthValid && onSubmitCode) {
      event.preventDefault()
      onSubmitCode(normalized)
    }
  }

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-foreground">
          {label}
        </label>
        <span
          className={cn(
            "metric-value tabular-nums text-[11px]",
            isLengthValid ? "text-domain-bio font-medium" : "text-muted-foreground",
          )}
        >
          {normalized.length} / {minLength}–{maxLength} ký tự
        </span>
      </div>

      <div
        className={cn(
          "flex h-11 w-full items-center gap-1.5 rounded-lg border bg-card px-2.5 transition-colors focus-within:ring-2 focus-within:ring-ring",
          activeError ? "border-destructive focus-within:ring-destructive" : "border-input",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <KeyRound
          className="size-4 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden="true"
        />

        <input
          id={inputId}
          type="text"
          value={normalized}
          readOnly={readOnly}
          disabled={disabled}
          maxLength={maxLength}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={placeholder}
          aria-invalid={Boolean(activeError)}
          aria-describedby={activeError || helperText ? feedbackId : undefined}
          onChange={handleChange}
          onPaste={handlePasteEvent}
          onBlur={() => setTouched(true)}
          onKeyDown={handleKeyDown}
          className="metric-value tabular-nums min-w-0 flex-1 bg-transparent py-2 text-base font-semibold uppercase tracking-[0.2em] text-foreground outline-none placeholder:text-xs placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-muted-foreground disabled:cursor-not-allowed"
        />

        <div className="flex shrink-0 items-center gap-1">
          {!readOnly && allowPaste && !disabled ? (
            <button
              type="button"
              onClick={handlePasteButton}
              aria-label="Dán mã mời từ bộ nhớ tạm"
              title="Dán mã"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ClipboardPaste className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="hidden sm:inline">Dán</span>
            </button>
          ) : null}

          {allowCopy && normalized.length > 0 ? (
            <button
              type="button"
              onClick={handleCopyButton}
              aria-label={copied ? "Đã sao chép mã mời" : "Sao chép mã mời"}
              title={copied ? "Đã sao chép" : "Sao chép mã"}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                copied
                  ? "border-domain-bio/40 bg-card text-domain-bio"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {copied ? (
                <Check className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Copy className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{copied ? "Đã chép" : "Chép"}</span>
            </button>
          ) : null}
        </div>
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
