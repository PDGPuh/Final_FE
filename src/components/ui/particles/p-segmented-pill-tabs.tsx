"use client"

import * as React from "react"
import { motion, useReducedMotion } from "framer-motion"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

export interface SegmentedPillTabOption<T extends string = string> {
  value: T
  label: string
  icon?: React.ReactNode
  badge?: string | number
  disabled?: boolean
}

export interface PSegmentedPillTabsProps<T extends string = string> {
  options: readonly SegmentedPillTabOption<T>[]
  value: T
  onValueChange: (value: T) => void
  layoutId?: string
  ariaLabel?: string
  size?: "sm" | "md"
  fullWidth?: boolean
  className?: string
}

/**
 * Warm stone segmented pill track (bg-muted) with a crisp sliding white active pill
 * powered by Framer Motion layoutId spring, with instant non-animated fallback when
 * OS or in-app reduced motion (NFR18) is active.
 */
export function PSegmentedPillTabs<T extends string = string>({
  options,
  value,
  onValueChange,
  layoutId,
  ariaLabel,
  size = "md",
  fullWidth = false,
  className,
}: PSegmentedPillTabsProps<T>) {
  const autoId = React.useId()
  const resolvedLayoutId = layoutId ?? `segmented-pill-${autoId}`

  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const buttonRefs = React.useRef<Array<HTMLButtonElement | null>>([])

  const focusAndSelect = (targetIdx: number) => {
    const option = options[targetIdx]
    if (!option || option.disabled) return
    onValueChange(option.value)
    buttonRefs.current[targetIdx]?.focus()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
    const enabledIndices = options
      .map((opt, idx) => (opt.disabled ? -1 : idx))
      .filter((idx) => idx >= 0)

    if (enabledIndices.length === 0) return

    const pos = enabledIndices.indexOf(currentIdx)
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault()
      const nextIdx = enabledIndices[(pos + 1) % enabledIndices.length]
      if (nextIdx !== undefined) focusAndSelect(nextIdx)
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault()
      const prevIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length]
      if (prevIdx !== undefined) focusAndSelect(prevIdx)
    } else if (event.key === "Home") {
      event.preventDefault()
      const firstIdx = enabledIndices[0]
      if (firstIdx !== undefined) focusAndSelect(firstIdx)
    } else if (event.key === "End") {
      event.preventDefault()
      const lastIdx = enabledIndices[enabledIndices.length - 1]
      if (lastIdx !== undefined) focusAndSelect(lastIdx)
    }
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-border/80 bg-muted p-1",
        fullWidth && "flex w-full",
        className,
      )}
    >
      {options.map((option, idx) => {
        const isActive = option.value === value

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[idx] = el
            }}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={option.disabled}
            onClick={() => {
              if (!option.disabled && option.value !== value) {
                onValueChange(option.value)
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, idx)}
            className={cn(
              "relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45",
              size === "sm" ? "px-3 py-1 text-xs" : "px-4 py-1.5 text-sm",
              fullWidth && "flex-1",
              isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {isActive ? (
              shouldReduceMotion ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-border/80 bg-card shadow-xs"
                />
              ) : (
                <motion.span
                  layoutId={resolvedLayoutId}
                  layout="position"
                  transition={{ type: "spring", stiffness: 320, damping: 29, mass: 0.9 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-md border border-border/80 bg-card shadow-xs"
                />
              )
            ) : null}

            <span className="relative z-10 inline-flex items-center gap-1.5">
              {option.icon ? <span className="shrink-0">{option.icon}</span> : null}
              <span>{option.label}</span>
              {option.badge !== undefined ? (
                <span className="metric-value tabular-nums text-[11px] text-muted-foreground">
                  {option.badge}
                </span>
              ) : null}
            </span>
          </button>
        )
      })}
    </div>
  )
}
