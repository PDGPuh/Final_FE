"use client"

import * as React from "react"
import { AlertTriangle, Clock, Lock } from "lucide-react"
import { cn, formatVNDate } from "@/lib/utils"

export type DeadlineWindowState = "OPEN" | "LATE" | "CLOSED"

export interface PServerCountdownChipProps {
  dueAt: Date | string | number
  closeAt?: Date | string | number | null
  serverOffsetMs?: number
  initialNowMs?: number
  showTargetDate?: boolean
  onStateChange?: (state: DeadlineWindowState) => void
  className?: string
}

function toTimestampMs(value: Date | string | number | null | undefined): number {
  if (value === null || value === undefined) return Number.NaN
  const ms = value instanceof Date ? value.getTime() : new Date(value).getTime()
  return Number.isFinite(ms) ? ms : Number.NaN
}

function formatDuration(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000))
  const days = Math.floor(totalSeconds / 86_400)
  const hours = Math.floor((totalSeconds % 86_400) / 3_600)
  const minutes = Math.floor((totalSeconds % 3_600) / 60)
  const seconds = totalSeconds % 60

  const hh = String(hours).padStart(2, "0")
  const mm = String(minutes).padStart(2, "0")
  const ss = String(seconds).padStart(2, "0")

  if (days > 0) {
    return `${days} ngày ${hh}:${mm}:${ss}`
  }
  return `${hh}:${mm}:${ss}`
}

function resolveDeadlineState(nowMs: number, dueMs: number, closeMs: number): DeadlineWindowState {
  if (Number.isNaN(dueMs)) return "CLOSED"
  if (nowMs < dueMs) return "OPEN"
  const effectiveCloseMs = Number.isNaN(closeMs) ? dueMs : Math.max(closeMs, dueMs)
  if (nowMs < effectiveCloseMs) return "LATE"
  return "CLOSED"
}

/**
 * Server-clock-offset live deadline chip displaying due_at / close_at countdowns,
 * transitioning cleanly into "Nộp muộn (LATE)" and "Đã đóng" (BR11).
 */
export function PServerCountdownChip({
  dueAt,
  closeAt,
  serverOffsetMs = 0,
  initialNowMs,
  showTargetDate = false,
  onStateChange,
  className,
}: PServerCountdownChipProps) {
  const dueMs = toTimestampMs(dueAt)
  const parsedCloseMs = toTimestampMs(closeAt)
  const effectiveCloseMs = Number.isNaN(parsedCloseMs)
    ? dueMs
    : Math.max(parsedCloseMs, dueMs)

  const [nowMs, setNowMs] = React.useState<number | null>(() =>
    typeof initialNowMs === "number" && Number.isFinite(initialNowMs)
      ? initialNowMs + serverOffsetMs
      : null,
  )

  React.useEffect(() => {
    const syncNow = () => {
      const current = Date.now() + serverOffsetMs
      setNowMs(current)
      return current
    }

    const first = syncNow()
    if (!Number.isNaN(effectiveCloseMs) && first >= effectiveCloseMs) {
      return
    }

    const timerId = window.setInterval(() => {
      const current = syncNow()
      if (!Number.isNaN(effectiveCloseMs) && current >= effectiveCloseMs) {
        window.clearInterval(timerId)
      }
    }, 1000)

    return () => window.clearInterval(timerId)
  }, [effectiveCloseMs, serverOffsetMs])

  const windowState: DeadlineWindowState | null =
    nowMs === null ? null : resolveDeadlineState(nowMs, dueMs, effectiveCloseMs)

  const prevStateRef = React.useRef<DeadlineWindowState | null>(null)
  React.useEffect(() => {
    if (windowState && prevStateRef.current !== windowState) {
      prevStateRef.current = windowState
      onStateChange?.(windowState)
    }
  }, [onStateChange, windowState])

  if (Number.isNaN(dueMs)) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground",
          className,
        )}
      >
        <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Không giới hạn thời gian</span>
      </span>
    )
  }

  // Deterministic SSR pre-hydration readout pinned to Asia/Ho_Chi_Minh
  if (nowMs === null || windowState === null) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground",
          className,
        )}
      >
        <Clock className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
        <span className="text-muted-foreground">Hạn nộp:</span>
        <span className="metric-value tabular-nums">{formatVNDate(dueMs, { withTime: true })}</span>
      </span>
    )
  }

  const remainingToDue = Math.max(0, dueMs - nowMs)
  const remainingToClose = Math.max(0, effectiveCloseMs - nowMs)
  const isUrgent = windowState === "OPEN" && remainingToDue <= 3_600_000

  return (
    <div
      role="timer"
      aria-live="off"
      data-deadline-state={windowState}
      title={`Hạn nộp: ${formatVNDate(dueMs, { withTime: true })}${
        effectiveCloseMs > dueMs
          ? ` · Đóng cổng: ${formatVNDate(effectiveCloseMs, { withTime: true })}`
          : ""
      }`}
      className={cn(
        "inline-flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground",
        className,
      )}
    >
      {windowState === "OPEN" ? (
        <>
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              isUrgent ? "bg-domain-phy" : "bg-domain-bio",
            )}
          />
          <Clock
            className={cn(
              "size-3.5 shrink-0",
              isUrgent ? "text-domain-phy-text" : "text-muted-foreground",
            )}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="text-muted-foreground">Còn lại</span>
          <span
            className={cn(
              "metric-value tabular-nums font-semibold",
              isUrgent ? "text-domain-phy-text" : "text-foreground",
            )}
          >
            {formatDuration(remainingToDue)}
          </span>
        </>
      ) : windowState === "LATE" ? (
        <>
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-domain-phy" />
          <AlertTriangle
            className="size-3.5 shrink-0 text-domain-phy-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="font-semibold text-domain-phy-text">Nộp muộn</span>
          <span className="text-muted-foreground">· Đóng sau</span>
          <span className="metric-value tabular-nums font-semibold text-domain-phy-text">
            {formatDuration(remainingToClose)}
          </span>
        </>
      ) : (
        <>
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-destructive" />
          <Lock
            className="size-3.5 shrink-0 text-destructive"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="font-semibold text-destructive">Đã đóng</span>
        </>
      )}

      {showTargetDate ? (
        <span className="metric-value tabular-nums border-l border-border pl-2 text-[11px] text-muted-foreground">
          {formatVNDate(windowState === "LATE" ? effectiveCloseMs : dueMs, { withTime: true })}
        </span>
      ) : null}
    </div>
  )
}
