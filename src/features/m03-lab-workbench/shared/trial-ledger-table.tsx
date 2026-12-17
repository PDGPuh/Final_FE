"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRight, CheckCircle2, ClipboardList, Lock } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import type { SimLabCode } from "@/engines/sim/types"
import type { SimulationTrialRun } from "@/lib/api/contracts"
import { cn, formatSI, formatVNDate } from "@/lib/utils"

interface TrialColumn {
  key: string
  label: string
  align?: "left" | "right"
  render: (trial: SimulationTrialRun, index: number) => React.ReactNode
}

function getNum(record: Record<string, number | string>, key: string): number {
  const val = record[key]
  return typeof val === "number" ? val : Number(val)
}

function getColumnsForLab(labCode: SimLabCode): readonly TrialColumn[] {
  switch (labCode) {
    case "PHY01":
      return [
        {
          key: "u",
          label: "U (V)",
          align: "right",
          render: (t) => (
            <span className="metric-value">{formatSI(getNum(t.inputs, "voltageV"), "V", { decimals: 1 })}</span>
          ),
        },
        {
          key: "r",
          label: "R (Ω)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "resistanceOhm"), "Ω", { decimals: 0 })}
            </span>
          ),
        },
        {
          key: "i",
          label: "I (A)",
          align: "right",
          render: (t) => (
            <span className="metric-value font-semibold text-foreground">
              {formatSI(getNum(t.outputs, "currentA"), "A", { decimals: 3 })}
            </span>
          ),
        },
      ]
    case "PHY02":
      return [
        {
          key: "l",
          label: "L (m)",
          align: "right",
          render: (t) => (
            <span className="metric-value">{formatSI(getNum(t.inputs, "lengthM"), "m", { decimals: 2 })}</span>
          ),
        },
        {
          key: "g",
          label: "g (m/s²)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "gravityMs2"), "m/s²", { decimals: 2 })}
            </span>
          ),
        },
        {
          key: "theta",
          label: "θ₀ (°)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "initialAngleDeg"), "°", { decimals: 0 })}
            </span>
          ),
        },
        {
          key: "t",
          label: "T (s)",
          align: "right",
          render: (t) => (
            <span className="metric-value font-semibold text-foreground">
              {formatSI(getNum(t.outputs, "periodS"), "s", { decimals: 3 })}
            </span>
          ),
        },
      ]
    case "CHE01":
      return [
        {
          key: "sub",
          label: "Chất",
          align: "left",
          render: (t) => (
            <span className="metric-value font-medium text-foreground">
              {String(t.inputs.substance ?? "—")}
            </span>
          ),
        },
        {
          key: "c",
          label: "C (mol/L)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "concentrationM"), "mol/L", { decimals: 1, scientific: true })}
            </span>
          ),
        },
        {
          key: "ph",
          label: "pH (25 °C)",
          align: "right",
          render: (t) => (
            <span className="metric-value font-semibold text-foreground">
              {formatSI(getNum(t.outputs, "pH"), "", { decimals: 2 })}
            </span>
          ),
        },
      ]
    case "CHE02":
      return [
        {
          key: "c1",
          label: "C₁ (M)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "initialConcentrationM"), "M", { decimals: 2 })}
            </span>
          ),
        },
        {
          key: "v1v2",
          label: "V₁ → V₂ (L)",
          align: "right",
          render: (t) => (
            <span className="metric-value">
              {formatSI(getNum(t.inputs, "initialVolumeL"), "", { decimals: 2 })} →{" "}
              {formatSI(getNum(t.inputs, "finalVolumeL"), "L", { decimals: 2 })}
            </span>
          ),
        },
        {
          key: "c2",
          label: "C₂ (M)",
          align: "right",
          render: (t) => (
            <span className="metric-value font-semibold text-foreground">
              {formatSI(getNum(t.outputs, "finalConcentrationM"), "M", { decimals: 3 })}
            </span>
          ),
        },
      ]
  }
}

export interface TrialLedgerTableProps {
  labCode: SimLabCode
  trials: readonly SimulationTrialRun[]
  isGuest?: boolean
  isLoading?: boolean
  maxRows?: number
  className?: string
}

export function TrialLedgerTable({
  labCode,
  trials,
  isGuest = false,
  isLoading = false,
  maxRows = 6,
  className,
}: TrialLedgerTableProps) {
  const columns = React.useMemo(() => getColumnsForLab(labCode), [labCode])
  const displayed = trials.slice(0, maxRows)

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Bảng ghi mốc đo
          </h3>
          <span className="metric-value text-xs text-muted-foreground">
            {trials.length} mốc
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
          <span>Đã xác thực</span>
        </span>
      </div>

      {isGuest ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-3.5 text-xs text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <div className="flex flex-col gap-1">
            <p className="font-medium text-foreground">
              Chế độ dùng thử (Khách) không lưu sổ đo
            </p>
            <p className="leading-relaxed">
              Đăng nhập để lưu các mốc đo xác thực, so sánh dữ liệu và đính kèm vào báo cáo thực hành.
            </p>
          </div>
        </div>
      ) : isLoading ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
          <Skeleton className="h-5 w-full rounded-md" />
          <Skeleton className="h-5 w-4/5 rounded-md" />
          <Skeleton className="h-5 w-3/4 rounded-md" />
        </div>
      ) : displayed.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-6 text-center">
          <ClipboardList className="size-5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <p className="text-xs font-medium text-foreground">Chưa có mốc đo nào được ghi</p>
          <p className="text-xs text-muted-foreground">
            Điều chỉnh thông số và nhấn <strong>Ghi mốc đo</strong> để lưu vào bảng đo.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="whitespace-nowrap px-3 py-2 font-medium">#</th>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={cn(
                      "whitespace-nowrap px-3 py-2 font-medium",
                      col.align === "right" ? "text-right" : "text-left",
                    )}
                  >
                    {col.label}
                  </th>
                ))}
                <th className="hidden whitespace-nowrap px-3 py-2 text-right font-medium sm:table-cell">
                  Ghi lúc
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {displayed.map((trial, idx) => (
                <tr key={trial.runId} className="transition-colors hover:bg-muted/40">
                  <td className="metric-value whitespace-nowrap px-3 py-2 text-muted-foreground">
                    #{trials.length - idx}
                  </td>
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "whitespace-nowrap px-3 py-2",
                        col.align === "right" ? "text-right" : "text-left",
                      )}
                    >
                      {col.render(trial, idx)}
                    </td>
                  ))}
                  <td className="metric-value hidden whitespace-nowrap px-3 py-2 text-right text-[11px] text-muted-foreground sm:table-cell">
                    {formatVNDate(trial.recordedAt, { withTime: true })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!isGuest ? (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <Link
            href={`/data-compare?lab=${labCode}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
          >
            <span>So sánh các lần đo</span>
            <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
          {trials.length > maxRows ? (
            <span className="metric-value text-[11px] text-muted-foreground">
              Hiển thị {maxRows}/{trials.length} mốc mới nhất
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
