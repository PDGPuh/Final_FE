"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowRight,
  Box,
  ClipboardCheck,
  Edit3,
  FileCheck2,
  Search,
  Sliders,
} from "lucide-react"
import { AnimatedCheckmark, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { getApiClient } from "@/lib/api/client"
import type { Discipline } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import {
  ACTIVITY_TYPE_LABELS_VI,
  DISCIPLINE_META,
  formatDateTimeVi,
  LESSON_STATUS_META,
} from "../lib/authoring-helpers"

type DisciplineFilter = "ALL" | Discipline

const DISCIPLINE_OPTIONS: readonly SegmentedPillTabOption<DisciplineFilter>[] = [
  { value: "ALL", label: "Tất cả" },
  { value: "BIOLOGY", label: "Sinh học 3D" },
  { value: "PHYSICS", label: "Vật lý" },
  { value: "CHEMISTRY", label: "Hóa học" },
]

export function LessonsListView() {
  const reduceMotion = useMotionReduced()
  const [query, setQuery] = React.useState("")
  const [discipline, setDiscipline] = React.useState<DisciplineFilter>("ALL")

  const lessonsQuery = useQuery({
    queryKey: ["studio", "lessons"],
    queryFn: () => getApiClient().learningContent.listLessons(),
  })

  const reviewsQuery = useQuery({
    queryKey: ["studio", "content-reviews"],
    queryFn: () => getApiClient().learningContent.listReviewQueue(),
  })

  const lessons = React.useMemo(() => lessonsQuery.data ?? [], [lessonsQuery.data])
  const reviews = React.useMemo(() => reviewsQuery.data ?? [], [reviewsQuery.data])

  const filteredLessons = React.useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return lessons.filter((lesson) => {
      if (discipline !== "ALL" && lesson.discipline !== discipline) return false
      if (!normalized) return true
      return (
        lesson.labCode.toLowerCase().includes(normalized) ||
        lesson.titleVi.toLowerCase().includes(normalized) ||
        lesson.subtitleVi.toLowerCase().includes(normalized) ||
        lesson.authorName.toLowerCase().includes(normalized)
      )
    })
  }, [lessons, discipline, query])

  const pendingReviewsCount = reviews.filter((r) => r.status === "IN_REVIEW").length
  const aiPilotCount = lessons.filter((l) => l.aiPilotSupported).length
  const bio3dCount = lessons.filter((l) => l.activityType === "MODEL_3D").length

  return (
    <div className="flex w-full flex-col gap-8">
      {/* Open-Air Editorial Studio Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Học liệu <span className="italic text-domain-bio">thực hành</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Biên tập nội dung, kiểm định mô hình 3D / mô phỏng và gửi thẩm định độc lập.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/studio/assets-3d">
              <Box className="size-3.5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
              <span>Ánh xạ 3D</span>
            </Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/studio/scenarios">
              <Sliders className="size-3.5 text-domain-phy" strokeWidth={1.75} aria-hidden="true" />
              <span>Kịch bản chuẩn</span>
            </Link>
          </Button>
          <Link
            href="/studio/reviews"
            className="cta-tactile inline-flex h-9 items-center gap-2 px-4 text-xs font-semibold"
          >
            <ClipboardCheck className="size-3.5" strokeWidth={2} aria-hidden="true" />
            <span>Hàng đợi duyệt</span>
            {pendingReviewsCount > 0 ? (
              <span className="metric-value rounded-full bg-white/20 px-1.5 py-0.5 text-[11px]">
                {pendingReviewsCount}
              </span>
            ) : null}
          </Link>
        </div>
      </header>

      {/* Open-Air 4-KPI Strip (Zero Card Boxes!) */}
      <section aria-label="Tổng quan học liệu" className="grid grid-cols-2 gap-6 border-b border-border pb-6 lg:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đang xuất bản</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {lessons.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Chờ thẩm định</span>
          <span className="metric-value text-2xl font-bold text-domain-phy-text sm:text-3xl">
            {pendingReviewsCount}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Có trợ lý AI</span>
          <span className="metric-value text-2xl font-bold text-domain-bio sm:text-3xl">
            {aiPilotCount} / {lessons.length || 6}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">3D · Mô phỏng</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {bio3dCount} · {Math.max(0, lessons.length - bio3dCount)}
          </span>
        </div>
      </section>

      {/* Open-Air Filter Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-xs">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mã bài hoặc tiêu đề..."
            aria-label="Tìm kiếm học liệu"
            className="h-9 bg-card pl-8 text-xs sm:text-sm"
          />
        </div>

        <div className="max-w-full overflow-x-auto">
          <PSegmentedPillTabs
            ariaLabel="Lọc theo môn học"
            options={DISCIPLINE_OPTIONS}
            value={discipline}
            onValueChange={setDiscipline}
            size="sm"
          />
        </div>
      </div>

      {/* Clean Lessons Table */}
      {lessonsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh mục học liệu"
          message={
            lessonsQuery.error instanceof Error
              ? lessonsQuery.error.message
              : "Lỗi truy vấn dữ liệu."
          }
          onRetry={() => lessonsQuery.refetch()}
        />
      ) : lessonsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      ) : filteredLessons.length === 0 ? (
        <EmptyState
          icon={Search}
          title="Không tìm thấy học liệu phù hợp"
          description="Thử xóa từ khóa tìm kiếm hoặc chọn lại Tất cả."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("")
                setDiscipline("ALL")
              }}
            >
              Đặt lại bộ lọc
            </Button>
          }
        />
      ) : (
        <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Học liệu</TableHead>
                <TableHead className="whitespace-nowrap">Phân môn</TableHead>
                <TableHead className="whitespace-nowrap">Phiên bản</TableHead>
                <TableHead className="whitespace-nowrap">Trạng thái</TableHead>
                <TableHead className="whitespace-nowrap">Tác giả</TableHead>
                <TableHead className="whitespace-nowrap text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLessons.map((lesson) => {
                const disc = DISCIPLINE_META[lesson.discipline]
                const statusMeta = LESSON_STATUS_META[lesson.status]
                const matchingReview = reviews.find(
                  (r) => r.lessonCode === lesson.labCode && r.status === "IN_REVIEW",
                )
                return (
                  <TableRow key={lesson.labCode}>
                    <TableCell className="min-w-72">
                      <div className="flex items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] p-1 ring-1 ring-border/70">
                          <LabSculpture
                            labCode={lesson.labCode}
                            reduceMotion={reduceMotion}
                            className="size-9"
                          />
                        </div>
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="metric-value text-xs font-bold text-primary-text">
                              {lesson.labCode}
                            </span>
                            <span className="font-semibold text-foreground">{lesson.titleVi}</span>
                            {lesson.aiPilotSupported ? (
                              <span className="rounded border border-border bg-[#F5F3EC] px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                                AI
                              </span>
                            ) : null}
                          </div>
                          <p className="line-clamp-1 text-xs text-muted-foreground">
                            {lesson.subtitleVi}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-foreground">{disc.labelVi}</span>
                        <span className="text-[11px] text-muted-foreground">
                          {ACTIVITY_TYPE_LABELS_VI[lesson.activityType]}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="metric-value text-xs font-semibold text-foreground">
                          {lesson.version}
                        </span>
                        {matchingReview ? (
                          <span className="metric-value text-[11px] text-domain-phy-text">
                            Nháp {matchingReview.version}
                          </span>
                        ) : (
                          <span className="metric-value text-[11px] text-muted-foreground">
                            {formatDateTimeVi(lesson.publishedAt)}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
                        <span
                          className={cn("size-1.5 shrink-0 rounded-full", statusMeta.dotClass)}
                          aria-hidden="true"
                        />
                        <span className={statusMeta.textClass}>{statusMeta.labelVi}</span>
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="text-xs text-foreground">{lesson.authorName}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/studio/lessons/${lesson.labCode}/edit`}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                        >
                          <Edit3 className="size-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>Biên tập</span>
                        </Link>
                        <Link
                          href={`/studio/lessons/${lesson.labCode}/submit-review`}
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary-text transition-colors hover:bg-muted"
                        >
                          <FileCheck2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>Gửi duyệt</span>
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Calm Open-Hairline Pending Reviews Strip */}
      {reviews.length > 0 ? (
        <section className="flex flex-col gap-3 border-t border-border pt-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-foreground">Hồ sơ đang chờ thẩm định</h2>
            <Link
              href="/studio/reviews"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
            >
              <span>Xem hàng đợi</span>
              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
          <div className="flex flex-col divide-y divide-border border-y border-border">
            {reviews.map((item) => {
              const st = LESSON_STATUS_META[item.status]
              return (
                <div
                  key={item.reviewId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="metric-value text-xs font-bold text-primary-text">
                      {item.lessonCode} {item.version}
                    </span>
                    <span className="text-sm font-medium text-foreground">{item.titleVi}</span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                      <span className={cn("size-1.5 rounded-full", st.dotClass)} aria-hidden="true" />
                      <span className={st.textClass}>{st.labelVi}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{item.authorName}</span>
                    {item.preflightPassed ? (
                      <span className="inline-flex items-center gap-1 font-medium text-domain-bio">
                        <AnimatedCheckmark className="size-3.5 text-domain-bio" />
                        <span>Đạt kiểm định</span>
                      </span>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}
    </div>
  )
}
