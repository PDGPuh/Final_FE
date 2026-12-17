"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Box,
  CheckCircle2,
  FileCheck2,
  Lock,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { BIO_CELL_ASSETS, type BioLabCode } from "@/engines/bio3d"
import {
  CHE01_ENGINE_VERSION,
  CHE01_GOLDEN_VECTORS,
  CHE02_ENGINE_VERSION,
  CHE02_GOLDEN_VECTORS,
  PHY01_ENGINE_VERSION,
  PHY01_GOLDEN_VECTORS,
  PHY02_ENGINE_VERSION,
  PHY02_GOLDEN_VECTORS,
} from "@/engines/sim"
import { useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import {
  PModelAssumptionsPill,
  PSegmentedPillTabs,
  type SegmentedPillTabOption,
} from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { getApiClient } from "@/lib/api/client"
import {
  clearLessonDraft,
  createDraftFromLesson,
  DISCIPLINE_META,
  formatDateTimeVi,
  getLabBoundsForPill,
  getLabWorkbenchHref,
  loadLessonDraft,
  normalizeLabCode,
  saveLessonDraft,
  type LessonDraftSnapshot,
} from "../lib/authoring-helpers"

export interface LessonEditorViewProps {
  lessonId: string
}

const SIM_ENGINE_META = {
  PHY01: { version: PHY01_ENGINE_VERSION, vectorsCount: PHY01_GOLDEN_VECTORS.length },
  PHY02: { version: PHY02_ENGINE_VERSION, vectorsCount: PHY02_GOLDEN_VECTORS.length },
  CHE01: { version: CHE01_ENGINE_VERSION, vectorsCount: CHE01_GOLDEN_VECTORS.length },
  CHE02: { version: CHE02_ENGINE_VERSION, vectorsCount: CHE02_GOLDEN_VECTORS.length },
} as const

type EditorSectionTab = "objectives" | "assumptions" | "resources" | "licensing"

const EDITOR_TABS: readonly SegmentedPillTabOption<EditorSectionTab>[] = [
  { value: "objectives", label: "1. Mục tiêu" },
  { value: "assumptions", label: "2. Giả định" },
  { value: "resources", label: "3. Tài nguyên" },
  { value: "licensing", label: "4. Bản quyền" },
]

const subscribeClientHydration = () => () => {}

export function LessonEditorView({ lessonId }: LessonEditorViewProps) {
  const labCode = normalizeLabCode(lessonId)
  const reduceMotion = useMotionReduced()
  const [activeTab, setActiveTab] = React.useState<EditorSectionTab>("objectives")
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

  const [editedState, setEditedState] = React.useState<{
    labCode: string
    draft: LessonDraftSnapshot
    isDirty: boolean
  } | null>(null)
  const [minutesInput, setMinutesInput] = React.useState<string | null>(null)
  const [newObjective, setNewObjective] = React.useState("")
  const [newStep, setNewStep] = React.useState("")
  const [newAssumption, setNewAssumption] = React.useState("")

  const initialDraft = React.useMemo(() => {
    if (!lessonQuery.data) return null
    if (isHydrated) {
      const saved = loadLessonDraft(lessonQuery.data.labCode)
      if (saved) return saved
    }
    return createDraftFromLesson(lessonQuery.data)
  }, [isHydrated, lessonQuery.data])

  const editedDraft = editedState?.labCode === labCode ? editedState.draft : null
  const isDirty = editedState?.labCode === labCode ? editedState.isDirty : false
  const draft = editedDraft ?? initialDraft

  const updateDraft = (updater: (prev: LessonDraftSnapshot) => LessonDraftSnapshot) => {
    const base = editedDraft ?? initialDraft
    if (!base || !labCode) return
    setEditedState({ labCode, draft: updater(base), isDirty: true })
  }

  const handleSaveDraft = () => {
    if (!draft || !labCode) return
    const stamped: LessonDraftSnapshot = {
      ...draft,
      savedAt: new Date().toISOString(),
    }
    saveLessonDraft(stamped)
    setEditedState({ labCode, draft: stamped, isDirty: false })
    toast.success("Đã lưu bản nháp học liệu cục bộ", {
      description: `${stamped.labCode} (${stamped.workingVersion}) sẵn sàng cho bước kiểm tra trước khi gửi thẩm định.`,
    })
  }

  const handleResetToPublished = () => {
    if (!lessonQuery.data || !labCode) return
    clearLessonDraft(lessonQuery.data.labCode)
    setEditedState({ labCode, draft: createDraftFromLesson(lessonQuery.data), isDirty: false })
    setMinutesInput(null)
    toast.info("Đã khôi phục theo phiên bản đang xuất bản", {
      description: `${lessonQuery.data.labCode} ${lessonQuery.data.version}`,
    })
  }

  if (!labCode) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8">
        <EmptyState
          icon={BookOpen}
          title={`Không nhận diện được mã học liệu "${lessonId}"`}
          description="Hệ thống hiện quản lý 6 mã chuẩn: BIO01, BIO02, PHY01, PHY02, CHE01 và CHE02."
          action={
            <Button variant="outline" asChild>
              <Link href="/studio/lessons">Quay lại danh mục học liệu</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const lesson = lessonQuery.data
  const disc = lesson ? DISCIPLINE_META[lesson.discipline] : null
  const bioAsset =
    labCode === "BIO01" || labCode === "BIO02" ? BIO_CELL_ASSETS[labCode as BioLabCode] : null
  const simMeta =
    labCode === "PHY01" || labCode === "PHY02" || labCode === "CHE01" || labCode === "CHE02"
      ? SIM_ENGINE_META[labCode]
      : null

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Breadcrumb + Top Actions */}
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
          <span className="metric-value font-semibold text-foreground">{labCode}</span>
          <span>/</span>
          <span>Biên tập học liệu</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleResetToPublished}
            disabled={!lesson}
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Khôi phục bản phát hành</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSaveDraft}
            disabled={!draft}
          >
            <Save className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>{isDirty ? "Lưu bản nháp *" : "Đã lưu bản nháp"}</span>
          </Button>
          <Button variant="default" size="sm" asChild>
            <Link
              href={`/studio/lessons/${labCode}/submit-review`}
              onClick={() => {
                if (draft && isDirty) {
                  saveLessonDraft({ ...draft, savedAt: new Date().toISOString() })
                }
              }}
            >
              <FileCheck2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Kiểm tra &amp; Gửi duyệt</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Header with Bespoke Specimen Identity */}
      <header className="flex flex-col gap-3 border-b border-border pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-4">
          <div className="hidden size-16 shrink-0 items-center justify-center rounded-xl border border-border bg-[#F5F3EC] p-1.5 sm:flex">
            <LabSculpture
              labCode={labCode}
              reduceMotion={reduceMotion}
              className="size-12"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 font-bold tabular-nums text-foreground">
                {labCode}
              </span>
              {disc ? <span className="font-semibold text-foreground">{disc.labelVi}</span> : null}
              {draft ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="metric-value tabular-nums text-domain-phy-text">
                    {draft.workingVersion}
                  </span>
                </>
              ) : null}
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {draft?.titleVi ?? `Biên tập học liệu ${labCode}`}
            </h1>
            <p className="text-sm text-muted-foreground">
              Chỉnh sửa mục tiêu, giả định mô hình, tài nguyên liên kết và nguồn trích dẫn.
            </p>
          </div>
        </div>

        {lesson && draft ? (
          <div className="flex flex-wrap items-center gap-2">
            <PModelAssumptionsPill
              triggerLabel="Xem trước hộp Giả định"
              modelCode={`${lesson.labCode} · ${draft.workingVersion}`}
              formula={draft.formulaDisplay || undefined}
              bounds={getLabBoundsForPill(lesson.labCode)}
              limitations={draft.assumptionsAndLimitsVi}
            />
            <span className="metric-value text-xs tabular-nums text-muted-foreground">
              Lưu gần nhất: {formatDateTimeVi(draft.savedAt)}
            </span>
          </div>
        ) : null}
      </header>

      {lessonQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải chi tiết học liệu"
          message={
            lessonQuery.error instanceof Error
              ? lessonQuery.error.message
              : "Lỗi truy vấn dữ liệu học liệu."
          }
          onRetry={() => lessonQuery.refetch()}
        />
      ) : lessonQuery.isLoading || !draft || !lesson ? (
        <div className="flex flex-col gap-4 border-t border-border pt-6">
          <Skeleton className="h-10 w-64 max-w-full" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-8 xl:grid-cols-12">
          {/* Left 8 Columns: Focused Editorial Form Surface */}
          <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
            <div className="max-w-full overflow-x-auto">
              <PSegmentedPillTabs
                options={EDITOR_TABS}
                value={activeTab}
                onValueChange={setActiveTab}
                size="sm"
                ariaLabel="Các mục biên tập học liệu"
              />
            </div>

            {/* TAB 1: MỤC TIÊU */}
            {activeTab === "objectives" ? (
              <div className="flex flex-col gap-8">
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Định danh ổn định &amp; Siêu dữ liệu sư phạm
                </h2>
                <p className="text-xs text-muted-foreground">
                  Mã mục tiêu ổn định được khóa bất biến để bảo toàn lịch sử điểm XP và bài tập gắn
                  phiên bản.
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="lesson-title" className="text-xs font-semibold text-foreground">
                    Tiêu đề học liệu
                  </label>
                  <Input
                    id="lesson-title"
                    value={draft.titleVi}
                    onChange={(e) => updateDraft((p) => ({ ...p, titleVi: e.target.value }))}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="stable-objective"
                    className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
                  >
                    <Lock className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <span>Mã mục tiêu ổn định</span>
                  </label>
                  <Input
                    id="stable-objective"
                    value={lesson.stableObjectiveId}
                    readOnly
                    className="metric-value bg-muted text-muted-foreground"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="lesson-subtitle" className="text-xs font-semibold text-foreground">
                    Phụ đề ngắn gọn
                  </label>
                  <Input
                    id="lesson-subtitle"
                    value={draft.subtitleVi}
                    onChange={(e) => updateDraft((p) => ({ ...p, subtitleVi: e.target.value }))}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="lesson-minutes" className="text-xs font-semibold text-foreground">
                    Thời lượng dự kiến (phút)
                  </label>
                  <Input
                    id="lesson-minutes"
                    type="number"
                    min={5}
                    max={90}
                    className="metric-value tabular-nums"
                    value={minutesInput ?? String(draft.estimatedMinutes)}
                    onChange={(e) => {
                      const raw = e.target.value
                      setMinutesInput(raw)
                      const parsed = Number(raw)
                      if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 90) {
                        updateDraft((p) => ({ ...p, estimatedMinutes: Math.round(parsed) }))
                      }
                    }}
                    onBlur={() => {
                      const parsed = Number(minutesInput)
                      if (Number.isFinite(parsed) && parsed > 0) {
                        const clamped = Math.min(90, Math.max(5, Math.round(parsed)))
                        updateDraft((p) => ({ ...p, estimatedMinutes: clamped }))
                      }
                      setMinutesInput(null)
                    }}
                  />
                </div>

                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label htmlFor="lesson-summary" className="text-xs font-semibold text-foreground">
                    Tóm tắt hiển thị trên thư viện
                  </label>
                  <Textarea
                    id="lesson-summary"
                    value={draft.summaryVi}
                    onChange={(e) => updateDraft((p) => ({ ...p, summaryVi: e.target.value }))}
                  />
                </div>
              </div>
            </section>

            <div className="grid gap-8 border-t border-border pt-6 lg:grid-cols-2">
              <section className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Mục tiêu đầu ra (tối thiểu 2 mục)
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Học viên phải thấy rõ yêu cầu đo lường hoặc nhận diện cần đạt trước khi vào
                    phòng lab.
                  </p>
                </div>
                <ul className="divide-y divide-border border-y border-border">
                  {draft.objectivesVi.map((obj, idx) => (
                    <li key={`objective-${idx}`} className="flex items-start gap-2.5 py-2.5">
                      <span className="metric-value mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-[#14181F] text-[11px] font-bold tabular-nums text-[#FAF9F5]">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <Textarea
                        rows={4}
                        value={obj}
                        aria-label={`Mục tiêu ${idx + 1}`}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            objectivesVi: p.objectivesVi.map((v, i) =>
                              i === idx ? e.target.value : v,
                            ),
                          }))
                        }
                        className="min-h-24 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Xóa mục tiêu ${idx + 1}`}
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            objectivesVi: p.objectivesVi.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2
                          className="size-3.5 text-muted-foreground hover:text-destructive"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </li>
                  ))}
                </ul>

                <div className="flex gap-2">
                  <Input
                    value={newObjective}
                    onChange={(e) => setNewObjective(e.target.value)}
                    placeholder="Thêm mục tiêu học tập mới..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const trimmed = newObjective.trim()
                      if (!trimmed) return
                      updateDraft((p) => ({
                        ...p,
                        objectivesVi: [...p.objectivesVi, trimmed],
                      }))
                      setNewObjective("")
                    }}
                  >
                    <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Thêm</span>
                  </Button>
                </div>
              </section>

              <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Quy trình thực hành &amp; Tiêu chí hoàn thành
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Tiêu chí hoàn thành phải dựa trên tương tác xác thực máy chủ — không tính khi
                    chỉ mở trang.
                  </p>
                </div>
                <ul className="divide-y divide-border border-y border-border">
                  {draft.procedureStepsVi.map((step, idx) => (
                    <li key={`step-${idx}`} className="flex items-start gap-2.5 py-2.5">
                      <span className="metric-value mt-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-[#F5F3EC] text-[11px] font-bold tabular-nums text-foreground">
                        B{idx + 1}
                      </span>
                      <Textarea
                        rows={4}
                        value={step}
                        aria-label={`Bước thực hành ${idx + 1}`}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            procedureStepsVi: p.procedureStepsVi.map((v, i) =>
                              i === idx ? e.target.value : v,
                            ),
                          }))
                        }
                        className="min-h-24 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Xóa bước ${idx + 1}`}
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            procedureStepsVi: p.procedureStepsVi.filter((_, i) => i !== idx),
                          }))
                        }
                      >
                        <Trash2
                          className="size-3.5 text-muted-foreground"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </Button>
                    </li>
                  ))}
                </ul>

                <div className="flex gap-2">
                  <Input
                    value={newStep}
                    onChange={(e) => setNewStep(e.target.value)}
                    placeholder="Thêm bước thực hành..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      const trimmed = newStep.trim()
                      if (!trimmed) return
                      updateDraft((p) => ({
                        ...p,
                        procedureStepsVi: [...p.procedureStepsVi, trimmed],
                      }))
                      setNewStep("")
                    }}
                  >
                    <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    <span>Thêm</span>
                  </Button>
                </div>

                <div className="flex flex-col gap-1.5 border-t border-border pt-3">
                  <label
                    htmlFor="completion-criteria"
                    className="text-xs font-semibold text-foreground"
                  >
                    Tiêu chí hoàn thành hợp lệ
                  </label>
                  <Textarea
                    id="completion-criteria"
                    value={draft.completionCriteriaVi}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, completionCriteriaVi: e.target.value }))
                    }
                  />
                </div>
              </section>
              </div>
              </div>
            ) : null}

            {/* TAB 2: GIẢ ĐỊNH MÔ HÌNH */}
            {activeTab === "assumptions" ? (
              <div className="flex flex-col gap-6">
                <section className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Công thức chủ đạo &amp; Tuyên bố giới hạn khoa học
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Mọi giả định giản lược hình học 3D hoặc giới hạn lý tưởng hóa Vật lý/Hóa học
                    bắt buộc phải hiển thị minh bạch trên giao diện học viên.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="formula-display"
                    className="text-xs font-semibold text-foreground"
                  >
                    Biểu thức hiển thị (để trống với mô hình 3D thuần trực quan)
                  </label>
                  <Input
                    id="formula-display"
                    className="metric-value"
                    value={draft.formulaDisplay}
                    placeholder="Ví dụ: I = U / R hoặc T = 2π√(L / g)"
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, formulaDisplay: e.target.value }))
                    }
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <p className="text-xs font-semibold text-foreground">
                    Danh sách giả định &amp; giới hạn phạm vi
                  </p>
                  <div className="divide-y divide-border border-y border-border">
                    {draft.assumptionsAndLimitsVi.map((item, idx) => (
                      <div key={`assumption-${idx}`} className="flex items-start gap-2.5 py-2.5">
                        <span className="metric-value mt-1 text-xs font-semibold tabular-nums text-muted-foreground">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <Textarea
                          rows={3}
                          value={item}
                          aria-label={`Giả định mô hình ${idx + 1}`}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              assumptionsAndLimitsVi: p.assumptionsAndLimitsVi.map((v, i) =>
                                i === idx ? e.target.value : v,
                              ),
                            }))
                          }
                          className="min-h-24 flex-1 rounded-lg border border-input bg-card px-3 py-2 text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Xóa giả định ${idx + 1}`}
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              assumptionsAndLimitsVi: p.assumptionsAndLimitsVi.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                        >
                          <Trash2
                            className="size-3.5 text-muted-foreground"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2">
                    <Input
                      value={newAssumption}
                      onChange={(e) => setNewAssumption(e.target.value)}
                      placeholder="Thêm tuyên bố giới hạn hoặc miền chặn..."
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const trimmed = newAssumption.trim()
                        if (!trimmed) return
                        updateDraft((p) => ({
                          ...p,
                          assumptionsAndLimitsVi: [...p.assumptionsAndLimitsVi, trimmed],
                        }))
                        setNewAssumption("")
                      }}
                    >
                      <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Thêm</span>
                    </Button>
                  </div>
                </div>
              </section>

              <aside className="flex h-fit flex-col gap-4 rounded-xl border border-border bg-card p-5">
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-semibold text-foreground">
                    Miền ràng buộc từ Engine gốc
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Đồng bộ trực tiếp từ tệp cấu hình bất biến — không cho nhập công thức tùy ý
                    khi chạy.
                  </p>
                </div>

                <dl className="flex flex-col divide-y divide-border/80 border-y border-border/80">
                  {getLabBoundsForPill(lesson.labCode).map((bound) => (
                    <div
                      key={bound.parameter}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <dt className="text-muted-foreground">{bound.parameter}</dt>
                      <dd className="metric-value font-semibold tabular-nums text-foreground">
                        {bound.range} {bound.unit ?? ""}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Trợ lý AI Pilot (PhoBERT)
                    </span>
                    <span
                      className={
                        lesson.aiPilotSupported
                          ? "text-xs font-medium text-domain-bio"
                          : "text-xs font-medium text-muted-foreground"
                      }
                    >
                      {lesson.aiPilotSupported ? "Trong phạm vi Pilot" : "Chưa bật Pilot"}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {lesson.aiPilotSupported
                      ? "Đã đăng ký lược đồ 6 nhãn phân tích lỗi khái niệm. Mọi phản hồi chỉ mang tính tham khảo học thuật, không chấm điểm thay giảng viên."
                      : "Học liệu ngoài danh sách thử nghiệm AI (BIO01, BIO02, PHY01) sẽ tự động thông báo minh bạch và chuyển sang hỏi đáp học liệu."}
                  </p>
                </div>
              </aside>
              </div>
            ) : null}

            {/* TAB 3: LIÊN KẾT TÀI NGUYÊN */}
            {activeTab === "resources" ? (
              <div className="flex flex-col gap-6">
            <div className="grid gap-8 lg:grid-cols-2">
              {bioAsset ? (
                <section className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6">
                  <div className="flex flex-col gap-1">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                      <Box className="size-4 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                      <span>Gói tài nguyên 3D gắn kết ({bioAsset.labCode}.glb)</span>
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Liên kết với trình ánh xạ nút mesh và ngân sách dung lượng ≤ 10 MB.
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border/80 py-4 text-xs">
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Phiên bản tài nguyên</dt>
                      <dd className="metric-value font-semibold text-foreground">
                        {bioAsset.assetVersion}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Dung lượng tệp GLB</dt>
                      <dd className="metric-value font-semibold tabular-nums text-domain-bio">
                        {bioAsset.fileSizeMb.toFixed(1)} / 10,0 MB
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Cấu trúc ánh xạ 1:1</dt>
                      <dd className="metric-value font-semibold tabular-nums text-foreground">
                        {bioAsset.structures.length} bào quan
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Sơ đồ dự phòng 2D</dt>
                      <dd className="font-medium text-foreground">
                        SVG tương tác nội bộ
                      </dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/studio/assets-3d">
                        <span>Mở trình ánh xạ 3D</span>
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={getLabWorkbenchHref(lesson.labCode)}>
                        <span>Xem phòng quan sát học viên</span>
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </section>
              ) : simMeta ? (
                <section className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6">
                  <div className="flex flex-col gap-1">
                    <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                      <Sliders
                        className="size-4 text-domain-phy"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Engine mô phỏng xác định ({lesson.labCode})</span>
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Chạy đồng nhất phía trình duyệt và máy chủ theo mẫu cố định, đối chiếu ca
                      chuẩn vàng &lt; 10⁻⁶.
                    </p>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-border/80 py-4 text-xs">
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Phiên bản Engine</dt>
                      <dd className="metric-value font-semibold text-foreground">
                        {simMeta.version}
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Số ca chuẩn vàng</dt>
                      <dd className="metric-value font-semibold tabular-nums text-domain-bio">
                        {simMeta.vectorsCount} bộ kiểm thử
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Dung sai kiểm định</dt>
                      <dd className="metric-value font-semibold tabular-nums text-foreground">
                        &lt; 1,0 × 10⁻⁶
                      </dd>
                    </div>
                    <div className="flex flex-col gap-1">
                      <dt className="text-muted-foreground">Cơ chế công thức</dt>
                      <dd className="font-medium text-foreground">Mẫu cố định xác thực</dd>
                    </div>
                  </dl>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href="/studio/scenarios">
                        <span>Chạy kiểm thử ca chuẩn vàng</span>
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={getLabWorkbenchHref(lesson.labCode)}>
                        <span>Mở phòng mô phỏng học viên</span>
                        <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </section>
              ) : null}

              <section className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-lg font-semibold text-foreground">
                    Liên kết kiểm tra &amp; Chuỗi xuất bản
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Theo dõi vị trí của bản thảo trong quy trình biên soạn → kiểm tra tự động →
                    thẩm định độc lập.
                  </p>
                </div>
                <div className="divide-y divide-border border-t border-border">
                  <div className="flex items-start gap-3 py-4">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-domain-bio"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-medium text-foreground">
                        Gắn chặt phiên bản bài tập
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Phát hành {draft.workingVersion} sẽ không làm thay đổi bài tập đã giao ở
                        phiên bản {lesson.version}; lớp học cũ vẫn giữ nguyên ảnh chụp công thức và
                        rubric ban đầu.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 py-4">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0 text-primary-text"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-medium text-foreground">
                        Kiểm tra tự động trước khi nộp duyệt
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Bản nháp sau khi lưu sẽ được hệ thống đối chiếu trực tiếp với engine thực
                        tế trước khi đóng băng ảnh chụp phiên bản.
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
            </div>
            ) : null}

            {/* TAB 4: NGUỒN & GIẤY PHÉP */}
            {activeTab === "licensing" ? (
              <div className="flex flex-col gap-6">
            <section className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Nguồn tham chiếu, Bản quyền &amp; Tuân thủ AI
                </h2>
                <p className="text-xs text-muted-foreground">
                  Bắt buộc ghi rõ nguồn học thuật và giấy phép sử dụng hợp lệ cho từng phiên bản
                  trước khi đưa vào hàng đợi duyệt.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="source-attribution"
                    className="text-xs font-semibold text-foreground"
                  >
                    Nguồn tham chiếu &amp; Ghi công tác giả
                  </label>
                  <Textarea
                    id="source-attribution"
                    value={draft.sourceAttributionVi}
                    onChange={(e) =>
                      updateDraft((p) => ({ ...p, sourceAttributionVi: e.target.value }))
                    }
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="license-vi" className="text-xs font-semibold text-foreground">
                    Giấy phép học liệu áp dụng
                  </label>
                  <Textarea
                    id="license-vi"
                    value={draft.licenseVi}
                    onChange={(e) => updateDraft((p) => ({ ...p, licenseVi: e.target.value }))}
                  />
                </div>
              </div>

              <div className="flex flex-col border-t border-border pt-4">
                <p className="mb-3 text-xs font-semibold text-foreground">
                  Cam kết pháp lý bắt buộc trước khi gửi duyệt
                </p>
                <div className="divide-y divide-border border-y border-border">
                  <label className="flex items-center justify-between gap-4 py-3 text-sm text-foreground">
                    <span>
                      Xác nhận nội dung tự biên soạn hoặc sử dụng nguồn mở có giấy phép tương thích
                      (CC BY 4.0 / CC0).
                    </span>
                    <Switch
                      checked={draft.rightsConfirmed}
                      onCheckedChange={(checked) =>
                        updateDraft((p) => ({ ...p, rightsConfirmed: checked }))
                      }
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 py-3 text-sm text-foreground">
                    <span>
                      Không đưa nguyên văn tài liệu OpenStax hoặc nguồn hạn chế vào tập huấn luyện
                      AI.
                    </span>
                    <Switch
                      checked={draft.noOpenStaxAiIngestionConfirmed}
                      onCheckedChange={(checked) =>
                        updateDraft((p) => ({
                          ...p,
                          noOpenStaxAiIngestionConfirmed: checked,
                        }))
                      }
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 py-3 text-sm text-foreground">
                    <span>
                      Không chứa dữ liệu cá nhân nhạy cảm (PII) của học viên hoặc đáp án bài kiểm
                      tra bí mật.
                    </span>
                    <Switch
                      checked={draft.noPiiConfirmed}
                      onCheckedChange={(checked) =>
                        updateDraft((p) => ({ ...p, noPiiConfirmed: checked }))
                      }
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl bg-[#F5F3EC] p-4">
                <Lock
                  className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <p className="text-sm font-semibold text-foreground">
                    Nguyên tắc tách biệt tác giả và người thẩm định
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Sau khi gửi thẩm định, hệ thống sẽ gắn định danh người soạn cho ảnh chụp phiên
                    bản và tự động khóa quyền tự phê duyệt đối với chính tác giả.
                  </p>
                </div>
              </div>
            </section>
              </div>
            ) : null}
          </div>

          {/* Right 4 Columns: Live Lesson Card Preview + Sticky Warm-Matte Submit Gate Rail */}
          <aside className="flex h-fit flex-col gap-5 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 xl:sticky xl:top-6 xl:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-domain-bio">Xem trước thẻ thư viện</span>
              <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-foreground">
                {labCode} · {draft.workingVersion}
              </span>
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <div className="flex items-center justify-center rounded-lg bg-[#FAF9F5] py-3">
                <LabSculpture
                  labCode={labCode}
                  reduceMotion={reduceMotion}
                  className="size-24"
                />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-domain-bio">{disc?.labelVi ?? labCode}</span>
                  <span className="metric-value text-muted-foreground">
                    {draft.estimatedMinutes} phút
                  </span>
                </div>
                <h2 className="font-display text-base font-bold leading-snug text-foreground">
                  {draft.titleVi || `Học liệu ${labCode}`}
                </h2>
                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {draft.subtitleVi}
                </p>
              </div>
            </div>

            <dl className="flex flex-col divide-y divide-border/80 border-y border-border/80 text-xs">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Phiên bản làm việc</dt>
                <dd className="metric-value font-semibold text-foreground">
                  {draft.workingVersion}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Mục tiêu đầu ra</dt>
                <dd className="metric-value font-semibold text-foreground">
                  {draft.objectivesVi.filter((o) => o.trim()).length} mục
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Giả định &amp; Giới hạn</dt>
                <dd className="metric-value font-semibold text-foreground">
                  {draft.assumptionsAndLimitsVi.filter((a) => a.trim()).length} mục
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Tài nguyên gắn kết</dt>
                <dd className="metric-value font-semibold text-domain-bio">
                  {bioAsset
                    ? `${bioAsset.fileSizeMb.toFixed(1)} MB · ${bioAsset.structures.length} nút`
                    : simMeta
                      ? `${simMeta.vectorsCount} ca chuẩn`
                      : "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Cam kết bản quyền</dt>
                <dd
                  className={
                    draft.rightsConfirmed &&
                    draft.noOpenStaxAiIngestionConfirmed &&
                    draft.noPiiConfirmed
                      ? "font-semibold text-domain-bio"
                      : "font-semibold text-domain-phy-text"
                  }
                >
                  {draft.rightsConfirmed &&
                  draft.noOpenStaxAiIngestionConfirmed &&
                  draft.noPiiConfirmed
                    ? "Đã xác nhận 3/3"
                    : "Chưa đủ 3/3"}
                </dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleSaveDraft}
                className="w-full bg-card"
              >
                <Save className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{isDirty ? "Lưu bản nháp *" : "Đã lưu bản nháp"}</span>
              </Button>
              <Button variant="tactile" size="sm" asChild className="w-full">
                <Link
                  href={`/studio/lessons/${labCode}/submit-review`}
                  onClick={() => {
                    if (draft && isDirty) {
                      saveLessonDraft({ ...draft, savedAt: new Date().toISOString() })
                    }
                  }}
                >
                  <FileCheck2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Sang bước Kiểm tra &amp; Gửi duyệt</span>
                </Link>
              </Button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
