"use client"

import * as React from "react"
import * as SliderPrimitive from "@radix-ui/react-slider"
import { cn, formatSI } from "@/lib/utils"

export type ScientificSliderScale = "linear" | "logarithmic"
export type ScientificSliderAccent = "bio" | "phy" | "che" | "primary"

const ACCENT_STYLES: Record<
  ScientificSliderAccent,
  { range: string; thumb: string; readout: string }
> = {
  primary: {
    range: "bg-primary-lip",
    thumb: "border-primary-lip",
    readout: "text-primary-text",
  },
  bio: {
    range: "bg-domain-bio",
    thumb: "border-domain-bio",
    readout: "text-domain-bio",
  },
  phy: {
    range: "bg-domain-phy",
    thumb: "border-domain-phy",
    readout: "text-domain-phy-text",
  },
  che: {
    range: "bg-domain-che",
    thumb: "border-domain-che",
    readout: "text-domain-che-text",
  },
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  "-": "⁻",
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
}

function toSuperscript(exp: number): string {
  return String(exp)
    .split("")
    .map((ch) => SUPERSCRIPT_MAP[ch] ?? ch)
    .join("")
}

function formatLogTickLabel(val: number): string {
  if (val <= 0 || !Number.isFinite(val)) return String(val)
  const exp = Math.log10(val)
  if (Math.abs(exp - Math.round(exp)) < 1e-6) {
    return `10${toSuperscript(Math.round(exp))}`
  }
  return formatSI(val, "", { decimals: 1, scientific: true })
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val))
}

const LOG_INTERNAL_MAX = 1000

export interface PScientificSliderProps {
  id?: string
  label: string
  value: number
  onValueChange: (value: number) => void
  onValueCommit?: (value: number) => void
  min: number
  max: number
  step?: number
  scale?: ScientificSliderScale
  unit?: string
  decimals?: number
  scientificNotation?: boolean
  ticks?: number[] | number
  showTickLabels?: boolean
  accent?: ScientificSliderAccent
  disabled?: boolean
  formatValue?: (value: number) => string
  description?: string
  className?: string
}

/**
 * Calibrated laboratory range slider supporting both linear and logarithmic (e.g. 10^-5 to 10^-2)
 * scales, fine ruler tick marks, SI unit aria-valuetext, and Pixel-1 instant drag response.
 */
export function PScientificSlider({
  id,
  label,
  value,
  onValueChange,
  onValueCommit,
  min,
  max,
  step = 0.1,
  scale = "linear",
  unit = "",
  decimals = 2,
  scientificNotation,
  ticks,
  showTickLabels = true,
  accent = "primary",
  disabled = false,
  formatValue,
  description,
  className,
}: PScientificSliderProps) {
  const autoId = React.useId()
  const labelId = id ? `${id}-label` : `${autoId}-label`
  const isLog = scale === "logarithmic" && min > 0 && max > min
  const useScientific = scientificNotation ?? isLog
  const accentStyle = ACCENT_STYLES[accent]

  const safeValue = Number.isFinite(value) ? clamp(value, min, max) : min

  const logMin = isLog ? Math.log10(min) : 0
  const logMax = isLog ? Math.log10(max) : 1
  const logSpan = Math.max(logMax - logMin, 1e-9)

  const valueToSliderPos = React.useCallback(
    (v: number): number => {
      const clamped = clamp(v, min, max)
      if (!isLog) return clamped
      const ratio = (Math.log10(clamped) - logMin) / logSpan
      return clamp(Math.round(ratio * LOG_INTERNAL_MAX), 0, LOG_INTERNAL_MAX)
    },
    [isLog, logMin, logSpan, max, min],
  )

  const sliderPosToValue = React.useCallback(
    (pos: number): number => {
      if (!isLog) return clamp(pos, min, max)
      const ratio = clamp(pos / LOG_INTERNAL_MAX, 0, 1)
      const raw = 10 ** (logMin + ratio * logSpan)
      return clamp(raw, min, max)
    },
    [isLog, logMin, logSpan, max, min],
  )

  const displayText = React.useMemo(() => {
    if (formatValue) return formatValue(safeValue)
    return formatSI(safeValue, unit, { decimals, scientific: useScientific })
  }, [decimals, formatValue, safeValue, unit, useScientific])

  const majorTicks = React.useMemo(() => {
    if (Array.isArray(ticks) && ticks.length > 0) {
      return ticks.filter((t) => Number.isFinite(t) && t >= min && t <= max)
    }

    if (isLog) {
      const startExp = Math.ceil(logMin - 1e-9)
      const endExp = Math.floor(logMax + 1e-9)
      const powers: number[] = []
      for (let e = startExp; e <= endExp; e += 1) {
        powers.push(10 ** e)
      }
      if (powers.length >= 2) return powers
    }

    const count = typeof ticks === "number" && ticks >= 2 ? Math.min(ticks, 11) : 5
    const generated: number[] = []
    for (let i = 0; i < count; i += 1) {
      const ratio = i / (count - 1)
      generated.push(isLog ? 10 ** (logMin + ratio * logSpan) : min + ratio * (max - min))
    }
    return generated
  }, [isLog, logMax, logMin, logSpan, max, min, ticks])

  const tickMarkers = React.useMemo(() => {
    const span = Math.max(max - min, 1e-9)
    return majorTicks.map((tickVal) => {
      const pct = isLog
        ? ((Math.log10(tickVal) - logMin) / logSpan) * 100
        : ((tickVal - min) / span) * 100
      return {
        value: tickVal,
        pct: clamp(pct, 0, 100),
        label: isLog
          ? formatLogTickLabel(tickVal)
          : formatSI(tickVal, "", { decimals: Number.isInteger(tickVal) ? 0 : Math.min(decimals, 1) }),
      }
    })
  }, [decimals, isLog, logMin, logSpan, majorTicks, max, min])

  const minorTickPcts = React.useMemo(() => {
    const minor: number[] = []
    for (let i = 0; i < tickMarkers.length - 1; i += 1) {
      const curr = tickMarkers[i]
      const next = tickMarkers[i + 1]
      if (!curr || !next) continue
      const mid = (curr.pct + next.pct) / 2
      minor.push(mid)
    }
    return minor
  }, [tickMarkers])

  const handleSliderChange = (vals: number[]) => {
    const nextPos = vals[0]
    if (nextPos === undefined) return
    onValueChange(sliderPosToValue(nextPos))
  }

  const handleSliderCommit = (vals: number[]) => {
    if (!onValueCommit) return
    const nextPos = vals[0]
    if (nextPos === undefined) return
    onValueCommit(sliderPosToValue(nextPos))
  }

  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label
          id={labelId}
          htmlFor={id}
          className="text-xs font-medium text-foreground"
        >
          {label}
        </label>
        <output
          htmlFor={id}
          className={cn("metric-value tabular-nums text-sm font-semibold", accentStyle.readout)}
        >
          {displayText}
        </output>
      </div>

      {description ? (
        <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
      ) : null}

      <div className="flex flex-col gap-1.5 pt-1">
        <SliderPrimitive.Root
          id={id}
          min={isLog ? 0 : min}
          max={isLog ? LOG_INTERNAL_MAX : max}
          step={isLog ? 1 : step}
          value={[valueToSliderPos(safeValue)]}
          onValueChange={handleSliderChange}
          onValueCommit={handleSliderCommit}
          disabled={disabled}
          aria-labelledby={labelId}
          className="relative flex w-full touch-none select-none items-center py-1"
        >
          <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
            <SliderPrimitive.Range
              className={cn("absolute h-full transition-none", accentStyle.range)}
            />
          </SliderPrimitive.Track>
          <SliderPrimitive.Thumb
            aria-label={label}
            aria-valuetext={displayText}
            className={cn(
              "relative block size-4 rounded-full border-2 bg-card shadow-xs transition-transform duration-75 before:absolute before:-inset-3 before:content-[''] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:scale-110 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none",
              accentStyle.thumb,
            )}
          />
        </SliderPrimitive.Root>

        {/* Fine calibrated ruler tick marks */}
        <div className="relative h-5 w-full select-none" aria-hidden="true">
          {minorTickPcts.map((pct, idx) => (
            <span
              key={`minor-${idx}`}
              className="absolute top-0 h-1.5 w-px -translate-x-1/2 bg-border"
              style={{ left: `${pct}%` }}
            />
          ))}
          {tickMarkers.map((tick, idx) => {
            const isFirst = idx === 0
            const isLast = idx === tickMarkers.length - 1
            return (
              <div
                key={`major-${tick.value}-${idx}`}
                className="absolute top-0 flex flex-col items-center"
                style={{
                  left: `${tick.pct}%`,
                  transform: isFirst
                    ? "translateX(0%)"
                    : isLast
                      ? "translateX(-100%)"
                      : "translateX(-50%)",
                }}
              >
                <span className="h-2 w-px bg-foreground/30" />
                {showTickLabels ? (
                  <span className="metric-value mt-0.5 whitespace-nowrap text-[10px] leading-none text-muted-foreground">
                    {tick.label}
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
