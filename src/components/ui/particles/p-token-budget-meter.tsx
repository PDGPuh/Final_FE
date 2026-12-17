import * as React from "react"
import { AlertCircle, AlertTriangle } from "lucide-react"
import {
  countVietnameseWords,
  estimatePhoBertTokens,
  PHOBERT_MAX_TOKENS,
} from "@/lib/ai/token-budget"
import { cn } from "@/lib/utils"

export { countVietnameseWords, estimatePhoBertTokens, PHOBERT_MAX_TOKENS }

export interface PTokenBudgetMeterProps {
  text?: string
  tokenCount?: number
  wordCount?: number
  maxTokens?: number
  warningThreshold?: number
  compact?: boolean
  className?: string
}

/**
 * Vietnamese word & PhoBERT 256-token budget meter (MF05).
 * Surfaces crisp inline warnings cleanly before overflow without pastel surface clutter.
 */
export function PTokenBudgetMeter({
  text = "",
  tokenCount,
  wordCount,
  maxTokens = PHOBERT_MAX_TOKENS,
  warningThreshold = 0.85,
  compact = false,
  className,
}: PTokenBudgetMeterProps) {
  const resolvedWords =
    typeof wordCount === "number" && Number.isFinite(wordCount)
      ? Math.max(0, Math.trunc(wordCount))
      : countVietnameseWords(text)

  const resolvedTokens =
    typeof tokenCount === "number" && Number.isFinite(tokenCount)
      ? Math.max(0, Math.trunc(tokenCount))
      : estimatePhoBertTokens(text)

  const safeMax = Math.max(1, Math.trunc(maxTokens))
  const ratio = resolvedTokens / safeMax
  const fillPercent = Math.min(100, Math.max(0, ratio * 100))

  const isOverflow = resolvedTokens > safeMax
  const isWarning = !isOverflow && ratio >= warningThreshold
  const overflowAmount = Math.max(0, resolvedTokens - safeMax)

  const dotClass = isOverflow
    ? "bg-destructive"
    : isWarning
      ? "bg-domain-ai"
      : "bg-domain-bio"

  const barClass = isOverflow
    ? "bg-destructive"
    : isWarning
      ? "bg-domain-phy"
      : "bg-primary-lip"

  const counterClass = isOverflow
    ? "text-destructive font-semibold"
    : isWarning
      ? "text-domain-phy-text font-semibold"
      : "text-foreground font-medium"

  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", dotClass)} />
          <span>Giới hạn độ dài phản hồi</span>
          {!compact ? (
            <span className="metric-value tabular-nums text-muted-foreground">
              · {resolvedWords.toLocaleString("vi-VN")} từ
            </span>
          ) : null}
        </div>

        <span className={cn("metric-value tabular-nums", counterClass)}>
          {resolvedTokens.toLocaleString("vi-VN")} / {safeMax.toLocaleString("vi-VN")} token
        </span>
      </div>

      <div
        role="meter"
        aria-label="Ngân sách token PhoBERT"
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={resolvedTokens}
        aria-valuetext={`${resolvedTokens} trên ${safeMax} token (${resolvedWords} từ)`}
        className="relative h-1.5 w-full overflow-hidden rounded-full bg-border"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-150 ease-out motion-reduce:transition-none",
            barClass,
          )}
          style={{ width: `${fillPercent}%` }}
        />
      </div>

      {isOverflow ? (
        <p
          role="alert"
          className="flex items-start gap-1.5 text-xs font-medium text-destructive"
        >
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>
            Vượt giới hạn{" "}
            <span className="metric-value tabular-nums">+{overflowAmount}</span> token so với ngưỡng{" "}
            <span className="metric-value tabular-nums">{safeMax}</span> — hãy rút gọn câu trả lời
            trước khi gửi để trợ lý AI phân tích đầy đủ.
          </span>
        </p>
      ) : isWarning ? (
        <p
          role="status"
          className="flex items-start gap-1.5 text-xs font-medium text-domain-phy-text"
        >
          <AlertTriangle
            className="mt-0.5 size-3.5 shrink-0"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>
            Sắp chạm giới hạn <span className="metric-value tabular-nums">{safeMax}</span> token —
            hãy giữ lập luận khoa học cô đọng để phân tích chính xác nhất.
          </span>
        </p>
      ) : null}
    </div>
  )
}
