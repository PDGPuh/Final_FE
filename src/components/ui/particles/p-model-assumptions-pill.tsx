"use client"

import * as React from "react"
import { Info } from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export interface ModelAssumptionBound {
  parameter: string
  range: string
  unit?: string
}

export interface PModelAssumptionsPillProps {
  triggerLabel?: string
  title?: string
  modelCode?: string
  formula?: string
  formulaCaption?: string
  bounds: readonly ModelAssumptionBound[]
  limitations: readonly string[]
  align?: "start" | "center" | "end"
  side?: "top" | "right" | "bottom" | "left"
  className?: string
}

/**
 * Quiet subtle outline trigger opening a crisp white Popover detailing
 * governing formula, valid parameter bounds, and scientific limitations (BR06-07).
 */
export function PModelAssumptionsPill({
  triggerLabel = "Giả định mô hình",
  title = "Giả định & giới hạn mô hình",
  modelCode,
  formula,
  formulaCaption,
  bounds,
  limitations,
  align = "end",
  side = "bottom",
  className,
}: PModelAssumptionsPillProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            className,
          )}
        >
          <Info className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{triggerLabel}</span>
        </button>
      </PopoverTrigger>

      <PopoverContent
        align={align}
        side={side}
        className="w-80 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-md sm:w-96"
      >
        <div className="flex flex-col gap-3.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            {modelCode ? (
              <span className="metric-value rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                {modelCode}
              </span>
            ) : null}
          </div>

          {formula ? (
            <div className="flex flex-col gap-1 rounded-lg border border-border bg-background px-3 py-2">
              <p className="metric-value text-sm font-semibold text-foreground">{formula}</p>
              {formulaCaption ? (
                <p className="text-xs leading-relaxed text-muted-foreground">{formulaCaption}</p>
              ) : null}
            </div>
          ) : null}

          {bounds.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Miền giá trị hợp lệ
              </p>
              <dl className="flex flex-col divide-y divide-border border-y border-border">
                {bounds.map((bound) => (
                  <div
                    key={`${bound.parameter}-${bound.range}`}
                    className="flex items-center justify-between gap-3 py-1.5 text-xs"
                  >
                    <dt className="text-muted-foreground">{bound.parameter}</dt>
                    <dd className="metric-value font-medium text-foreground">
                      {bound.range}
                      {bound.unit ? ` ${bound.unit}` : ""}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}

          {limitations.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                Giới hạn khoa học
              </p>
              <ul className="flex flex-col gap-1.5">
                {limitations.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
