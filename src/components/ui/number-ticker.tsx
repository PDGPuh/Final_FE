"use client"

import * as React from "react"
import { useReducedMotion } from "framer-motion"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

export interface NumberTickerProps {
  value: number
  durationMs?: number
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
}

/**
 * Restrained server-verified KPI counter (M09 XP Ledger).
 * Respects BOTH OS prefers-reduced-motion AND the in-app NFR18 toggle.
 */
export function NumberTicker({
  value,
  durationMs = 450,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
}: NumberTickerProps) {
  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const [animatedValue, setAnimatedValue] = React.useState<number>(value)
  const previousValueRef = React.useRef<number>(value)

  React.useEffect(() => {
    if (!Number.isFinite(value) || shouldReduceMotion) {
      previousValueRef.current = value
      return
    }

    const startValue = previousValueRef.current
    const delta = value - startValue
    if (delta === 0) return

    let frameId = 0
    const startTime = performance.now()

    const tick = (now: number) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / durationMs, 1)
      const eased = 1 - (1 - progress) ** 3
      const next = startValue + delta * eased
      setAnimatedValue(next)
      if (progress < 1) {
        frameId = requestAnimationFrame(tick)
      } else {
        setAnimatedValue(value)
        previousValueRef.current = value
      }
    }

    frameId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameId)
  }, [value, durationMs, shouldReduceMotion])

  const shownValue = shouldReduceMotion || !Number.isFinite(value) ? value : animatedValue

  const formatted = Number.isFinite(shownValue)
    ? new Intl.NumberFormat("vi-VN", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(shownValue)
    : "—"

  return (
    <span className={cn("metric-value tabular-nums", className)}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  )
}
