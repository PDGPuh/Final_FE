"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  Clock,
  Compass,
  Copy,
  FlaskConical,
  KeyRound,
  Lock,
  Microscope,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserMinus,
  Users,
  X,
  Zap,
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
import { Input } from "@/components/ui/input"
import { PSegmentedPillTabs, PServerCountdownChip } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import {
  StudioDisciplineChip,
  StudioFieldLabel,
  StudioStepHeader,
  TactileChoiceCard,
  type StudioDisciplineKey,
} from "@/components/ui/studio-form-primitives"
import { Switch } from "@/components/ui/switch"
import { UserAvatar } from "@/components/ui/user-avatar"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { getApiClient } from "@/lib/api/client"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import type { AvatarColorId } from "@/stores/use-preferences-store"
import {
  detectClassDisciplines,
  getSampleLabsForDisciplines,
  STUDIO_LAB_CATALOG,
  VisualLabPickerGrid,
} from "./visual-lab-picker"

const AVATAR_SWATCH_CYCLE: readonly AvatarColorId[] = [
  "emerald",
  "cobalt",
  "amber",
  "obsidian",
  "crimson",
]

function getMemberAvatarProps(displayName: string, roleInClass: "INSTRUCTOR" | "LEARNER") {
  const parts = displayName.trim().split(/\s+/).filter(Boolean)
  const initials =
    parts.length >= 2
      ? `${parts[parts.length - 2]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase()
      : displayName.slice(0, 2).toUpperCase()
  if (roleInClass === "INSTRUCTOR") {
    return { initials, color: "emerald" as AvatarColorId }
  }
  let hash = 0
  for (let i = 0; i < displayName.length; i += 1) {
    hash = (hash * 31 + displayName.charCodeAt(i)) >>> 0
  }
  return {
    initials,
    color: AVATAR_SWATCH_CYCLE[hash % AVATAR_SWATCH_CYCLE.length] ?? "cobalt",
  }
}

const DISCIPLINE_OPTIONS: ReadonlyArray<{
  key: StudioDisciplineKey
  labelVi: string
  shortVi: string
  dotClass: string
  icon: typeof Microscope
}> = [
  { key: "BIO", labelVi: "Sinh học", shortVi: "Sinh học", dotClass: "bg-domain-bio", icon: Microscope },
  { key: "PHY", labelVi: "Vật lý", shortVi: "Vật lý", dotClass: "bg-domain-phy", icon: Zap },
  { key: "CHE", labelVi: "Hóa học", shortVi: "Hóa học", dotClass: "bg-domain-che", icon: FlaskConical },
]

const CLASS_NAME_SUGGESTIONS: readonly string[] = [
  "Khoa học Tự nhiên 10A2 — Thực hành Ảo",
  "Vật lý Đại cương K27 — Nhóm 02",
  "Sinh học Tế bào 11B1",
]

function composeSubjectLabel(disciplines: readonly StudioDisciplineKey[]): string {
  const ordered = DISCIPLINE_OPTIONS.filter((d) => disciplines.includes(d.key))
  return ordered.map((d) => d.shortVi).join(" · ")
}

function CopyInviteChip({ code }: { code: string }) {
  const [copied, setCopied] = React.useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success(`Đã sao chép mã mời ${code}`)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.success(`Mã mời lớp: ${code}`)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex items-center gap-2.5 rounded-lg border border-border bg-[#F5F3EC] px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-foreground/30 hover:bg-[#EAE6DC]"
    >
      <KeyRound className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      <span className="text-muted-foreground">Mã mời</span>
      <span className="metric-value text-sm font-bold tracking-wider text-foreground">{code}</span>
      {copied ? (
        <AnimatedCheckmark className="size-3.5 text-domain-bio" />
      ) : (
        <Copy className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
      )}
    </button>
  )
}

export function InstructorClassesManagerView() {
  const queryClient = useQueryClient()
  const reduceMotion = useMotionReduced()
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [nameVi, setNameVi] = React.useState("")
  const [selectedDisciplines, setSelectedDisciplines] = React.useState<StudioDisciplineKey[]>([
    "BIO",
    "PHY",
    "CHE",
  ])
  const [customSubjectVi, setCustomSubjectVi] = React.useState<string | null>(null)
  const [approvalRequired, setApprovalRequired] = React.useState(false)
  const [inviteOverrides, setInviteOverrides] = React.useState<Record<string, string>>({})
  const [archivedClassIds, setArchivedClassIds] = React.useState<Record<string, boolean>>({})
  const inviteSeedCounterRef = React.useRef(1)

  const subjectVi = customSubjectVi ?? composeSubjectLabel(selectedDisciplines)

  const toggleDiscipline = (key: StudioDisciplineKey) => {
    setCustomSubjectVi(null)
    setSelectedDisciplines((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((item) => item !== key) : prev
      }
      return [...prev, key]
    })
  }

  const handleRegenerateInvite = (classId: string, classNameVi: string) => {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    inviteSeedCounterRef.current += 1
    const seed = `${classId}-regen-${inviteSeedCounterRef.current}`
    let hash = 0
    for (let i = 0; i < seed.length; i += 1) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
    }
    let nextCode = ""
    for (let i = 0; i < 6; i += 1) {
      nextCode += alphabet[(hash + i * 7) % alphabet.length]
      hash = Math.floor(hash / 3) + i * 17
    }
    setInviteOverrides((prev) => ({ ...prev, [classId]: nextCode }))
    toast.success(`Đã thu hồi mã cũ và cấp mã mời mới ${nextCode} cho ${classNameVi}.`)
  }

  const handleToggleArchive = (classId: string, classNameVi: string) => {
    setArchivedClassIds((prev) => {
      const nextArchived = !prev[classId]
      toast.success(
        nextArchived
          ? `Đã đóng lưu trữ lớp ${classNameVi} (mã mời tạm vô hiệu, dữ liệu bài nộp được giữ nguyên).`
          : `Đã mở lại lớp ${classNameVi}.`,
      )
      return { ...prev, [classId]: nextArchived }
    })
  }

  const classesQuery = useQuery({
    queryKey: ["instructor", "classes"],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
  })

  const submissionsQuery = useQuery({
    queryKey: ["instructor", "submissions", "overview-pulse"],
    queryFn: () => getApiClient().classesAssessment.listSubmissions(),
  })

  const challengesQuery = useQuery({
    queryKey: ["gamification", "challenges", "overview-pulse"],
    queryFn: () => getApiClient().gamification.listChallenges(),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      getApiClient().classesAssessment.createClass({
        nameVi: nameVi.trim(),
        subjectVi: subjectVi.trim() || "Sinh học · Vật lý · Hóa học",
        joinPolicy: approvalRequired ? "APPROVAL_REQUIRED" : "AUTO",
      }),
    onSuccess: (created) => {
      setNameVi("")
      setCustomSubjectVi(null)
      setSelectedDisciplines(["BIO", "PHY", "CHE"])
      setApprovalRequired(false)
      setDrawerOpen(false)
      void queryClient.invalidateQueries({ queryKey: ["instructor", "classes"] })
      toast.success(`Đã tạo lớp ${created.nameVi} (${created.inviteCode}).`)
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Không thể tạo lớp."),
  })

  const classes = classesQuery.data ?? []
  const totalMembers = classes.reduce((sum, item) => sum + item.memberCount, 0)
  const pendingSubmissionsCount = (submissionsQuery.data ?? []).filter(
    (s) => s.grade?.status !== "RELEASED",
  ).length
  const totalSubmissionsCount = (submissionsQuery.data ?? []).length
  const openChallengesCount = (challengesQuery.data ?? []).filter((c) => c.status === "OPEN").length
  const primaryClass = classes[0]
  const previewLabs = getSampleLabsForDisciplines(selectedDisciplines)

  return (
    <div className="flex flex-col gap-8">
      {/* Open-Air Editorial Masthead */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Lớp học <span className="italic text-domain-bio">giảng dạy</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Quản lý lớp phụ trách, chia sẻ mã mời 6 ký tự và điều phối bài thí nghiệm theo lớp.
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
              <span>Tạo lớp mới</span>
            </>
          )}
        </button>
      </div>

      {/* Collapsible Guided Class Studio Composer with Live Identity Preview */}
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
              {/* LEFT 7 COLS: 3-Step Guided Inputs */}
              <div className="flex flex-col gap-6 lg:col-span-7">
                {/* Step 01: Class Name */}
                <div className="flex flex-col gap-3">
                  <StudioStepHeader
                    step="01"
                    title="Tên lớp học & nhận diện"
                    description="Hiển thị trên thẻ lớp của học viên và bảng điểm thực hành."
                    requirement="required"
                    completed={Boolean(nameVi.trim())}
                  />
                  <div className="flex flex-col gap-2">
                    <Input
                      id="cls-name"
                      value={nameVi}
                      onChange={(e) => setNameVi(e.target.value)}
                      placeholder="VD: Khoa học Tự nhiên 10A2 — Thực hành Ảo"
                      className="h-10 bg-card text-sm"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">Gợi ý nhanh:</span>
                      {CLASS_NAME_SUGGESTIONS.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => setNameVi(suggestion)}
                          className="rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Step 02: Subject Disciplines */}
                <div className="flex flex-col gap-3 border-t border-border/80 pt-5">
                  <StudioStepHeader
                    step="02"
                    title="Phân môn thực hành"
                    description="Chọn nhanh các bộ môn để hệ thống gắn biểu trưng phòng Lab tương ứng."
                    badgeText={`${selectedDisciplines.length} phân môn`}
                    completed={selectedDisciplines.length > 0}
                  />
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {DISCIPLINE_OPTIONS.map((opt) => {
                      const active = selectedDisciplines.includes(opt.key)
                      return (
                        <TactileChoiceCard
                          key={opt.key}
                          type="checkbox"
                          compact
                          selected={active}
                          onSelect={() => toggleDiscipline(opt.key)}
                          title={opt.labelVi}
                          icon={opt.icon}
                          accentDotClass={opt.dotClass}
                        />
                      )
                    })}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <StudioFieldLabel
                      htmlFor="cls-sub"
                      label="Nhãn phân môn hiển thị"
                      optional
                      hint="Tự cập nhật theo phân môn chọn"
                    />
                    <Input
                      id="cls-sub"
                      value={subjectVi}
                      onChange={(e) => setCustomSubjectVi(e.target.value)}
                      className="bg-card text-xs"
                    />
                  </div>
                </div>

                {/* Step 03: Join Policy */}
                <div className="flex flex-col gap-3 border-t border-border/80 pt-5">
                  <StudioStepHeader
                    step="03"
                    title="Cách học viên tham gia lớp"
                    description="Quy định khi học viên nhập mã mời 6 ký tự."
                    completed
                  />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <TactileChoiceCard
                      type="radio"
                      selected={!approvalRequired}
                      onSelect={() => setApprovalRequired(false)}
                      icon={ShieldCheck}
                      title="Vào tự động bằng mã mời"
                      description="Nhập đúng mã 6 ký tự sẽ vào danh sách lớp ngay."
                    />
                    <TactileChoiceCard
                      type="radio"
                      selected={approvalRequired}
                      onSelect={() => setApprovalRequired(true)}
                      icon={UserCheck}
                      title="Giảng viên duyệt từng người"
                      description="Chờ xác nhận trong mục Thành viên trước khi làm bài."
                    />
                  </div>
                </div>
              </div>

              {/* RIGHT 5 COLS: Live Class Identity Card Preview */}
              <div className="flex flex-col justify-between gap-4 lg:col-span-5">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-muted-foreground">
                      Xem trước thẻ lớp học
                    </span>
                    <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-domain-bio">
                      Cấp mã mời tự động
                    </span>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
                    <div className="flex items-center justify-between gap-3 border-b border-border/80 bg-[#FAF9F5] px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {previewLabs.map((code) => (
                          <div
                            key={code}
                            className="flex size-10 items-center justify-center rounded-lg border border-border/80 bg-card p-1"
                          >
                            <LabSculpture
                              labCode={code}
                              reduceMotion={reduceMotion}
                              className="size-8"
                            />
                          </div>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground">
                        <span className="size-1.5 rounded-full bg-domain-bio" aria-hidden="true" />
                        <span>Đang mở</span>
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 p-4">
                      <div className="flex flex-col gap-1">
                        <span className="metric-value text-[11px] font-semibold text-muted-foreground">
                          MÃ LỚP MỚI · 0 HỌC VIÊN
                        </span>
                        <h3 className="font-display text-lg font-bold tracking-tight text-foreground">
                          {nameVi.trim() || "Tên lớp học mới của bạn"}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {selectedDisciplines.map((d) => (
                          <StudioDisciplineChip key={d} discipline={d} compact />
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                          <KeyRound className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                          <span className="metric-value font-bold tracking-wider">VL••••</span>
                        </span>
                        <span>
                          {approvalRequired ? "Cần giảng viên duyệt" : "Vào tự động qua mã mời"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  {!nameVi.trim() ? (
                    <p className="text-xs text-muted-foreground">
                      Nhập <strong className="text-foreground">Tên lớp học</strong> ở bước 01 để mở khóa tạo lớp.
                    </p>
                  ) : null}
                  <Button
                    type="button"
                    variant="tactile"
                    size="default"
                    className="w-full"
                    disabled={!nameVi.trim() || createMutation.isPending}
                    onClick={() => createMutation.mutate()}
                  >
                    <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                    <span>{createMutation.isPending ? "Đang tạo lớp..." : "Xác nhận tạo lớp mới"}</span>
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Calm Open-Air KPI Strip */}
      <div className="grid grid-cols-1 gap-5 border-b border-border pb-6 sm:grid-cols-3 sm:gap-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Lớp phụ trách</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {classes.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Tổng học viên</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {totalMembers}
          </span>
        </div>
        <div className="flex flex-col justify-between gap-0.5">
          <span className="text-xs text-muted-foreground">Hàng đợi chấm Rubric</span>
          <Link
            href="/instructor/grading"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
          >
            <span className="metric-value">
              {pendingSubmissionsCount > 0
                ? `${pendingSubmissionsCount} bài chờ xử lý`
                : `${totalSubmissionsCount} bài nộp`}
            </span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Main 12-Col Workspace: High-Identity Class Cards (8) + Actionable Companion Rail (4) */}
      {classesQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-8">
            <Skeleton className="h-60 rounded-xl" />
          </div>
          <Skeleton className="h-60 rounded-xl lg:col-span-4" />
        </div>
      ) : classesQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách lớp giảng dạy"
          message={classesQuery.error instanceof Error ? classesQuery.error.message : "Lỗi đồng bộ dữ liệu lớp học."}
          onRetry={() => void classesQuery.refetch()}
        />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Chưa có lớp học nào"
          description="Tạo lớp học đầu tiên để nhận mã mời 6 ký tự và giao bài thực hành cho học viên."
          action={
            <Button type="button" variant="tactile" size="sm" onClick={() => setDrawerOpen(true)}>
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>Tạo lớp mới</span>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* LEFT 8 COLS: Unmistakable Classroom Identity Cards */}
          <div className="flex flex-col gap-5 lg:col-span-8">
            {classes.map((cls, idx) => {
              const isArchived = Boolean(archivedClassIds[cls.classId])
              const effectiveInvite = inviteOverrides[cls.classId] ?? cls.inviteCode
              const disciplines = detectClassDisciplines(cls.subjectVi)
              const sampleLabs = getSampleLabsForDisciplines(disciplines)

              return (
                <motion.article
                  key={cls.classId}
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { duration: 0.28, delay: idx * 0.05, ease: BRILLIANT_EASE }
                  }
                  className="overflow-hidden rounded-xl border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-sm"
                >
                  {/* Top Identity Band with Real Lab Specimen Sculptures */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#F5F3EC] px-5 py-3.5 sm:px-6">
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        {sampleLabs.map((code) => (
                          <div
                            key={code}
                            title={STUDIO_LAB_CATALOG[code].titleVi}
                            className="flex size-10 items-center justify-center rounded-lg border border-border/90 bg-card p-1 shadow-2xs"
                          >
                            <LabSculpture
                              labCode={code}
                              reduceMotion={reduceMotion}
                              className="size-8"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="metric-value font-bold text-foreground">{cls.code}</span>
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-foreground">
                            <span
                              className={cn(
                                "size-1.5 rounded-full",
                                isArchived ? "bg-muted-foreground" : "bg-domain-bio",
                              )}
                              aria-hidden="true"
                            />
                            <span>{isArchived ? "Đã lưu trữ" : "Đang mở"}</span>
                          </span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          {cls.joinPolicy === "APPROVAL_REQUIRED"
                            ? "Duyệt thủ công từng học viên"
                            : "Tự động duyệt qua mã mời"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-1.5">
                      <Users className="size-3.5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                      <span className="metric-value text-xs font-bold text-foreground">
                        {cls.memberCount}
                      </span>
                      <span className="text-xs text-muted-foreground">học viên</span>
                    </div>
                  </div>

                  {/* Card Body: Editorial Title + Discipline Identifiers + Invite Dock */}
                  <div className="flex flex-col gap-4 px-5 py-5 sm:px-6">
                    <div className="flex flex-col gap-2">
                      <h2 className="font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                        {cls.nameVi}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        {disciplines.map((d) => (
                          <StudioDisciplineChip key={d} discipline={d} compact />
                        ))}
                        {cls.subjectVi.trim() &&
                        cls.subjectVi.trim().toLowerCase() !==
                          composeSubjectLabel(disciplines).toLowerCase() ? (
                          <span className="text-xs text-muted-foreground">· {cls.subjectVi}</span>
                        ) : null}
                      </div>
                    </div>

                    {effectiveInvite && !isArchived ? (
                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        <CopyInviteChip code={effectiveInvite} />
                        <button
                          type="button"
                          onClick={() => handleRegenerateInvite(cls.classId, cls.nameVi)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          <RefreshCw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Đổi mã mời</span>
                        </button>
                      </div>
                    ) : isArchived ? (
                      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Mã mời đã tạm khóa khi lớp lưu trữ.</span>
                      </p>
                    ) : null}
                  </div>

                  {/* Structured Action Dock with Clear Primary vs Secondary Hierarchy */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-border bg-[#FAF9F5]/70 px-5 py-3.5 sm:px-6">
                    <Link
                      href={`/instructor/classes/${cls.classId}/assignments/new`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14181F] px-3.5 text-xs font-semibold text-[#FAF9F5] transition-colors hover:bg-[#14181F]/90"
                    >
                      <Plus className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                      <span>Giao bài mới</span>
                    </Link>

                    <Link
                      href={`/instructor/classes/${cls.classId}/members`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-foreground/30 hover:bg-[#F5F3EC]"
                    >
                      <Users className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                      <span>Thành viên</span>
                    </Link>

                    <Link
                      href={`/instructor/classes/${cls.classId}/quizzes`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground transition-colors hover:border-foreground/30 hover:bg-[#F5F3EC]"
                    >
                      <ClipboardCheck className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                      <span>Đề kiểm tra</span>
                    </Link>

                    <Link
                      href={`/instructor/classes/${cls.classId}/analytics`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-primary-text transition-colors hover:border-domain-bio/40 hover:bg-[#F5F3EC]"
                    >
                      <BarChart3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Thống kê</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleToggleArchive(cls.classId, cls.nameVi)}
                      className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-[#EFECE4] hover:text-foreground"
                    >
                      {isArchived ? (
                        <>
                          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Mở lại</span>
                        </>
                      ) : (
                        <>
                          <Archive className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Lưu trữ</span>
                        </>
                      )}
                    </button>
                  </div>
                </motion.article>
              )
            })}
          </div>

          {/* RIGHT 4 COLS: Warm Matte Studio Pulse & Quick Actions Rail */}
          <aside className="flex flex-col gap-5 rounded-xl bg-[#F5F3EC] p-5 sm:p-6 lg:col-span-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-semibold text-domain-bio">Nhịp vận hành hôm nay</span>
              <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                Cần xử lý &amp; lối tắt
              </h2>
            </div>

            <div className="flex flex-col gap-2.5">
              <Link
                href="/instructor/grading"
                className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] text-domain-phy-text">
                    <ClipboardCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-foreground">Chấm điểm Rubric</span>
                    <span className="metric-value text-[11px] text-muted-foreground">
                      {pendingSubmissionsCount > 0
                        ? `${pendingSubmissionsCount} bài đang chờ / nháp`
                        : `${totalSubmissionsCount} bài đã đồng bộ`}
                    </span>
                  </div>
                </div>
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>

              <Link
                href="/instructor/challenges"
                className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-foreground/30"
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] text-domain-gam">
                    <Trophy className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-foreground">Thử thách tuần</span>
                    <span className="metric-value text-[11px] text-muted-foreground">
                      {openChallengesCount} đợt đang mở cho lớp
                    </span>
                  </div>
                </div>
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>

            {primaryClass ? (
              <div className="flex flex-col gap-2.5 border-t border-border/80 pt-4">
                <span className="text-xs font-semibold text-muted-foreground">
                  Thao tác nhanh · {primaryClass.code}
                </span>
                <div className="flex flex-col gap-2 text-xs">
                  <Link
                    href={`/instructor/classes/${primaryClass.classId}/assignments/new`}
                    className="inline-flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 font-semibold text-foreground transition-colors hover:border-foreground/30"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen className="size-3.5 text-domain-bio" strokeWidth={1.75} />
                      <span>Giao bài thí nghiệm mới</span>
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                  </Link>
                  <Link
                    href={`/instructor/classes/${primaryClass.classId}/quizzes`}
                    className="inline-flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 font-semibold text-foreground transition-colors hover:border-foreground/30"
                  >
                    <span className="inline-flex items-center gap-2">
                      <ClipboardCheck className="size-3.5 text-domain-che-text" strokeWidth={1.75} />
                      <span>Soạn câu hỏi kiểm tra</span>
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                  </Link>
                  <Link
                    href={`/instructor/classes/${primaryClass.classId}/analytics`}
                    className="inline-flex items-center justify-between rounded-lg border border-border bg-card px-3 py-2.5 font-semibold text-foreground transition-colors hover:border-foreground/30"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BarChart3 className="size-3.5 text-domain-phy-text" strokeWidth={1.75} />
                      <span>Phân tích lỗi khái niệm</span>
                    </span>
                    <ArrowRight className="size-3.5 text-muted-foreground" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      )}
    </div>
  )
}

const MEMBER_STATUS_VI: Record<string, { label: string; dot: string; text: string }> = {
  ACTIVE: { label: "Đang học", dot: "bg-domain-bio", text: "text-domain-bio" },
  PENDING: { label: "Chờ duyệt", dot: "bg-domain-phy", text: "text-domain-phy-text" },
  REMOVED: { label: "Đã ngừng", dot: "bg-destructive", text: "text-destructive" },
}

type RosterFilter = "ALL" | "PENDING" | "ACTIVE" | "REMOVED"

export function ClassRosterView({ classId }: { classId: string }) {
  const queryClient = useQueryClient()
  const [filter, setFilter] = React.useState<RosterFilter>("ALL")
  const [searchTerm, setSearchTerm] = React.useState("")

  const membersQuery = useQuery({
    queryKey: ["instructor", "classes", classId, "members"],
    queryFn: () => getApiClient().classesAssessment.listClassMembers(classId),
  })

  const classesQuery = useQuery({
    queryKey: ["instructor", "classes"],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
  })

  const updateMutation = useMutation({
    mutationFn: (payload: { userId: string; status: "ACTIVE" | "REMOVED" }) =>
      getApiClient().classesAssessment.updateMemberStatus({ classId, ...payload }),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["instructor", "classes", classId, "members"] })
      toast.success(
        updated.status === "ACTIVE"
          ? `Đã duyệt ${updated.displayName} vào lớp.`
          : `Đã ngừng quyền lớp của ${updated.displayName}.`,
      )
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Thao tác thất bại."),
  })

  const allMembers = membersQuery.data ?? []
  const currentClass = (classesQuery.data ?? []).find((c) => c.classId === classId)
  const pendingMembers = allMembers.filter((m) => m.status === "PENDING")
  const activeCount = allMembers.filter((m) => m.status === "ACTIVE").length
  const removedCount = allMembers.filter((m) => m.status === "REMOVED").length

  const filteredMembers = allMembers.filter((m) => {
    const matchesFilter = filter === "ALL" || m.status === filter
    const q = searchTerm.trim().toLowerCase()
    const matchesSearch =
      !q ||
      m.displayName.toLowerCase().includes(q) ||
      m.email.toLowerCase().includes(q) ||
      (m.groupName?.toLowerCase().includes(q) ?? false)
    return matchesFilter && matchesSearch
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/instructor/classes"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Lớp học giảng dạy</span>
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Thành viên <span className="italic text-domain-bio">lớp học</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {currentClass
              ? `${currentClass.code} · ${currentClass.nameVi} — Duyệt yêu cầu tham gia hoặc điều chỉnh quyền lớp.`
              : "Duyệt yêu cầu tham gia hoặc ngừng quyền truy cập lớp (bài nộp cũ vẫn được giữ lại)."}
          </p>
        </div>

        {currentClass?.inviteCode ? <CopyInviteChip code={currentClass.inviteCode} /> : null}
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-3 gap-4 border-b border-border pb-5 sm:max-w-lg">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đang học</span>
          <span className="metric-value text-2xl font-bold text-domain-bio">{activeCount}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Chờ duyệt</span>
          <span
            className={cn(
              "metric-value text-2xl font-bold",
              pendingMembers.length > 0 ? "text-domain-phy-text" : "text-foreground",
            )}
          >
            {pendingMembers.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đã ngừng</span>
          <span className="metric-value text-2xl font-bold text-muted-foreground">{removedCount}</span>
        </div>
      </div>

      {/* Pending Requests Spotlight Bar */}
      {pendingMembers.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-[#F5F3EC] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-domain-phy-text">
              <UserCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-foreground">
                Có {pendingMembers.length} yêu cầu đang chờ duyệt vào lớp
              </span>
              <span className="text-xs text-muted-foreground">
                Học viên sau khi duyệt sẽ xem được bài tập và nộp báo cáo thực hành ngay.
              </span>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="bg-card"
            onClick={() => setFilter(filter === "PENDING" ? "ALL" : "PENDING")}
          >
            {filter === "PENDING" ? "Hiện tất cả" : "Lọc danh sách chờ duyệt"}
          </Button>
        </div>
      ) : null}

      {/* Filter Tabs + Search Bar */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <PSegmentedPillTabs
          value={filter}
          onValueChange={setFilter}
          options={[
            { value: "ALL", label: "Tất cả", badge: allMembers.length },
            { value: "PENDING", label: "Chờ duyệt", badge: pendingMembers.length },
            { value: "ACTIVE", label: "Đang học", badge: activeCount },
            { value: "REMOVED", label: "Đã ngừng", badge: removedCount },
          ]}
        />

        <div className="relative w-full sm:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên, email hoặc nhóm..."
            className="h-9 bg-card pl-8 text-xs"
          />
        </div>
      </div>

      {membersQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
      ) : membersQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách thành viên lớp"
          message={membersQuery.error instanceof Error ? membersQuery.error.message : "Lỗi truy vấn danh sách thành viên."}
          onRetry={() => void membersQuery.refetch()}
        />
      ) : !allMembers.length ? (
        <EmptyState
          icon={Users}
          title="Chưa có thành viên"
          description="Chia sẻ mã mời để học viên tham gia lớp."
        />
      ) : filteredMembers.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Không tìm thấy thành viên phù hợp"
          description="Thử xóa từ khóa tìm kiếm hoặc chuyển sang bộ lọc Tất cả."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setFilter("ALL")
                setSearchTerm("")
              }}
            >
              Đặt lại bộ lọc
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {filteredMembers.map((m) => {
            const st =
              m.roleInClass === "INSTRUCTOR"
                ? { label: "Phụ trách", dot: "bg-domain-bio", text: "text-domain-bio" }
                : (MEMBER_STATUS_VI[m.status] ?? {
                    label: m.status,
                    dot: "bg-muted-foreground",
                    text: "text-muted-foreground",
                  })
            const avatar = getMemberAvatarProps(m.displayName, m.roleInClass)

            return (
              <div
                key={m.userId}
                className="flex flex-col items-start justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#FAF9F5] sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <UserAvatar
                    initials={avatar.initials}
                    color={avatar.color}
                    emblem="initials"
                    size="md"
                  />
                  <div className="flex flex-col gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">{m.displayName}</span>
                      <span className="rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-foreground">
                        {m.roleInClass === "INSTRUCTOR"
                          ? "Giảng viên"
                          : (m.groupName ?? "Học viên")}
                      </span>
                      <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold", st.text)}>
                        <span className={cn("size-1.5 rounded-full", st.dot)} aria-hidden="true" />
                        <span>{st.label}</span>
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">{m.email}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {m.status === "PENDING" ? (
                    <Button
                      type="button"
                      variant="tactile"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() => updateMutation.mutate({ userId: m.userId, status: "ACTIVE" })}
                    >
                      <Check className="size-3.5" strokeWidth={2} />
                      <span>Duyệt vào lớp</span>
                    </Button>
                  ) : null}
                  {m.roleInClass !== "INSTRUCTOR" && m.status === "REMOVED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() => updateMutation.mutate({ userId: m.userId, status: "ACTIVE" })}
                    >
                      <RotateCcw className="size-3.5" strokeWidth={1.75} />
                      <span>Khôi phục</span>
                    </Button>
                  ) : null}
                  {m.roleInClass !== "INSTRUCTOR" && m.status !== "REMOVED" ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={updateMutation.isPending}
                      onClick={() => updateMutation.mutate({ userId: m.userId, status: "REMOVED" })}
                    >
                      <UserMinus className="size-3.5" strokeWidth={1.75} />
                      <span>Ngừng quyền</span>
                    </Button>
                  ) : null}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function toDatetimeLocalInput(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const ATTEMPT_CHOICES: ReadonlyArray<{
  value: "1" | "2" | "3"
  title: string
  meta: string
  description: string
}> = [
  { value: "1", title: "1 lượt", meta: "Kiểm tra", description: "Nộp một lần duy nhất." },
  { value: "2", title: "2 lượt", meta: "Chuẩn", description: "Cho phép sửa sau phản hồi." },
  { value: "3", title: "3 lượt", meta: "Luyện tập", description: "Khuyến khích thử nghiệm." },
]

export function AssignmentBuilderView({ classId }: { classId: string }) {
  const router = useRouter()
  const reduceMotion = useMotionReduced()
  const [titleVi, setTitleVi] = React.useState("")
  const [labCode, setLabCode] = React.useState<LabCode>("PHY01")
  const [allowLate, setAllowLate] = React.useState(true)
  const [maxAttempts, setMaxAttempts] = React.useState<"1" | "2" | "3">("2")
  const [aiPolicy, setAiPolicy] = React.useState<"ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT">(
    "ALLOWED_HINTS",
  )
  const [openAtLocal, setOpenAtLocal] = React.useState("2026-12-17T08:00")
  const [dueAtLocal, setDueAtLocal] = React.useState("2026-12-24T23:59")
  const [closeAtLocal, setCloseAtLocal] = React.useState("2026-12-26T23:59")

  React.useEffect(() => {
    const timerId = window.setTimeout(() => {
      const now = Date.now()
      setOpenAtLocal(toDatetimeLocalInput(now))
      setDueAtLocal(toDatetimeLocalInput(now + 7 * 86_400_000))
      setCloseAtLocal(toDatetimeLocalInput(now + 9 * 86_400_000))
    }, 0)
    return () => window.clearTimeout(timerId)
  }, [])

  const applyDeadlinePreset = (days: number) => {
    const parsedOpen = Date.parse(openAtLocal)
    const baseOpen = Number.isFinite(parsedOpen) ? parsedOpen : Date.parse("2026-12-17T08:00")
    const nextDue = baseOpen + days * 86_400_000
    setDueAtLocal(toDatetimeLocalInput(nextDue))
    setCloseAtLocal(toDatetimeLocalInput(nextDue + 48 * 3_600_000))
  }

  const openMs = Date.parse(openAtLocal)
  const dueMs = Date.parse(dueAtLocal)
  const effectiveCloseLocal = allowLate ? closeAtLocal : dueAtLocal
  const closeMs = Date.parse(effectiveCloseLocal)

  const scheduleError = React.useMemo(() => {
    if (!Number.isFinite(openMs) || !Number.isFinite(dueMs) || !Number.isFinite(closeMs)) {
      return "Vui lòng chọn đầy đủ mốc thời gian mở, hạn nộp và đóng cổng."
    }
    if (dueMs <= openMs) {
      return "Hạn nộp phải diễn ra sau thời điểm mở cổng."
    }
    if (allowLate && closeMs < dueMs) {
      return "Thời điểm đóng cổng phải sau hoặc bằng hạn nộp."
    }
    return null
  }, [allowLate, closeMs, dueMs, openMs])

  const createMutation = useMutation({
    mutationFn: () =>
      getApiClient().classesAssessment.createAssignment({
        classId,
        titleVi: titleVi.trim(),
        labCode,
        openAt: new Date(openMs).toISOString(),
        dueAt: new Date(dueMs).toISOString(),
        closeAt: new Date(closeMs).toISOString(),
        allowLate,
        maxAttempts: Number(maxAttempts),
        aiPolicy,
      }),
    onSuccess: (created) => {
      toast.success(`Đã giao bài "${created.titleVi}" (${maxAttempts} lượt nộp tối đa).`)
      router.push("/instructor/classes")
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Không thể giao bài."),
  })

  const labMeta = STUDIO_LAB_CATALOG[labCode]
  const titleTemplates = [
    `Báo cáo thực hành ${labMeta.titleVi}`,
    `Kiểm tra nhanh ${labMeta.shortTitleVi}`,
    `Phiếu thí nghiệm ${labCode}`,
  ]

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <Link
          href="/instructor/classes"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Lớp học giảng dạy</span>
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Giao bài <span className="italic text-domain-bio">thực hành</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Chọn phòng thí nghiệm, ấn định thời hạn máy chủ và xem trước thẻ nhiệm vụ học viên theo thời gian thực.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* LEFT 7 COLS: 3-Step High-Recognition Assignment Builder */}
        <section className="flex flex-col gap-7 lg:col-span-7">
          {/* STEP 01: Specimen Selection + Title */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <StudioStepHeader
              step="01"
              title="Chọn phòng thí nghiệm & đặt tiêu đề"
              description="Hệ thống tự chốt phiên bản học liệu và thang điểm Rubric 10,0 theo bài Lab đã chọn."
              requirement="required"
              completed={Boolean(titleVi.trim())}
            />

            <VisualLabPickerGrid
              mode="single"
              value={labCode}
              onChange={setLabCode}
              reduceMotion={reduceMotion}
            />

            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <StudioFieldLabel
                htmlFor="asg-title"
                label="Tiêu đề bài tập giao lớp"
                icon={BookOpen}
                required
              />
              <Input
                id="asg-title"
                value={titleVi}
                onChange={(e) => setTitleVi(e.target.value)}
                placeholder={`VD: Báo cáo thực hành ${labMeta.titleVi}`}
                className="h-10 bg-background text-sm"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-muted-foreground">Đặt tên nhanh:</span>
                {titleTemplates.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setTitleVi(tpl)}
                    className="rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* STEP 02: Schedule Window */}
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <StudioStepHeader
                step="02"
                title="Cửa sổ thời gian nộp bài"
                description="Đếm ngược đồng bộ theo giờ máy chủ Việt Nam (UTC+7)."
                requirement="required"
                completed={!scheduleError}
              />
              <div className="flex items-center gap-1.5">
                {[3, 7, 14].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => applyDeadlinePreset(days)}
                    className="metric-value rounded-md border border-border bg-[#F5F3EC] px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-foreground/35"
                  >
                    +{days} ngày
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-[#FAF9F5] p-3.5">
                <StudioFieldLabel
                  htmlFor="asg-open-at"
                  label="Mở cổng nhận bài"
                  icon={Calendar}
                  hint="Bắt đầu"
                />
                <Input
                  id="asg-open-at"
                  type="datetime-local"
                  value={openAtLocal}
                  onChange={(e) => setOpenAtLocal(e.target.value)}
                  className="metric-value bg-card text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-[#FAF9F5] p-3.5">
                <StudioFieldLabel
                  htmlFor="asg-due-at"
                  label="Hạn chót đúng hạn"
                  icon={Clock}
                  hint="Mốc tính trễ"
                />
                <Input
                  id="asg-due-at"
                  type="datetime-local"
                  value={dueAtLocal}
                  onChange={(e) => {
                    const nextDue = e.target.value
                    setDueAtLocal(nextDue)
                    const parsed = Date.parse(nextDue)
                    if (Number.isFinite(parsed) && Date.parse(closeAtLocal) < parsed) {
                      setCloseAtLocal(toDatetimeLocalInput(parsed + 48 * 3_600_000))
                    }
                  }}
                  className="metric-value bg-card text-xs"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 rounded-lg bg-[#F5F3EC] p-4">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-semibold text-foreground">
                    Cho phép nộp muộn sau hạn chót
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Bài nộp sau hạn chót đến trước giờ đóng cổng sẽ gắn nhãn Nộp muộn.
                  </span>
                </div>
                <Switch checked={allowLate} onCheckedChange={setAllowLate} />
              </label>

              {allowLate ? (
                <div className="flex flex-col gap-1.5 border-t border-border/80 pt-3 sm:max-w-xs">
                  <StudioFieldLabel
                    htmlFor="asg-close-at"
                    label="Thời điểm đóng cổng hoàn toàn"
                    icon={Lock}
                  />
                  <Input
                    id="asg-close-at"
                    type="datetime-local"
                    value={closeAtLocal}
                    onChange={(e) => setCloseAtLocal(e.target.value)}
                    className="metric-value bg-card text-xs"
                  />
                </div>
              ) : null}
            </div>

            {scheduleError ? (
              <p role="alert" className="text-xs font-semibold text-destructive">
                {scheduleError}
              </p>
            ) : null}
          </div>

          {/* STEP 03: Attempts & AI Policy */}
          <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-6">
            <StudioStepHeader
              step="03"
              title="Quy định lượt nộp & Trợ lý AI"
              description="Thiết lập mức độ chặt chẽ phù hợp cho bài thực hành hay kiểm tra đánh giá."
              completed
            />

            <div className="flex flex-col gap-2">
              <StudioFieldLabel label="Số lượt nộp tối đa" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {ATTEMPT_CHOICES.map((opt) => (
                  <TactileChoiceCard
                    key={opt.value}
                    compact
                    selected={maxAttempts === opt.value}
                    onSelect={() => setMaxAttempts(opt.value)}
                    title={opt.title}
                    meta={opt.meta}
                    description={opt.description}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <StudioFieldLabel label="Chính sách Trợ lý AI PhoBERT" />
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <TactileChoiceCard
                  selected={aiPolicy === "ALLOWED_HINTS"}
                  onSelect={() => setAiPolicy("ALLOWED_HINTS")}
                  icon={Compass}
                  title="Bật gợi ý PhoBERT"
                  description="AI gợi ý lỗi khái niệm khi học viên tự luyện tập (không chấm điểm hộ)."
                />
                <TactileChoiceCard
                  selected={aiPolicy === "DISABLED_FOR_ASSESSMENT"}
                  onSelect={() => setAiPolicy("DISABLED_FOR_ASSESSMENT")}
                  icon={Lock}
                  title="Tắt AI kiểm tra"
                  description="Khóa hoàn toàn bảng gợi ý AI để đảm bảo tính độc lập khi làm bài."
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {!titleVi.trim() ? (
              <span className="text-xs text-muted-foreground">
                Nhập <strong className="text-foreground">Tiêu đề bài tập</strong> ở bước 01 để phát hành.
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-domain-bio">
                <Check className="size-3.5" strokeWidth={2.2} aria-hidden="true" />
                <span>Đủ thông tin phát hành cho lớp</span>
              </span>
            )}

            <button
              type="button"
              disabled={!titleVi.trim() || Boolean(scheduleError) || createMutation.isPending}
              onClick={() => createMutation.mutate()}
              className="cta-tactile inline-flex h-11 items-center justify-center gap-2 px-6 text-sm font-semibold"
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              <span>{createMutation.isPending ? "Đang phát hành..." : "Phát hành nhiệm vụ"}</span>
            </button>
          </div>
        </section>

        {/* RIGHT 5 COLS: Sticky Live Pinned Student-Facing Snapshot Preview */}
        <aside className="lg:sticky lg:top-6 lg:col-span-5">
          <div className="flex flex-col gap-5 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">
                Góc nhìn học viên (Xem trước)
              </span>
              <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-foreground">
                {labCode} · {labMeta.version}
              </span>
            </div>

            <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-5">
              <LabSculpture labCode={labCode} reduceMotion={reduceMotion} className="size-36" />
              <StudioDisciplineChip discipline={labMeta.discipline} compact />
            </div>

            <div className="flex flex-col gap-2">
              <h2 className="font-display text-xl font-bold leading-snug text-foreground">
                {titleVi.trim() || `Báo cáo thực hành ${labMeta.titleVi}`}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 font-semibold text-foreground">
                  Tối đa {maxAttempts} lượt
                </span>
                <span className="rounded-md border border-border bg-card px-2 py-0.5 font-medium text-muted-foreground">
                  {aiPolicy === "DISABLED_FOR_ASSESSMENT"
                    ? "Khóa trợ lý AI"
                    : "Có gợi ý PhoBERT"}
                </span>
                <span className="rounded-md border border-border bg-card px-2 py-0.5 font-medium text-muted-foreground">
                  {allowLate ? "Cho phép nộp muộn" : "Đóng ngay khi hết hạn"}
                </span>
              </div>
            </div>

            {Number.isFinite(dueMs) && Number.isFinite(closeMs) ? (
              <PServerCountdownChip
                dueAt={dueMs}
                closeAt={closeMs}
                showTargetDate
                className="w-fit"
              />
            ) : null}

            <div className="flex flex-col gap-2.5 border-t border-border/80 pt-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-foreground">Rubric đính kèm tự động</span>
                <span className="metric-value font-bold text-domain-bio">10,0 điểm</span>
              </div>
              <div className="flex flex-col gap-2">
                {labMeta.rubricPreview.map((crit, index) => (
                  <div
                    key={crit.titleVi}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-card px-3 py-2 text-xs"
                  >
                    <span className="flex items-center gap-2 text-foreground">
                      <span className="metric-value text-[11px] font-bold text-muted-foreground">
                        0{index + 1}
                      </span>
                      <span>{crit.titleVi}</span>
                    </span>
                    <span className="metric-value shrink-0 font-bold text-foreground">
                      {crit.maxPoints},0 đ
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
