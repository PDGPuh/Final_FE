"use client"

import * as React from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

export interface LabProcedureChecklistProps {
  labCode: string
  steps: readonly string[]
}

/**
 * Interactive checkable experiment procedure list for Physics & Chemistry workbenches,
 * plus a one-click jump into the Student App Tutorial (Step 02: Lab Practice & Recording).
 */
export function LabProcedureChecklist({ labCode, steps }: LabProcedureChecklistProps) {
  const [checkedState, setCheckedState] = React.useState<{
    labCode: string
    indices: Record<number, boolean>
  }>({ labCode, indices: {} })

  const activeChecked = checkedState.labCode === labCode ? checkedState.indices : {}
  const doneCount = steps.filter((_, idx) => Boolean(activeChecked[idx])).length

  const toggleStep = (idx: number) => {
    setCheckedState({
      labCode,
      indices: {
        ...activeChecked,
        [idx]: !activeChecked[idx],
      },
    })
  }

  return (
    <div className="flex flex-col gap-3 p-5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold text-foreground">Các bước khảo sát</h3>
        <span className="metric-value rounded-md bg-[#F5F3EC] px-1.5 py-0.5 text-[11px] font-semibold text-domain-bio">
          {doneCount}/{steps.length}
        </span>
      </div>

      <ol className="flex flex-col gap-2">
        {steps.map((step, idx) => {
          const done = Boolean(activeChecked[idx])
          return (
            <li key={idx}>
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                onClick={() => toggleStep(idx)}
                className={cn(
                  "flex w-full items-start gap-2.5 rounded-lg p-1.5 text-left leading-relaxed transition-colors hover:bg-[#FAF9F5]",
                  done ? "text-muted-foreground line-through" : "text-foreground",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "metric-value mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border text-[10px] font-bold transition-colors",
                    done
                      ? "border-domain-bio bg-domain-bio text-white"
                      : "border-border bg-[#F5F3EC] text-foreground",
                  )}
                >
                  {done ? <Check className="size-3" strokeWidth={2.5} /> : idx + 1}
                </span>
                <span>{step}</span>
              </button>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
