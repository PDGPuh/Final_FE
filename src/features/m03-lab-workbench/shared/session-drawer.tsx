"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, LayoutGroup, motion } from "framer-motion"
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Clock,
  FolderClock,
  Lock,
  RotateCcw,
  Save,
} from "lucide-react"
import { toast } from "sonner"
import {
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { Discipline, LabCode, SavedLabSession } from "@/lib/api/contracts"
import { cn, formatVNDate } from "@/lib/utils"

export const SESSIONS_QUERY_KEY = ["simulation", "sessions"] as const

export function getLabWorkbenchHref(labCode: LabCode): string {
  if (labCode === "BIO01" || labCode === "BIO02") return `/labs/${labCode}/bio-3d`
  if (labCode === "PHY01" || labCode === "PHY02") return `/labs/${labCode}/physics`
  return `/labs/${labCode}/chemistry`
}

const LAB_TITLES_VI: Record<LabCode, string> = {
  BIO01: "Tế bào động vật 3D",
  BIO02: "Tế bào thực vật 3D",
  PHY01: "Định luật Ohm",
  PHY02: "Con lắc đơn lý tưởng",
  CHE01: "pH dung dịch lý tưởng",
  CHE02: "Pha loãng dung dịch",
}

export interface SessionDrawerProps {
  labCode: LabCode
  lessonVersion: string
  engineVersion: string
  currentParams: Record<string, number | string>
  onRestoreParams: (params: Record<string, number | string>, session: SavedLabSession) => void
  onSaved?: (session: SavedLabSession) => void
  triggerLabel?: string
  className?: string
}

export function SessionDrawer({
  labCode,
  lessonVersion,
  engineVersion,
  currentParams,
  onRestoreParams,
  onSaved,
  triggerLabel = "Phiên đã lưu",
  className,
}: SessionDrawerProps) {
  const { isGuest } = useAuth()
  const queryClient = useQueryClient()
  const [open, setOpen] = React.useState(false)
  const [titleDraft, setTitleDraft] = React.useState<{ labCode: LabCode; value: string } | null>(
    null,
  )
  const titleVi =
    titleDraft?.labCode === labCode ? titleDraft.value : `Phiên ${LAB_TITLES_VI[labCode]}`
  const setTitleVi = (value: string) => setTitleDraft({ labCode, value })

  const sessionsQuery = useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: () => getApiClient().simulationRecords.listSessions(),
    enabled: !isGuest && open,
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      getApiClient().simulationRecords.saveSession({
        labCode,
        lessonVersion,
        engineVersion,
        titleVi: titleVi.trim() || `Phiên ${LAB_TITLES_VI[labCode]}`,
        params: currentParams,
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_QUERY_KEY })
      toast.success("Đã lưu phiên thí nghiệm", {
        description: `${saved.titleVi} (${saved.sessionId})`,
      })
      onSaved?.(saved)
    },
    onError: (err) => {
      toast.error("Không thể lưu phiên", {
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
      })
    },
  })

  const labSessions = React.useMemo(
    () => (sessionsQuery.data ?? []).filter((s) => s.labCode === labCode),
    [labCode, sessionsQuery.data],
  )

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={cn("gap-1.5", className)}>
          <FolderClock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>{triggerLabel}</span>
        </Button>
      </SheetTrigger>

      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display">Lưu & Khôi phục phiên</SheetTitle>
          <SheetDescription>
            Lưu cấu hình tham số của bài{" "}
            <span className="metric-value font-medium text-foreground">{labCode}</span> (phiên bản{" "}
            <span className="metric-value">{lessonVersion}</span>) để tiếp tục khảo sát sau.
          </SheetDescription>
        </SheetHeader>

        {isGuest ? (
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-foreground">
                  Chế độ dùng thử (Khách)
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Tài khoản Khách có thể xoay 3D và thử nghiệm trực tiếp nhưng không lưu được phiên làm việc. Đăng nhập để đồng bộ phiên thí nghiệm.
                </p>
              </div>
            </div>
            <Button asChild variant="tactile" size="sm" className="self-start">
              <Link href="/auth/login">Đăng nhập tài khoản học viên</Link>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                saveMutation.mutate()
              }}
              className="flex flex-col gap-3 rounded-xl border border-border bg-background p-4"
            >
              <label htmlFor="session-title-input" className="text-xs font-semibold text-foreground">
                Lưu trạng thái hiện tại
              </label>
              <Input
                id="session-title-input"
                value={titleVi}
                onChange={(event) => setTitleVi(event.target.value)}
                placeholder="Đặt tên gợi nhớ cho phiên thí nghiệm..."
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {Object.entries(currentParams).map(([k, v]) => (
                  <span
                    key={k}
                    className="metric-value rounded-lg border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
                  >
                    {formatScientificParam(k, v)}
                  </span>
                ))}
              </div>
              <Button
                type="submit"
                variant="default"
                size="sm"
                disabled={saveMutation.isPending}
                className="self-start"
              >
                <Save className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{saveMutation.isPending ? "Đang lưu phiên..." : "Lưu phiên mới"}</span>
              </Button>
            </form>

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-foreground">
                  Phiên đã lưu của {labCode}
                </h4>
                <Link
                  href="/sessions"
                  className="text-xs font-medium text-primary-text hover:underline"
                >
                  Xem tất cả phiên →
                </Link>
              </div>

              {sessionsQuery.isError ? (
                <ErrorRetryBanner
                  title="Không thể tải phiên đã lưu"
                  message={
                    sessionsQuery.error instanceof Error
                      ? sessionsQuery.error.message
                      : "Lỗi kết nối máy chủ."
                  }
                  onRetry={() => void sessionsQuery.refetch()}
                />
              ) : sessionsQuery.isLoading ? (
                <div className="flex flex-col gap-2">
                  <Skeleton className="h-16 w-full rounded-xl" />
                  <Skeleton className="h-16 w-full rounded-xl" />
                </div>
              ) : labSessions.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                  Chưa có phiên nào được lưu cho {labCode}.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-xl border border-border bg-card">
                  {labSessions.map((session) => (
                    <div
                      key={session.sessionId}
                      className="flex flex-col gap-2.5 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 flex-col gap-0.5">
                          <p className="truncate text-sm font-semibold text-foreground">
                            {session.titleVi}
                          </p>
                          <p className="metric-value text-[11px] text-muted-foreground">
                            {session.sessionId} · {session.lessonVersion} ·{" "}
                            {formatVNDate(session.savedAt, { withTime: true })}
                          </p>
                        </div>
                        <Badge variant={session.compatible ? "bio" : "destructive"}>
                          {session.compatible ? "Tương thích" : "Lệch phiên bản"}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {Object.entries(session.params).map(([k, v]) => (
                          <span
                            key={k}
                            className="metric-value rounded-lg bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                          >
                            {formatScientificParam(k, v)}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!session.compatible || session.status !== "ACTIVE"}
                          onClick={() => {
                            onRestoreParams(session.params, session)
                            toast.success("Đã khôi phục tham số từ phiên đã lưu", {
                              description: session.titleVi,
                            })
                            setOpen(false)
                          }}
                        >
                          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Khôi phục</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

const DISCIPLINE_BY_LAB: Record<LabCode, Discipline> = {
  BIO01: "BIOLOGY",
  BIO02: "BIOLOGY",
  PHY01: "PHYSICS",
  PHY02: "PHYSICS",
  CHE01: "CHEMISTRY",
  CHE02: "CHEMISTRY",
}

const SESSION_TABS: ReadonlyArray<{ value: Discipline | "ALL"; label: string }> = [
  { value: "ALL", label: "Tất cả" },
  { value: "BIOLOGY", label: "Sinh học 3D" },
  { value: "PHYSICS", label: "Vật lý" },
  { value: "CHEMISTRY", label: "Hóa học" },
]

function formatScientificParam(key: string, value: number | string): string {
  switch (key) {
    case "voltageV":
    case "voltage":
      return `U = ${value} V`
    case "resistanceOhm":
    case "resistance":
      return `R = ${value} Ω`
    case "lengthM":
    case "length":
      return `L = ${value} m`
    case "gravityMs2":
    case "gravity":
      return `g = ${value} m/s²`
    case "initialAngleDeg":
    case "angleDeg":
    case "thetaDeg":
      return `θ₀ = ${value}°`
    case "substance":
      return String(value)
    case "concentrationM":
      return `C = ${value} M`
    case "temperatureC":
      return `T = ${value} °C`
    case "initialConcentrationM":
    case "c1":
      return `C₁ = ${value} M`
    case "initialVolumeL":
    case "v1":
      return `V₁ = ${value} L`
    case "finalVolumeL":
    case "v2":
      return `V₂ = ${value} L`
    case "selectedOrganelle":
    case "isolatedOrganelle":
    case "selectedStructureId":
    case "structureId":
      return `Bào quan ${value}`
    case "sectionCut":
    case "cutaway":
      return String(value) === "true" || value === 1 ? "Mặt cắt 3D" : "Nguyên khối"
    case "darkStage":
      return String(value) === "true" || value === 1 ? "Nền tối" : "Nền sáng"
    case "labelsVisible":
      return String(value) === "true" || value === 1 ? "Hiện nhãn" : "Ẩn nhãn"
    default:
      return `${key}: ${value}`
  }
}

export function SessionsManagerView() {
  const { isGuest } = useAuth()
  const reduceMotion = useMotionReduced()
  const [disciplineFilter, setDisciplineFilter] = React.useState<Discipline | "ALL">("ALL")

  const sessionsQuery = useQuery({
    queryKey: SESSIONS_QUERY_KEY,
    queryFn: () => getApiClient().simulationRecords.listSessions(),
    enabled: !isGuest,
  })

  const allSessions = React.useMemo(() => sessionsQuery.data ?? [], [sessionsQuery.data])

  const filtered = React.useMemo(() => {
    if (disciplineFilter === "ALL") return allSessions
    return allSessions.filter((item) => DISCIPLINE_BY_LAB[item.labCode] === disciplineFilter)
  }, [allSessions, disciplineFilter])

  const counts = React.useMemo(() => {
    const map: Record<Discipline | "ALL", number> = {
      ALL: allSessions.length,
      BIOLOGY: 0,
      PHYSICS: 0,
      CHEMISTRY: 0,
    }
    for (const s of allSessions) {
      map[DISCIPLINE_BY_LAB[s.labCode]] += 1
    }
    return map
  }, [allSessions])

  const unstartedLabs = React.useMemo(() => {
    const savedCodes = new Set(allSessions.map((s) => s.labCode))
    return (["BIO01", "BIO02", "PHY01", "PHY02", "CHE01", "CHE02"] as const).filter(
      (code) => !savedCodes.has(code),
    )
  }, [allSessions])

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6">
      {/* Open-Air Masthead with Library Breadcrumb */}
      <div className="flex flex-col gap-3 border-b border-border pb-6">
        <Link
          href="/labs"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Thư viện thí nghiệm</span>
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Phiên <span className="italic text-domain-bio">đã lưu</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Khôi phục nhanh cấu hình thí nghiệm và tiếp tục đo đạc.
            </p>
          </div>

          <Link
            href="/data-compare"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
          >
            <span>So sánh số liệu đo</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {isGuest ? (
        <EmptyState
          icon={Lock}
          title="Đăng nhập để lưu phiên thí nghiệm"
          description="Tài khoản học viên cho phép lưu cấu hình tham số và mở lại bất cứ lúc nào."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập ngay</Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Silky Sliding Discipline Filter Pills */}
          <div role="tablist" aria-label="Lọc phiên theo phân môn" className="flex flex-wrap gap-2">
            {SESSION_TABS.map((tab) => {
              const active = disciplineFilter === tab.value
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setDisciplineFilter(tab.value)}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                    active
                      ? "text-[#FAF9F5]"
                      : counts[tab.value] === 0
                        ? "bg-[#EFECE4]/60 text-muted-foreground/75 hover:bg-[#E5E1D6] hover:text-foreground"
                        : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
                  )}
                >
                  {active ? (
                    reduceMotion ? (
                      <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                    ) : (
                      <motion.span
                        layoutId="sessions-discipline-pill"
                        layout="position"
                        transition={BRILLIANT_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg bg-[#14181F]"
                      />
                    )
                  ) : null}
                  <span className="relative z-10">{tab.label}</span>
                  <span
                    className={cn(
                      "metric-value relative z-10 text-[11px]",
                      active ? "text-[#FAF9F5]/75" : "text-muted-foreground",
                    )}
                  >
                    {counts[tab.value]}
                  </span>
                </button>
              )
            })}
          </div>

          {sessionsQuery.isError ? (
            <ErrorRetryBanner
              title="Không thể tải danh sách phiên đã lưu"
              message={
                sessionsQuery.error instanceof Error
                  ? sessionsQuery.error.message
                  : "Lỗi truy vấn phiên thí nghiệm."
              }
              onRetry={() => void sessionsQuery.refetch()}
            />
          ) : sessionsQuery.isLoading ? (
            <div className="grid gap-5 md:grid-cols-2">
              <Skeleton className="h-44 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={Archive}
              title="Chưa có phiên thí nghiệm nào"
              description="Mở bài Lab và nhấn Lưu phiên để giữ lại bộ thông số khảo sát của bạn."
              action={
                <Button asChild variant="tactile">
                  <Link href="/labs">Mở thư viện Lab</Link>
                </Button>
              }
            />
          ) : (
            <LayoutGroup>
              <motion.div
                layout={!reduceMotion}
                className="grid grid-cols-1 gap-5 md:grid-cols-2"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {filtered.map((session, idx) => (
                    <motion.article
                      key={session.sessionId}
                      layout={!reduceMotion}
                      initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.95 }}
                      whileHover={reduceMotion ? undefined : { y: -3 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : {
                              layout: BRILLIANT_SPRING,
                              duration: 0.24,
                              delay: Math.min(idx * 0.04, 0.18),
                              ease: BRILLIANT_EASE,
                            }
                      }
                      className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition-[border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-md sm:flex-row"
                    >
                      {/* Visual Lab Specimen Thumbnail (concentric padding, zero clipping at 390px–1440px) */}
                      <Link
                        href={`${getLabWorkbenchHref(session.labCode)}?session=${session.sessionId}`}
                        className="relative flex w-full shrink-0 flex-col items-center justify-center overflow-hidden bg-[#F5F3EC] p-5 sm:w-40 sm:p-4"
                      >
                        <span className="metric-value absolute left-3 top-3 rounded-md bg-card/85 px-1.5 py-0.5 text-[10px] font-semibold text-foreground/80">
                          {session.labCode}
                        </span>
                        <div className="flex items-center justify-center pt-3 transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105">
                          <LabSculpture
                            labCode={session.labCode}
                            reduceMotion={reduceMotion}
                            className="size-24 max-w-full"
                          />
                        </div>
                      </Link>

                      {/* Clean Telemetry & Resume Action */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-4 sm:p-5">
                        <div className="flex flex-col gap-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-1.5 rounded-full",
                                  session.compatible ? "bg-domain-bio" : "bg-destructive",
                                )}
                              />
                              <span
                                className={
                                  session.compatible ? "text-domain-bio" : "text-destructive"
                                }
                              >
                                {session.compatible ? "Sẵn sàng" : "Lệch bản"}
                              </span>
                            </span>
                            <time className="metric-value inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                              {formatVNDate(session.savedAt, { withTime: false })}
                            </time>
                          </div>

                          <h2 className="line-clamp-2 font-display text-lg font-bold leading-snug text-foreground">
                            {session.titleVi}
                          </h2>

                          <div className="flex flex-wrap gap-1.5">
                            {Object.entries(session.params)
                              .slice(0, 4)
                              .map(([k, v]) => (
                                <span
                                  key={k}
                                  className="metric-value whitespace-nowrap rounded-md bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-foreground"
                                >
                                  {formatScientificParam(k, v)}
                                </span>
                              ))}
                          </div>

                          <p className="metric-value text-[11px] text-muted-foreground">
                            {session.sessionId} · {session.lessonVersion} · {session.engineVersion}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-border pt-2.5">
                          <span className="text-xs text-muted-foreground">
                            {LAB_TITLES_VI[session.labCode]}
                          </span>
                          <Link
                            href={`${getLabWorkbenchHref(session.labCode)}?session=${session.sessionId}`}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text transition-transform group-hover:translate-x-0.5"
                          >
                            <span>Mở lại</span>
                            <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </motion.div>
            </LayoutGroup>
          )}

          {/* Purposeful Open-Air Quick-Launch Strip for Labs Without Saved Sessions */}
          {unstartedLabs.length > 0 ? (
            <section
              aria-label="Khởi chạy nhanh các bài thí nghiệm khác"
              className="flex flex-col gap-3 border-t border-border pt-6"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Khởi chạy nhanh bài thí nghiệm chưa có phiên
                </h2>
                <span className="text-xs text-muted-foreground">
                  Mở phòng lab và nhấn &ldquo;Phiên đã lưu&rdquo; để lưu cấu hình tham số mới.
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {unstartedLabs.map((code) => (
                  <Link
                    key={code}
                    href={getLabWorkbenchHref(code)}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:border-foreground/25 hover:bg-[#F5F3EC]/60"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="metric-value text-[11px] font-semibold text-primary-text">
                        {code}
                      </span>
                      <span className="truncate text-sm font-medium text-foreground">
                        {LAB_TITLES_VI[code]}
                      </span>
                    </div>
                    <ArrowUpRight
                      className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}
