"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { ArrowLeft, ArrowRight, Flame, Target } from "lucide-react"
import { toast } from "sonner"
import { getLabWorkbenchHref } from "@/components/layout/command-palette"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import { usePreferencesStore, type OnboardingDailyMinutes } from "@/stores/use-preferences-store"

const TARGET_OPTIONS: ReadonlyArray<{
  value: "1" | "2" | "3"
  minutes: OnboardingDailyMinutes
  label: string
  caption: string
}> = [
  { value: "1", minutes: 5, label: "1 bài / ngày (5 phút)", caption: "Nhẹ nhàng, dễ giữ nhịp" },
  { value: "2", minutes: 10, label: "2 bài / ngày (10 phút)", caption: "Đều đặn theo tiến độ lớp" },
  { value: "3", minutes: 15, label: "3 bài / ngày (15 phút)", caption: "Tăng tốc ôn tập chuyên sâu" },
]

const WEEKDAYS_VI = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"] as const

const LAB_TITLES_VI: Record<LabCode, string> = {
  BIO01: "Tế bào động vật 3D",
  BIO02: "Tế bào thực vật 3D",
  PHY01: "Định luật Ohm",
  PHY02: "Con lắc đơn lý tưởng",
  CHE01: "Đo pH dung dịch 25 °C",
  CHE02: "Pha loãng dung dịch",
}

function getWeekdayVi(dateIso: string): string {
  const parts = dateIso.split("-").map(Number)
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return ""
  const utcDay = new Date(Date.UTC(parts[0]!, parts[1]! - 1, parts[2]!)).getUTCDay()
  return WEEKDAYS_VI[utcDay] ?? ""
}

function minutesToTarget(minutes: OnboardingDailyMinutes): "1" | "2" | "3" {
  if (minutes <= 5) return "1"
  if (minutes <= 10) return "2"
  return "3"
}

export function GoalsStreakView() {
  const queryClient = useQueryClient()
  const { principal, isGuest } = useAuth()
  const reduceMotion = useMotionReduced()
  const personalization = usePreferencesStore((state) => state.personalization)
  const onboardingProfile = usePreferencesStore((state) => state.onboardingProfile)
  const updatePersonalization = usePreferencesStore((state) => state.updatePersonalization)

  const [selectedTarget, setSelectedTarget] = React.useState<"1" | "2" | "3" | null>(null)
  const [savedForTomorrow, setSavedForTomorrow] = React.useState(false)

  const profileQuery = useQuery({
    queryKey: ["gamification", "profile", principal?.userId],
    queryFn: () => getApiClient().gamification.getMyProfile(),
    enabled: !isGuest,
  })

  const dailyTarget: "1" | "2" | "3" = React.useMemo(() => {
    if (selectedTarget) return selectedTarget
    if (profileQuery.data?.dailyGoalActivities) {
      const clamped = Math.min(3, Math.max(1, profileQuery.data.dailyGoalActivities))
      return String(clamped) as "1" | "2" | "3"
    }
    return minutesToTarget(personalization.dailyGoalMinutes)
  }, [personalization.dailyGoalMinutes, profileQuery.data?.dailyGoalActivities, selectedTarget])

  const updateGoalMutation = useMutation({
    mutationFn: (count: number) => getApiClient().gamification.updateDailyGoal(count),
    onSuccess: (_updated, count) => {
      const matchedOpt = TARGET_OPTIONS.find((o) => Number(o.value) === count)
      if (matchedOpt) {
        updatePersonalization({ dailyGoalMinutes: matchedOpt.minutes })
      }
      setSavedForTomorrow(true)
      void queryClient.invalidateQueries({ queryKey: ["gamification", "profile"] })
      toast.success(`Đã đặt mục tiêu ${count} bài/ngày (áp dụng từ 00:00 ngày mai).`)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Không thể lưu mục tiêu học tập.")
    },
  })

  if (isGuest) {
    return (
      <div className="mx-auto w-full max-w-4xl py-10">
        <EmptyState
          icon={Target}
          title="Đăng nhập để theo dõi mục tiêu & chuỗi ngày học"
          description="Thiết lập nhịp tự học hằng ngày và lưu lịch sử chuỗi thực hành gắn với tài khoản của bạn."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const profile = profileQuery.data
  const recommendedLab = onboardingProfile.recommendedLab ?? "BIO01"
  const recommendedHref = getLabWorkbenchHref(recommendedLab)

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-10 py-2">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/achievements"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Thành tích</span>
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Mục tiêu &amp; <span className="italic text-domain-bio">Chuỗi ngày học</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Hoàn thành bài thí nghiệm mỗi ngày để duy trì nhịp tự học.
          </p>
        </div>

        {profile ? (
          <div className="flex items-baseline gap-2">
            <Flame className="size-6 translate-y-0.5 text-domain-phy" strokeWidth={1.85} aria-hidden="true" />
            <span className="metric-value text-3xl font-bold text-foreground">
              {profile.currentStreakDays}
            </span>
            <span className="text-sm text-muted-foreground">
              ngày · Kỷ lục {profile.bestStreakDays}
            </span>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
        {/* Left: Clean Interactive Daily Goal Picker */}
        <section className="flex flex-col gap-4 md:col-span-6">
          <h2 className="text-sm font-semibold text-foreground">Chọn nhịp học mỗi ngày</h2>

          <div className="flex flex-col gap-2.5">
            {TARGET_OPTIONS.map((opt) => {
              const selected = dailyTarget === opt.value
              return (
                <motion.button
                  key={opt.value}
                  type="button"
                  whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                  transition={BRILLIANT_SPRING}
                  onClick={() => {
                    setSelectedTarget(opt.value)
                    setSavedForTomorrow(false)
                  }}
                  className={cn(
                    "flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-[transform,border-color,background-color] [@media(hover:hover)]:hover:-translate-y-0.5",
                    selected
                      ? "border-foreground bg-card shadow-xs"
                      : "border-border bg-card/60 hover:border-foreground/30 hover:bg-card",
                  )}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-semibold text-foreground">{opt.label}</span>
                    <span className="text-xs text-muted-foreground">{opt.caption}</span>
                  </div>
                  {selected ? <AnimatedCheckmark className="size-4 text-domain-bio" /> : null}
                </motion.button>
              )
            })}
          </div>

          <button
            type="button"
            disabled={updateGoalMutation.isPending}
            onClick={() => updateGoalMutation.mutate(Number(dailyTarget))}
            className="cta-tactile mt-1 inline-flex h-11 w-full items-center justify-center px-6 text-sm font-semibold"
          >
            {updateGoalMutation.isPending
              ? "Đang lưu mục tiêu..."
              : savedForTomorrow
                ? "Đã lưu — áp dụng từ ngày mai"
                : "Lưu mục tiêu"}
          </button>
          <p className="text-xs text-muted-foreground">
            Tính theo giờ Việt Nam (GMT+7) và đồng bộ với Hồ sơ cá nhân. Thay đổi có hiệu lực từ
            00:00 ngày mai.
          </p>
        </section>

        {/* Right: Clean 10-Day Domino Streak Grid with Vietnamese Weekdays */}
        <section className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-5 sm:p-6 md:col-span-6">
          <h2 className="text-sm font-semibold text-foreground">10 ngày gần nhất</h2>

          {profileQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <Skeleton key={idx} className="h-24 rounded-lg" />
              ))}
            </div>
          ) : profileQuery.isError ? (
            <ErrorRetryBanner
              title="Không thể tải lịch chuỗi ngày học"
              message={
                profileQuery.error instanceof Error
                  ? profileQuery.error.message
                  : "Lỗi truy vấn dữ liệu chuỗi học tập."
              }
              onRetry={() => void profileQuery.refetch()}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {(profile?.streakCalendar ?? []).map((day, idx) => (
                <motion.div
                  key={day.dateIso}
                  initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={
                    reduceMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: idx * 0.03 }
                  }
                  className="flex flex-col items-center gap-1 rounded-lg bg-card p-3 text-center shadow-xs"
                >
                  <span className="text-[11px] font-semibold text-foreground">
                    {getWeekdayVi(day.dateIso)}
                  </span>
                  <span className="metric-value text-[10px] text-muted-foreground">
                    {day.dateIso.slice(5)}
                  </span>
                  <span
                    className={cn(
                      "my-0.5 size-3.5 rounded-full",
                      day.qualified ? "bg-primary-lip" : "bg-muted",
                    )}
                  />
                  <span className="metric-value text-[10px] font-medium text-foreground">
                    {day.activityCount} bài
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Actionable Continuation Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs font-semibold text-primary-text">
            Giữ vững chuỗi học hôm nay · {recommendedLab}
          </span>
          <p className="text-sm font-semibold text-foreground">
            Tiếp tục phòng thí nghiệm gợi ý: {LAB_TITLES_VI[recommendedLab]}
          </p>
        </div>
        <Link
          href={recommendedHref}
          className="cta-tactile inline-flex h-10 items-center justify-center gap-2 px-5 text-sm font-semibold"
        >
          <span>Tiếp tục bài Lab gợi ý</span>
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Link>
      </section>
    </div>
  )
}
