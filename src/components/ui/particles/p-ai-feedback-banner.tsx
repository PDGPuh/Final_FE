"use client"

import * as React from "react"
import {
  AlertTriangle,
  BookX,
  Compass,
  FileWarning,
  Flag,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  WifiOff,
  type LucideIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type AiReasonCode =
  | "OK"
  | "UNSUPPORTED_LESSON"
  | "INPUT_TOO_LONG"
  | "INSUFFICIENT_INPUT"
  | "LOW_CONFIDENCE"
  | "MODEL_UNAVAILABLE"
  | "POLICY_BLOCKED"

export interface AiReasonCodeMetadata {
  code: AiReasonCode
  shortLabelVi: string
  title: string
  defaultMessage: string
  dotClassName: string
  iconClassName: string
  icon: LucideIcon
  isAlertRole: boolean
  suggestRetry: boolean
}

export const AI_REASON_CODE_META: Record<AiReasonCode, AiReasonCodeMetadata> = {
  OK: {
    code: "OK",
    shortLabelVi: "Đã phân tích",
    title: "Gợi ý nhận diện khái niệm",
    defaultMessage:
      "Hệ thống đã phân tích lập luận khoa học của bạn. Hãy đối chiếu gợi ý bên dưới với dữ liệu thực nghiệm.",
    dotClassName: "bg-domain-bio",
    iconClassName: "text-foreground",
    icon: Compass,
    isAlertRole: false,
    suggestRetry: false,
  },
  UNSUPPORTED_LESSON: {
    code: "UNSUPPORTED_LESSON",
    shortLabelVi: "Chưa hỗ trợ",
    title: "Bài học chưa hỗ trợ gợi ý AI",
    defaultMessage:
      "Mô hình PhoBERT hiện chưa được huấn luyện tập lỗi khái niệm cho bài thí nghiệm này.",
    dotClassName: "bg-muted-foreground",
    iconClassName: "text-muted-foreground",
    icon: BookX,
    isAlertRole: false,
    suggestRetry: false,
  },
  INPUT_TOO_LONG: {
    code: "INPUT_TOO_LONG",
    shortLabelVi: "Vượt 256 token",
    title: "Nội dung vượt giới hạn 256 token",
    defaultMessage:
      "Câu trả lời vượt quá giới hạn xử lý của PhoBERT. Hãy rút gọn, tập trung vào hiện tượng và quy luật chính rồi thử lại.",
    dotClassName: "bg-domain-ai",
    iconClassName: "text-foreground",
    icon: FileWarning,
    isAlertRole: false,
    suggestRetry: true,
  },
  INSUFFICIENT_INPUT: {
    code: "INSUFFICIENT_INPUT",
    shortLabelVi: "Thiếu dữ kiện",
    title: "Cần thêm dữ kiện lập luận",
    defaultMessage:
      "Nội dung còn quá ngắn để phân tích lỗi khái niệm. Hãy nêu rõ điều kiện thí nghiệm và giải thích nguyên nhân.",
    dotClassName: "bg-domain-ai",
    iconClassName: "text-foreground",
    icon: HelpCircle,
    isAlertRole: false,
    suggestRetry: true,
  },
  LOW_CONFIDENCE: {
    code: "LOW_CONFIDENCE",
    shortLabelVi: "Độ tin cậy thấp",
    title: "Độ tin cậy phân tích thấp",
    defaultMessage:
      "Mô hình chưa đủ chắc chắn để kết luận lỗi khái niệm cụ thể. Hãy kiểm tra lại giả định mô hình hoặc trao đổi với giáo viên.",
    dotClassName: "bg-domain-ai",
    iconClassName: "text-foreground",
    icon: AlertTriangle,
    isAlertRole: false,
    suggestRetry: true,
  },
  MODEL_UNAVAILABLE: {
    code: "MODEL_UNAVAILABLE",
    shortLabelVi: "Tạm gián đoạn",
    title: "Dịch vụ AI tạm thời gián đoạn",
    defaultMessage:
      "Không thể kết nối đến máy chủ phân tích AI lúc này. Tiến trình thí nghiệm của bạn vẫn được giữ nguyên.",
    dotClassName: "bg-destructive",
    iconClassName: "text-destructive",
    icon: WifiOff,
    isAlertRole: true,
    suggestRetry: true,
  },
  POLICY_BLOCKED: {
    code: "POLICY_BLOCKED",
    shortLabelVi: "Tạm khóa chính sách",
    title: "Nội dung ngoài phạm vi hỗ trợ học tập",
    defaultMessage:
      "Hệ thống không thể xử lý yêu cầu này vì nội dung không phù hợp phạm vi thí nghiệm hoặc quy tắc an toàn học đường.",
    dotClassName: "bg-destructive",
    iconClassName: "text-destructive",
    icon: ShieldAlert,
    isAlertRole: true,
    suggestRetry: false,
  },
}

export const PERMANENT_AI_NON_GRADING_DISCLAIMER =
  "Gợi ý từ AI chỉ mang tính hỗ trợ học tập và nhận diện lỗi khái niệm, không phải điểm số và không thay thế đánh giá của giáo viên."

export interface PAiFeedbackBannerProps {
  reasonCode: AiReasonCode
  headline?: string
  feedbackText?: string
  misconceptionLabel?: string
  confidence?: number
  modelVersion?: string
  predictionId?: string
  disclaimer?: string
  variant?: "card" | "open"
  onRetry?: () => void
  isRetrying?: boolean
  onReportAi?: (predictionId?: string) => void
  retryLabel?: string
  reportLabel?: string
  className?: string
}

/**
 * Editorial AI Misconception Coach feedback surface covering all 7 AiReasonCodes.
 * Strictly renders on crisp white bg-card border-border or open transparent border-t
 * with monochrome icon + 6px semantic dot + permanent non-grading disclaimer (UC20).
 */
export function PAiFeedbackBanner({
  reasonCode,
  headline,
  feedbackText,
  misconceptionLabel,
  confidence,
  modelVersion,
  predictionId,
  disclaimer = PERMANENT_AI_NON_GRADING_DISCLAIMER,
  variant = "card",
  onRetry,
  isRetrying = false,
  onReportAi,
  retryLabel = "Thử lại",
  reportLabel = "Báo cáo AI",
  className,
}: PAiFeedbackBannerProps) {
  const meta = AI_REASON_CODE_META[reasonCode]
  const Icon = meta.icon

  const titleText = headline ?? meta.title
  const bodyText = feedbackText && feedbackText.trim().length > 0 ? feedbackText : meta.defaultMessage
  const formattedConfidence =
    typeof confidence === "number" && Number.isFinite(confidence)
      ? `${Math.round(Math.min(1, Math.max(0, confidence)) * 100)}%`
      : null

  return (
    <section
      role={meta.isAlertRole ? "alert" : "status"}
      aria-live={meta.isAlertRole ? "assertive" : "polite"}
      data-reason-code={reasonCode}
      className={cn(
        "flex flex-col gap-3",
        variant === "card"
          ? "rounded-xl border border-border bg-card p-4 text-card-foreground"
          : "border-t border-border bg-transparent pt-4 text-foreground",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <Icon
            className={cn("mt-0.5 size-4 shrink-0", meta.iconClassName)}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("size-1.5 shrink-0 rounded-full", meta.dotClassName)}
              />
              <h3 className="text-sm font-semibold text-foreground">{titleText}</h3>
              <span className="text-[11px] font-medium text-muted-foreground">
                · {meta.shortLabelVi}
              </span>
            </div>

            {misconceptionLabel ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-domain-ai">
                <span className="font-medium">{misconceptionLabel}</span>
                {formattedConfidence ? (
                  <span className="metric-value text-muted-foreground">
                    · Tin cậy {formattedConfidence}
                  </span>
                ) : null}
              </div>
            ) : formattedConfidence ? (
              <p className="metric-value text-xs text-muted-foreground">
                Độ tin cậy mô hình: {formattedConfidence}
              </p>
            ) : null}
          </div>
        </div>

        {onRetry && (meta.suggestRetry || reasonCode === "OK") ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRetry}
            disabled={isRetrying}
            className="shrink-0"
          >
            <RefreshCw
              className={cn("size-3.5", isRetrying && "animate-spin motion-reduce:animate-none")}
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>{isRetrying ? "Đang thử lại..." : retryLabel}</span>
          </Button>
        ) : null}
      </div>

      <p className="text-sm leading-relaxed text-foreground">{bodyText}</p>

      <div className="flex flex-col gap-2 border-t border-border pt-2.5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs leading-relaxed text-muted-foreground">{disclaimer}</p>
          {modelVersion || predictionId ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
              {modelVersion ? (
                <span className="metric-value">Mô hình: {modelVersion}</span>
              ) : null}
              {predictionId ? (
                <span className="metric-value">Mã: {predictionId}</span>
              ) : null}
            </div>
          ) : null}
        </div>

        {onReportAi ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onReportAi(predictionId)}
            className="shrink-0 self-start text-muted-foreground hover:text-foreground sm:self-end"
          >
            <Flag className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{reportLabel}</span>
          </Button>
        ) : null}
      </div>
    </section>
  )
}
