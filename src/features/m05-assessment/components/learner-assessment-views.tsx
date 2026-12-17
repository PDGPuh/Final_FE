"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Lock,
  ShieldCheck,
  Trophy,
} from "lucide-react"
import { toast } from "sonner"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PIdempotentSubmitBtn, PServerCountdownChip } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import {
  StudioDisciplineChip,
  StudioFieldLabel,
  StudioStepHeader,
} from "@/components/ui/studio-form-primitives"
import { Textarea } from "@/components/ui/textarea"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { STUDIO_LAB_CATALOG } from "@/features/m04-classes/components/visual-lab-picker"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { AssignmentRecord, LabCode, SubmissionRecord } from "@/lib/api/contracts"
import { cn, formatVNDate } from "@/lib/utils"

function formatTrialInputs(inputs: Record<string, number | string>): string {
  return Object.entries(inputs)
    .map(([k, v]) => {
      if (k === "voltageV") return `U = ${v} V`
      if (k === "resistanceOhm") return `R = ${v} Ω`
      if (k === "lengthM") return `L = ${v} m`
      if (k === "concentrationM") return `C = ${v} M`
      if (k === "substance") return String(v)
      return `${k}=${v}`
    })
    .join(" · ")
}

function formatTrialOutputSummary(outputs: Record<string, number | string>): string {
  if (typeof outputs.currentA === "number") {
    return `I = ${outputs.currentA.toFixed(3).replace(".", ",")} A`
  }
  if (typeof outputs.periodS === "number") {
    return `T = ${outputs.periodS.toFixed(3).replace(".", ",")} s`
  }
  if (typeof outputs.pH === "number") {
    return `pH = ${outputs.pH.toFixed(2).replace(".", ",")}`
  }
  if (typeof outputs.finalConcentrationM === "number") {
    return `C₂ = ${outputs.finalConcentrationM.toFixed(3).replace(".", ",")} mol/L`
  }
  return ""
}

function formatScoreVi(value: number): string {
  return value.toFixed(1).replace(".", ",")
}

function getSubmissionLockReason(
  assignment: {
    status: string
    openAt: string
    closeAt: string
    usedAttempts: number
    maxAttempts: number
  },
  nowMs: number | null,
): string | null {
  if (assignment.status !== "OPEN") {
    return "Nhiệm vụ này hiện đã đóng hoặc chưa được phát hành."
  }
  if (assignment.usedAttempts >= assignment.maxAttempts) {
    return `Bạn đã sử dụng hết ${assignment.usedAttempts}/${assignment.maxAttempts} lượt nộp cho phép.`
  }
  if (nowMs !== null) {
    const openMs = Date.parse(assignment.openAt)
    const closeMs = Date.parse(assignment.closeAt)
    if (Number.isFinite(openMs) && nowMs < openMs) {
      return `Cổng nộp bài sẽ mở vào lúc ${formatVNDate(openMs, { withTime: true })}.`
    }
    if (Number.isFinite(closeMs) && nowMs >= closeMs) {
      return `Cổng nộp bài đã đóng vào lúc ${formatVNDate(closeMs, { withTime: true })}.`
    }
  }
  return null
}

export function ReportSubmissionView({ assignmentId }: { assignmentId: string }) {
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const reduceMotion = useMotionReduced()
  const [commentaryVi, setCommentaryVi] = React.useState("")
  const [selectedRunIds, setSelectedRunIds] = React.useState<string[] | null>(null)
  const [confirmedReceipt, setConfirmedReceipt] = React.useState<SubmissionRecord | null>(null)
  const [nowMs, setNowMs] = React.useState<number | null>(null)

  React.useEffect(() => {
    const timerId = window.setTimeout(() => setNowMs(Date.now()), 0)
    return () => window.clearTimeout(timerId)
  }, [])

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all"],
    queryFn: () => getApiClient().classesAssessment.listAssignments(),
    enabled: !isGuest,
  })

  const trialsQuery = useQuery({
    queryKey: ["simulations", "trials"],
    queryFn: () => getApiClient().simulationRecords.listTrials(),
    enabled: !isGuest,
  })

  const assignment = assignmentsQuery.data?.find((a) => a.assignmentId === assignmentId)
  const isBioLab = assignment?.labCode === "BIO01" || assignment?.labCode === "BIO02"

  const matchingTrials = React.useMemo(() => {
    if (!assignment) return []
    return (trialsQuery.data ?? []).filter((run) => run.labCode === assignment.labCode)
  }, [assignment, trialsQuery.data])

  const activeSelectedRunIds = React.useMemo(() => {
    if (isBioLab) return []
    const validSet = new Set(matchingTrials.map((r) => r.runId))
    if (selectedRunIds === null) {
      return matchingTrials.slice(0, 2).map((r) => r.runId)
    }
    return selectedRunIds.filter((id) => validSet.has(id))
  }, [isBioLab, matchingTrials, selectedRunIds])

  const toggleRun = (runId: string) => {
    setSelectedRunIds(() =>
      activeSelectedRunIds.includes(runId)
        ? activeSelectedRunIds.filter((id) => id !== runId)
        : [...activeSelectedRunIds, runId],
    )
  }

  if (isGuest) {
    return (
      <div className="mx-auto max-w-3xl py-10">
        <EmptyState
          icon={ClipboardCheck}
          title="Đăng nhập để nộp báo cáo"
          description="Báo cáo thực hành và biên nhận chỉ lưu cho tài khoản học viên."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (assignmentsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )
  }

  if (assignmentsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <ErrorRetryBanner
          title="Không thể tải thông tin nhiệm vụ"
          message={
            assignmentsQuery.error instanceof Error
              ? assignmentsQuery.error.message
              : "Lỗi truy vấn dữ liệu bài tập."
          }
          onRetry={() => void assignmentsQuery.refetch()}
        />
      </div>
    )
  }

  if (!assignment) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <EmptyState
          icon={ClipboardCheck}
          title="Không tìm thấy nhiệm vụ"
          description="Bạn chỉ có thể nộp bài cho nhiệm vụ trong lớp đang tham gia."
          action={
            <Button asChild variant="outline">
              <Link href="/classes">Về Lớp học</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const lockReason = getSubmissionLockReason(assignment, nowMs)
  const rubricMaxPoints = assignment.rubric.reduce((sum, crit) => sum + crit.maxPoints, 0)
  const labMeta = STUDIO_LAB_CATALOG[assignment.labCode]
  const evidenceReady = isBioLab || activeSelectedRunIds.length > 0
  const commentaryReady = commentaryVi.trim().length >= 15

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex items-center gap-4">
          <div className="hidden size-16 shrink-0 items-center justify-center rounded-xl border border-border bg-[#F5F3EC] p-1.5 sm:flex">
            <LabSculpture
              labCode={assignment.labCode}
              reduceMotion={reduceMotion}
              className="size-12"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Link
              href="/classes"
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{assignment.classNameVi}</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <StudioDisciplineChip discipline={labMeta.discipline} compact />
              <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-foreground">
                {assignment.labCode} · {assignment.pinnedLessonVersion}
              </span>
              <span className="metric-value rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-semibold text-foreground">
                Lượt nộp {assignment.usedAttempts}/{assignment.maxAttempts}
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
              Nộp báo cáo <span className="italic text-domain-bio">{assignment.labCode}</span>
            </h1>
            <p className="text-sm text-muted-foreground">{assignment.titleVi}</p>
          </div>
        </div>
        <PServerCountdownChip dueAt={assignment.dueAt} closeAt={assignment.closeAt} showTargetDate />
      </div>

      {lockReason ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-[#F5F3EC] px-4 py-3.5 text-sm text-foreground"
        >
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">Cổng nộp bài đang khóa</span>
            <span className="text-xs text-muted-foreground">{lockReason}</span>
          </div>
        </div>
      ) : null}

      {confirmedReceipt ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-[#F5F3EC] p-5">
          <div className="flex items-start gap-3">
            <FileCheck2 className="mt-0.5 size-5 shrink-0 text-domain-bio" strokeWidth={1.75} />
            <div className="flex flex-col gap-0.5">
              <p className="text-sm font-semibold text-foreground">
                Đã nhận bài nộp · <span className="metric-value">{confirmedReceipt.receiptId}</span>
              </p>
              <p className="metric-value text-xs text-muted-foreground">
                {formatVNDate(confirmedReceipt.submittedAt, { withTime: true })}
                {confirmedReceipt.isLate ? " · Nộp muộn" : ""}
              </p>
            </div>
          </div>
          <Link
            href="/progress"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
          >
            <span>Xem kết quả</span>
            <ArrowRight className="size-3.5" strokeWidth={2} />
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section className="flex flex-col gap-6 lg:col-span-7">
          {/* Step 01: Verified Measurement Evidence */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <StudioStepHeader
              step="01"
              title={
                isBioLab
                  ? `Xác nhận thực hành mô hình 3D ${assignment.labCode}`
                  : `Đính kèm mốc đo ${assignment.labCode} đã xác thực`
              }
              description={
                isBioLab
                  ? "Bài 3D không yêu cầu bảng số liệu định lượng; tập trung lập luận cấu trúc – chức năng."
                  : "Chọn các lượt đo thực tế đã ghi nhận từ phòng thí nghiệm để làm bằng chứng chấm điểm."
              }
              badgeText={
                isBioLab
                  ? "Đã xác nhận"
                  : `Đã chọn ${activeSelectedRunIds.length} / ${matchingTrials.length} mốc đo`
              }
              completed={evidenceReady}
            />

            {isBioLab ? (
              <div className="flex items-center gap-3 rounded-xl bg-[#F5F3EC] px-4 py-3.5 text-xs text-muted-foreground">
                <LabSculpture
                  labCode={assignment.labCode}
                  reduceMotion={reduceMotion}
                  className="size-12 shrink-0"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-semibold text-foreground">
                    Phòng thí nghiệm Sinh học 3D ({assignment.labCode})
                  </span>
                  <span>
                    Trình bày rõ quan sát về bào quan và mối liên hệ cấu trúc – chức năng ở bước 02 bên dưới.
                  </span>
                </div>
              </div>
            ) : trialsQuery.isLoading ? (
              <div className="flex flex-col gap-2 py-2">
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
              </div>
            ) : trialsQuery.isError ? (
              <ErrorRetryBanner
                title="Không thể tải danh sách mốc đo"
                message="Hãy thử tải lại các mốc đo thực hành đã lưu."
                onRetry={() => void trialsQuery.refetch()}
              />
            ) : !matchingTrials.length ? (
              <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-[#FAF9F5] p-4 text-xs text-muted-foreground">
                <span>
                  Chưa có mốc đo xác thực nào thuộc bài {assignment.labCode} để đính kèm.
                </span>
                <Link
                  href={`/labs/${assignment.labCode}`}
                  className="w-fit font-semibold text-primary-text hover:underline"
                >
                  Mở phòng thí nghiệm {assignment.labCode} để ghi số liệu →
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {matchingTrials.map((run) => {
                  const checked = activeSelectedRunIds.includes(run.runId)
                  const outSummary = formatTrialOutputSummary(run.outputs)
                  return (
                    <button
                      key={run.runId}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      disabled={Boolean(lockReason)}
                      onClick={() => toggleRun(run.runId)}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                        checked
                          ? "border-foreground bg-[#FAF9F5] shadow-xs ring-1 ring-foreground"
                          : "border-border bg-card hover:border-foreground/30",
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors",
                            checked
                              ? "border-domain-bio bg-domain-bio text-white"
                              : "border-border bg-card text-transparent",
                          )}
                        >
                          <Check className="size-3" strokeWidth={2.75} />
                        </span>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="metric-value text-xs font-bold text-foreground">
                              {run.runId}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-domain-bio">
                              <ShieldCheck className="size-3" strokeWidth={2} aria-hidden="true" />
                              <span>Xác thực</span>
                            </span>
                          </div>
                          <span className="metric-value text-xs text-muted-foreground">
                            {formatTrialInputs(run.inputs)}
                            {outSummary ? (
                              <strong className="ml-1.5 font-semibold text-foreground">
                                → {outSummary}
                              </strong>
                            ) : null}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Step 02: Scientific Explanation */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <StudioStepHeader
              step="02"
              title="Giải thích & kết luận khoa học"
              description="Phân tích quy luật thu được từ số liệu đo, lưu ý đúng đơn vị SI và điều kiện thí nghiệm."
              requirement="required"
              completed={commentaryReady}
            />

            <div className="flex flex-col gap-1.5">
              <StudioFieldLabel
                htmlFor="report-commentary"
                label="Bài giải thích gửi giảng viên chấm Rubric"
                hint={`${commentaryVi.trim().length} ký tự`}
              />
              <Textarea
                id="report-commentary"
                rows={5}
                disabled={Boolean(lockReason)}
                value={commentaryVi}
                onChange={(e) => setCommentaryVi(e.target.value)}
                placeholder="Trình bày quy luật quan sát được từ bảng số liệu đo (VD: Khi giữ R = 100 Ω không đổi, tăng U gấp đôi làm cường độ dòng điện I tăng gấp đôi)..."
                className="bg-background"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {!commentaryVi.trim() ? (
                <span className="text-xs text-muted-foreground">
                  Nhập phần giải thích ở trên để kích hoạt nút gửi báo cáo.
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-domain-bio">
                  <Check className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                  <span>Sẵn sàng gửi báo cáo kèm biên nhận</span>
                </span>
              )}

              <PIdempotentSubmitBtn
                label="Gửi báo cáo"
                confirmedLabel="Đã nhận biên nhận"
                disabled={
                  Boolean(lockReason) ||
                  !commentaryVi.trim() ||
                  (!isBioLab && activeSelectedRunIds.length === 0)
                }
                onSubmit={async (idempotencyKey) => {
                  const res = await getApiClient().classesAssessment.submitReport({
                    assignmentId: assignment.assignmentId,
                    idempotencyKey,
                    attachedRunIds: activeSelectedRunIds,
                    commentaryVi: commentaryVi.trim(),
                  })
                  setConfirmedReceipt(res)
                  void queryClient.invalidateQueries({ queryKey: ["submissions"] })
                  void queryClient.invalidateQueries({ queryKey: ["assignments"] })
                  toast.success(`Đã nộp báo cáo · ${res.receiptId}`)
                  return { receiptId: res.receiptId }
                }}
              />
            </div>
          </div>
        </section>

        {/* Right: Calm Warm Matte Rubric Breakdown */}
        <aside className="lg:sticky lg:top-6 lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground">Tiêu chí chấm Rubric</h2>
              <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-xs font-bold text-domain-bio">
                {formatScoreVi(rubricMaxPoints)} điểm
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {assignment.rubric.map((crit, idx) => (
                <div
                  key={crit.criterionId}
                  className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-foreground">
                    <span className="flex items-center gap-2">
                      <span className="metric-value inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-[#14181F] text-[10px] font-bold text-[#FAF9F5]">
                        0{idx + 1}
                      </span>
                      <span>{crit.titleVi}</span>
                    </span>
                    <span className="metric-value shrink-0 font-bold text-domain-bio">
                      {formatScoreVi(crit.maxPoints)} đ
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {crit.descriptionVi}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}

interface QuizQuestionItem {
  id: string
  promptVi: string
  options: readonly { id: string; label: string }[]
}

const QUIZ_BANK_BY_LAB: Record<LabCode, readonly QuizQuestionItem[]> = {
  BIO01: [
    {
      id: "QZ-BIO01-1",
      promptVi:
        "Trong tế bào động vật (BIO01), bào quan nào có màng kép với màng trong gấp nếp tạo mào cristae để tổng hợp phần lớn ATP qua hô hấp hiếu khí?",
      options: [
        { id: "A", label: "Ti thể (MIT-02)" },
        { id: "B", label: "Bộ máy Golgi (GOL-03)" },
        { id: "C", label: "Lysosome (LYS-06)" },
      ],
    },
    {
      id: "QZ-BIO01-2",
      promptVi:
        "Cấu trúc nào bảo vệ vật chất di truyền ADN và điều phối hoạt động phiên mã, phân chia của tế bào nhân thực động vật?",
      options: [
        { id: "A", label: "Lưới nội chất hạt (ER-04)" },
        { id: "B", label: "Nhân tế bào (NUC-01)" },
        { id: "C", label: "Màng sinh chất (MEM-05)" },
      ],
    },
    {
      id: "QZ-BIO01-3",
      promptVi:
        "Sau khi protein được tổng hợp tại ribosome gắn trên lưới nội chất hạt, bào quan nào tiếp nhận, biến đổi và đóng gói vào túi tiết để phân phối?",
      options: [
        { id: "A", label: "Màng sinh chất (MEM-05)" },
        { id: "B", label: "Ti thể (MIT-02)" },
        { id: "C", label: "Bộ máy Golgi (GOL-03)" },
      ],
    },
  ],
  BIO02: [
    {
      id: "QZ-BIO02-1",
      promptVi:
        "Bào quan nào đặc trưng ở tế bào thực vật (BIO02), chứa hệ sắc tố diệp lục trên màng thylakoid để thực hiện quang hợp?",
      options: [
        { id: "A", label: "Ti thể (MIT-02)" },
        { id: "B", label: "Lục lạp (CHL-02)" },
        { id: "C", label: "Bộ máy Golgi (GOL-03)" },
      ],
    },
    {
      id: "QZ-BIO02-2",
      promptVi:
        "Cấu trúc nào tạo khung bảo vệ bằng cellulose giúp tế bào thực vật duy trì hình dạng đa giác và chịu áp suất trương nước?",
      options: [
        { id: "A", label: "Thành tế bào (CW-01)" },
        { id: "B", label: "Màng sinh chất (MEM-05)" },
        { id: "C", label: "Lưới nội chất (ER-04)" },
      ],
    },
    {
      id: "QZ-BIO02-3",
      promptVi:
        "Không bào trung tâm (VAC-03) ở tế bào thực vật trưởng thành đảm nhận vai trò chính nào sau đây?",
      options: [
        { id: "A", label: "Dự trữ nước, ion và điều hòa áp suất thẩm thấu trương tế bào" },
        { id: "B", label: "Tổng hợp trực tiếp chuỗi polypeptide từ mARN" },
        { id: "C", label: "Thực hiện chuỗi chuyền electron quang hợp" },
      ],
    },
  ],
  PHY01: [
    {
      id: "QZ-PHY01-1",
      promptVi:
        "Trong mạch điện trở thuần (PHY01), khi giữ hiệu điện thế U = 12 V không đổi và tăng điện trở R từ 100 Ω lên 200 Ω thì cường độ dòng điện I thay đổi thế nào?",
      options: [
        { id: "A", label: "Giảm một nửa, từ 0,12 A xuống 0,06 A" },
        { id: "B", label: "Tăng gấp đôi, từ 0,12 A lên 0,24 A" },
        { id: "C", label: "Không thay đổi vì hiệu điện thế U giữ nguyên" },
      ],
    },
    {
      id: "QZ-PHY01-2",
      promptVi:
        "Với một điện trở R = 100 Ω cố định, đồ thị biểu diễn sự phụ thuộc của cường độ dòng điện I theo hiệu điện thế U có dạng nào?",
      options: [
        { id: "A", label: "Đường thẳng đi qua gốc tọa độ (tỷ lệ thuận)" },
        { id: "B", label: "Đường hyperbol giảm dần" },
        { id: "C", label: "Đường thẳng song song với trục hoành U" },
      ],
    },
  ],
  PHY02: [
    {
      id: "QZ-PHY02-1",
      promptVi:
        "Đối với con lắc đơn dao động điều hòa góc nhỏ (θ₀ ≤ 10°, PHY02), chu kỳ T phụ thuộc trực tiếp vào đại lượng nào sau đây?",
      options: [
        { id: "A", label: "Chiều dài dây L và gia tốc trọng trường g theo T = 2π√(L/g)" },
        { id: "B", label: "Khối lượng quả nặng m và biên độ góc θ₀" },
        { id: "C", label: "Chỉ phụ thuộc vào khối lượng m của quả nặng" },
      ],
    },
    {
      id: "QZ-PHY02-2",
      promptVi:
        "Khi đưa cùng một con lắc đơn từ Trái Đất (g = 9,81 m/s²) lên Mặt Trăng (g = 1,62 m/s²), chu kỳ dao động T thay đổi ra sao?",
      options: [
        { id: "A", label: "Tăng lên vì T tỷ lệ nghịch với √g" },
        { id: "B", label: "Giảm xuống vì g giảm" },
        { id: "C", label: "Không đổi vì chiều dài dây L giữ nguyên" },
      ],
    },
  ],
  CHE01: [
    {
      id: "QZ-CHE01-1",
      promptVi:
        "Ở 25 °C (CHE01), dung dịch axit mạnh HCl có nồng độ C = 10⁻³ mol/L có giá trị pH bằng bao nhiêu?",
      options: [
        { id: "A", label: "pH = 3,00" },
        { id: "B", label: "pH = 11,00" },
        { id: "C", label: "pH = 7,00" },
      ],
    },
    {
      id: "QZ-CHE01-2",
      promptVi:
        "Khi pha loãng dung dịch HCl mạnh để nồng độ H⁺ giảm đi đúng 10 lần (trong miền chuẩn 25 °C), giá trị pH thay đổi thế nào?",
      options: [
        { id: "A", label: "Tăng thêm đúng 1,00 đơn vị pH" },
        { id: "B", label: "Giảm đi đúng 1,00 đơn vị pH" },
        { id: "C", label: "Tăng gấp 10 lần" },
      ],
    },
  ],
  CHE02: [
    {
      id: "QZ-CHE02-1",
      promptVi:
        "Trong thí nghiệm pha loãng dung dịch (CHE02), đại lượng nào được bảo toàn khi chỉ thêm nước cất tinh khiết vào dung dịch gốc?",
      options: [
        { id: "A", label: "Số mol chất tan n = C₁ · V₁ = C₂ · V₂" },
        { id: "B", label: "Nồng độ mol C của dung dịch" },
        { id: "C", label: "Thể tích dung dịch V" },
      ],
    },
    {
      id: "QZ-CHE02-2",
      promptVi:
        "Pha loãng V₁ = 0,10 L dung dịch gốc C₁ = 0,10 mol/L thành V₂ = 0,50 L. Nồng độ C₂ sau pha loãng và thể tích nước cần thêm lần lượt là bao nhiêu?",
      options: [
        { id: "A", label: "C₂ = 0,020 mol/L và cần thêm 0,40 L nước" },
        { id: "B", label: "C₂ = 0,050 mol/L và cần thêm 0,50 L nước" },
        { id: "C", label: "C₂ = 0,500 mol/L và cần thêm 0,40 L nước" },
      ],
    },
  ],
}

export function TimedQuizRunnerView({ assignmentId }: { assignmentId: string }) {
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const [answers, setAnswers] = React.useState<Record<string, string>>({})
  const [lockedReceipt, setLockedReceipt] = React.useState<string | null>(null)
  const [nowMs, setNowMs] = React.useState<number | null>(null)

  React.useEffect(() => {
    const timerId = window.setTimeout(() => setNowMs(Date.now()), 0)
    return () => window.clearTimeout(timerId)
  }, [])

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all"],
    queryFn: () => getApiClient().classesAssessment.listAssignments(),
    enabled: !isGuest,
  })

  if (isGuest) {
    return (
      <div className="mx-auto max-w-3xl py-10">
        <EmptyState
          icon={ClipboardCheck}
          title="Đăng nhập để làm bài kiểm tra"
          description="Bài kiểm tra định kỳ chỉ áp dụng cho học viên thuộc lớp học được giao."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (assignmentsQuery.isLoading) {
    return (
      <div className="mx-auto w-full max-w-3xl py-4">
        <Skeleton className="h-80 rounded-xl" />
      </div>
    )
  }

  if (assignmentsQuery.isError) {
    return (
      <div className="mx-auto w-full max-w-3xl py-4">
        <ErrorRetryBanner
          title="Không thể tải bài kiểm tra"
          message={
            assignmentsQuery.error instanceof Error
              ? assignmentsQuery.error.message
              : "Lỗi truy vấn thông tin bài kiểm tra."
          }
          onRetry={() => void assignmentsQuery.refetch()}
        />
      </div>
    )
  }

  const assignment = assignmentsQuery.data?.find((a) => a.assignmentId === assignmentId)
  if (!assignment) {
    return (
      <div className="mx-auto w-full max-w-3xl py-4">
        <EmptyState
          icon={ClipboardCheck}
          title="Không tìm thấy bài kiểm tra"
          description="Bạn chỉ có thể truy cập bài kiểm tra thuộc lớp học đang tham gia."
          action={
            <Button asChild variant="outline">
              <Link href="/classes">Về Lớp học</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const lockReason = getSubmissionLockReason(assignment, nowMs)
  const isAiLocked = assignment.aiPolicy === "DISABLED_FOR_ASSESSMENT"
  const quizItems = QUIZ_BANK_BY_LAB[assignment.labCode] ?? QUIZ_BANK_BY_LAB.BIO01
  const allQuestionsAnswered = quizItems.every((q) => Boolean(answers[q.id]))

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 py-2">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href={`/classes/${assignment.classId}/assignments`}
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{assignment.classNameVi}</span>
          </Link>
          <span className="metric-value text-xs text-muted-foreground">
            {assignment.labCode} · {assignment.pinnedLessonVersion} · Lượt {assignment.usedAttempts}/
            {assignment.maxAttempts}
          </span>
          <h1 className="font-display text-3xl font-bold text-foreground">
            {assignment.titleVi}
          </h1>
        </div>
        <PServerCountdownChip dueAt={assignment.dueAt} closeAt={assignment.closeAt} showTargetDate />
      </div>

      {/* Calm Warm-Stone Assessment Policy Bar */}
      <div className="flex items-center gap-2.5 rounded-xl bg-[#F5F3EC] px-4 py-3 text-xs text-foreground">
        {isAiLocked ? (
          <>
            <Lock className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold">Chế độ kiểm tra</strong> · Trợ lý AI tạm tắt theo quy
              định của bài đánh giá này.
            </span>
          </>
        ) : (
          <>
            <ShieldCheck className="size-4 shrink-0 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold">Chế độ luyện tập</strong> · Cho phép tham khảo gợi ý
              khái niệm AI (không thay thế điểm chấm giảng viên).
            </span>
          </>
        )}
      </div>

      {lockReason ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-sm text-foreground"
        >
          <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <span className="font-semibold">Không thể tiếp tục làm bài</span>
            <span className="text-xs text-muted-foreground">{lockReason}</span>
          </div>
        </div>
      ) : null}

      {lockedReceipt ? (
        <div className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6">
          <div className="flex items-center gap-2.5 text-base font-semibold text-domain-bio">
            <AnimatedCheckmark className="size-5 text-domain-bio" />
            <span>Đã nộp bài · {lockedReceipt}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Biên nhận đã được ghi nhận trên máy chủ. Kết quả sẽ hiển thị sau khi giảng viên công bố điểm.
          </p>
          <Link
            href="/progress"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
          >
            <span>Xem trang Kết quả</span>
            <ArrowRight className="size-4" strokeWidth={2} />
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {quizItems.map((q, idx) => (
            <section key={q.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:p-6">
              <h2 className="text-base font-semibold text-foreground">
                Câu {idx + 1}. {q.promptVi}
              </h2>
              <div className="flex flex-col gap-2">
                {q.options.map((opt) => {
                  const selected = answers[q.id] === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={Boolean(lockReason)}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                        selected
                          ? "border-foreground bg-[#F5F3EC] font-semibold text-foreground"
                          : "border-border bg-card text-foreground hover:bg-[#F5F3EC]/50",
                      )}
                    >
                      <span>
                        <strong className="metric-value mr-2 text-muted-foreground">{opt.id}.</strong>
                        {opt.label}
                      </span>
                      {selected ? <AnimatedCheckmark className="size-4 shrink-0 text-domain-bio" /> : null}
                    </button>
                  )
                })}
              </div>
            </section>
          ))}

          <PIdempotentSubmitBtn
            label="Nộp bài kiểm tra"
            confirmedLabel="Đã nộp bài"
            disabled={Boolean(lockReason) || !allQuestionsAnswered}
            onSubmit={async (idempotencyKey) => {
              const summary = quizItems.map(
                (q, idx) => `Câu ${idx + 1} (${q.id}): ${answers[q.id] ?? "—"}`,
              ).join(" · ")
              const res = await getApiClient().classesAssessment.submitReport({
                assignmentId: assignment.assignmentId,
                idempotencyKey,
                attachedRunIds: [],
                commentaryVi: `Bài làm kiểm tra trắc nghiệm — ${summary}`,
              })
              setLockedReceipt(res.receiptId)
              void queryClient.invalidateQueries({ queryKey: ["submissions"] })
              void queryClient.invalidateQueries({ queryKey: ["assignments"] })
              toast.success(`Đã nộp bài kiểm tra · ${res.receiptId}`)
              return { receiptId: res.receiptId }
            }}
          />
        </div>
      )}
    </div>
  )
}

export function LearnerResultsView({ classId }: { classId?: string }) {
  const { principal, isGuest } = useAuth()
  const reduceMotion = useMotionReduced()
  const submissionsQuery = useQuery({
    queryKey: ["submissions", "mine", classId, principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listSubmissions(classId),
    enabled: !isGuest,
  })

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all", classId, principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listAssignments(classId),
    enabled: !isGuest,
  })

  const assignmentMap = React.useMemo(() => {
    const map = new Map<string, AssignmentRecord>()
    for (const asg of assignmentsQuery.data ?? []) {
      map.set(asg.assignmentId, asg)
    }
    return map
  }, [assignmentsQuery.data])

  if (isGuest) {
    return (
      <div className="mx-auto w-full max-w-4xl py-10">
        <EmptyState
          icon={ClipboardCheck}
          title="Đăng nhập để xem kết quả"
          description="Điểm số và nhận xét giảng viên hiển thị riêng cho chủ tài khoản."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Kết quả <span className="italic text-domain-bio">học tập</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Điểm rubric chi tiết từng tiêu chí và nhận xét chính thức từ giảng viên cho các bài đã nộp.
          </p>
        </div>

        <Link
          href="/achievements"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
        >
          <Trophy className="size-4 text-domain-gam" strokeWidth={1.75} aria-hidden="true" />
          <span>Xem thành tích XP</span>
        </Link>
      </div>

      {submissionsQuery.isLoading ? (
        <Skeleton className="h-56 rounded-xl" />
      ) : submissionsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải kết quả học tập"
          message={
            submissionsQuery.error instanceof Error
              ? submissionsQuery.error.message
              : "Lỗi truy vấn bảng điểm và nhận xét."
          }
          onRetry={() => void submissionsQuery.refetch()}
        />
      ) : !submissionsQuery.data?.length ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Chưa có bài nộp nào"
          description="Hoàn thành bài thực hành trong lớp để nhận phản hồi và điểm số tại đây."
        />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {submissionsQuery.data.map((sub, idx) => {
            const matchedAsg = assignmentMap.get(sub.assignmentId)
            const criteriaEntries = sub.grade ? Object.entries(sub.grade.criteriaScores) : []
            return (
              <motion.article
                key={sub.submissionId}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.24, delay: idx * 0.05, ease: BRILLIANT_EASE }
                }
                className="flex flex-col gap-3.5 py-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="metric-value font-semibold text-domain-bio">{sub.labCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="metric-value">{sub.receiptId}</span>
                      {sub.grade && sub.grade.gradeRevision > 1 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="metric-value font-medium text-domain-phy-text">
                            Phiên bản chấm #{sub.grade.gradeRevision}
                          </span>
                        </>
                      ) : null}
                    </div>
                    <h2 className="font-display text-xl font-bold text-foreground">
                      {sub.assignmentTitleVi}
                    </h2>
                  </div>

                  {sub.grade ? (
                    <div className="metric-value flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-domain-bio">
                        {formatScoreVi(sub.grade.totalScore)}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        / {formatScoreVi(sub.grade.maxScore)}
                      </span>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-domain-phy-text">
                      <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Chờ công bố</span>
                    </span>
                  )}
                </div>

                {sub.grade ? (
                  <div className="flex flex-col gap-3 rounded-xl bg-[#F5F3EC] px-4 py-3.5 text-sm leading-relaxed text-foreground">
                    <p>{sub.grade.feedbackVi}</p>

                    {criteriaEntries.length > 0 ? (
                      <div className="grid grid-cols-1 gap-2 border-t border-border/70 pt-3 sm:grid-cols-3">
                        {criteriaEntries.map(([critId, score]) => {
                          const critDef = matchedAsg?.rubric.find((c) => c.criterionId === critId)
                          return (
                            <div
                              key={critId}
                              className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs"
                            >
                              <span className="truncate font-medium text-muted-foreground">
                                {critDef?.titleVi ?? critId}
                              </span>
                              <span className="metric-value shrink-0 font-bold text-foreground">
                                {formatScoreVi(score)}
                                {critDef ? ` / ${formatScoreVi(critDef.maxPoints)}` : " đ"}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    ) : null}

                    {sub.grade.gradeRevision > 1 && sub.grade.revisionReasonVi ? (
                      <p className="border-t border-border/70 pt-2.5 text-xs text-muted-foreground">
                        <strong className="font-semibold text-foreground">
                          Lý do điều chỉnh (#{sub.grade.gradeRevision}):
                        </strong>{" "}
                        {sub.grade.revisionReasonVi}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Bài đã nộp lúc {formatVNDate(sub.submittedAt, { withTime: true })}. Điểm sẽ hiển thị sau khi giảng viên công bố.
                  </p>
                )}
              </motion.article>
            )
          })}
        </div>
      )}
    </div>
  )
}
