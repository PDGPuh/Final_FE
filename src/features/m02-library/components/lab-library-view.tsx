"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, LayoutGroup, motion } from "framer-motion"
import { ArrowRight, BookOpen, Clock, FlaskConical, Search, Sparkles, X } from "lucide-react"
import { getLabWorkbenchHref } from "@/components/layout/command-palette"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { ActivityType, Discipline, LabCode, LessonSummary } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

type DisciplineFilter = Discipline | "ALL"
type ActivityFilter = "ALL" | Extract<ActivityType, "MODEL_3D" | "SIMULATION">

const ACTIVITY_TABS: ReadonlyArray<{ value: ActivityFilter; label: string }> = [
  { value: "ALL", label: "Mọi loại hình" },
  { value: "MODEL_3D", label: "Mô hình 3D" },
  { value: "SIMULATION", label: "Mô phỏng" },
]

const DISCIPLINE_TABS: ReadonlyArray<{ value: DisciplineFilter; label: string }> = [
  { value: "ALL", label: "Tất cả" },
  { value: "BIOLOGY", label: "Sinh học 3D" },
  { value: "PHYSICS", label: "Vật lý" },
  { value: "CHEMISTRY", label: "Hóa học" },
]

const DISCIPLINE_LABEL: Record<Discipline, { label: string; color: string }> = {
  BIOLOGY: { label: "Sinh học 3D", color: "text-domain-bio" },
  PHYSICS: { label: "Vật lý", color: "text-domain-phy-text" },
  CHEMISTRY: { label: "Hóa học", color: "text-domain-che-text" },
}

const PROGRESS_LABELS: Record<NonNullable<LessonSummary["learnerStatus"]>, string> = {
  NOT_STARTED: "Mới",
  IN_PROGRESS: "Đang làm",
  COMPLETED: "Hoàn thành",
  MASTERED: "Thành thạo",
}

const GUEST_SANDBOX_LABS = new Set<LabCode>(["BIO01", "PHY01"])

const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 29,
  mass: 0.9,
}

/**
 * Visual-first Brilliant-inspired Lab Library (/labs).
 * Fetches catalog once and filters client-side with silky Framer Motion layout springs
 * so switching discipline tabs never flashes skeletons or feels stiff.
 */
export function LabLibraryView() {
  const { isGuest } = useAuth()
  const reduceMotion = useMotionReduced()

  const [query, setQuery] = React.useState("")
  const [discipline, setDiscipline] = React.useState<DisciplineFilter>("ALL")
  const [activityType, setActivityType] = React.useState<ActivityFilter>("ALL")
  const [aiOnly, setAiOnly] = React.useState(false)

  // Fetch full catalog once so tab switches are instant and smoothly animated
  const lessonsQuery = useQuery({
    queryKey: ["lessons", "catalog"],
    queryFn: () => getApiClient().learningContent.listLessons(),
    staleTime: 60_000,
  })

  const allLessons = React.useMemo(() => lessonsQuery.data ?? [], [lessonsQuery.data])

  const filteredLessons = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    return allLessons.filter((lesson) => {
      if (discipline !== "ALL" && lesson.discipline !== discipline) return false
      if (activityType !== "ALL" && lesson.activityType !== activityType) return false
      if (aiOnly && !lesson.aiPilotSupported) return false
      if (q) {
        const hay = `${lesson.labCode} ${lesson.titleVi} ${lesson.subtitleVi}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [activityType, aiOnly, allLessons, discipline, query])

  const counts = React.useMemo(() => {
    const map: Record<DisciplineFilter, number> = {
      ALL: allLessons.length,
      BIOLOGY: 0,
      PHYSICS: 0,
      CHEMISTRY: 0,
    }
    for (const item of allLessons) {
      map[item.discipline] += 1
    }
    return map
  }, [allLessons])

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Clean Open-Air Masthead */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Thư viện <span className="italic text-domain-bio">thí nghiệm</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Chọn mô hình 3D hoặc phòng mô phỏng để bắt đầu thực hành ngay.
          </p>
        </div>

        <Link
          href="/welcome"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text transition-colors hover:underline"
        >
          <span>Gợi ý lộ trình cùng Piko</span>
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      {/* Open-Air Filter Bar (Zero enclosing white box!) */}
      <div
        data-tour="labs-filters"
        className="flex flex-col gap-3 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between"
      >
        <div
          role="tablist"
          aria-label="Lọc theo phân môn"
          className="flex flex-wrap items-center gap-2"
        >
          {DISCIPLINE_TABS.map((tab) => {
            const active = tab.value === discipline
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setDiscipline(tab.value)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                  active
                    ? "text-[#FAF9F5]"
                    : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
                )}
              >
                {active ? (
                  reduceMotion ? (
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#14181F]"
                    />
                  ) : (
                    <motion.span
                      layoutId="lab-library-discipline-pill"
                      layout="position"
                      transition={TAB_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#14181F]"
                    />
                  )
                ) : null}
                <span className="relative z-10">{tab.label}</span>
                {allLessons.length > 0 ? (
                  <span
                    className={cn(
                      "metric-value relative z-10 text-[11px]",
                      active ? "text-[#FAF9F5]/75" : "text-muted-foreground",
                    )}
                  >
                    {counts[tab.value]}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="group"
            aria-label="Lọc theo loại hình thí nghiệm"
            className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted p-0.5"
          >
            {ACTIVITY_TABS.map((opt) => {
              const active = opt.value === activityType
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActivityType(opt.value)}
                  className={cn(
                    "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-card font-semibold text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="relative min-w-44 flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm bài Lab..."
              aria-label="Tìm kiếm bài thí nghiệm"
              className="h-9 bg-card pl-8 pr-8 text-xs sm:text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <motion.button
            type="button"
            aria-pressed={aiOnly}
            onClick={() => setAiOnly((prev) => !prev)}
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            transition={BRILLIANT_SPRING}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              aiOnly
                ? "border-foreground bg-card text-foreground shadow-xs"
                : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
            )}
          >
            {aiOnly ? (
              <AnimatedCheckmark className="size-3.5 text-domain-bio" />
            ) : (
              <Sparkles
                className="size-3.5 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            <span>Có trợ lý AI</span>
          </motion.button>
        </div>
      </div>

      {/* Visual-First Sculptural Lab Grid with Smooth Spring Reflow */}
      {lessonsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : lessonsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải thư viện bài thí nghiệm"
          message={
            lessonsQuery.error instanceof Error
              ? lessonsQuery.error.message
              : "Lỗi kết nối tới dịch vụ học liệu."
          }
          onRetry={() => void lessonsQuery.refetch()}
        />
      ) : filteredLessons.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="Không tìm thấy bài thí nghiệm phù hợp"
          description="Thử chọn lại tất cả phân môn hoặc tắt bộ lọc Trợ lý AI."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("")
                setDiscipline("ALL")
                setActivityType("ALL")
                setAiOnly(false)
              }}
            >
              Xem đủ 6 bài Lab
            </Button>
          }
        />
      ) : (
        <LayoutGroup>
          <motion.div
            layout={!reduceMotion}
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filteredLessons.map((lesson, idx) => {
                const disc = DISCIPLINE_LABEL[lesson.discipline]
                const workbenchHref = getLabWorkbenchHref(lesson.labCode)
                const isSandbox = GUEST_SANDBOX_LABS.has(lesson.labCode)
                const statusLabel = isGuest
                  ? isSandbox
                    ? "Dùng thử ngay"
                    : "Cần đăng nhập"
                  : lesson.learnerStatus
                    ? PROGRESS_LABELS[lesson.learnerStatus]
                    : null

                return (
                  <motion.article
                    key={lesson.labCode}
                    data-tour={idx === 0 ? "labs-first-card" : undefined}
                    layout={!reduceMotion}
                    initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, scale: 0.95, y: 8 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : {
                            layout: TAB_SPRING,
                            opacity: { duration: 0.22, delay: Math.min(idx * 0.04, 0.2), ease: "easeOut" },
                            scale: { duration: 0.24, delay: Math.min(idx * 0.04, 0.2), ease: BRILLIANT_EASE },
                            y: { duration: 0.24, delay: Math.min(idx * 0.04, 0.2), ease: BRILLIANT_EASE },
                          }
                    }
                    className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground transition-[transform,border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-md [@media(hover:hover)]:hover:-translate-y-1"
                  >
                    {/* Top Visual Specimen Stage */}
                    <Link
                      href={workbenchHref}
                      className="relative flex h-48 items-center justify-center bg-[#F5F3EC] px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span className="metric-value absolute left-3.5 top-3 text-[11px] font-semibold text-muted-foreground">
                        {lesson.labCode}
                      </span>

                      {statusLabel ? (
                        <span
                          className={cn(
                            "absolute right-3.5 top-3 rounded-md bg-card/90 px-2 py-0.5 text-[11px] font-medium shadow-xs",
                            lesson.learnerStatus === "MASTERED" || (isGuest && isSandbox)
                              ? "text-primary-text"
                              : "text-muted-foreground",
                          )}
                        >
                          {statusLabel}
                        </span>
                      ) : null}

                      <div className="transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-hover:scale-100">
                        <LabSculpture
                          labCode={lesson.labCode}
                          reduceMotion={reduceMotion}
                          className="size-36 sm:size-40"
                        />
                      </div>
                    </Link>

                    {/* Concise Low-Text Footer */}
                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={cn("font-semibold", disc.color)}>{disc.label}</span>
                          <span className="metric-value inline-flex items-center gap-1 text-muted-foreground">
                            <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                            {lesson.estimatedMinutes} phút
                          </span>
                        </div>

                        <Link
                          href={workbenchHref}
                          className="font-display text-xl font-bold tracking-tight text-foreground transition-colors group-hover:text-primary-text"
                        >
                          {lesson.titleVi}
                        </Link>

                        <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                          {lesson.subtitleVi}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
                        <Link
                          href={`/labs/${lesson.labCode}`}
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                        >
                          <BookOpen className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Lý thuyết</span>
                        </Link>

                        <Link
                          href={workbenchHref}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text transition-transform group-hover:translate-x-0.5"
                        >
                          <span>Vào phòng Lab</span>
                          <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </motion.article>
                )
              })}
            </AnimatePresence>
          </motion.div>
        </LayoutGroup>
      )}
    </div>
  )
}
