"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Eye,
  FileQuestion,
  KeyRound,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react"
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts"
import { toast } from "sonner"
import { BRILLIANT_SPRING, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { PSegmentedPillTabs } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { Slider } from "@/components/ui/slider"
import {
  StudioDisciplineChip,
  StudioFieldLabel,
  StudioStepHeader,
} from "@/components/ui/studio-form-primitives"
import { Textarea } from "@/components/ui/textarea"
import { UserAvatar } from "@/components/ui/user-avatar"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import {
  STUDIO_LAB_CATALOG,
  VisualLabPickerGrid,
} from "@/features/m04-classes/components/visual-lab-picker"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { cn, formatSI } from "@/lib/utils"

function formatScoreVi(value: number): string {
  return value.toFixed(1).replace(".", ",")
}

function formatAiReferenceSummaryVi(summary: string): string {
  return summary
    .replace(/\bCORRECT_EXPLANATION\b/g, "Giải thích đúng")
    .replace(/\bPARTIAL_UNDERSTANDING\b/g, "Hiểu một phần")
    .replace(/\bMISCONCEPTION\b/g, "Lỗi khái niệm")
    .replace(/\bOFF_TOPIC\b/g, "Lệch chủ đề")
    .replace(/\bLOW_CONFIDENCE\b/g, "Độ tin cậy thấp")
    .replace(/\bPOLICY_BLOCKED\b/g, "Chính sách chặn")
}

function bindNbspUnit(formatted: string): string {
  return formatted.replace(/ (?=[^\s]+$)/, "\u00A0")
}

function formatEvidenceMetric(key: string, value: number | string): string {
  const num = typeof value === "number" ? value : Number(value)
  const isNum = typeof value === "number" && Number.isFinite(num)
  switch (key) {
    case "voltageV":
      return `U\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "V", { decimals: 1 })) : value}`
    case "resistanceOhm":
      return `R\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "Ω", { decimals: 0 })) : value}`
    case "currentA":
      return `I\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "A", { decimals: 3 })) : value}`
    case "currentMa":
      return `I\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "mA", { decimals: 1 })) : value}`
    case "powerW":
      return `P\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "W", { decimals: 2 })) : value}`
    case "lengthM":
      return `L\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "m", { decimals: 2 })) : value}`
    case "gravityMs2":
      return `g\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "m/s²", { decimals: 2 })) : value}`
    case "initialAngleDeg":
      return `θ₀\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "°", { decimals: 1 })) : value}`
    case "periodS":
      return `T\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "s", { decimals: 3 })) : value}`
    case "frequencyHz":
      return `f\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "Hz", { decimals: 3 })) : value}`
    case "substance":
      return String(value)
    case "concentrationM":
      return `C\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "mol/L", { decimals: 1, scientific: true })) : value}`
    case "pH":
      return `pH\u00A0=\u00A0${isNum ? num.toFixed(2).replace(".", ",") : value}`
    case "pOH":
      return `pOH\u00A0=\u00A0${isNum ? num.toFixed(2).replace(".", ",") : value}`
    case "initialConcentrationM":
      return `C₁\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "mol/L", { decimals: 2 })) : value}`
    case "initialVolumeL":
      return `V₁\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "L", { decimals: 2 })) : value}`
    case "finalVolumeL":
      return `V₂\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "L", { decimals: 2 })) : value}`
    case "finalConcentrationM":
      return `C₂\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "mol/L", { decimals: 3 })) : value}`
    case "waterToAddL":
      return `V\u00A0nước\u00A0=\u00A0${isNum ? bindNbspUnit(formatSI(num, "L", { decimals: 2 })) : value}`
    default:
      return `${key}: ${value}`
  }
}

export function SplitPaneRubricGraderView({
  classId,
  submissionId,
}: {
  classId?: string
  submissionId?: string
}) {
  const queryClient = useQueryClient()
  const { principal, hasRole } = useAuth()
  const reduceMotion = useMotionReduced()
  const canGradeRole = hasRole("R03")

  const classesQuery = useQuery({
    queryKey: ["instructor", "classes", principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
    enabled: canGradeRole,
  })
  const submissionsQuery = useQuery({
    queryKey: ["instructor", "submissions", classId, principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listSubmissions(classId),
    enabled: canGradeRole,
  })
  const assignmentsQuery = useQuery({
    queryKey: ["instructor", "assignments", classId, principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listAssignments(classId),
    enabled: canGradeRole,
  })
  const trialsQuery = useQuery({
    queryKey: ["instructor", "trials", principal?.userId],
    queryFn: () => getApiClient().simulationRecords.listTrials(),
    enabled: canGradeRole,
  })

  const list = submissionsQuery.data ?? []
  const [selectedId, setSelectedId] = React.useState<string | undefined>(submissionId)
  const activeSub = list.find((s) => s.submissionId === (selectedId ?? submissionId)) ?? list[0]
  const activeAssignment = assignmentsQuery.data?.find(
    (a) => a.assignmentId === activeSub?.assignmentId,
  )

  const [scores, setScores] = React.useState<Record<string, number>>({})
  const [feedbackDrafts, setFeedbackDrafts] = React.useState<Record<string, string>>({})
  const [revisionReasonVi, setRevisionReasonVi] = React.useState("")

  const currentFeedback = activeSub
    ? (feedbackDrafts[activeSub.submissionId] ?? activeSub.grade?.feedbackVi ?? "")
    : ""

  const currentScores: Record<string, number> = React.useMemo(() => {
    if (!activeAssignment) return scores
    const merged: Record<string, number> = {}
    for (const c of activeAssignment.rubric) {
      merged[c.criterionId] =
        scores[c.criterionId] ?? activeSub?.grade?.criteriaScores[c.criterionId] ?? c.maxPoints * 0.8
    }
    return merged
  }, [activeAssignment, activeSub, scores])

  const totalScore = Object.values(currentScores).reduce((sum, v) => sum + v, 0)
  const maxScore = activeAssignment?.rubric.reduce((sum, c) => sum + c.maxPoints, 0) ?? 10
  const isAlreadyReleased = activeSub?.grade?.status === "RELEASED"

  const gradeMutation = useMutation({
    mutationFn: (releaseNow: boolean) => {
      if (!activeSub) throw new Error("Không có bài nộp đang chọn.")
      const effectiveRelease = isAlreadyReleased ? true : releaseNow
      return getApiClient().classesAssessment.gradeSubmission({
        submissionId: activeSub.submissionId,
        criteriaScores: currentScores,
        feedbackVi: currentFeedback.trim() || "Đã chấm theo rubric.",
        releaseNow: effectiveRelease,
        revisionReasonVi: isAlreadyReleased ? revisionReasonVi.trim() : undefined,
      })
    },
    onSuccess: (updated, releaseNow) => {
      void queryClient.invalidateQueries({ queryKey: ["instructor", "submissions"] })
      setRevisionReasonVi("")
      toast.success(
        isAlreadyReleased || releaseNow
          ? `Đã công bố ${formatScoreVi(updated.grade?.totalScore ?? totalScore)}/${formatScoreVi(maxScore)} điểm.`
          : "Đã lưu bản chấm nháp.",
      )
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Không thể lưu điểm."),
  })

  if (!canGradeRole) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Cần vai trò Giảng viên (R03)"
        description="Chỉ giảng viên phụ trách lớp học mới được chấm và công bố điểm Rubric."
        action={
          <Button asChild variant="outline">
            <Link href="/labs">Về Thư viện</Link>
          </Button>
        }
      />
    )
  }

  if (classesQuery.isLoading || submissionsQuery.isLoading || assignmentsQuery.isLoading) {
    return <Skeleton className="h-96 rounded-xl" />
  }

  if (classesQuery.isError || submissionsQuery.isError || assignmentsQuery.isError) {
    return (
      <ErrorRetryBanner
        title="Không thể tải hàng đợi chấm bài"
        message={
          submissionsQuery.error instanceof Error
            ? submissionsQuery.error.message
            : "Lỗi truy vấn danh sách bài nộp và bảng tiêu chí Rubric."
        }
        onRetry={() => {
          void classesQuery.refetch()
          void submissionsQuery.refetch()
          void assignmentsQuery.refetch()
        }}
      />
    )
  }

  if (classId && !(classesQuery.data ?? []).some((cls) => cls.classId === classId)) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Không có quyền chấm bài lớp này"
        description="Bạn chỉ được phép chấm và xem bài nộp thuộc các lớp mình trực tiếp phụ trách."
        action={
          <Button asChild variant="outline">
            <Link href="/instructor/classes">Về Lớp học giảng dạy</Link>
          </Button>
        }
      />
    )
  }

  if (!activeSub) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="Hàng đợi chấm bài trống"
        description="Khi học viên nộp báo cáo thực hành, bài nộp sẽ hiển thị tại đây."
      />
    )
  }

  const attachedTrials = (trialsQuery.data ?? []).filter((t) =>
    activeSub.attachedRunIds.includes(t.runId),
  )
  const activeLabMeta = STUDIO_LAB_CATALOG[activeSub.labCode]
  const learnerParts = activeSub.learnerName.trim().split(/\s+/).filter(Boolean)
  const learnerInitials =
    learnerParts.length >= 2
      ? `${learnerParts[learnerParts.length - 2]?.[0] ?? ""}${learnerParts[learnerParts.length - 1]?.[0] ?? ""}`.toUpperCase()
      : activeSub.learnerName.slice(0, 2).toUpperCase()

  return (
    <div className="flex flex-col gap-7">
      {/* Open-Air Grader Masthead + Sliding Student Queue Pills */}
      <div className="flex flex-col gap-4 border-b border-border pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="hidden size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-[#F5F3EC] p-1.5 sm:flex">
              <LabSculpture
                labCode={activeSub.labCode}
                reduceMotion={reduceMotion}
                className="size-11"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <UserAvatar
                  initials={learnerInitials}
                  color="cobalt"
                  emblem="initials"
                  size="sm"
                />
                <StudioDisciplineChip discipline={activeLabMeta.discipline} compact />
                <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-foreground">
                  {activeSub.labCode}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold",
                    isAlreadyReleased ? "text-domain-bio" : "text-domain-phy-text",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-1.5 rounded-full",
                      isAlreadyReleased ? "bg-domain-bio" : "bg-domain-phy",
                    )}
                  />
                  <span>
                    {isAlreadyReleased
                      ? "Đã công bố"
                      : activeSub.grade?.status === "DRAFT"
                        ? "Đang chấm nháp"
                        : "Chờ chấm"}
                  </span>
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Chấm bài · <span className="italic text-domain-bio">{activeSub.learnerName}</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-col items-end gap-0.5 rounded-xl border border-border bg-[#F5F3EC] px-4 py-2.5">
            <span className="text-[11px] font-semibold text-muted-foreground">Tổng điểm rubric</span>
            <div className="metric-value flex items-baseline gap-1">
              <span className="text-3xl font-bold text-foreground">{formatScoreVi(totalScore)}</span>
              <span className="text-sm text-muted-foreground">/ {formatScoreVi(maxScore)}</span>
            </div>
          </div>
        </div>

        {/* Smooth Sliding Student Queue Bar with explicit status text (WCAG 1.4.1) */}
        <div className="flex flex-wrap gap-2">
          {list.map((s) => {
            const active = s.submissionId === activeSub.submissionId
            const released = s.grade?.status === "RELEASED"
            const isDraft = s.grade?.status === "DRAFT"
            const statusText = released ? "Đã công bố" : isDraft ? "Nháp" : "Chờ chấm"
            return (
              <button
                key={s.submissionId}
                type="button"
                onClick={() => {
                  setSelectedId(s.submissionId)
                  setScores({})
                }}
                className={cn(
                  "relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                  active
                    ? "text-[#FAF9F5]"
                    : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
                )}
              >
                {active ? (
                  reduceMotion ? (
                    <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                  ) : (
                    <motion.span
                      layoutId="grader-student-pill"
                      layout="position"
                      transition={BRILLIANT_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#14181F]"
                    />
                  )
                ) : null}
                <span
                  aria-hidden="true"
                  className={cn(
                    "relative z-10 size-1.5 shrink-0 rounded-full",
                    released ? "bg-domain-bio" : "bg-domain-phy",
                  )}
                />
                <span className="relative z-10 whitespace-nowrap">
                  {s.labCode} · {s.learnerName}
                </span>
                <span
                  className={cn(
                    "relative z-10 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[10px] font-medium",
                    active
                      ? "bg-white/15 text-[#FAF9F5]"
                      : released
                        ? "bg-card text-domain-bio"
                        : "bg-card text-domain-phy-text",
                  )}
                >
                  {statusText}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Balanced Split-Pane Studio: Crisp White Evidence Sheet (Left) + Crisp White Rubric (Right) */}
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        {/* LEFT PANE: Flattened Student Evidence Sheet */}
        <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6 xl:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Bằng chứng thực hành</h2>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-domain-bio">
              <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Số liệu xác thực</span>
            </span>
          </div>

          {attachedTrials.length > 0 ? (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-[#F5F3EC] text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-2.5 py-2.5 font-semibold">Lượt</th>
                    <th className="whitespace-nowrap px-2.5 py-2.5 font-semibold">Đầu vào</th>
                    <th className="whitespace-nowrap px-2.5 py-2.5 font-semibold">Kết quả đo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {attachedTrials.map((t) => {
                    const inputMetrics = Object.entries(t.inputs).map(([k, v]) =>
                      formatEvidenceMetric(k, v),
                    )
                    const outputMetrics = Object.entries(t.outputs)
                      .filter(([k]) => !(k === "currentMa" && "currentA" in t.outputs))
                      .slice(0, 2)
                      .map(([k, v]) => formatEvidenceMetric(k, v))
                    return (
                      <tr key={t.runId}>
                        <td className="metric-value whitespace-nowrap px-2.5 py-2.5 align-top font-medium text-foreground">
                          {t.runId}
                        </td>
                        <td className="metric-value px-2.5 py-2.5 align-top text-muted-foreground">
                          <div className="flex flex-col gap-0.5">
                            {inputMetrics.map((metric) => (
                              <span key={metric} className="whitespace-nowrap">
                                {metric}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="metric-value px-2.5 py-2.5 align-top font-semibold text-foreground">
                          <div className="flex flex-col gap-0.5">
                            {outputMetrics.map((metric) => (
                              <span key={metric} className="whitespace-nowrap">
                                {metric}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="flex flex-col gap-1.5 rounded-lg bg-[#F5F3EC] p-4">
            <span className="text-xs font-semibold text-muted-foreground">
              Giải thích của học viên
            </span>
            <p className="text-sm leading-relaxed text-foreground">{activeSub.commentaryVi}</p>
          </div>

          {activeSub.aiReferenceSummaryVi ? (
            <div className="flex items-start gap-2.5 border-t border-border pt-4 text-xs text-muted-foreground">
              <Compass
                className="mt-0.5 size-4 shrink-0 text-domain-ai"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-foreground">Tham khảo AI (không chấm hộ)</span>
                <p className="leading-relaxed">
                  {formatAiReferenceSummaryVi(activeSub.aiReferenceSummaryVi)}
                </p>
              </div>
            </div>
          ) : null}
        </section>

        {/* RIGHT PANE: Clean White Rubric Scoring Panel */}
        <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6 xl:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground">Tiêu chí Rubric</h2>
            <span className="metric-value text-xs text-muted-foreground">
              {(activeAssignment?.rubric ?? []).length} tiêu chí · Bước 0,5 đ
            </span>
          </div>

          <div className="flex flex-col gap-4">
            {(activeAssignment?.rubric ?? []).map((crit, idx) => {
              const val = currentScores[crit.criterionId] ?? 0
              return (
                <div
                  key={crit.criterionId}
                  className="flex flex-col gap-2.5 rounded-xl border border-border bg-[#FAF9F5] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-semibold text-foreground">
                      <span className="metric-value inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-[#14181F] text-[11px] font-bold text-[#FAF9F5]">
                        0{idx + 1}
                      </span>
                      <span>{crit.titleVi}</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1">
                        {[0.5, 0.8, 1].map((ratio) => {
                          const targetVal = Math.round(crit.maxPoints * ratio * 2) / 2
                          const isPresetActive = Math.abs(val - targetVal) < 0.01
                          return (
                            <button
                              key={ratio}
                              type="button"
                              onClick={() =>
                                setScores((prev) => ({
                                  ...prev,
                                  [crit.criterionId]: targetVal,
                                }))
                              }
                              className={cn(
                                "metric-value rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors",
                                isPresetActive
                                  ? "border-foreground bg-[#14181F] text-[#FAF9F5]"
                                  : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                              )}
                            >
                              {formatScoreVi(targetVal)}
                            </button>
                          )
                        })}
                      </div>
                      <span className="metric-value min-w-[64px] text-right font-bold text-foreground">
                        {formatScoreVi(val)} / {formatScoreVi(crit.maxPoints)}
                      </span>
                    </div>
                  </div>
                  <Slider
                    min={0}
                    max={crit.maxPoints}
                    step={0.5}
                    value={[val]}
                    onValueChange={(arr) => {
                      const next = arr[0]
                      if (typeof next === "number") {
                        setScores((prev) => ({ ...prev, [crit.criterionId]: next }))
                      }
                    }}
                    aria-label={crit.titleVi}
                  />
                  <p className="text-xs leading-relaxed text-muted-foreground">{crit.descriptionVi}</p>
                </div>
              )
            })}
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <StudioFieldLabel
              htmlFor="grader-feedback"
              label="Nhận xét gửi học viên"
              optional
              hint="Hiển thị khi công bố"
            />
            <Textarea
              id="grader-feedback"
              rows={3}
              value={currentFeedback}
              onChange={(e) =>
                setFeedbackDrafts((prev) => ({
                  ...prev,
                  [activeSub.submissionId]: e.target.value,
                }))
              }
              placeholder="Góp ý ngắn gọn về số liệu và lập luận..."
            />
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] text-muted-foreground">Mẫu nhanh:</span>
              {[
                "Số liệu xác thực chuẩn xác, đơn vị SI đầy đủ và lập luận rõ ràng.",
                "Cần phân tích rõ hơn quan hệ nghịch biến giữa điện trở R và dòng điện I.",
                "Nhận diện đúng cấu trúc bào quan, bổ sung thêm vai trò tổng hợp năng lượng.",
              ].map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() =>
                    setFeedbackDrafts((prev) => ({
                      ...prev,
                      [activeSub.submissionId]: tpl,
                    }))
                  }
                  className="rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                >
                  {tpl.slice(0, 42)}…
                </button>
              ))}
            </div>
          </div>

          {isAlreadyReleased ? (
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-[#F5F3EC] p-4">
              <StudioFieldLabel
                htmlFor="regrade-reason"
                label="Lý do chấm lại (Phúc khảo)"
                icon={AlertTriangle}
                required
                hint="Lưu vết kiểm toán"
              />
              <Input
                id="regrade-reason"
                value={revisionReasonVi}
                onChange={(e) => setRevisionReasonVi(e.target.value)}
                placeholder="VD: Chấm phúc khảo tiêu chí đồ thị I–U"
                className="bg-card"
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2 pt-1">
            {isAlreadyReleased && !revisionReasonVi.trim() ? (
              <p className="text-right text-xs text-muted-foreground">
                Nhập lý do chấm lại ở ô phía trên để mở khóa cập nhật điểm.
              </p>
            ) : null}
            <div className="flex flex-wrap items-center justify-end gap-3">
              {!isAlreadyReleased ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={gradeMutation.isPending}
                  onClick={() => gradeMutation.mutate(false)}
                >
                  Lưu nháp
                </Button>
              ) : null}
              <button
                type="button"
                disabled={gradeMutation.isPending || (isAlreadyReleased && !revisionReasonVi.trim())}
                onClick={() => gradeMutation.mutate(true)}
                className="cta-tactile inline-flex h-10 items-center justify-center px-6 text-sm font-semibold"
              >
                {isAlreadyReleased ? "Cập nhật điểm (Chấm lại)" : "Công bố kết quả"}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

interface AuthoredQuizItem {
  id: string
  labCode: "BIO01" | "BIO02" | "PHY01" | "PHY02" | "CHE01" | "CHE02"
  promptVi: string
  answerKey: string
  choices: readonly string[]
}

const INITIAL_QUIZ_BANK: readonly AuthoredQuizItem[] = [
  {
    id: "QZ-BIO01-01",
    labCode: "BIO01",
    promptVi:
      "Chọn bào quan có màng trong gấp nếp tạo mào cristae để tổng hợp ATP ở tế bào động vật.",
    answerKey: "MIT-02",
    choices: ["Nhân tế bào (NUC-01)", "Ti thể (MIT-02)", "Bộ máy Golgi (GOL-03)"],
  },
  {
    id: "QZ-PHY01-02",
    labCode: "PHY01",
    promptVi:
      "Khi giữ U = 12 V không đổi và tăng điện trở R từ 100 Ω lên 200 Ω, cường độ dòng điện I thay đổi thế nào?",
    answerKey: "Giảm một nửa (0,06 A)",
    choices: [
      "Giảm một nửa từ 0,12 A xuống 0,06 A",
      "Tăng gấp đôi từ 0,12 A lên 0,24 A",
      "Không thay đổi vì hiệu điện thế không đổi",
    ],
  },
]

export function QuizAuthoringBuilderView({ scope }: { scope: "CLASS" | "SHARED" }) {
  const reduceMotion = useMotionReduced()
  const [mode, setMode] = React.useState<"AUTHOR" | "LEARNER_PREVIEW">("AUTHOR")
  const [items, setItems] = React.useState<AuthoredQuizItem[]>([...INITIAL_QUIZ_BANK])
  const [promptVi, setPromptVi] = React.useState("")
  const [answerKey, setAnswerKey] = React.useState(STUDIO_LAB_CATALOG.BIO02.defaultAnswerKey)
  const [distractorA, setDistractorA] = React.useState<string>(
    STUDIO_LAB_CATALOG.BIO02.sampleDistractors[0],
  )
  const [distractorB, setDistractorB] = React.useState<string>(
    STUDIO_LAB_CATALOG.BIO02.sampleDistractors[1],
  )
  const [labCode, setLabCode] = React.useState<AuthoredQuizItem["labCode"]>("BIO02")
  const [previewSelections, setPreviewSelections] = React.useState<Record<string, string>>({})

  const activeLab = STUDIO_LAB_CATALOG[labCode]

  const handleSelectLab = (nextCode: AuthoredQuizItem["labCode"]) => {
    setLabCode(nextCode)
    const nextMeta = STUDIO_LAB_CATALOG[nextCode]
    setAnswerKey(nextMeta.defaultAnswerKey)
    setDistractorA(nextMeta.sampleDistractors[0])
    setDistractorB(nextMeta.sampleDistractors[1])
  }

  const handleFillSamplePrompt = () => {
    setPromptVi(activeLab.samplePromptVi)
    setAnswerKey(activeLab.defaultAnswerKey)
    setDistractorA(activeLab.sampleDistractors[0])
    setDistractorB(activeLab.sampleDistractors[1])
  }

  const handleAddQuestion = () => {
    if (promptVi.trim().length < 10) {
      toast.error("Câu hỏi cần tối thiểu 10 ký tự.")
      return
    }
    const cleanKey = answerKey.trim() || activeLab.defaultAnswerKey
    const created: AuthoredQuizItem = {
      id: `QZ-${labCode}-0${items.length + 1}`,
      labCode,
      promptVi: promptVi.trim(),
      answerKey: cleanKey,
      choices: [
        cleanKey,
        distractorA.trim() || activeLab.sampleDistractors[0],
        distractorB.trim() || activeLab.sampleDistractors[1],
      ],
    }
    setItems((prev) => [...prev, created])
    setPromptVi("")
    toast.success(`Đã thêm câu hỏi ${created.id} vào đề kiểm tra.`)
  }

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          {scope === "CLASS" ? (
            <Link
              href="/instructor/classes"
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Lớp học giảng dạy</span>
            </Link>
          ) : null}
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Đề kiểm tra <span className="italic text-domain-bio">thực hành</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {scope === "CLASS"
              ? "Soạn câu hỏi gắn trực tiếp mẫu vật 3D & mô phỏng của lớp; ẩn hoàn toàn đáp án ở chế độ Xem trước."
              : "Quản lý ngân hàng câu hỏi kiểm tra dùng chung gắn từng bài thí nghiệm."}
          </p>
        </div>

        <PSegmentedPillTabs
          value={mode}
          onValueChange={setMode}
          options={[
            { value: "AUTHOR", label: "Soạn thảo", badge: items.length },
            { value: "LEARNER_PREVIEW", label: "Xem trước học viên", icon: <Eye className="size-3.5" /> },
          ]}
        />
      </div>

      {mode === "AUTHOR" ? (
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          {/* LEFT 7 COLS: 3-Step Visual Question Composer */}
          <div className="flex flex-col gap-5 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StudioStepHeader
                step="01"
                title="Gắn bài thí nghiệm"
                description="Chọn đúng bài Lab để hiển thị biểu trưng mẫu vật đi kèm câu hỏi."
                requirement="required"
                completed
              />
            </div>

            <VisualLabPickerGrid
              mode="single"
              compact
              value={labCode}
              onChange={handleSelectLab}
              reduceMotion={reduceMotion}
            />

            <div className="flex flex-col gap-3 border-t border-border/80 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StudioStepHeader
                  step="02"
                  title="Nội dung câu hỏi"
                  description="Tối thiểu 10 ký tự, nêu rõ đại lượng hoặc cấu trúc cần nhận diện."
                  requirement="required"
                  completed={promptVi.trim().length >= 10}
                />
                <button
                  type="button"
                  onClick={handleFillSamplePrompt}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-primary-text transition-colors hover:border-domain-bio/40"
                >
                  <Sparkles className="size-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Điền mẫu {labCode}</span>
                </button>
              </div>

              <div className="flex flex-col gap-1.5">
                <StudioFieldLabel
                  htmlFor="qz-prompt"
                  label="Câu hỏi hiển thị cho học viên"
                  icon={FileQuestion}
                  hint={`${promptVi.trim().length} ký tự`}
                />
                <Textarea
                  id="qz-prompt"
                  rows={3}
                  value={promptVi}
                  onChange={(e) => setPromptVi(e.target.value)}
                  placeholder={activeLab.samplePromptVi}
                  className="bg-card"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-border/80 pt-5">
              <StudioStepHeader
                step="03"
                title="Đáp án chuẩn & phương án đối chứng"
                description="Đáp án chuẩn được lưu riêng tư phía giảng viên và tự động ẩn khi học viên làm bài."
                completed={Boolean(answerKey.trim())}
              />

              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5">
                <StudioFieldLabel
                  htmlFor="qz-key"
                  label="Đáp án đúng (Ẩn hoàn toàn với học viên)"
                  icon={KeyRound}
                  required
                  hint="Riêng tư"
                />
                <Input
                  id="qz-key"
                  className="metric-value bg-background font-semibold text-domain-bio"
                  value={answerKey}
                  onChange={(e) => setAnswerKey(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <StudioFieldLabel htmlFor="qz-dist-a" label="Phương án nhiễu 1" optional />
                  <Input
                    id="qz-dist-a"
                    value={distractorA}
                    onChange={(e) => setDistractorA(e.target.value)}
                    className="bg-card text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <StudioFieldLabel htmlFor="qz-dist-b" label="Phương án nhiễu 2" optional />
                  <Input
                    id="qz-dist-b"
                    value={distractorB}
                    onChange={(e) => setDistractorB(e.target.value)}
                    className="bg-card text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Chế độ Xem trước sẽ ẩn sạch đáp án</span>
              </span>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="cta-tactile inline-flex h-10 items-center gap-2 px-5 text-sm font-semibold"
              >
                <Plus className="size-4" strokeWidth={2} />
                <span>Thêm vào đề ({items.length + 1})</span>
              </button>
            </div>
          </div>

          {/* RIGHT 5 COLS: Visual Question Bank List */}
          <div className="flex flex-col gap-3 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground">
                Câu hỏi trong đề ({items.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                <span>Chỉ tác giả thấy đáp án</span>
              </span>
            </div>

            {items.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Chưa có câu hỏi nào"
                description="Soạn câu hỏi đầu tiên ở biểu mẫu bên cạnh để xây dựng đề kiểm tra."
              />
            ) : (
              <div className="flex flex-col gap-3">
                {items.map((item, idx) => {
                  const meta = STUDIO_LAB_CATALOG[item.labCode]
                  return (
                    <article
                      key={item.id}
                      className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-foreground/25"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] p-1">
                            <LabSculpture
                              labCode={item.labCode}
                              reduceMotion={reduceMotion}
                              className="size-8"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="metric-value rounded-md bg-[#14181F] px-1.5 py-0.5 text-[10px] font-bold text-[#FAF9F5]">
                                Câu 0{idx + 1}
                              </span>
                              <span className="metric-value text-xs font-bold text-foreground">
                                {item.labCode}
                              </span>
                              <StudioDisciplineChip discipline={meta.discipline} compact />
                            </div>
                            <span className="metric-value text-[10px] text-muted-foreground">
                              {item.id}
                            </span>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Xóa câu hỏi ${idx + 1}`}
                          onClick={() => setItems((prev) => prev.filter((q) => q.id !== item.id))}
                          className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Button>
                      </div>

                      <p className="text-sm font-medium leading-relaxed text-foreground">
                        {item.promptVi}
                      </p>

                      <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F3EC] px-3 py-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <KeyRound className="size-3 text-domain-bio" strokeWidth={1.75} />
                          <span>Đáp án chuẩn</span>
                        </span>
                        <span className="metric-value font-bold text-domain-bio">
                          {item.answerKey}
                        </span>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex max-w-3xl flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-[#F5F3EC] px-4 py-3 text-xs font-semibold text-domain-bio">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Chế độ học viên · Đã ẩn hoàn toàn đáp án &amp; khóa gợi ý AI</span>
            </span>
            <span className="metric-value text-muted-foreground">{items.length} câu hỏi</span>
          </div>

          {items.map((item, idx) => {
            const meta = STUDIO_LAB_CATALOG[item.labCode]
            return (
              <section
                key={item.id}
                className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] p-1">
                    <LabSculpture
                      labCode={item.labCode}
                      reduceMotion={reduceMotion}
                      className="size-9"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="metric-value rounded-md bg-[#14181F] px-2 py-0.5 text-[11px] font-bold text-[#FAF9F5]">
                      Câu 0{idx + 1}
                    </span>
                    <span className="metric-value text-xs font-bold text-foreground">
                      {item.labCode}
                    </span>
                    <StudioDisciplineChip discipline={meta.discipline} compact />
                  </div>
                </div>

                <h2 className="font-display text-lg font-bold text-foreground">{item.promptVi}</h2>

                <div className="flex flex-col gap-2">
                  {item.choices.map((choice, cIdx) => {
                    const chosen = previewSelections[item.id] === choice
                    return (
                      <button
                        key={choice}
                        type="button"
                        onClick={() =>
                          setPreviewSelections((prev) => ({ ...prev, [item.id]: choice }))
                        }
                        className={cn(
                          "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                          chosen
                            ? "border-foreground bg-[#F5F3EC] font-semibold text-foreground ring-1 ring-foreground"
                            : "border-border bg-background text-foreground hover:border-foreground/30 hover:bg-[#F5F3EC]/60",
                        )}
                      >
                        <span>
                          <strong className="metric-value mr-2.5 text-muted-foreground">
                            {String.fromCharCode(65 + cIdx)}.
                          </strong>
                          {choice.replace(/\s*\([^)]*\)$/, "")}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

type AnalyticsWindow = "7D" | "30D" | "TERM"

const ANALYTICS_BY_WINDOW: Record<
  AnalyticsWindow,
  {
    rangeLabelVi: string
    submitRateVi: string
    submittedSummaryVi: string
    releasedRateVi: string
    draftSummaryVi: string
    avgScoreVi: string
    series: readonly { topic: string; submitted: number; mastered: number }[]
  }
> = {
  "7D": {
    rangeLabelVi: "7 ngày gần nhất",
    submitRateVi: "78,6%",
    submittedSummaryVi: "22 / 28 học viên",
    releasedRateVi: "72,7%",
    draftSummaryVi: "16 / 22 bài · Còn 6 bài nháp",
    avgScoreVi: "8,2 / 10",
    series: [
      { topic: "BIO01", submitted: 22, mastered: 19 },
      { topic: "BIO02", submitted: 18, mastered: 14 },
      { topic: "PHY01", submitted: 21, mastered: 17 },
      { topic: "PHY02", submitted: 16, mastered: 12 },
      { topic: "CHE01", submitted: 14, mastered: 9 },
      { topic: "CHE02", submitted: 12, mastered: 8 },
    ],
  },
  "30D": {
    rangeLabelVi: "30 ngày qua",
    submitRateVi: "89,3%",
    submittedSummaryVi: "25 / 28 học viên",
    releasedRateVi: "80,0%",
    draftSummaryVi: "20 / 25 bài · Còn 5 bài nháp",
    avgScoreVi: "8,4 / 10",
    series: [
      { topic: "BIO01", submitted: 26, mastered: 22 },
      { topic: "BIO02", submitted: 24, mastered: 19 },
      { topic: "PHY01", submitted: 25, mastered: 21 },
      { topic: "PHY02", submitted: 21, mastered: 16 },
      { topic: "CHE01", submitted: 18, mastered: 11 },
      { topic: "CHE02", submitted: 17, mastered: 12 },
    ],
  },
  TERM: {
    rangeLabelVi: "Toàn học kỳ 1 · 2026",
    submitRateVi: "92,9%",
    submittedSummaryVi: "26 / 28 học viên",
    releasedRateVi: "92,3%",
    draftSummaryVi: "24 / 26 bài · Còn 2 bài nháp",
    avgScoreVi: "8,6 / 10",
    series: [
      { topic: "BIO01", submitted: 27, mastered: 25 },
      { topic: "BIO02", submitted: 26, mastered: 22 },
      { topic: "PHY01", submitted: 26, mastered: 23 },
      { topic: "PHY02", submitted: 24, mastered: 20 },
      { topic: "CHE01", submitted: 22, mastered: 16 },
      { topic: "CHE02", submitted: 21, mastered: 17 },
    ],
  },
}

const TOP_CLASS_MISCONCEPTIONS = [
  {
    labCode: "PHY01",
    count: 9,
    titleVi: "Nhầm chiều biến thiên R – I",
    detailVi: "Cho rằng tăng điện trở R sẽ làm cường độ dòng điện I tăng theo hiệu điện thế U.",
  },
  {
    labCode: "BIO02",
    count: 7,
    titleVi: "Nhầm vai trò Ti thể & Lục lạp",
    detailVi: "Nhầm lẫn lục lạp là nơi duy nhất tạo ATP cho mọi hoạt động của tế bào thực vật.",
  },
  {
    labCode: "CHE01",
    count: 6,
    titleVi: "Hiểu tuyến tính thang logarit pH",
    detailVi: "Chưa nhận ra giảm nồng độ H⁺ 10 lần làm pH tăng đúng 1,00 đơn vị ở 25 °C.",
  },
] as const

export function ClassAnalyticsView({ classId }: { classId: string }) {
  const { principal, hasRole } = useAuth()
  const reduceMotion = useMotionReduced()
  const [windowKey, setWindowKey] = React.useState<AnalyticsWindow>("30D")
  const canViewAnalytics = hasRole("R03")
  const snapshot = ANALYTICS_BY_WINDOW[windowKey]
  const chartSeries = React.useMemo(() => [...snapshot.series], [snapshot])

  const classesQuery = useQuery({
    queryKey: ["instructor", "classes", principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
    enabled: canViewAnalytics,
  })

  if (!canViewAnalytics) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Chỉ Giảng viên mới xem được thống kê lớp"
        description="Báo cáo tiến độ và phân tích lỗi khái niệm lớp chỉ mở cho Giảng viên phụ trách."
        action={
          <Button asChild variant="outline">
            <Link href="/labs">Về Thư viện</Link>
          </Button>
        }
      />
    )
  }

  if (classesQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-24 rounded-xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-xl lg:col-span-8" />
          <Skeleton className="h-80 rounded-xl lg:col-span-4" />
        </div>
      </div>
    )
  }

  if (classesQuery.isError) {
    return (
      <ErrorRetryBanner
        title="Không thể tải thống kê lớp học"
        message={
          classesQuery.error instanceof Error
            ? classesQuery.error.message
            : "Lỗi truy vấn thông tin lớp học phụ trách."
        }
        onRetry={() => void classesQuery.refetch()}
      />
    )
  }

  const matchedClass = (classesQuery.data ?? []).find((c) => c.classId === classId)
  if (!matchedClass) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Không có quyền xem thống kê lớp này"
        description="Bạn chỉ có thể theo dõi số liệu học tập của các lớp do mình trực tiếp giảng dạy."
        action={
          <Button asChild variant="outline">
            <Link href="/instructor/classes">Về Lớp học giảng dạy</Link>
          </Button>
        }
      />
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/instructor/classes"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Lớp học giảng dạy</span>
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Thống kê · <span className="italic text-domain-bio">{matchedClass.nameVi}</span>
          </h1>
          <p className="metric-value text-xs text-muted-foreground">
            {matchedClass.code} · {matchedClass.memberCount} học viên · {snapshot.rangeLabelVi}
          </p>
        </div>

        <PSegmentedPillTabs
          value={windowKey}
          onValueChange={setWindowKey}
          options={[
            { value: "7D", label: "7 ngày" },
            { value: "30D", label: "30 ngày" },
            { value: "TERM", label: "Học kỳ" },
          ]}
        />
      </div>

      {/* Open-Air 3-Metric Strip */}
      <div className="grid grid-cols-1 gap-6 border-b border-border pb-8 sm:grid-cols-3">
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Tỷ lệ nộp báo cáo</span>
          <span className="metric-value text-3xl font-bold text-foreground">
            {snapshot.submitRateVi}
          </span>
          <span className="text-xs text-muted-foreground">{snapshot.submittedSummaryVi}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Đã chấm công bố</span>
          <span className="metric-value text-3xl font-bold text-domain-bio">
            {snapshot.releasedRateVi}
          </span>
          <span className="text-xs text-muted-foreground">{snapshot.draftSummaryVi}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Điểm trung bình</span>
          <span className="metric-value text-3xl font-bold text-foreground">
            {snapshot.avgScoreVi}
          </span>
          <span className="text-xs text-muted-foreground">Theo rubric đã công bố</span>
        </div>
      </div>

      {/* 12-Col Analytics Split: 6-Lab BarChart + Specimen Strip (8) + Warm Matte Misconceptions Rail (4) */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="flex min-w-0 flex-col gap-5 rounded-xl border border-border bg-card p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground">
              Lượt nộp bài &amp; mức thành thạo cả 6 phòng Lab
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-[#1E293B]" aria-hidden="true" />
                <span>Đã nộp</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-xs bg-[#146C43]" aria-hidden="true" />
                <span>Thành thạo</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>Đơn vị: học viên</span>
            </div>
          </div>

          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0} debounce={50}>
              <BarChart
                data={chartSeries}
                barGap={6}
                barCategoryGap="22%"
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E6E2D8" />
                <XAxis
                  dataKey="topic"
                  interval={0}
                  tick={{ fontSize: 12, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={{ stroke: "#E6E2D8" }}
                />
                <YAxis
                  domain={[0, 28]}
                  tick={{ fontSize: 12, fill: "#4B5563" }}
                  tickLine={false}
                  axisLine={false}
                />
                <RechartsTooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E6E2D8",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="submitted"
                  name="Đã nộp"
                  fill="#1E293B"
                  maxBarSize={28}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="mastered"
                  name="Thành thạo"
                  fill="#146C43"
                  maxBarSize={28}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* 6-Lab Specimen Mastery Breakdown */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-border pt-4 sm:grid-cols-3">
            {snapshot.series.map((row) => {
              const code = row.topic as keyof typeof STUDIO_LAB_CATALOG
              const lab = STUDIO_LAB_CATALOG[code]
              const masteryPct = Math.round((row.mastered / Math.max(1, row.submitted)) * 100)
              return (
                <div
                  key={row.topic}
                  className="flex items-center gap-2.5 rounded-xl border border-border bg-[#FAF9F5] p-2.5"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card p-1 ring-1 ring-border/70">
                    <LabSculpture
                      labCode={code}
                      reduceMotion={reduceMotion}
                      className="size-8"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="metric-value font-bold text-foreground">{row.topic}</span>
                      <span className="metric-value font-bold text-domain-bio">{masteryPct}%</span>
                    </div>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {lab.shortTitleVi}
                    </span>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E6E2D8]">
                      <div
                        className="h-full rounded-full bg-domain-bio"
                        style={{ width: `${masteryPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </section>

        <aside className="flex flex-col gap-4 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 lg:col-span-4">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className="size-4 shrink-0 text-domain-phy-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <h2 className="text-sm font-bold text-foreground">
              Lỗi khái niệm phổ biến &amp; Cần hỗ trợ
            </h2>
          </div>

          <div className="flex flex-col gap-3">
            {TOP_CLASS_MISCONCEPTIONS.map((item) => {
              const meta = STUDIO_LAB_CATALOG[item.labCode]
              return (
                <div
                  key={item.labCode}
                  className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] p-1">
                        <LabSculpture
                          labCode={item.labCode}
                          reduceMotion={reduceMotion}
                          className="size-7"
                        />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="metric-value text-xs font-bold text-foreground">
                          {item.labCode}
                        </span>
                        <StudioDisciplineChip
                          discipline={meta.discipline}
                          compact
                          className="border-0 bg-transparent px-0 py-0 text-[10px]"
                        />
                      </div>
                    </div>
                    <span className="metric-value rounded-md border border-border bg-[#FAF9F5] px-2 py-0.5 text-[11px] font-bold text-domain-phy-text">
                      {item.count} HV
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-semibold text-foreground">{item.titleVi}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">{item.detailVi}</p>
                  </div>

                  <Link
                    href={`/instructor/classes/${classId}/assignments/new`}
                    className="inline-flex w-fit items-center gap-1 text-[11px] font-semibold text-primary-text hover:underline"
                  >
                    <span>Giao bài ôn tập {item.labCode}</span>
                    <ArrowRight className="size-3" strokeWidth={2} aria-hidden="true" />
                  </Link>
                </div>
              )
            })}
          </div>

          <div className="border-t border-border/80 pt-3">
            <Link
              href="/instructor/grading"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text hover:underline"
            >
              <span>Mở hàng đợi chấm bài &amp; phản hồi</span>
              <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
