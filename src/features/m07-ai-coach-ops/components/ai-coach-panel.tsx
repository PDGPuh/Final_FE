"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Compass,
  FileText,
  Lock,
  RotateCcw,
  Sparkles,
} from "lucide-react"
import { PikoMascot, type PikoMood } from "@/components/mascot/piko-mascot"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { PAiFeedbackBanner, PTokenBudgetMeter } from "@/components/ui/particles"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type {
  AiMisconceptionLabel,
  AiPredictionResponse,
  AiRagResponse,
  LabCode,
} from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

const MISCONCEPTION_LABELS_VI: Record<AiMisconceptionLabel, string> = {
  CORRECT_EXPLANATION: "Giải thích chính xác",
  INCOMPLETE_REASONING: "Lập luận chưa đầy đủ",
  CURRENT_VOLTAGE_CONFUSION: "Nhầm lẫn quan hệ U – I",
  CURRENT_RESISTANCE_CONFUSION: "Nhầm lẫn quan hệ R – I",
  ORGANELLE_FUNCTION_CONFUSION: "Nhầm lẫn chức năng bào quan",
  CELL_TYPE_CONFUSION: "Nhầm lẫn loại tế bào",
}

const RAG_STATUS_LABELS_VI: Record<AiRagResponse["status"], string> = {
  OK: "Đã đối chiếu nguồn",
  INSUFFICIENT_CONTEXT: "Thiếu ngữ cảnh học liệu",
  POLICY_BLOCKED: "Ngoài phạm vi hỗ trợ",
  MODEL_UNAVAILABLE: "Tạm gián đoạn",
}

const LAB_DISCIPLINE_DOT: Record<LabCode, string> = {
  BIO01: "bg-domain-bio",
  BIO02: "bg-domain-bio",
  PHY01: "bg-domain-phy",
  PHY02: "bg-domain-phy",
  CHE01: "bg-domain-che",
  CHE02: "bg-domain-che",
}

const PILOT_AI_LABS = new Set<LabCode>(["BIO01", "BIO02", "PHY01"])

const ORGANELLE_SAMPLE_PROMPTS: Record<string, readonly { label: string; text: string }[]> = {
  "NUC-01": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Nhân tế bào là trung tâm điều khiển hoạt động của tế bào.",
    },
    {
      label: "Mẫu nhầm chức năng",
      text: "Nhân tế bào thực hiện hô hấp tạo ATP trực tiếp cho tế bào.",
    },
  ],
  "MIT-02": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Ti thể tạo năng lượng cho tế bào qua hô hấp.",
    },
    {
      label: "Mẫu nhầm chức năng",
      text: "Ti thể thực hiện quang hợp còn bộ máy Golgi tạo ra ATP cho tế bào.",
    },
  ],
  "GOL-03": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Bộ máy Golgi xử lý các chất bên trong tế bào.",
    },
    {
      label: "Mẫu nhầm chức năng",
      text: "Bộ máy Golgi tổng hợp trực tiếp ATP thay cho ti thể.",
    },
  ],
  "ER-04": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Lưới nội chất hạt nằm gần nhân và tham gia tạo chất cho tế bào.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Lưới nội chất hạt gắn ribosome trên bề mặt giúp tổng hợp và vận chuyển protein tiết.",
    },
  ],
  "MEM-05": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Màng sinh chất bao bọc bên ngoài tế bào.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Màng sinh chất có lớp kép phospholipid và protein kênh kiểm soát trao đổi chất chọn lọc.",
    },
  ],
  "LYS-06": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Lysosome giúp làm sạch bên trong tế bào.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Lysosome chứa enzyme thủy phân giúp phân giải đại phân tử và tái chế bào quan già.",
    },
  ],
  "CW-01": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Thành tế bào bảo vệ bên ngoài tế bào thực vật.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Thành tế bào cấu tạo từ sợi cellulose giúp cố định hình dạng và chống vỡ tế bào thực vật.",
    },
  ],
  "CHL-02": [
    {
      label: "Mẫu nhầm loại tế bào",
      text: "Tế bào thực vật chỉ có lục lạp để quang hợp nên không có ti thể.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Lục lạp chứa diệp lục chuyển hóa quang năng thành hóa năng qua quang hợp.",
    },
  ],
  "VAC-03": [
    {
      label: "Mẫu chưa đủ ý",
      text: "Không bào trung tâm chứa nước trong tế bào thực vật.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Không bào trung tâm dự trữ nước, ion và tạo áp suất trương giúp tế bào thực vật căng cứng.",
    },
  ],
}

const SAMPLE_PROMPTS: Partial<Record<LabCode, readonly { label: string; text: string }[]>> = {
  BIO01: [
    {
      label: "Mẫu chưa đủ ý",
      text: "Ti thể tạo năng lượng cho tế bào qua hô hấp.",
    },
    {
      label: "Mẫu nhầm chức năng",
      text: "Ti thể thực hiện quang hợp còn bộ máy Golgi tạo ra ATP cho tế bào động vật.",
    },
  ],
  BIO02: [
    {
      label: "Mẫu nhầm loại tế bào",
      text: "Tế bào thực vật chỉ có lục lạp để quang hợp nên không có ti thể.",
    },
    {
      label: "Mẫu đầy đủ",
      text: "Lục lạp thực hiện quang hợp còn thành cellulose giữ ổn định hình dạng tế bào thực vật.",
    },
  ],
  PHY01: [
    {
      label: "Mẫu nhầm R – I",
      text: "Khi giữ nguyên U mà tăng điện trở R thì cường độ dòng điện tăng theo.",
    },
    {
      label: "Mẫu đúng định luật",
      text: "Theo định luật Ohm I = U/R, khi giữ R cố định thì I tỷ lệ thuận với hiệu điện thế U.",
    },
  ],
}

const RAG_STARTER_QUESTIONS: Record<LabCode, readonly string[]> = {
  BIO01: [
    "Màng trong của ti thể gấp nếp tạo mào cristae có ý nghĩa gì?",
    "Phân biệt vai trò lưới nội chất hạt và bộ máy Golgi?",
  ],
  BIO02: [
    "Tế bào thực vật có cả lục lạp lẫn ti thể để làm gì?",
    "Không bào trung tâm và thành cellulose giúp giữ hình dạng ra sao?",
  ],
  PHY01: [
    "Điều kiện áp dụng định luật Ohm I = U / R trong mạch này là gì?",
    "Vì sao tăng điện trở R khi giữ U không đổi làm công suất P giảm?",
  ],
  PHY02: [
    "Tại sao cần giữ biên độ góc nhỏ θ₀ ≤ 10° khi khảo sát con lắc đơn?",
    "Chu kỳ T thay đổi thế nào khi tăng chiều dài dây L lên gấp 4 lần?",
  ],
  CHE01: [
    "Tại sao giảm nồng độ [H⁺] đi 10 lần thì pH tăng đúng 1,00 đơn vị ở 25 °C?",
    "Mối liên hệ pH + pOH = 14 áp dụng với dung dịch HCl và NaOH thế nào?",
  ],
  CHE02: [
    "Vì sao số mol chất tan bảo toàn (C₁V₁ = C₂V₂) khi thêm nước cất?",
    "Làm sao tính nhanh thể tích nước cần thêm từ V₁ và V₂?",
  ],
}

type CoachMode = "misconception" | "rag"

export interface AiCoachPanelProps {
  labCode: LabCode
  lessonVersion?: string
  questionId: string
  conceptId?: string
  promptTitleVi?: string
  promptHintVi?: string
  defaultExplanation?: string
  verifiedFacts?: Record<string, number | string>
  assignmentAiPolicy?: "ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT"
  showRagTab?: boolean
  compact?: boolean
  embedded?: boolean
  className?: string
}

export function AiCoachPanel({
  labCode,
  lessonVersion = "v1.0",
  questionId,
  conceptId,
  promptHintVi,
  defaultExplanation = "",
  verifiedFacts,
  assignmentAiPolicy = "ALLOWED_HINTS",
  showRagTab = true,
  compact = false,
  className,
}: AiCoachPanelProps) {
  const { isGuest } = useAuth()
  const isGuestLocked = isGuest
  const isPolicyBlocked = assignmentAiPolicy === "DISABLED_FOR_ASSESSMENT"
  const reduceMotion = useMotionReduced()
  const isPilotSupported = PILOT_AI_LABS.has(labCode)
  const defaultMode: CoachMode = isPilotSupported || !showRagTab ? "misconception" : "rag"

  const [modeOverride, setModeOverride] = React.useState<{
    labCode: LabCode
    mode: CoachMode
  } | null>(null)
  const mode = modeOverride?.labCode === labCode ? modeOverride.mode : defaultMode
  const setMode = React.useCallback(
    (nextMode: CoachMode) => {
      setModeOverride({ labCode, mode: nextMode })
    },
    [labCode],
  )

  const [explanation, setExplanation] = React.useState(defaultExplanation)
  const [ragQuestion, setRagQuestion] = React.useState("")
  const [lastAskedRag, setLastAskedRag] = React.useState<{
    labCode: LabCode
    question: string
  } | null>(null)
  const [prediction, setPrediction] = React.useState<AiPredictionResponse | null>(null)
  const [ragState, setRagState] = React.useState<{
    labCode: LabCode
    answer: AiRagResponse
  } | null>(null)
  const ragAnswer = ragState?.labCode === labCode ? ragState.answer : null
  const activeAskedRag = lastAskedRag?.labCode === labCode ? lastAskedRag.question : null

  const activeStructureId =
    typeof verifiedFacts?.structureId === "string" ? verifiedFacts.structureId : undefined
  const samples =
    (activeStructureId ? ORGANELLE_SAMPLE_PROMPTS[activeStructureId] : undefined) ??
    SAMPLE_PROMPTS[labCode] ??
    []

  const prevQuestionRef = React.useRef(questionId)
  React.useEffect(() => {
    if (prevQuestionRef.current !== questionId) {
      prevQuestionRef.current = questionId
      setExplanation(defaultExplanation)
      setPrediction(null)
    }
  }, [defaultExplanation, questionId])

  const misconceptionMutation = useMutation({
    mutationFn: (text: string) =>
      getApiClient().aiIntegration.predictMisconception({
        labCode,
        lessonVersion,
        questionId,
        conceptId,
        explanationVi: text,
        assignmentAiPolicy,
        verifiedFacts,
      }),
    onSuccess: (data) => {
      setPrediction(data)
    },
  })

  const ragMutation = useMutation({
    mutationFn: (questionVi: string) =>
      getApiClient().aiIntegration.askRagTutor({
        labCode,
        questionVi,
        assignmentAiPolicy,
      }),
    onSuccess: (data) => {
      setRagState({ labCode, answer: data })
    },
  })

  const handleAnalyze = (event?: React.FormEvent) => {
    event?.preventDefault()
    if (isGuest || misconceptionMutation.isPending) return
    misconceptionMutation.mutate(explanation)
  }

  const submitRagQuestion = (rawQuestion: string) => {
    const trimmed = rawQuestion.trim()
    if (isGuest || !trimmed || ragMutation.isPending) return
    setLastAskedRag({ labCode, question: trimmed })
    setRagQuestion("")
    ragMutation.mutate(trimmed)
  }

  const handleAskRag = (event: React.FormEvent) => {
    event.preventDefault()
    submitRagQuestion(ragQuestion)
  }

  const resolvedReasonCode = React.useMemo(() => {
    if (misconceptionMutation.isError) return "MODEL_UNAVAILABLE" as const
    return prediction?.reasonCode ?? null
  }, [misconceptionMutation.isError, prediction?.reasonCode])

  const misconceptionLabelVi = prediction?.label
    ? MISCONCEPTION_LABELS_VI[prediction.label]
    : undefined

  const pikoMood: PikoMood =
    isPolicyBlocked
      ? "curious"
      : misconceptionMutation.isPending || ragMutation.isPending
        ? "thinking"
        : prediction?.label === "CORRECT_EXPLANATION" || ragAnswer?.status === "OK"
          ? "happy"
          : prediction && prediction.reasonCode === "OK"
            ? "pointing"
            : "curious"

  const canSendExplanation = !misconceptionMutation.isPending && explanation.trim().length > 0
  const canSendRag = !ragMutation.isPending && ragQuestion.trim().length > 0

  return (
    <section
      aria-label="Trợ lý gợi ý học tập AI Piko"
      className={cn("flex flex-col gap-3.5", className)}
    >
      {/* Conversational Piko Header */}
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#F5F3EC] ring-1 ring-border/70">
            <PikoMascot
              size="xs"
              mood={pikoMood}
              reactKey={prediction?.predictionId ?? ragAnswer?.requestId ?? pikoMood}
              interactive={!isPolicyBlocked}
            />
          </div>
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-sm font-bold tracking-tight text-foreground">
                Hỏi Piko AI
              </h3>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-[#FAF9F5] px-1.5 py-0.5 text-[10px] font-bold text-foreground">
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 rounded-full", LAB_DISCIPLINE_DOT[labCode])}
                />
                <span className="metric-value">{labCode}</span>
              </span>
            </div>
            <span className="truncate text-[11px] text-muted-foreground">
              {isPolicyBlocked
                ? "Tạm khóa trong chế độ đánh giá"
                : mode === "rag"
                  ? "Trả lời kèm trích dẫn học liệu chuẩn"
                  : isPilotSupported
                    ? "Phân tích lập luận · Không chấm hộ"
                    : "Gợi ý khái niệm PhoBERT"}
            </span>
          </div>
        </div>
      </div>

      {/* Crisp Underline Mode Switcher (replaces bulky nested pill-box) */}
      {showRagTab && !isPolicyBlocked ? (
        <div
          role="tablist"
          aria-label="Chế độ trợ lý học tập AI"
          className="grid grid-cols-2 gap-1 rounded-lg bg-[#F5F3EC] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "misconception"}
            onClick={() => setMode("misconception")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "misconception"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Compass className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">Kiểm tra lập luận</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "rag"}
            onClick={() => setMode("rag")}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              mode === "rag"
                ? "bg-card text-foreground shadow-2xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <BookOpen className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="truncate">Hỏi đáp học liệu</span>
          </button>
        </div>
      ) : null}

      {isPolicyBlocked ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-border bg-[#F5F3EC] p-3.5 text-xs"
        >
          <Lock
            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <p className="font-semibold text-foreground">
              Trợ lý AI tạm khóa trong chế độ đánh giá
            </p>
            <p className="leading-relaxed text-muted-foreground">
              Gợi ý tự học bị tắt khi bài nhận diện ẩn nhãn hoặc bài kiểm tra đang diễn ra để đảm bảo tính khách quan. Sau khi nộp bài và nhận kết quả, Piko sẽ mở lại để bạn ôn tập.
            </p>
          </div>
        </div>
      ) : isGuestLocked ? (
        <div className="flex flex-col gap-3 rounded-xl bg-[#F5F3EC] p-3.5">
          <div className="flex items-start gap-2.5">
            <Lock
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <p className="text-xs font-semibold text-foreground">Đăng nhập để hỏi Piko AI</p>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Tài khoản học viên được gửi lời giải thích cho PhoBERT phân tích lỗi khái niệm và hỏi đáp học liệu có trích dẫn nguồn.
              </p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm" className="self-start bg-card">
            <Link href="/auth/login">Đăng nhập để bật AI</Link>
          </Button>
        </div>
      ) : mode === "misconception" ? (
        <div className="flex flex-col gap-3">
          {promptHintVi ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{promptHintVi}</p>
          ) : null}

          {/* Unified Chat-Style Misconception Composer */}
          <form
            onSubmit={handleAnalyze}
            className="flex flex-col rounded-xl border border-border bg-[#FAF9F5] transition-colors focus-within:border-foreground/40 focus-within:bg-card"
          >
            <textarea
              value={explanation}
              onChange={(event) => setExplanation(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault()
                  handleAnalyze()
                }
              }}
              placeholder={
                labCode === "PHY01"
                  ? "Giải thích ngắn quan hệ U – R – I (Enter để phân tích)..."
                  : "Viết 1–3 câu giải thích cấu trúc hoặc quy luật bạn quan sát được..."
              }
              rows={compact ? 2 : 3}
              aria-label="Lời giải thích khoa học gửi PhoBERT phân tích"
              className="w-full resize-none bg-transparent px-3.5 pb-2 pt-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 border-t border-border/60 px-3 py-2">
              <div className="min-w-0 flex-1">
                <PTokenBudgetMeter text={explanation} compact />
              </div>
              <button
                type="submit"
                disabled={misconceptionMutation.isPending}
                aria-label="Phân tích giải thích bằng PhoBERT"
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  canSendExplanation || !isPilotSupported
                    ? "bg-[#14181F] text-[#FAF9F5] hover:bg-[#14181F]/90"
                    : "border border-border bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                <Sparkles className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{misconceptionMutation.isPending ? "Đang đọc..." : "Phân tích"}</span>
              </button>
            </div>
          </form>

          {samples.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Thử mẫu:</span>
              {samples.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => setExplanation(sample.text)}
                  className="rounded-md border border-border bg-[#FAF9F5] px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-card hover:text-foreground"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          ) : null}

          <AnimatePresence mode="wait">
            {resolvedReasonCode ? (
              <motion.div
                key={prediction?.predictionId ?? resolvedReasonCode}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
                className="flex flex-col gap-2"
              >
                <PAiFeedbackBanner
                  variant="open"
                  reasonCode={resolvedReasonCode}
                  headline={
                    resolvedReasonCode === "OK"
                      ? "Gợi ý tự học · Không chấm điểm"
                      : undefined
                  }
                  feedbackText={
                    prediction?.feedbackVi ??
                    "Dịch vụ gợi ý AI tạm thời gián đoạn. Lời giải thích của bạn vẫn được giữ nguyên."
                  }
                  misconceptionLabel={misconceptionLabelVi}
                  confidence={prediction?.confidence ?? undefined}
                  modelVersion={prediction?.modelVersion}
                  onRetry={
                    resolvedReasonCode === "MODEL_UNAVAILABLE"
                      ? () => handleAnalyze()
                      : undefined
                  }
                />

                {prediction?.recommendedSectionVi ? (
                  <p className="rounded-lg bg-[#F5F3EC] px-3 py-2 text-xs leading-relaxed text-foreground">
                    <strong className="font-semibold">Mục nên xem lại:</strong>{" "}
                    {prediction.recommendedSectionVi}
                  </p>
                ) : null}

                {prediction ? (
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="metric-value text-[11px] text-muted-foreground">
                      {prediction.estimatedTokens} token
                    </span>
                    <IssueReportTrigger
                      objectType="AI_PREDICTION"
                      objectId={prediction.predictionId}
                      objectLabel={`Gợi ý AI ${labCode}`}
                      version={prediction.modelVersion}
                      variant="ghost"
                    />
                  </div>
                ) : null}
              </motion.div>
            ) : (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                Piko chỉ gợi ý lỗi khái niệm giúp bạn tự chỉnh lập luận — không chấm điểm thay giảng viên.
              </p>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Conversational Response OR Clean Starter Prompt Rows */}
          <AnimatePresence mode="wait">
            {ragMutation.isError ? (
              <motion.div
                key="rag-error"
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
                role="alert"
                className="flex flex-col gap-2 rounded-xl border border-destructive/35 bg-[#FAF9F5] p-3.5 text-xs"
              >
                <p className="font-semibold text-destructive">
                  Không thể kết nối trợ lý hỏi đáp học liệu
                </p>
                <p className="leading-relaxed text-muted-foreground">
                  {ragMutation.error instanceof Error
                    ? ragMutation.error.message
                    : "Dịch vụ truy xuất học liệu tạm thời gián đoạn."}
                </p>
                {activeAskedRag ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => submitRagQuestion(activeAskedRag)}
                    className="self-start bg-card"
                  >
                    Thử hỏi lại
                  </Button>
                ) : null}
              </motion.div>
            ) : ragAnswer ? (
              <motion.div
                key={ragAnswer.requestId}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
                className="flex flex-col gap-2.5"
              >
                {activeAskedRag ? (
                  <div className="ml-6 rounded-xl bg-[#14181F] px-3.5 py-2 text-xs leading-relaxed text-[#FAF9F5]">
                    {activeAskedRag}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2.5 rounded-xl bg-[#F5F3EC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          ragAnswer.status === "OK"
                            ? "bg-domain-bio"
                            : ragAnswer.status === "INSUFFICIENT_CONTEXT"
                              ? "bg-domain-ai"
                              : "bg-destructive",
                        )}
                      />
                      <span>{RAG_STATUS_LABELS_VI[ragAnswer.status]}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setRagState(null)
                        setLastAskedRag(null)
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>Hỏi mới</span>
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-foreground sm:text-[13px]">
                    {ragAnswer.answerVi}
                  </p>

                  {ragAnswer.citations.length > 0 ? (
                    <div className="flex flex-col gap-1.5 border-t border-border/80 pt-2.5">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Trích dẫn học liệu đã duyệt
                      </span>
                      {ragAnswer.citations.map((cite) => (
                        <div
                          key={cite.chunkId}
                          className="flex flex-col gap-0.5 rounded-lg bg-card px-2.5 py-2 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <FileText
                                className="size-3 shrink-0 text-primary-text"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="truncate">{cite.sectionTitleVi}</span>
                            </span>
                            <span className="metric-value shrink-0 text-[10px] text-muted-foreground">
                              {cite.lessonCode} · {cite.lessonVersion}
                            </span>
                          </div>
                          <p className="line-clamp-2 leading-relaxed text-muted-foreground">
                            {cite.excerptVi}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="flex items-center justify-end border-t border-border/70 pt-1.5">
                    <IssueReportTrigger
                      objectType="AI_PREDICTION"
                      objectId={ragAnswer.requestId}
                      objectLabel={`Hỏi đáp học liệu ${labCode}`}
                      version={ragAnswer.llmVersion}
                      variant="ghost"
                    />
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="rag-idle-prompts"
                initial={false}
                animate={{ opacity: 1 }}
                className="flex flex-col gap-2"
              >
                <p className="rounded-xl bg-[#F5F3EC] px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                  {promptHintVi ??
                    `Hỏi Piko về công thức, nguyên lý hoặc giả định của bài ${labCode} — mọi câu trả lời đều đối chiếu học liệu đã thẩm định.`}
                </p>

                <div className="flex flex-col divide-y divide-border/70 border-y border-border/70">
                  {RAG_STARTER_QUESTIONS[labCode].map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={ragMutation.isPending}
                      onClick={() => submitRagQuestion(q)}
                      className="group flex items-start justify-between gap-2 py-2.5 text-left text-xs leading-snug text-foreground transition-colors hover:text-primary-text"
                    >
                      <span>{q}</span>
                      <ArrowUpRight
                        className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary-text"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Sleek Unified Chat Input Bar (No giant blank textarea + muddy grey full-width button!) */}
          <form
            onSubmit={handleAskRag}
            className="flex items-end gap-2 rounded-xl border border-border bg-[#FAF9F5] p-2 transition-colors focus-within:border-foreground/40 focus-within:bg-card"
          >
            <textarea
              value={ragQuestion}
              onChange={(event) => setRagQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault()
                  submitRagQuestion(ragQuestion)
                }
              }}
              placeholder={`Hỏi Piko về bài ${labCode}...`}
              rows={2}
              aria-label="Câu hỏi gửi trợ lý hỏi đáp học liệu"
              className="min-h-11 flex-1 resize-none bg-transparent px-2 py-1 text-xs leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-[13px]"
            />
            <button
              type="submit"
              disabled={!canSendRag}
              aria-label="Gửi câu hỏi cho Piko"
              className={cn(
                "inline-flex size-9 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                canSendRag
                  ? "bg-domain-bio text-white shadow-xs hover:bg-primary-lip"
                  : "border border-border bg-card text-muted-foreground opacity-70",
              )}
            >
              <ArrowUp className="size-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </section>
  )
}
