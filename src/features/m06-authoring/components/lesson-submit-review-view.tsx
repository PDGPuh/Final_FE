"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  Lock,
  ShieldAlert,
  Snowflake,
} from "lucide-react"
import { toast } from "sonner"
import { BIO_CELL_ASSETS, validateBioStructureMapping, type BioLabCode } from "@/engines/bio3d"
import {
  CHE01_GOLDEN_VECTORS,
  CHE02_GOLDEN_VECTORS,
  computeScenario,
  isWithinTolerance,
  PHY01_GOLDEN_VECTORS,
  PHY02_GOLDEN_VECTORS,
} from "@/engines/sim"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PIdempotentSubmitBtn } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import {
  createDraftFromLesson,
  DISCIPLINE_META,
  formatDateTimeVi,
  loadLessonDraft,
  normalizeLabCode,
  type LessonDraftSnapshot,
} from "../lib/authoring-helpers"

export interface LessonSubmitReviewViewProps {
  lessonId: string
}

interface PreflightCheckItem {
  id: string
  categoryVi: string
  titleVi: string
  passed: boolean
  detailVi: string
}

function evaluateTechnicalAssetCheck(labCode: LabCode): PreflightCheckItem {
  if (labCode === "BIO01" || labCode === "BIO02") {
    const asset = BIO_CELL_ASSETS[labCode as BioLabCode]
    const sceneMeshNodeIds = asset.structures.map((s) => s.meshNodeId)
    const mapping = validateBioStructureMapping(sceneMeshNodeIds, asset.structures)
    const withinBudget = asset.fileSizeMb <= 10
    const passed = mapping.valid && withinBudget
    return {
      id: "tech-bio3d",
      categoryVi: "Kỹ thuật 3D",
      titleVi: `Ánh xạ 1:1 bào quan ↔ mô hình 3D & dung lượng GLB ≤ 10 MB`,
      passed,
      detailVi: passed
        ? `Hợp lệ ${asset.structures.length}/${asset.structures.length} nút mesh (${asset.assetVersion}); dung lượng ${asset.fileSizeMb.toFixed(1).replace(".", ",")}\u00A0MB ≤ 10,0\u00A0MB.`
        : `Phát hiện ${mapping.issues.length} lỗi ánh xạ hoặc tệp vượt ngưỡng 10,0\u00A0MB.`,
    }
  }

  let total = 0
  let passedCount = 0

  if (labCode === "PHY01") {
    total = PHY01_GOLDEN_VECTORS.length
    for (const v of PHY01_GOLDEN_VECTORS) {
      const res = computeScenario("PHY01", v.input)
      if (res.ok && isWithinTolerance(res.outputs.currentA, v.expected.currentA)) passedCount += 1
    }
  } else if (labCode === "PHY02") {
    total = PHY02_GOLDEN_VECTORS.length
    for (const v of PHY02_GOLDEN_VECTORS) {
      const res = computeScenario("PHY02", v.input)
      if (res.ok && isWithinTolerance(res.outputs.periodS, v.expected.periodS)) passedCount += 1
    }
  } else if (labCode === "CHE01") {
    total = CHE01_GOLDEN_VECTORS.length
    for (const v of CHE01_GOLDEN_VECTORS) {
      const res = computeScenario("CHE01", v.input)
      if (
        res.ok &&
        isWithinTolerance(res.outputs.pH, v.expected.pH) &&
        isWithinTolerance(res.outputs.pOH, v.expected.pOH)
      ) {
        passedCount += 1
      }
    }
  } else {
    total = CHE02_GOLDEN_VECTORS.length
    for (const v of CHE02_GOLDEN_VECTORS) {
      const res = computeScenario("CHE02", v.input)
      if (
        res.ok &&
        isWithinTolerance(res.outputs.finalConcentrationM, v.expected.finalConcentrationM) &&
        isWithinTolerance(res.outputs.soluteMoles, v.expected.soluteMoles)
      ) {
        passedCount += 1
      }
    }
  }

  const passed = total > 0 && passedCount === total
  return {
    id: "tech-sim-golden",
    categoryVi: "Kỹ thuật Mô phỏng",
    titleVi: "Kiểm định ca chuẩn vàng giải tích (dung sai tương đối < 10⁻⁶)",
    passed,
    detailVi: `Đạt ${passedCount}/${total} bộ kiểm thử chuẩn xác (${labCode}).`,
  }
}

const subscribeClientHydration = () => () => {}

export function LessonSubmitReviewView({ lessonId }: LessonSubmitReviewViewProps) {
  const labCode = normalizeLabCode(lessonId)
  const queryClient = useQueryClient()
  const { principal } = useAuth()
  const isHydrated = React.useSyncExternalStore(
    subscribeClientHydration,
    () => true,
    () => false,
  )

  const lessonQuery = useQuery({
    queryKey: ["studio", "lesson-detail", labCode],
    enabled: Boolean(labCode),
    queryFn: () => getApiClient().learningContent.getLessonDetail(labCode!),
  })

  const [freezeConfirmed, setFreezeConfirmed] = React.useState(false)
  const [changeNoteVi, setChangeNoteVi] = React.useState(
    "Cập nhật nội dung hướng dẫn, kiểm tra lại tuyên bố giới hạn mô hình và đối chiếu bộ kiểm thử chuẩn.",
  )
  const [frozenReceipt, setFrozenReceipt] = React.useState<{
    snapshotId: string
    submittedAt: string
    idempotencyKey: string
  } | null>(null)

  const lesson = lessonQuery.data

  const draft = React.useMemo<LessonDraftSnapshot | null>(() => {
    if (!lesson) return null
    if (isHydrated) {
      const saved = loadLessonDraft(lesson.labCode)
      if (saved) return saved
    }
    return createDraftFromLesson(lesson)
  }, [isHydrated, lesson])

  const checks: PreflightCheckItem[] = React.useMemo(() => {
    if (!lesson || !draft) return []
    const validObjectives = draft.objectivesVi.filter((o) => o.trim().length >= 8).length >= 2
    const validAssumptions =
      draft.assumptionsAndLimitsVi.filter((a) => a.trim().length >= 8).length >= 1 &&
      draft.completionCriteriaVi.trim().length >= 12
    const validRights =
      draft.sourceAttributionVi.trim().length >= 6 &&
      draft.licenseVi.trim().length >= 4 &&
      draft.rightsConfirmed &&
      draft.noOpenStaxAiIngestionConfirmed &&
      draft.noPiiConfirmed

    return [
      {
        id: "meta-objectives",
        categoryVi: "Sư phạm",
        titleVi: "Tiêu đề, mã mục tiêu ổn định & tối thiểu 2 mục tiêu đầu ra",
        passed: draft.titleVi.trim().length >= 4 && validObjectives,
        detailVi: validObjectives
          ? `Có ${draft.objectivesVi.length} mục tiêu hợp lệ, gắn ${lesson.stableObjectiveId}.`
          : "Cần tối thiểu 2 mục tiêu học tập rõ ràng trước khi đóng băng bản thảo.",
      },
      {
        id: "assumptions-limits",
        categoryVi: "Giới hạn mô hình",
        titleVi: "Đầy đủ giả định mô hình & tiêu chí hoàn thành xác thực máy chủ",
        passed: validAssumptions,
        detailVi: validAssumptions
          ? `Đã khai báo ${draft.assumptionsAndLimitsVi.length} tuyên bố giới hạn và tiêu chí hoàn thành xác thực máy chủ.`
          : "Thiếu tuyên bố giới hạn mô hình hoặc tiêu chí hoàn thành hợp lệ.",
      },
      evaluateTechnicalAssetCheck(lesson.labCode),
      {
        id: "rights-license",
        categoryVi: "Pháp lý & AI",
        titleVi: "Nguồn trích dẫn, giấy phép hợp lệ & cam kết không thu thập nguồn OpenStax",
        passed: validRights,
        detailVi: validRights
          ? `Giấy phép "${draft.licenseVi}" · Đủ 3/3 xác nhận pháp lý & không PII.`
          : "Thiếu thông tin nguồn/giấy phép hoặc chưa bật đủ 3 công tắc cam kết pháp lý trong trình biên tập.",
      },
    ]
  }, [lesson, draft])

  if (!labCode) {
    return (
      <div className="flex w-full flex-col gap-6">
        <EmptyState
          icon={FileCheck2}
          title={`Mã học liệu "${lessonId}" không hợp lệ`}
          description="Vui lòng chọn một học liệu hợp lệ trong danh mục Studio trước khi gửi thẩm định."
          action={
            <Button variant="outline" asChild>
              <Link href="/studio/lessons">Quay lại danh mục</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const passedCount = checks.filter((c) => c.passed).length
  const allChecksPassed = checks.length > 0 && passedCount === checks.length
  const canSubmit = allChecksPassed && freezeConfirmed && changeNoteVi.trim().length >= 10
  const disc = lesson ? DISCIPLINE_META[lesson.discipline] : null

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link
            href="/studio/lessons"
            className="inline-flex items-center gap-1.5 font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Danh mục học liệu</span>
          </Link>
          <span>/</span>
          <Link
            href={`/studio/lessons/${labCode}/edit`}
            className="metric-value font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            {labCode}
          </Link>
          <span>/</span>
          <span className="font-semibold text-foreground">Kiểm tra &amp; Gửi duyệt</span>
        </div>

        <Button variant="outline" size="sm" asChild>
          <Link href={`/studio/lessons/${labCode}/edit`}>
            <Edit3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại biên tập</span>
          </Link>
        </Button>
      </div>

      {/* Header */}
      <header className="flex flex-col gap-2 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span className="metric-value rounded-md border border-border bg-muted/40 px-2 py-0.5 font-semibold tabular-nums text-foreground">
            {labCode}
          </span>
          {disc ? <span className="font-medium text-foreground">{disc.labelVi}</span> : null}
          {draft ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="metric-value font-medium tabular-nums text-muted-foreground">
                Phiên bản đề xuất: {draft.workingVersion}
              </span>
            </>
          ) : null}
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Kiểm định &amp; <span className="italic text-domain-bio">Gửi duyệt</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Xác minh tiêu chí sư phạm, kỹ thuật và bản quyền trước khi chốt phiên bản gửi thẩm định.
        </p>
      </header>

      {lessonQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải thông tin kiểm định"
          message={
            lessonQuery.error instanceof Error
              ? lessonQuery.error.message
              : "Lỗi truy vấn học liệu."
          }
          onRetry={() => lessonQuery.refetch()}
        />
      ) : lessonQuery.isLoading || !lesson || !draft ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-5">
          {/* Left: Automated Pre-Flight Validator Checklist */}
          <section className="flex flex-col gap-4 lg:col-span-3">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Danh mục kiểm tra tự động
                </h2>
                <p className="text-xs text-muted-foreground">
                  Chạy xác thực trực tiếp trên dữ liệu bản thảo và bộ máy kiểm định nguồn.
                </p>
              </div>
              <span
                className={cn(
                  "metric-value shrink-0 text-xs font-semibold tabular-nums",
                  allChecksPassed ? "text-domain-bio" : "text-destructive",
                )}
              >
                {passedCount}/{checks.length} đạt
              </span>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {checks.map((check) => (
                <div key={check.id} className="flex items-start gap-3 py-4">
                  {check.passed ? (
                    <CheckCircle2
                      className="mt-0.5 size-5 shrink-0 text-domain-bio"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="mt-0.5 size-5 shrink-0 text-destructive"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{check.titleVi}</span>
                      <span className="rounded-md border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                        {check.categoryVi}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {check.detailVi}
                    </p>
                  </div>
                </div>
              ))}

              {!allChecksPassed ? (
                <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert
                      className="mt-0.5 size-4 shrink-0 text-destructive"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <p className="text-xs leading-relaxed text-foreground">
                      Còn tiêu chí chưa đạt. Vui lòng quay lại trình biên tập để bổ sung trước khi
                      đóng băng phiên bản.
                    </p>
                  </div>
                  <Button variant="outline" size="sm" asChild className="shrink-0">
                    <Link href={`/studio/lessons/${labCode}/edit`}>Khắc phục ngay</Link>
                  </Button>
                </div>
              ) : null}
            </div>
          </section>

          {/* Right: Snapshot Freeze & Submit */}
          <aside className="flex h-fit flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6 lg:col-span-2">
            <div className="flex flex-col gap-1">
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <Snowflake
                  className="size-4 text-domain-che-text"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Đóng băng ảnh chụp phiên bản</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Bản gửi duyệt sẽ được khóa bất biến để người thẩm định độc lập đối chiếu nguyên
                trạng.
              </p>
            </div>

            <dl className="flex flex-col divide-y divide-border/80 border-y border-border/80 text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Mã mục tiêu</dt>
                <dd className="metric-value font-semibold text-foreground">
                  {lesson.stableObjectiveId}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Phiên bản đóng băng</dt>
                <dd className="metric-value font-semibold text-foreground">
                  {draft.workingVersion}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Tác giả nộp duyệt</dt>
                <dd className="font-medium text-foreground">
                  {principal?.displayName ?? lesson.authorName}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Tự phê duyệt</dt>
                <dd className="inline-flex items-center gap-1 font-medium text-destructive">
                  <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Bị chặn tự động</span>
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="change-note" className="text-xs font-semibold text-foreground">
                Ghi chú thay đổi cho người thẩm định (bắt buộc)
              </label>
              <Textarea
                id="change-note"
                value={changeNoteVi}
                onChange={(e) => setChangeNoteVi(e.target.value)}
                placeholder="Tóm tắt các điểm chỉnh sửa để người thẩm định đối chiếu..."
                className="bg-card"
              />
            </div>

            <label className="flex items-start justify-between gap-3 border-t border-border/80 pt-4 text-xs leading-relaxed text-foreground">
              <span>
                Tôi xác nhận chốt bản{" "}
                <strong className="metric-value">{draft.workingVersion}</strong> và gửi sang hàng
                đợi <strong>Chờ thẩm định</strong> độc lập.
              </span>
              <Switch
                checked={freezeConfirmed}
                onCheckedChange={setFreezeConfirmed}
                disabled={!allChecksPassed || Boolean(frozenReceipt)}
              />
            </label>

            {frozenReceipt ? (
              <div className="flex flex-col gap-3 border-t border-border/80 pt-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-domain-bio">
                  <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đã đóng băng &amp; chuyển hàng đợi thẩm định</span>
                </div>
                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                  <p className="metric-value tabular-nums">
                    Mã hồ sơ: <span className="text-foreground">{frozenReceipt.snapshotId}</span>
                  </p>
                  <p className="metric-value tabular-nums">
                    Thời điểm: {formatDateTimeVi(frozenReceipt.submittedAt)}
                  </p>
                </div>
                <Button variant="default" size="sm" asChild>
                  <Link href="/studio/reviews">
                    <ClipboardCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Mở hàng đợi thẩm định</span>
                    <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ) : (
              <PIdempotentSubmitBtn
                label="Chốt & Gửi thẩm định"
                submittingLabel="Đang gửi duyệt..."
                confirmedLabel="Đã gửi vào hàng đợi thẩm định"
                disabled={!canSubmit}
                intentSignature={`${labCode}-${draft.workingVersion}-${draft.savedAt}`}
                onSubmit={async (idempotencyKey) => {
                  const created = await getApiClient().learningContent.submitLessonForReview({
                    labCode,
                    version: draft.workingVersion,
                    titleVi: draft.titleVi,
                    changeNoteVi: changeNoteVi.trim(),
                    preflightPassed: allChecksPassed,
                    preflightNotesVi: checks.map((c) => c.detailVi),
                    idempotencyKey,
                  })
                  void queryClient.invalidateQueries({ queryKey: ["studio", "content-reviews"] })
                  void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
                  setFrozenReceipt({
                    snapshotId: created.reviewId,
                    submittedAt: created.submittedAt,
                    idempotencyKey,
                  })
                  toast.success("Đã gửi phiên bản vào hàng đợi thẩm định", {
                    description: `Mã hồ sơ ${created.reviewId} — đã chuyển sang hàng đợi thẩm định độc lập.`,
                  })
                  return { receiptId: created.reviewId, confirmed: true }
                }}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  )
}
