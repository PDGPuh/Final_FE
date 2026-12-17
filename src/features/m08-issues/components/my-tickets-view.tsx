"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import { ArrowUpRight, ChevronDown, Flag } from "lucide-react"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { getApiClient } from "@/lib/api/client"
import type { IssueObjectType, IssueTicketRecord } from "@/lib/api/contracts"
import { cn, formatVNDate } from "@/lib/utils"

type TicketFilter = "ALL" | "OPEN" | "RESOLVED"

const OBJECT_TYPE_VI: Record<IssueObjectType, string> = {
  LESSON: "Bài thí nghiệm",
  AI_PREDICTION: "Trợ lý AI",
  GAMIFICATION: "Thành tích",
  BLOG_POST: "Blog",
  BLOG_COMMENT: "Bình luận",
}

const STATUS_META: Record<
  IssueTicketRecord["status"],
  { label: string; dotClassName: string; textClassName: string }
> = {
  OPEN: {
    label: "Mới gửi",
    dotClassName: "bg-domain-phy",
    textClassName: "text-domain-phy-text",
  },
  TRIAGED: {
    label: "Đã phân loại",
    dotClassName: "bg-domain-che",
    textClassName: "text-domain-che-text",
  },
  NEEDS_INFO: {
    label: "Cần bổ sung",
    dotClassName: "bg-domain-ai",
    textClassName: "text-domain-ai",
  },
  IN_PROGRESS: {
    label: "Đang xử lý",
    dotClassName: "bg-domain-che",
    textClassName: "text-domain-che-text",
  },
  RESOLVED: {
    label: "Đã giải quyết",
    dotClassName: "bg-domain-bio",
    textClassName: "text-domain-bio",
  },
  CLOSED: {
    label: "Đã đóng",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
}

const FILTER_TABS: ReadonlyArray<{ value: TicketFilter; label: string }> = [
  { value: "ALL", label: "Tất cả" },
  { value: "OPEN", label: "Đang xử lý" },
  { value: "RESOLVED", label: "Đã xong" },
]

/**
 * Calm, low-text expandable editorial timeline for personal issue reports (UC20).
 */
export function MyTicketsView() {
  const reduceMotion = useMotionReduced()
  const [filter, setFilter] = React.useState<TicketFilter>("ALL")
  const [expandedId, setExpandedId] = React.useState<string | null>(null)

  const ticketsQuery = useQuery({
    queryKey: ["issues", "mine"],
    queryFn: () => getApiClient().administration.listIssues("MINE"),
  })

  const tickets = React.useMemo(() => ticketsQuery.data ?? [], [ticketsQuery.data])

  const openTickets = React.useMemo(
    () => tickets.filter((t) => t.status !== "RESOLVED" && t.status !== "CLOSED"),
    [tickets],
  )
  const resolvedTickets = React.useMemo(
    () => tickets.filter((t) => t.status === "RESOLVED" || t.status === "CLOSED"),
    [tickets],
  )

  const visibleTickets = React.useMemo(() => {
    if (filter === "OPEN") return openTickets
    if (filter === "RESOLVED") return resolvedTickets
    return tickets
  }, [filter, openTickets, resolvedTickets, tickets])

  const counts: Record<TicketFilter, number> = {
    ALL: tickets.length,
    OPEN: openTickets.length,
    RESOLVED: resolvedTickets.length,
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6">
      {/* Open-Air Masthead */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Báo cáo <span className="italic text-domain-bio">sự cố</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi nhanh tiến độ xử lý các phiếu góp ý bạn đã gửi.
          </p>
        </div>

        <IssueReportTrigger
          objectType="LESSON"
          objectId="SYSTEM-GENERAL"
          objectLabel="Hệ thống VirtualLab"
          version="v1.0"
          variant="outline"
        />
      </div>

      {/* Sliding Status Filter Pills */}
      <div role="tablist" aria-label="Lọc trạng thái báo cáo" className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.value)}
              className={cn(
                "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                active
                  ? "text-[#FAF9F5]"
                  : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
              )}
            >
              {active ? (
                reduceMotion ? (
                  <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                ) : (
                  <motion.span
                    layoutId="my-tickets-status-pill"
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

      {ticketsQuery.isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : ticketsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách báo cáo"
          message={
            ticketsQuery.error instanceof Error
              ? ticketsQuery.error.message
              : "Đã xảy ra lỗi khi đồng bộ dữ liệu."
          }
          onRetry={() => void ticketsQuery.refetch()}
        />
      ) : visibleTickets.length === 0 ? (
        <EmptyState
          icon={Flag}
          title={filter === "ALL" ? "Chưa có phiếu báo cáo nào" : "Không có phiếu ở mục này"}
          description="Bạn có thể gửi báo lỗi ngay trong phòng thí nghiệm hoặc nhấn nút Báo lỗi ở góc trên."
        />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {visibleTickets.map((ticket, idx) => {
            const statusMeta = STATUS_META[ticket.status]
            const isExpanded =
              expandedId === ticket.ticketId || (expandedId === null && idx === 0)

            return (
              <article key={ticket.ticketId} className="flex flex-col">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedId((prev) =>
                      prev === ticket.ticketId || (prev === null && idx === 0)
                        ? "__none__"
                        : ticket.ticketId,
                    )
                  }
                  className="flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:bg-card/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className={cn("size-2.5 shrink-0 rounded-full", statusMeta.dotClassName)}
                    />
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <h2 className="truncate text-sm font-semibold text-foreground sm:text-base">
                        {ticket.categoryVi}
                      </h2>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                        <span>{OBJECT_TYPE_VI[ticket.objectType]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="metric-value">{ticket.objectId}</span>
                        <span aria-hidden="true">·</span>
                        <time className="metric-value">
                          {formatVNDate(ticket.createdAt, { withTime: false })}
                        </time>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className={cn("text-xs font-semibold", statusMeta.textClassName)}>
                      {statusMeta.label}
                    </span>
                    <ChevronDown
                      className={cn(
                        "size-4 text-muted-foreground transition-transform duration-200",
                        isExpanded && "rotate-180",
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded ? (
                    <motion.div
                      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                      transition={
                        reduceMotion ? { duration: 0 } : { duration: 0.24, ease: BRILLIANT_EASE }
                      }
                      className="overflow-hidden"
                    >
                      <div className="mb-4 flex flex-col gap-3 rounded-xl bg-[#F5F3EC] p-4 sm:ml-6 sm:p-5">
                        <p className="text-sm leading-relaxed text-foreground">
                          {ticket.descriptionVi}
                        </p>

                        {ticket.publicResolutionVi ? (
                          <div className="flex items-start gap-2.5 rounded-lg bg-card p-3.5 shadow-xs">
                            <AnimatedCheckmark className="mt-0.5 size-4 shrink-0 text-domain-bio" />
                            <div className="flex flex-col gap-0.5">
                              <span className="text-xs font-semibold text-foreground">
                                Phản hồi xử lý
                                {ticket.assigneeName ? ` · ${ticket.assigneeName}` : ""}
                              </span>
                              <p className="text-sm leading-relaxed text-muted-foreground">
                                {ticket.publicResolutionVi}
                              </p>
                            </div>
                          </div>
                        ) : null}

                        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 pt-1 text-xs">
                          <span className="metric-value shrink-0 whitespace-nowrap text-muted-foreground">
                            Mã phiếu: {ticket.ticketId}
                          </span>
                          {ticket.linkedActionRoute ? (
                            <Link
                              href={ticket.linkedActionRoute}
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-primary-text hover:underline"
                            >
                              <span>Mở nội dung liên quan</span>
                              <ArrowUpRight className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
