import * as React from "react"
import { ArrowDownLeft, ArrowUpRight, RotateCcw, type LucideIcon } from "lucide-react"
import { cn, formatVNDate } from "@/lib/utils"

export type XpLedgerEntryType = "CREDIT" | "REVERSAL" | "RESTORE"

interface XpEntryStyle {
  label: string
  icon: LucideIcon
  dotClassName: string
  amountClassName: string
  iconClassName: string
  sign: "+" | "-"
}

const ENTRY_STYLE_MAP: Record<XpLedgerEntryType, XpEntryStyle> = {
  CREDIT: {
    label: "Cộng XP",
    icon: ArrowUpRight,
    dotClassName: "bg-domain-bio",
    amountClassName: "text-domain-bio",
    iconClassName: "text-domain-bio",
    sign: "+",
  },
  REVERSAL: {
    label: "Thu hồi XP",
    icon: ArrowDownLeft,
    dotClassName: "bg-destructive",
    amountClassName: "text-destructive",
    iconClassName: "text-destructive",
    sign: "-",
  },
  RESTORE: {
    label: "Khôi phục XP",
    icon: RotateCcw,
    dotClassName: "bg-domain-che",
    amountClassName: "text-domain-che-text",
    iconClassName: "text-domain-che-text",
    sign: "+",
  },
}

export interface PXpLedgerRowProps {
  entryType: XpLedgerEntryType
  deltaXp: number
  reason: string
  referenceCode?: string
  createdAt: Date | string | number
  balanceAfter?: number
  className?: string
}

/**
 * Immutable hairline read-only XP audit row (BR29).
 * Uses tabular-nums signed amounts, directional icons, and crisp semantic text
 * with zero pastel pills and zero edit/delete actions.
 */
export function PXpLedgerRow({
  entryType,
  deltaXp,
  reason,
  referenceCode,
  createdAt,
  balanceAfter,
  className,
}: PXpLedgerRowProps) {
  const style = ENTRY_STYLE_MAP[entryType]
  const Icon = style.icon

  const absDelta = Number.isFinite(deltaXp) ? Math.abs(Math.trunc(deltaXp)) : 0
  const effectiveSign =
    entryType === "REVERSAL" ? "-" : deltaXp < 0 ? "-" : style.sign
  const formattedDelta = `${effectiveSign}${absDelta.toLocaleString("vi-VN")} XP`
  const formattedDate = formatVNDate(createdAt, { withTime: true })

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 border-b border-border bg-transparent py-3 last:border-b-0",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card"
        >
          <Icon className={cn("size-3.5", style.iconClassName)} strokeWidth={1.75} />
        </span>

        <div className="flex min-w-0 flex-col gap-1">
          <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">{reason}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground/80">
              <span
                aria-hidden="true"
                className={cn("size-1.5 shrink-0 rounded-full", style.dotClassName)}
              />
              <span>{style.label}</span>
            </span>
            <span aria-hidden="true">·</span>
            <time className="metric-value tabular-nums">{formattedDate}</time>
            {referenceCode ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="metric-value text-[11px]">{referenceCode}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        <span
          className={cn(
            "metric-value tabular-nums text-sm font-semibold",
            style.amountClassName,
          )}
        >
          {formattedDelta}
        </span>
        {typeof balanceAfter === "number" && Number.isFinite(balanceAfter) ? (
          <span className="metric-value tabular-nums text-[11px] text-muted-foreground">
            Số dư: {Math.trunc(balanceAfter).toLocaleString("vi-VN")} XP
          </span>
        ) : null}
      </div>
    </div>
  )
}
