"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Flame,
  Lock,
  RefreshCw,
  RotateCcw,
  Trophy,
} from "lucide-react"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  GENTLE_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { NumberTicker } from "@/components/ui/number-ticker"
import { PAudienceScopeBadge } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { XpLedgerEntry } from "@/lib/api/contracts"
import { cn, formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import { ScientificMedallionArtwork } from "./scientific-medallions"

const MILESTONE_LABEL_VI: Record<XpLedgerEntry["milestoneType"], string> = {
  COMPLETION: "Hoàn thành",
  MASTERY: "Thành thạo",
}

const ENTRY_META: Record<
  XpLedgerEntry["entryType"],
  { label: string; sign: "+" | "-"; amountClass: string; iconClass: string }
> = {
  CREDIT: {
    label: "Cộng điểm",
    sign: "+",
    amountClass: "text-domain-bio",
    iconClass: "text-domain-bio",
  },
  REVERSAL: {
    label: "Thu hồi",
    sign: "-",
    amountClass: "text-destructive",
    iconClass: "text-destructive",
  },
  RESTORE: {
    label: "Khôi phục",
    sign: "+",
    amountClass: "text-domain-che-text",
    iconClass: "text-domain-che-text",
  },
}

const INITIAL_LEDGER_COUNT = 4

function formatShortTitle(objectiveTitleVi: string): string {
  const parts = objectiveTitleVi.split("·")
  return (parts.length > 1 ? parts.slice(1).join("·") : objectiveTitleVi).trim()
}

export function AchievementsHubView() {
  const { principal, isGuest } = useAuth()
  const xpWorkerPending = useDevRoleStore((s) => s.faults.xpWorkerPending)
  const reduceMotion = useMotionReduced()
  const [showAllLedger, setShowAllLedger] = React.useState(false)
  const [showAuditDetail, setShowAuditDetail] = React.useState(false)

  const profileQuery = useQuery({
    queryKey: ["gamification", "profile", principal?.userId, xpWorkerPending],
    queryFn: () => getApiClient().gamification.getMyProfile(),
    enabled: !isGuest,
  })

  const challengesQuery = useQuery({
    queryKey: ["gamification", "challenges", principal?.userId],
    queryFn: () => getApiClient().gamification.listChallenges(),
    enabled: !isGuest,
  })

  const firstClassId = principal?.enrolledClassIds[0] ?? "cls-vl10-a1"
  const leaderboardQuery = useQuery({
    queryKey: ["gamification", "leaderboard", firstClassId, principal?.leaderboardOptIn],
    queryFn: () => getApiClient().gamification.getClassLeaderboard(firstClassId),
    enabled: !isGuest && Boolean(principal?.enrolledClassIds.length),
  })

  if (isGuest) {
    return (
      <div className="mx-auto max-w-4xl py-10">
        <EmptyState
          icon={Trophy}
          title="Đăng nhập để xem thành tích"
          description="XP, huy hiệu khoa học và chuỗi ngày học được lưu gắn với tài khoản học viên."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập ngay</Link>
            </Button>
          }
        />
      </div>
    )
  }

  if (profileQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 py-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Skeleton className="h-12 w-full max-w-64" />
          <Skeleton className="h-12 w-36" />
        </div>
        <Skeleton className="h-3 w-full rounded-full" />
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <Skeleton className="h-72 lg:col-span-8" />
          <Skeleton className="h-72 lg:col-span-4" />
        </div>
      </div>
    )
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <div className="mx-auto w-full max-w-4xl py-6">
        <ErrorRetryBanner
          message="Không thể tải hồ sơ thành tích."
          onRetry={() => void profileQuery.refetch()}
        />
      </div>
    )
  }

  const profile = profileQuery.data
  const maxXp = profile.levels[profile.levels.length - 1]?.minXp ?? 180
  const progressPct = Math.min(100, Math.round((profile.netXp / maxXp) * 100))
  const unlockedCount = profile.badges.filter((b) => b.unlocked).length
  const activeChallenge = challengesQuery.data?.[0]
  const leaderboard = leaderboardQuery.data

  const nextLevel = profile.levels.find((lvl) => lvl.minXp > profile.netXp)
  const xpRemaining = nextLevel ? Math.max(0, nextLevel.minXp - profile.netXp) : 0

  // Running balance from oldest -> newest, displayed newest first
  const ledgerNewestFirst = profile.ledger
    .reduce<Array<{ entry: XpLedgerEntry; balanceAfter: number }>>((acc, entry) => {
      const prev = acc.length > 0 ? (acc[acc.length - 1]?.balanceAfter ?? 0) : 0
      return [...acc, { entry, balanceAfter: prev + entry.deltaXp }]
    }, [])
    .reverse()

  const visibleLedger = showAllLedger
    ? ledgerNewestFirst
    : ledgerNewestFirst.slice(0, INITIAL_LEDGER_COUNT)
  const hasMoreLedger = ledgerNewestFirst.length > INITIAL_LEDGER_COUNT

  const challengeCompleted =
    activeChallenge?.objectives.filter((o) => o.status === "COMPLETED").length ?? 0
  const challengeTotal = Math.max(1, activeChallenge?.objectives.length ?? 1)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 py-2">
      {/* ====================================================================
          ZONE 1 — CALM OPEN-AIR LEVEL HERO (ZERO PROSE WALL)
         ==================================================================== */}
      <section className="flex flex-col gap-6 border-b border-border pb-9">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
              Thành tích <span className="italic text-domain-bio">của bạn</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Cấp {profile.currentLevel.level} · {profile.currentLevel.nameVi}
              {nextLevel ? (
                <>
                  {" — còn "}
                  <span className="metric-value font-semibold text-foreground">
                    {xpRemaining} XP
                  </span>
                  {" lên Cấp "}
                  {nextLevel.level}
                </>
              ) : (
                " — Đã đạt cấp cao nhất"
              )}
            </p>
          </div>

          <div className="flex flex-col items-start gap-1 sm:items-end">
            <div className="flex items-baseline gap-1.5">
              <NumberTicker
                value={profile.netXp}
                className="text-3xl font-bold text-foreground sm:text-4xl"
              />
              <span className="metric-value text-base font-medium text-muted-foreground">
                / {maxXp} XP
              </span>
            </div>
            {profile.syncStatus === "PENDING_RECONCILE" ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-domain-phy-text">
                <RefreshCw
                  className="size-3.5 animate-spin motion-reduce:animate-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Đang cập nhật...</span>
              </span>
            ) : null}
          </div>
        </div>

        {/* Vernier Level Bar */}
        <div className="flex flex-col gap-2.5">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full w-full origin-left rounded-full bg-primary"
              initial={reduceMotion ? { scaleX: progressPct / 100 } : { scaleX: 0 }}
              animate={{ scaleX: progressPct / 100 }}
              transition={reduceMotion ? { duration: 0 } : { ...GENTLE_SPRING, delay: 0.1 }}
            />
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4">
            {profile.levels.map((lvl) => {
              const reached = profile.netXp >= lvl.minXp
              return (
                <div key={lvl.level} className="flex items-baseline gap-1.5">
                  <span
                    className={
                      reached ? "font-semibold text-foreground" : "text-muted-foreground"
                    }
                  >
                    {lvl.nameVi}
                  </span>
                  <span className="metric-value text-[11px] text-muted-foreground">
                    {lvl.minXp}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ====================================================================
          ZONE 2 — VISUAL-FIRST 2-COLUMN SPLIT (HIGH BREATHING ROOM)
         ==================================================================== */}
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
        {/* LEFT 8 COLUMNS: Sculpted Medallions + Compact Collapsible XP History */}
        <div className="flex flex-col gap-12 lg:col-span-8">
          {/* 4 Floating Sculpted Medallions (Hero Visual Centerpiece) */}
          <section className="flex flex-col gap-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Huy hiệu khoa học
              </h2>
              <span className="metric-value text-xs font-medium text-muted-foreground">
                {unlockedCount} / {profile.badges.length} đã mở
              </span>
            </div>

            <div className="grid grid-cols-2 gap-6 py-2 sm:grid-cols-4">
              {profile.badges.map((badge, idx) => (
                <motion.div
                  key={badge.badgeId}
                  title={badge.descriptionVi}
                  initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { ...BOUNCY_SPRING, delay: 0.06 + idx * 0.07 }
                  }
                  className={cn(
                    "flex cursor-default flex-col items-center gap-3 text-center transition-transform duration-200",
                    !reduceMotion &&
                      (badge.unlocked
                        ? "[@media(hover:hover)]:hover:-translate-y-1.5 [@media(hover:hover)]:hover:scale-[1.04]"
                        : "[@media(hover:hover)]:hover:-translate-y-0.5"),
                  )}
                >
                  <ScientificMedallionArtwork
                    badgeId={badge.badgeId}
                    unlocked={badge.unlocked}
                    className="size-24 sm:size-28"
                  />
                  <div className="flex flex-col items-center gap-0.5">
                    <p
                      className={
                        badge.unlocked
                          ? "text-sm font-semibold leading-snug text-foreground"
                          : "text-sm font-medium leading-snug text-muted-foreground"
                      }
                    >
                      {badge.titleVi}
                    </p>
                    {badge.unlocked ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-domain-bio">
                        <AnimatedCheckmark className="size-3.5 text-domain-bio" />
                        <span>Đã mở</span>
                      </span>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">
                        {badge.criteriaVi}
                      </span>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          {/* Scannable Compact XP History (4 Recent by Default, Expandable) */}
          <section className="flex flex-col gap-4 border-t border-border pt-8">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2.5">
                <h2 className="text-base font-semibold tracking-tight text-foreground">
                  Lịch sử XP
                </h2>
                <span className="metric-value text-xs text-muted-foreground">
                  {ledgerNewestFirst.length} mục
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowAuditDetail((prev) => !prev)}
                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {showAuditDetail ? "Ẩn mã đối soát" : "Xem mã đối soát"}
              </button>
            </div>

            {ledgerNewestFirst.length === 0 ? (
              <EmptyState
                icon={Trophy}
                title="Chưa có điểm XP nào"
                description="Hoàn thành bài thí nghiệm đầu tiên để bắt đầu tích lũy XP."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/labs">Mở thư viện Lab</Link>
                  </Button>
                }
              />
            ) : (
              <div className="flex flex-col divide-y divide-border border-y border-border">
                <AnimatePresence initial={false}>
                  {visibleLedger.map(({ entry, balanceAfter }, idx) => {
                    const meta = ENTRY_META[entry.entryType]
                    const Icon =
                      entry.entryType === "REVERSAL"
                        ? ArrowDownLeft
                        : entry.entryType === "RESTORE"
                          ? RotateCcw
                          : ArrowUpRight
                    const absDelta = Math.abs(Math.trunc(entry.deltaXp))
                    const signedText = `${entry.entryType === "REVERSAL" || entry.deltaXp < 0 ? "-" : meta.sign}${absDelta} XP`
                    const shortDate = formatVNDate(entry.ledgerRecordedAt, { withTime: false })

                    return (
                      <motion.div
                        key={entry.entryId}
                        layout={!reduceMotion}
                        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : {
                                duration: 0.22,
                                delay: Math.min(idx * 0.035, 0.18),
                                ease: BRILLIANT_EASE,
                              }
                        }
                        title={`${entry.reasonVi} (${entry.evidenceLabelVi})`}
                        className="flex items-center justify-between gap-4 py-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#F3F0E8]"
                          >
                            <Icon
                              className={cn("size-3.5", meta.iconClass)}
                              strokeWidth={2}
                            />
                          </span>

                          <div className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-medium text-foreground">
                              {formatShortTitle(entry.objectiveTitleVi)}
                            </span>
                            <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                              <span>{MILESTONE_LABEL_VI[entry.milestoneType]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{meta.label}</span>
                              <span aria-hidden="true">·</span>
                              <time className="metric-value">{shortDate}</time>
                              {showAuditDetail ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="metric-value text-[11px]">
                                    {entry.evidenceLabelVi}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end text-right">
                          <span className={cn("metric-value text-sm font-semibold", meta.amountClass)}>
                            {signedText}
                          </span>
                          <span className="metric-value text-[11px] text-muted-foreground">
                            {balanceAfter} XP
                          </span>
                        </div>
                      </motion.div>
                    )
                  })}
                </AnimatePresence>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 pt-1">
              {hasMoreLedger ? (
                <button
                  type="button"
                  onClick={() => setShowAllLedger((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground transition-colors hover:text-primary-text"
                >
                  <span>
                    {showAllLedger
                      ? "Thu gọn"
                      : `Xem thêm ${ledgerNewestFirst.length - INITIAL_LEDGER_COUNT} mục`}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-3.5 transition-transform duration-200",
                      showAllLedger && "rotate-180",
                    )}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <span />
              )}

              <IssueReportTrigger
                objectType="GAMIFICATION"
                objectId={profile.projectionVersion}
                objectLabel="Thành tích & điểm XP"
                version={profile.projectionVersion}
                variant="link"
              />
            </div>
          </section>
        </div>

        {/* RIGHT 4 COLUMNS — Calm Minimalist Vertical Rail */}
        <aside className="flex flex-col gap-8 border-t border-border pt-8 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          {/* Visual Study Streak */}
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Chuỗi học tập</h2>
              <Link
                href="/achievements/goals"
                className="text-xs font-medium text-primary-text hover:underline"
              >
                Mục tiêu →
              </Link>
            </div>

            <div className="flex items-baseline gap-2.5">
              <motion.span
                aria-hidden="true"
                className="inline-flex translate-y-0.5"
                animate={
                  reduceMotion || profile.currentStreakDays <= 0
                    ? undefined
                    : { scale: [1, 1.14, 1], rotate: [-2, 3, -2] }
                }
                transition={
                  reduceMotion
                    ? undefined
                    : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                }
              >
                <Flame
                  className="size-6 text-domain-phy"
                  strokeWidth={1.85}
                  aria-hidden="true"
                />
              </motion.span>
              <span className="metric-value text-3xl font-bold text-foreground">
                {profile.currentStreakDays}
              </span>
              <span className="text-sm font-medium text-muted-foreground">
                ngày · Kỷ lục {profile.bestStreakDays}
              </span>
            </div>

            <div
              className="grid grid-cols-10 gap-1.5"
              role="list"
              aria-label="Chuỗi 10 ngày gần nhất"
            >
              {profile.streakCalendar.map((day, idx) => (
                <motion.div
                  key={day.dateIso}
                  role="listitem"
                  initial={reduceMotion ? false : { opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileHover={reduceMotion ? undefined : { y: -2, scale: 1.08 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { ...BOUNCY_SPRING, delay: 0.08 + idx * 0.035 }
                  }
                  title={`${day.dateIso}: ${day.qualified ? `${day.activityCount} hoạt động` : "Nghỉ"}`}
                  className={
                    day.qualified
                      ? "h-7 rounded-md bg-primary-lip"
                      : "h-7 rounded-md bg-muted"
                  }
                />
              ))}
            </div>
          </section>

          {/* Active Class Challenge */}
          <section className="flex flex-col gap-3 border-t border-border pt-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Thử thách tuần</h2>
              <Link
                href="/challenges"
                className="text-xs font-medium text-primary-text hover:underline"
              >
                Tất cả →
              </Link>
            </div>

            {activeChallenge ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-sm font-medium text-foreground">
                  {activeChallenge.titleVi}
                </p>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className="h-full w-full origin-left rounded-full bg-primary-lip"
                    initial={reduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: challengeCompleted / challengeTotal }}
                    transition={reduceMotion ? { duration: 0 } : { ...GENTLE_SPRING, delay: 0.2 }}
                  />
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="metric-value text-muted-foreground">
                    {challengeCompleted} / {challengeTotal} mục tiêu
                  </span>
                  <Link
                    href={`/challenges/${activeChallenge.challengeId}`}
                    className="inline-flex items-center gap-1 font-medium text-primary-text hover:underline"
                  >
                    <span>Chi tiết</span>
                    <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Chưa có thử thách đang mở.</p>
            )}
          </section>

          {/* Compact Class Leaderboard */}
          <section className="flex flex-col gap-3 border-t border-border pt-7">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">Xếp hạng lớp</h2>
              {leaderboard?.provisional ? <PAudienceScopeBadge scope="PROVISIONAL" /> : null}
            </div>

            {leaderboard ? (
              <div className="flex flex-col gap-2.5">
                {!leaderboard.currentUserOptedIn ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-[#F5F3EC] px-3 py-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Đang ẩn tên bạn</span>
                    </span>
                    <Link
                      href="/profile"
                      className="font-semibold text-primary-text hover:underline"
                    >
                      Bật ngay
                    </Link>
                  </div>
                ) : null}

                <div className="flex flex-col divide-y divide-border border-y border-border">
                  {leaderboard.entries.slice(0, 5).map((entry) => (
                    <div
                      key={entry.learnerId}
                      className={cn(
                        "flex items-center justify-between gap-2 py-2 text-xs",
                        entry.isCurrentUser && "font-semibold text-foreground",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "metric-value w-5 font-semibold",
                            entry.isCurrentUser ? "text-domain-bio" : "text-muted-foreground",
                          )}
                        >
                          #{entry.rank}
                        </span>
                        <span className="text-foreground">
                          {entry.displayName}
                          {entry.isCurrentUser ? " (Bạn)" : ""}
                        </span>
                      </div>
                      <span className="metric-value font-semibold text-foreground">
                        {entry.campaignScore} đ
                      </span>
                    </div>
                  ))}
                </div>

                <Link
                  href={`/classes/${leaderboard.classId}/leaderboard`}
                  className="text-xs font-medium text-primary-text hover:underline"
                >
                  Xem bảng đầy đủ →
                </Link>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tham gia lớp để xem xếp hạng theo đợt.
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
