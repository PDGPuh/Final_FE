"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { motion } from "framer-motion"
import { ArrowLeft, Lock, Trophy } from "lucide-react"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PAudienceScopeBadge } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { cn, formatVNDate } from "@/lib/utils"

export function ClassLeaderboardView({ classId }: { classId: string }) {
  const { principal } = useAuth()
  const reduceMotion = useMotionReduced()

  const query = useQuery({
    queryKey: ["gamification", "leaderboard", classId, principal?.userId, principal?.leaderboardOptIn],
    queryFn: () => getApiClient().gamification.getClassLeaderboard(classId),
  })

  if (query.isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <Skeleton className="h-72 rounded-xl" />
      </div>
    )
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto w-full max-w-4xl py-4">
        <ErrorRetryBanner
          title="Không thể mở bảng xếp hạng"
          message="Bảng xếp hạng chỉ dành cho thành viên trong lớp."
          onRetry={() => void query.refetch()}
        />
      </div>
    )
  }

  const snap = query.data

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 py-2">
      {/* Open-Air Masthead */}
      <div className="flex flex-col gap-2 border-b border-border pb-6">
        <Link
          href="/achievements"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Thành tích</span>
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Xếp hạng <span className="italic text-domain-bio">{snap.classNameVi}</span>
          </h1>
          {snap.provisional ? <PAudienceScopeBadge scope="PROVISIONAL" showBorder /> : null}
        </div>

        <p className="text-sm text-muted-foreground">
          {snap.campaignTitleVi} · Cập nhật{" "}
          <span className="metric-value">
            {formatVNDate(snap.updatedAt, { withTime: false })}
          </span>
        </p>
      </div>

      {!snap.currentUserOptedIn ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F5F3EC] px-5 py-3.5 text-xs">
          <span className="inline-flex items-center gap-2 text-foreground">
            <Lock className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
            <span>Tên của bạn đang được ẩn trên bảng xếp hạng.</span>
          </span>
          <Link href="/profile" className="font-semibold text-primary-text hover:underline">
            Bật trong Hồ sơ →
          </Link>
        </div>
      ) : null}

      {snap.entries.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Chưa có dữ liệu xếp hạng"
          description="Khi học viên tham gia và hoàn thành mốc thực hành, bảng sẽ tự cập nhật."
        />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {snap.entries.map((entry, idx) => (
            <motion.div
              key={entry.learnerId}
              initial={reduceMotion ? false : { opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.24, delay: idx * 0.04, ease: BRILLIANT_EASE }
              }
              className={cn(
                "flex items-center justify-between gap-4 py-4",
                entry.isCurrentUser && "-mx-3 rounded-xl bg-[#F5F3EC] px-3",
              )}
            >
              <div className="flex items-center gap-4">
                <span
                  className={cn(
                    "metric-value inline-flex size-8 items-center justify-center rounded-full text-xs font-bold",
                    entry.rank === 1
                      ? "bg-[#14181F] text-[#FAF9F5]"
                      : entry.isCurrentUser
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  #{entry.rank}
                </span>

                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-foreground">
                    {entry.displayName}
                    {entry.isCurrentUser ? " (Bạn)" : ""}
                  </span>
                  <span className="metric-value text-xs text-muted-foreground">
                    {entry.completedMilestones} mốc hợp lệ
                  </span>
                </div>
              </div>

              <span className="metric-value text-base font-bold text-foreground">
                {entry.campaignScore} đ
              </span>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
