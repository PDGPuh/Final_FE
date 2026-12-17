"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  Check,
  Clock,
  Flag,
  GraduationCap,
  Plus,
  ShieldAlert,
  Trophy,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { PermissionGate } from "@/components/layout/role-guard"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  GENTLE_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { PIdempotentSubmitBtn, PServerCountdownChip } from "@/components/ui/particles"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  StudioDisciplineChip,
  StudioFieldLabel,
  StudioStepHeader,
} from "@/components/ui/studio-form-primitives"
import { Textarea } from "@/components/ui/textarea"
import {
  STUDIO_LAB_CATALOG,
  VisualLabPickerGrid,
} from "@/features/m04-classes/components/visual-lab-picker"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import { ScientificMedallionArtwork } from "./scientific-medallions"

const PROGRESS_STATUS_VI: Record<string, string> = {
  COMPLETED: "Đã hoàn thành",
  PENDING_VALIDATION: "Đang thực hiện",
  IN_PROGRESS: "Đang thực hiện",
  ENROLLED: "Đã tham gia",
  NOT_ENROLLED: "Chưa tham gia",
}

const CHALLENGE_STATUS_VI: Record<string, string> = {
  OPEN: "Đang mở",
  CLOSED: "Đã kết thúc",
  DRAFT: "Bản nháp",
  CANCELLED: "Đã hủy",
}

const CHALLENGE_MEDALLION_PRESETS: ReadonlyArray<{
  badgeId: string
  labelVi: string
  motifVi: string
}> = [
  { badgeId: "BDG-FIRST-LAB", labelVi: "Huy hiệu Thực nghiệm Xuất sắc", motifVi: "La bàn đồng" },
  { badgeId: "BDG-CELL-ARCHITECT", labelVi: "Huy hiệu Kiến trúc Tế bào 3D", motifVi: "Kính hiển vi" },
  { badgeId: "BDG-CIRCUIT-CALIBRATOR", labelVi: "Huy hiệu Kỹ sư Mạch điện", motifVi: "Đĩa đồng mạch" },
  { badgeId: "BDG-PH-MASTER", labelVi: "Huy hiệu Chuẩn độ Dung dịch", motifVi: "Bình tam giác" },
]

const CHALLENGE_TITLE_TEMPLATES: readonly string[] = [
  "Tuần lễ Khảo sát Con lắc & Pha loãng",
  "Chinh phục Tế bào Nhân thực 3D",
  "Thử thách Mạch điện & Đo pH Chuẩn",
]

function inferMedallionIdForChallenge(labCodes: readonly LabCode[]): string {
  const first = labCodes[0]
  if (!first) return "BDG-FIRST-LAB"
  if (first.startsWith("BIO")) return "BDG-CELL-ARCHITECT"
  if (first.startsWith("PHY")) return "BDG-CIRCUIT-CALIBRATOR"
  return "BDG-PH-MASTER"
}

function toDatetimeLocalValue(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function ChallengesListView() {
  const queryClient = useQueryClient()
  const { principal, isGuest } = useAuth()
  const reduceMotion = useMotionReduced()

  const query = useQuery({
    queryKey: ["gamification", "challenges", principal?.userId],
    queryFn: () => getApiClient().gamification.listChallenges(),
    enabled: !isGuest,
  })

  if (isGuest) {
    return (
      <div className="mx-auto w-full max-w-4xl py-10">
        <EmptyState
          icon={Flag}
          title="Đăng nhập để tham gia thử thách"
          description="Thử thách lớp học đi kèm huy hiệu riêng và thời hạn thực hành."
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
      <div className="flex flex-col gap-1.5 border-b border-border pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Thử thách <span className="italic text-domain-bio">lớp học</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Tham gia các đợt thực hành theo tuần để mở khóa huy hiệu riêng. Tiến độ chỉ bắt đầu tính sau khi bạn đăng ký tham gia.
        </p>
      </div>

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      ) : query.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách thử thách"
          message={query.error instanceof Error ? query.error.message : "Lỗi truy vấn dữ liệu thử thách lớp."}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data?.length ? (
        <EmptyState
          icon={Flag}
          title="Chưa có thử thách đang mở"
          description="Thử thách mới do giảng viên phát hành sẽ hiển thị tại đây."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {query.data.map((ch, idx) => {
            const doneCount = ch.objectives.filter((o) => o.status === "COMPLETED").length
            const totalCount = Math.max(1, ch.objectives.length)
            return (
              <motion.article
                key={ch.challengeId}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={
                  reduceMotion
                    ? { duration: 0 }
                    : { duration: 0.28, delay: idx * 0.06, ease: BRILLIANT_EASE }
                }
                className="flex flex-col justify-between gap-5 rounded-xl border border-border bg-card p-6 transition-[transform,border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-md [@media(hover:hover)]:hover:-translate-y-1"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-domain-bio">{ch.classNameVi}</span>
                    <PServerCountdownChip dueAt={ch.endsAt} />
                  </div>

                  <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                    {ch.titleVi}
                  </h2>

                  {ch.enrolled ? (
                    <div className="flex flex-col gap-1.5">
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <motion.div
                          className="h-full w-full origin-left rounded-full bg-primary-lip"
                          initial={reduceMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: doneCount / totalCount }}
                          transition={reduceMotion ? { duration: 0 } : GENTLE_SPRING}
                        />
                      </div>
                      <span className="metric-value text-xs text-muted-foreground">
                        {doneCount} / {totalCount} mục tiêu hoàn thành
                      </span>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#F5F3EC] px-3 py-2 text-xs text-muted-foreground">
                      <span className="font-semibold text-foreground">Chưa tham gia</span> ·{" "}
                      <span className="metric-value">{totalCount} mục tiêu thực hành</span> (chỉ ghi
                      nhận tiến độ sau khi bấm Tham gia)
                    </div>
                  )}

                  <div className="flex flex-col gap-2 border-t border-border pt-3">
                    {ch.objectives.map((obj) => (
                      <div
                        key={obj.stableObjectiveId}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-foreground">{obj.titleVi}</span>
                        {ch.enrolled && obj.status === "COMPLETED" ? (
                          <AnimatedCheckmark className="size-4 text-domain-bio" />
                        ) : (
                          <Clock className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Award className="size-3.5 text-domain-gam" strokeWidth={1.75} />
                    <span>{ch.rewardBadgeTitleVi}</span>
                  </span>

                  {ch.enrolled ? (
                    <Link
                      href={`/challenges/${ch.challengeId}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
                    >
                      <span>Xem tiến độ</span>
                      <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    </Link>
                  ) : (
                    <PIdempotentSubmitBtn
                      label="Tham gia"
                      confirmedLabel="Đã tham gia"
                      size="sm"
                      onSubmit={async (key) => {
                        await getApiClient().gamification.enrollChallenge(ch.challengeId, key)
                        await queryClient.invalidateQueries({ queryKey: ["gamification", "challenges"] })
                        toast.success("Đã tham gia thử thách!")
                        return { receiptId: ch.challengeId }
                      }}
                    />
                  )}
                </div>
              </motion.article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ChallengeDetailView({ challengeId }: { challengeId: string }) {
  const queryClient = useQueryClient()
  const { principal, isGuest } = useAuth()
  const query = useQuery({
    queryKey: ["gamification", "challenges", principal?.userId],
    queryFn: () => getApiClient().gamification.listChallenges(),
    enabled: !isGuest,
  })

  if (isGuest) {
    return (
      <div className="mx-auto w-full max-w-4xl py-10">
        <EmptyState
          icon={Flag}
          title="Đăng nhập để xem chi tiết thử thách"
          description="Chi tiết mục tiêu và trạng thái tham gia thử thách chỉ mở cho tài khoản Học viên."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const challenge = query.data?.find((c) => c.challengeId === challengeId)

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }

  if (query.isError) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <ErrorRetryBanner
          title="Không thể tải chi tiết thử thách"
          message={query.error instanceof Error ? query.error.message : "Lỗi truy vấn dữ liệu thử thách."}
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }

  if (!challenge) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <EmptyState
          icon={Flag}
          title="Không tìm thấy thử thách"
          description="Thử thách không tồn tại hoặc nằm ngoài phạm vi lớp."
          action={
            <Button asChild variant="outline">
              <Link href="/challenges">Về danh sách thử thách</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/challenges"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Thử thách lớp học</span>
          </Link>
          <span className="text-xs font-semibold text-domain-bio">
            {challenge.classNameVi} ·{" "}
            {challenge.enrolled
              ? (PROGRESS_STATUS_VI[challenge.progressStatus] ?? challenge.progressStatus)
              : "Chưa tham gia"}
          </span>
          <h1 className="font-display text-3xl font-bold text-foreground">{challenge.titleVi}</h1>
          {challenge.descriptionVi ? (
            <p className="text-sm text-muted-foreground">{challenge.descriptionVi}</p>
          ) : null}
        </div>
        <PServerCountdownChip dueAt={challenge.endsAt} showTargetDate />
      </div>

      {!challenge.enrolled ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#F5F3EC] p-5">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-foreground">
              Bạn chưa đăng ký tham gia thử thách này
            </span>
            <span className="text-xs text-muted-foreground">
              Tiến độ hoàn thành mục tiêu và huy hiệu “{challenge.rewardBadgeTitleVi}” chỉ được tính
              cho các hoạt động thực hiện sau thời điểm tham gia.
            </span>
          </div>
          <PIdempotentSubmitBtn
            label="Tham gia thử thách"
            confirmedLabel="Đã tham gia"
            size="sm"
            onSubmit={async (key) => {
              await getApiClient().gamification.enrollChallenge(challenge.challengeId, key)
              await queryClient.invalidateQueries({ queryKey: ["gamification", "challenges"] })
              toast.success("Đã tham gia thử thách! Bạn có thể bắt đầu thực hiện các mục tiêu.")
              return { receiptId: challenge.challengeId }
            }}
          />
        </div>
      ) : null}

      <div className="flex flex-col divide-y divide-border border-y border-border">
        {challenge.objectives.map((obj) => (
          <div
            key={obj.stableObjectiveId}
            className="flex flex-wrap items-center justify-between gap-3 py-4"
          >
            <div className="flex items-center gap-3">
              {challenge.enrolled && obj.status === "COMPLETED" ? (
                <AnimatedCheckmark className="size-4 text-domain-bio" />
              ) : (
                <Clock className="size-4 text-domain-phy-text" strokeWidth={1.75} />
              )}
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-foreground">{obj.titleVi}</span>
                <span className="text-xs text-muted-foreground">
                  {!challenge.enrolled
                    ? "Chưa tính tiến độ · Cần tham gia trước"
                    : obj.status === "COMPLETED"
                      ? "Đã hoàn thành"
                      : obj.status === "PENDING_VALIDATION"
                        ? "Đang chờ công bố kết quả"
                        : "Chưa thực hiện"}
                </span>
              </div>
            </div>

            <Link
              href={`/labs/${obj.labCode}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
            >
              <span>Mở bài Lab</span>
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}

export function InstructorChallengesManagerView() {
  const queryClient = useQueryClient()
  const reduceMotion = useMotionReduced()
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [selectedClassId, setSelectedClassId] = React.useState<string>("")
  const [titleVi, setTitleVi] = React.useState("")
  const [descriptionVi, setDescriptionVi] = React.useState("")
  const [selectedMedallionId, setSelectedMedallionId] = React.useState<string>("BDG-FIRST-LAB")
  const [rewardBadge, setRewardBadge] = React.useState("Huy hiệu Thực nghiệm Xuất sắc")
  const [selectedLabs, setSelectedLabs] = React.useState<LabCode[]>(["PHY01", "BIO01"])
  const [openAtLocal, setOpenAtLocal] = React.useState("2026-12-17T08:00")
  const [endsAtLocal, setEndsAtLocal] = React.useState("2026-12-24T23:59")

  React.useEffect(() => {
    const timerId = window.setTimeout(() => {
      const now = Date.now()
      setOpenAtLocal(toDatetimeLocalValue(now))
      setEndsAtLocal(toDatetimeLocalValue(now + 7 * 86_400_000))
    }, 0)
    return () => window.clearTimeout(timerId)
  }, [])

  const applyDurationPreset = (days: number) => {
    const parsedOpen = Date.parse(openAtLocal)
    const baseOpen = Number.isFinite(parsedOpen) ? parsedOpen : Date.parse("2026-12-17T08:00")
    setEndsAtLocal(toDatetimeLocalValue(baseOpen + days * 86_400_000))
  }

  const classesQuery = useQuery({
    queryKey: ["instructor", "classes"],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
  })

  const listQuery = useQuery({
    queryKey: ["gamification", "challenges", "instructor"],
    queryFn: () => getApiClient().gamification.listChallenges(),
  })

  const classes = classesQuery.data ?? []
  const effectiveClassId = selectedClassId || classes[0]?.classId || "cls-vl10-a1"
  const activeClassMeta = classes.find((c) => c.classId === effectiveClassId) ?? classes[0]
  const endsMs = Date.parse(endsAtLocal)

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!titleVi.trim()) throw new Error("Vui lòng nhập tên thử thách.")
      if (selectedLabs.length === 0) throw new Error("Vui lòng chọn ít nhất 1 bài thí nghiệm mục tiêu.")
      const openMs = Date.parse(openAtLocal)
      const parsedEndsMs = Date.parse(endsAtLocal)
      if (!Number.isFinite(openMs) || !Number.isFinite(parsedEndsMs) || parsedEndsMs <= openMs) {
        throw new Error("Thời điểm kết thúc phải diễn ra sau thời điểm mở thử thách.")
      }
      return getApiClient().gamification.createChallenge({
        classId: effectiveClassId,
        titleVi: titleVi.trim(),
        descriptionVi:
          descriptionVi.trim() ||
          `Hoàn thành ${selectedLabs.length} bài thí nghiệm thực hành trong thời hạn để mở khóa huy hiệu.`,
        openAt: new Date(openMs).toISOString(),
        endsAt: new Date(parsedEndsMs).toISOString(),
        rewardBadgeTitleVi: rewardBadge.trim() || "Huy hiệu Thực nghiệm Xuất sắc",
        labCodes: selectedLabs,
      })
    },
    onSuccess: (created) => {
      setTitleVi("")
      setDescriptionVi("")
      setDrawerOpen(false)
      void queryClient.invalidateQueries({ queryKey: ["gamification", "challenges"] })
      toast.success(`Đã phát hành thử thách “${created.titleVi}”.`)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Không thể tạo thử thách.")
    },
  })

  return (
    <PermissionGate
      requiredPermission="challenge.manage"
      fallback={
        <EmptyState
          icon={ShieldAlert}
          title="Không có quyền quản lý thử thách lớp"
          description="Cần quyền Quản lý thử thách lớp học để tạo và điều phối thử thách tuần."
          action={
            <Button asChild variant="outline">
              <Link href="/instructor/classes">Về Lớp học giảng dạy</Link>
            </Button>
          }
        />
      }
    >
      <div className="flex flex-col gap-8">
        <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Thử thách <span className="italic text-domain-bio">lớp học</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Tạo đợt thực hành theo tuần gắn mẫu vật phòng Lab và huy hiệu khích lệ cho học viên.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="cta-tactile inline-flex h-10 items-center justify-center gap-2 self-start px-5 text-sm font-semibold sm:self-auto"
          >
            {drawerOpen ? (
              <>
                <X className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Đóng biểu mẫu</span>
              </>
            ) : (
              <>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Tạo thử thách</span>
              </>
            )}
          </button>
        </div>

        <AnimatePresence initial={false}>
          {drawerOpen ? (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.28, ease: BRILLIANT_EASE }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 gap-6 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 lg:grid-cols-12">
                {/* LEFT 7 COLS: 3-Step Challenge Builder */}
                <div className="flex flex-col gap-6 lg:col-span-7">
                  {/* Step 01: Title, Class & Description */}
                  <div className="flex flex-col gap-3">
                    <StudioStepHeader
                      step="01"
                      title="Thông tin thử thách & lớp áp dụng"
                      description="Tên đợt thực hành và phạm vi lớp sẽ hiển thị trực tiếp trên bảng thử thách."
                      requirement="required"
                      completed={Boolean(titleVi.trim())}
                    />

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <StudioFieldLabel htmlFor="chg-title" label="Tên thử thách" icon={Trophy} required />
                        <Input
                          id="chg-title"
                          value={titleVi}
                          onChange={(e) => setTitleVi(e.target.value)}
                          placeholder="VD: Tuần lễ Khảo sát Con lắc & Pha loãng"
                          className="bg-card"
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <StudioFieldLabel label="Lớp áp dụng" icon={GraduationCap} required />
                        <Select value={effectiveClassId} onValueChange={setSelectedClassId}>
                          <SelectTrigger className="bg-card">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {classes.length > 0 ? (
                              classes.map((cls) => (
                                <SelectItem key={cls.classId} value={cls.classId}>
                                  {cls.code} · {cls.nameVi}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="cls-vl10-a1">VL10A1 · Lớp Vật lý 10A1</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">Gợi ý nhanh:</span>
                      {CHALLENGE_TITLE_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl}
                          type="button"
                          onClick={() => setTitleVi(tpl)}
                          className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          {tpl}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <StudioFieldLabel
                        htmlFor="chg-desc"
                        label="Mô tả ngắn cho học viên"
                        optional
                        hint="Để trống để hệ thống tự tóm tắt"
                      />
                      <Textarea
                        id="chg-desc"
                        rows={2}
                        value={descriptionVi}
                        onChange={(e) => setDescriptionVi(e.target.value)}
                        placeholder="VD: Hoàn thành tối thiểu 2 bài thí nghiệm và giải thích nguyên lý để mở huy hiệu."
                        className="bg-card"
                      />
                    </div>
                  </div>

                  {/* Step 02: Target Lab Objectives */}
                  <div className="flex flex-col gap-3 border-t border-border/80 pt-5">
                    <StudioStepHeader
                      step="02"
                      title="Bài thí nghiệm mục tiêu"
                      description="Chọn các phòng Lab học viên cần hoàn thành trong thời gian thử thách."
                      badgeText={`${selectedLabs.length} bài đã chọn`}
                      completed={selectedLabs.length > 0}
                    />

                    <VisualLabPickerGrid
                      mode="multi"
                      compact
                      value={selectedLabs}
                      onChange={setSelectedLabs}
                      reduceMotion={reduceMotion}
                    />
                  </div>

                  {/* Step 03: Medallion Reward & Schedule */}
                  <div className="flex flex-col gap-4 border-t border-border/80 pt-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <StudioStepHeader
                        step="03"
                        title="Huy hiệu trao thưởng & thời hạn"
                        description="Chọn mẫu huy hiệu khoa học và khoảng thời gian mở đăng ký."
                        completed={Boolean(rewardBadge.trim())}
                      />
                      <div className="flex items-center gap-1.5">
                        {[7, 14, 30].map((days) => (
                          <button
                            key={days}
                            type="button"
                            onClick={() => applyDurationPreset(days)}
                            className="metric-value rounded-md border border-border bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-foreground/35"
                          >
                            +{days} ngày
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {CHALLENGE_MEDALLION_PRESETS.map((preset) => {
                        const chosen = selectedMedallionId === preset.badgeId
                        return (
                          <button
                            key={preset.badgeId}
                            type="button"
                            onClick={() => {
                              setSelectedMedallionId(preset.badgeId)
                              setRewardBadge(preset.labelVi)
                            }}
                            className={cn(
                              "relative flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-[border-color,background-color,box-shadow] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                              chosen
                                ? "border-foreground bg-card shadow-xs ring-1 ring-foreground"
                                : "border-border bg-card/75 hover:border-foreground/30 hover:bg-card",
                            )}
                          >
                            <ScientificMedallionArtwork
                              badgeId={preset.badgeId}
                              unlocked
                              className="size-12"
                            />
                            <span className="text-[11px] font-semibold leading-tight text-foreground">
                              {preset.motifVi}
                            </span>
                            {chosen ? (
                              <span
                                aria-hidden="true"
                                className="absolute right-2 top-2 inline-flex size-4 items-center justify-center rounded-full bg-domain-bio text-white"
                              >
                                <Check className="size-2.5" strokeWidth={2.75} />
                              </span>
                            ) : null}
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex flex-col gap-3.5">
                      <div className="flex flex-col gap-1.5">
                        <StudioFieldLabel
                          htmlFor="chg-badge"
                          label="Tên huy hiệu hiển thị"
                          icon={Award}
                          hint="Tự cập nhật khi chọn mẫu huy hiệu"
                        />
                        <Input
                          id="chg-badge"
                          value={rewardBadge}
                          onChange={(e) => setRewardBadge(e.target.value)}
                          className="bg-card text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        <div className="flex flex-col gap-1.5">
                          <StudioFieldLabel htmlFor="chg-open" label="Bắt đầu mở" icon={Calendar} />
                          <Input
                            id="chg-open"
                            type="datetime-local"
                            value={openAtLocal}
                            onChange={(e) => setOpenAtLocal(e.target.value)}
                            className="metric-value bg-card text-xs"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <StudioFieldLabel htmlFor="chg-end" label="Kết thúc" icon={Clock} />
                          <Input
                            id="chg-end"
                            type="datetime-local"
                            value={endsAtLocal}
                            onChange={(e) => setEndsAtLocal(e.target.value)}
                            className="metric-value bg-card text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* RIGHT 5 COLS: Live Student Challenge Preview Card */}
                <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-muted-foreground">
                        Xem trước góc nhìn học viên
                      </span>
                      <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground">
                        {selectedLabs.length} mục tiêu
                      </span>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                      <div className="flex items-center justify-between gap-3 border-b border-border bg-[#FAF9F5] px-4 py-4">
                        <div className="flex items-center gap-3">
                          <ScientificMedallionArtwork
                            badgeId={selectedMedallionId}
                            unlocked
                            className="size-14 shrink-0"
                          />
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[11px] font-semibold text-domain-bio">
                              {activeClassMeta?.nameVi ?? "Lớp thực hành 10A1"}
                            </span>
                            <span className="text-xs font-bold text-foreground">
                              {rewardBadge.trim() || "Huy hiệu Thực nghiệm Xuất sắc"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-3 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-bold leading-snug text-foreground">
                            {titleVi.trim() || "Tên thử thách tuần của lớp"}
                          </h3>
                          {Number.isFinite(endsMs) ? (
                            <PServerCountdownChip dueAt={endsMs} />
                          ) : null}
                        </div>

                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {descriptionVi.trim() ||
                            `Hoàn thành ${selectedLabs.length} bài thí nghiệm thực hành trong thời hạn để mở khóa huy hiệu.`}
                        </p>

                        <div className="flex flex-col gap-1.5 border-t border-border pt-3">
                          <span className="text-[11px] font-semibold text-muted-foreground">
                            Mục tiêu đính kèm
                          </span>
                          {selectedLabs.length === 0 ? (
                            <span className="text-xs text-destructive">
                              Chọn ít nhất 1 bài Lab ở bước 02.
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {selectedLabs.map((code) => {
                                const lab = STUDIO_LAB_CATALOG[code]
                                return (
                                  <span
                                    key={code}
                                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-[#F5F3EC] px-2 py-1 text-[11px] font-semibold text-foreground"
                                  >
                                    <span
                                      className={cn("size-1.5 rounded-full", lab.dotClass)}
                                      aria-hidden="true"
                                    />
                                    <span className="metric-value">{code}</span>
                                    <span className="font-normal text-muted-foreground">
                                      {lab.shortTitleVi}
                                    </span>
                                  </span>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    {!titleVi.trim() ? (
                      <p className="text-xs text-muted-foreground">
                        Nhập <strong className="text-foreground">Tên thử thách</strong> ở bước 01 để phát hành.
                      </p>
                    ) : null}
                    <Button
                      type="button"
                      variant="tactile"
                      size="default"
                      className="w-full"
                      disabled={createMutation.isPending || !titleVi.trim() || selectedLabs.length === 0}
                      onClick={() => createMutation.mutate()}
                    >
                      <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                      <span>
                        {createMutation.isPending ? "Đang phát hành..." : "Phát hành thử thách"}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {listQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
        ) : listQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải danh sách thử thách lớp"
            message={
              listQuery.error instanceof Error
                ? listQuery.error.message
                : "Lỗi đồng bộ danh sách thử thách."
            }
            onRetry={() => void listQuery.refetch()}
          />
        ) : !(listQuery.data ?? []).length ? (
          <EmptyState
            icon={Flag}
            title="Chưa có thử thách lớp học nào"
            description="Tạo thử thách đầu tiên để khích lệ học viên hoàn thành chuỗi bài thí nghiệm."
            action={
              <Button type="button" variant="tactile" size="sm" onClick={() => setDrawerOpen(true)}>
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                <span>Tạo thử thách</span>
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-bold text-foreground">
                Thử thách đã phát hành ({(listQuery.data ?? []).length})
              </h2>
              <span className="text-xs text-muted-foreground">
                Học viên tự bấm Tham gia trước khi tính tiến độ
              </span>
            </div>

            <div className="flex flex-col gap-3">
              {(listQuery.data ?? []).map((ch) => {
                const labCodes = ch.objectives.map((o) => o.labCode)
                const medallionId = inferMedallionIdForChallenge(labCodes)
                return (
                  <article
                    key={ch.challengeId}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/25 md:flex-row md:items-center"
                  >
                    <div className="flex items-start gap-4">
                      <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-[#F5F3EC] p-1">
                        <ScientificMedallionArtwork
                          badgeId={medallionId}
                          unlocked
                          className="size-12"
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-domain-bio">{ch.classNameVi}</span>
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-[#FAF9F5] px-2 py-0.5 text-[11px] font-semibold text-foreground">
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                ch.status === "OPEN" ? "bg-domain-bio" : "bg-muted-foreground",
                              )}
                              aria-hidden="true"
                            />
                            <span>{CHALLENGE_STATUS_VI[ch.status] ?? ch.status}</span>
                          </span>
                          <PServerCountdownChip dueAt={ch.endsAt} />
                        </div>

                        <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                          {ch.titleVi}
                        </h3>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {ch.objectives.map((obj) => {
                            const meta = STUDIO_LAB_CATALOG[obj.labCode]
                            return (
                              <span
                                key={obj.stableObjectiveId}
                                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-foreground"
                              >
                                <StudioDisciplineChip
                                  discipline={meta.discipline}
                                  compact
                                  className="border-0 bg-transparent px-0 py-0"
                                />
                                <span className="metric-value font-bold">{obj.labCode}</span>
                              </span>
                            )
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-start gap-1 border-t border-border pt-3 md:items-end md:border-t-0 md:pt-0">
                      <span className="text-[11px] text-muted-foreground">Huy hiệu trao thưởng</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                        <Award className="size-3.5 text-domain-gam" strokeWidth={1.75} />
                        <span>{ch.rewardBadgeTitleVi}</span>
                      </span>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </PermissionGate>
  )
}
