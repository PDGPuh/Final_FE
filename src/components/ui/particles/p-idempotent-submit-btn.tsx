"use client"

import * as React from "react"
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Send } from "lucide-react"
import { Button, type ButtonProps } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type IdempotentSubmitStatus = "IDLE" | "SUBMITTING" | "RETRY" | "CONFIRMED"

export interface IdempotentSubmitReceipt {
  receiptId?: string
  confirmed?: boolean
}

export interface PIdempotentSubmitBtnProps {
  onSubmit: (idempotencyKey: string) => Promise<void | IdempotentSubmitReceipt>
  intentSignature?: string
  label?: string
  submittingLabel?: string
  retryLabel?: string
  confirmedLabel?: string
  errorMessage?: string
  disabled?: boolean
  showKeyDebug?: boolean
  size?: ButtonProps["size"]
  onStatusChange?: (status: IdempotentSubmitStatus, idempotencyKey: string | null) => void
  onError?: (error: unknown, idempotencyKey: string) => void
  className?: string
  buttonClassName?: string
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16)
    crypto.getRandomValues(bytes)
    const b6 = bytes[6] ?? 0
    const b8 = bytes[8] ?? 0
    bytes[6] = (b6 & 0x0f) | 0x40
    bytes[8] = (b8 & 0x3f) | 0x80
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
  }
  const ts = Date.now().toString(16).padStart(12, "0")
  const rand = Math.floor(Math.random() * 0xffffffff)
    .toString(16)
    .padStart(8, "0")
  return `${rand}-0000-4000-8000-${ts}`
}

/**
 * Idempotent submission action managing a per-intent UUID idempotencyKey across
 * IDLE -> SUBMITTING -> RETRY -> CONFIRMED (NFR04, AT06).
 * Never fakes confirmation before the server resolves, and strictly reuses the exact
 * UUID key on network retry.
 */
export function PIdempotentSubmitBtn({
  onSubmit,
  intentSignature,
  label = "Nộp bài",
  submittingLabel = "Đang xác nhận...",
  retryLabel = "Thử gửi lại",
  confirmedLabel = "Đã xác nhận",
  errorMessage,
  disabled = false,
  showKeyDebug = false,
  size = "default",
  onStatusChange,
  onError,
  className,
  buttonClassName,
}: PIdempotentSubmitBtnProps) {
  const [status, setStatus] = React.useState<IdempotentSubmitStatus>("IDLE")
  const [activeKey, setActiveKey] = React.useState<string | null>(null)
  const [receiptId, setReceiptId] = React.useState<string | null>(null)
  const [internalError, setInternalError] = React.useState<string | null>(null)

  const keyRef = React.useRef<string | null>(null)
  const inFlightRef = React.useRef(false)
  const prevIntentRef = React.useRef<string | undefined>(intentSignature)
  const mountedRef = React.useRef(true)

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  React.useEffect(() => {
    if (prevIntentRef.current !== intentSignature) {
      prevIntentRef.current = intentSignature
      if (!inFlightRef.current) {
        keyRef.current = null
        setActiveKey(null)
        setReceiptId(null)
        setInternalError(null)
        setStatus("IDLE")
        onStatusChange?.("IDLE", null)
      }
    }
  }, [intentSignature, onStatusChange])

  const transition = React.useCallback(
    (next: IdempotentSubmitStatus, key: string | null) => {
      setStatus(next)
      setActiveKey(key)
      onStatusChange?.(next, key)
    },
    [onStatusChange],
  )

  const handleClick = async () => {
    if (disabled || inFlightRef.current || status === "CONFIRMED") return

    inFlightRef.current = true
    setInternalError(null)

    // Reuse exact UUID key on RETRY; allocate fresh key only for a new IDLE intent.
    const key = status === "RETRY" && keyRef.current ? keyRef.current : generateIdempotencyKey()
    keyRef.current = key
    transition("SUBMITTING", key)

    try {
      const result = await onSubmit(key)
      if (!mountedRef.current) return

      if (result && result.confirmed === false) {
        setInternalError("Máy chủ chưa xác nhận biên nhận. Nhấn thử lại để gửi cùng mã giao dịch.")
        transition("RETRY", key)
      } else {
        setReceiptId(result?.receiptId ?? null)
        transition("CONFIRMED", key)
      }
    } catch (err) {
      if (!mountedRef.current) return
      const fallbackMsg =
        err instanceof Error && err.message
          ? err.message
          : "Mất kết nối máy chủ. Thử gửi lại với cùng mã giao dịch an toàn."
      setInternalError(fallbackMsg)
      onError?.(err, key)
      transition("RETRY", key)
    } finally {
      inFlightRef.current = false
    }
  }

  const shownError = status === "RETRY" ? (errorMessage ?? internalError) : null
  const isBusy = status === "SUBMITTING"
  const isConfirmed = status === "CONFIRMED"

  return (
    <div className={cn("inline-flex flex-col gap-1.5", className)}>
      <Button
        type="button"
        variant={isConfirmed ? "outline" : "tactile"}
        size={size}
        disabled={disabled || isBusy || isConfirmed}
        aria-busy={isBusy}
        data-submit-status={status}
        onClick={handleClick}
        className={cn(
          isConfirmed &&
            "border-domain-bio/40 bg-card text-domain-bio opacity-100 disabled:opacity-100",
          buttonClassName,
        )}
      >
        {isBusy ? (
          <Loader2
            className="size-4 animate-spin motion-reduce:animate-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        ) : isConfirmed ? (
          <CheckCircle2 className="size-4 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
        ) : status === "RETRY" ? (
          <RefreshCw className="size-4" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
        )}

        <span>
          {isBusy
            ? submittingLabel
            : isConfirmed
              ? confirmedLabel
              : status === "RETRY"
                ? retryLabel
                : label}
        </span>
      </Button>

      {shownError ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{shownError}</span>
        </p>
      ) : null}

      {isConfirmed && receiptId ? (
        <p role="status" className="metric-value text-[11px] text-muted-foreground">
          Biên nhận: {receiptId}
        </p>
      ) : null}

      {showKeyDebug && activeKey ? (
        <p className="metric-value text-[10px] text-muted-foreground">
          Key: {activeKey.slice(0, 8)}…{activeKey.slice(-4)}
        </p>
      ) : null}
    </div>
  )
}
