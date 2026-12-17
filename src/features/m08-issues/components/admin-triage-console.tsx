"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRight,
  CheckCircle2,
  Inbox,
  MessageSquareText,
  Search,
  Send,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { getApiClient } from "@/lib/api/client"
import type { IssueObjectType, IssueTicketRecord } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

const OBJECT_TYPE_META: Record<
  IssueObjectType,
  {
    labelVi: string
    badgeVariant: "bio" | "ai" | "gam" | "che" | "phy"
    defaultRoute: string
    deepLinkLabelVi: string
  }
> = {
  LESSON: {
    labelVi: "Học liệu / 3D / Mô phỏng",
    badgeVariant: "bio",
    defaultRoute: "/studio/reviews",
    deepLinkLabelVi: "Mở hàng đợi thẩm định học liệu",
  },
  AI_PREDICTION: {
    labelVi: "Gợi ý AI PhoBERT",
    badgeVariant: "ai",
    defaultRoute: "/ai-ops/datasets",
    deepLinkLabelVi: "Mở bộ dữ liệu AI Ops",
  },
  GAMIFICATION: {
    labelVi: "Sổ XP / Gamification",
    badgeVariant: "gam",
    defaultRoute: "/admin/gamification/reconcile",
    deepLinkLabelVi: "Mở đối soát sổ XP",
  },
  BLOG_POST: {
    labelVi: "Bài viết Blog khoa học",
    badgeVariant: "che",
    defaultRoute: "/admin/blog-moderation",
    deepLinkLabelVi: "Mở kiểm duyệt Blog",
  },
  BLOG_COMMENT: {
    labelVi: "Bình luận Blog",
    badgeVariant: "phy",
    defaultRoute: "/studio/blog-comments",
    deepLinkLabelVi: "Mở kiểm duyệt bình luận",
  },
}

const ISSUE_STATUS_META: Record<
  IssueTicketRecord["status"],
  { labelVi: string; dotClass: string; textClass: string }
> = {
  OPEN: {
    labelVi: "Mới tiếp nhận",
    dotClass: "bg-destructive",
    textClass: "text-destructive",
  },
  TRIAGED: {
    labelVi: "Đã phân loại",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
  },
  NEEDS_INFO: {
    labelVi: "Cần bổ sung thông tin",
    dotClass: "bg-domain-ai",
    textClass: "text-domain-ai",
  },
  IN_PROGRESS: {
    labelVi: "Đang xử lý",
    dotClass: "bg-domain-che",
    textClass: "text-domain-che-text",
  },
  RESOLVED: {
    labelVi: "Đã giải quyết",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  CLOSED: {
    labelVi: "Đã đóng phiếu",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
}

const SEVERITY_META: Record<
  IssueTicketRecord["severity"],
  { labelVi: string; textClass: string }
> = {
  HIGH: { labelVi: "Cao", textClass: "text-destructive" },
  MEDIUM: { labelVi: "Trung bình", textClass: "text-domain-phy-text" },
  LOW: { labelVi: "Thấp", textClass: "text-muted-foreground" },
}

const QUICK_RESOLUTION_TEMPLATES = [
  "Đã chuyển mẫu câu sang bộ dữ liệu nhãn lỗi khái niệm để đánh giá lại độ phủ.",
  "Đã đối soát sổ XP theo quy tắc bất biến — số dư Net XP khớp đầy đủ chứng cứ.",
  "Đã chuyển hồ sơ học liệu sang hàng đợi thẩm định để rà soát và cập nhật bản mới.",
] as const

function formatDateVi(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(parsed))
}

export function AdminTriageConsole() {
  const queryClient = useQueryClient()

  const [objectTypeFilter, setObjectTypeFilter] = React.useState<string>("ALL")
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(null)
  const [draftByTicketId, setDraftByTicketId] = React.useState<
    Record<string, { status: IssueTicketRecord["status"]; publicResolutionVi: string }>
  >({})

  const issuesQuery = useQuery({
    queryKey: ["admin", "issues", "ALL"],
    queryFn: () => getApiClient().administration.listIssues("ALL"),
  })

  const resolveMutation = useMutation({
    mutationFn: (input: {
      ticketId: string
      status: IssueTicketRecord["status"]
      publicResolutionVi: string
    }) => getApiClient().administration.resolveIssue(input),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "issues"] })
      queryClient.invalidateQueries({ queryKey: ["issues", "mine"] })
      toast.success(`Đã cập nhật phiếu ${updated.ticketId}`, {
        description: `Trạng thái mới: ${ISSUE_STATUS_META[updated.status].labelVi}. Phản hồi công khai đã gửi đến người báo cáo.`,
      })
    },
    onError: (err) => {
      toast.error("Không thể cập nhật phiếu báo lỗi", {
        description: err instanceof Error ? err.message : "Vui lòng thử lại.",
      })
    },
  })

  const tickets = React.useMemo(() => issuesQuery.data ?? [], [issuesQuery.data])

  const filteredTickets = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return tickets.filter((t) => {
      if (objectTypeFilter !== "ALL" && t.objectType !== objectTypeFilter) return false
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false
      if (!q) return true
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.categoryVi.toLowerCase().includes(q) ||
        t.descriptionVi.toLowerCase().includes(q) ||
        t.reporterName.toLowerCase().includes(q) ||
        t.objectId.toLowerCase().includes(q)
      )
    })
  }, [tickets, objectTypeFilter, statusFilter, searchQuery])

  const activeTicket = React.useMemo(() => {
    if (filteredTickets.length === 0) return null
    if (selectedTicketId) {
      const found = filteredTickets.find((t) => t.ticketId === selectedTicketId)
      if (found) return found
    }
    return filteredTickets[0] ?? null
  }, [filteredTickets, selectedTicketId])

  const activeDraft = activeTicket ? draftByTicketId[activeTicket.ticketId] : undefined
  const nextStatus: IssueTicketRecord["status"] =
    activeDraft?.status ??
    (activeTicket ? (activeTicket.status === "OPEN" ? "TRIAGED" : activeTicket.status) : "RESOLVED")
  const publicResolutionVi =
    activeDraft?.publicResolutionVi ?? activeTicket?.publicResolutionVi ?? ""

  const updateActiveDraft = (
    patch: Partial<{ status: IssueTicketRecord["status"]; publicResolutionVi: string }>,
  ) => {
    if (!activeTicket) return
    setDraftByTicketId((prev) => {
      const existing = prev[activeTicket.ticketId] ?? {
        status: activeTicket.status === "OPEN" ? "TRIAGED" : activeTicket.status,
        publicResolutionVi: activeTicket.publicResolutionVi ?? "",
      }
      return {
        ...prev,
        [activeTicket.ticketId]: { ...existing, ...patch },
      }
    })
  }

  const openOrTriagedCount = tickets.filter(
    (t) => t.status === "OPEN" || t.status === "TRIAGED",
  ).length
  const inProgressCount = tickets.filter(
    (t) => t.status === "IN_PROGRESS" || t.status === "NEEDS_INFO",
  ).length
  const resolvedCount = tickets.filter(
    (t) => t.status === "RESOLVED" || t.status === "CLOSED",
  ).length

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Open-Air Header */}
      <header className="flex flex-col gap-3 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Hàng đợi <span className="italic text-domain-bio">báo lỗi</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Phân loại sự cố theo phân hệ và gửi phản hồi xử lý trực tiếp tới người báo cáo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/studio/reviews">Thẩm định</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/gamification/reconcile">Đối soát XP</Link>
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/ai-ops/datasets">Dữ liệu AI</Link>
          </Button>
        </div>
      </header>

      {/* Open-Air 4-KPI Strip */}
      <section aria-label="Thống kê phiếu báo lỗi" className="grid grid-cols-2 gap-6 border-b border-border pb-6 lg:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Tổng phiếu</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {tickets.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Mới / Phân loại</span>
          <span className="metric-value text-2xl font-bold text-domain-phy-text sm:text-3xl">
            {openOrTriagedCount}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đang xử lý</span>
          <span className="metric-value text-2xl font-bold text-domain-che-text sm:text-3xl">
            {inProgressCount}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đã giải quyết</span>
          <span className="metric-value text-2xl font-bold text-domain-bio sm:text-3xl">
            {resolvedCount}
          </span>
        </div>
      </section>

      {/* Open-Air Filters */}
      <section className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm mã phiếu, tiêu đề hoặc người gửi..."
            aria-label="Tìm phiếu báo lỗi"
            className="bg-card pl-9"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select value={objectTypeFilter} onValueChange={setObjectTypeFilter}>
            <SelectTrigger className="w-full sm:w-52" aria-label="Lọc theo loại đối tượng">
              <SelectValue placeholder="Tất cả loại đối tượng" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả loại đối tượng</SelectItem>
              {(Object.keys(OBJECT_TYPE_META) as IssueObjectType[]).map((key) => (
                <SelectItem key={key} value={key}>
                  {OBJECT_TYPE_META[key].labelVi}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Lọc theo trạng thái xử lý">
              <SelectValue placeholder="Tất cả trạng thái" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi trạng thái</SelectItem>
              {(Object.keys(ISSUE_STATUS_META) as IssueTicketRecord["status"][]).map((st) => (
                <SelectItem key={st} value={st}>
                  {ISSUE_STATUS_META[st].labelVi}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </section>

      {/* Main Split Triage Workspace */}
      {issuesQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải hàng đợi phiếu báo lỗi"
          message={
            issuesQuery.error instanceof Error
              ? issuesQuery.error.message
              : "Lỗi truy vấn danh sách sự cố."
          }
          onRetry={() => issuesQuery.refetch()}
        />
      ) : issuesQuery.isLoading ? (
        <div className="grid gap-5 lg:grid-cols-5">
          <Skeleton className="h-80 w-full lg:col-span-3" />
          <Skeleton className="h-80 w-full lg:col-span-2" />
        </div>
      ) : filteredTickets.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Không có phiếu báo lỗi khớp bộ lọc"
          description="Thử đặt lại bộ lọc loại đối tượng hoặc trạng thái để xem toàn bộ hàng đợi."
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setObjectTypeFilter("ALL")
                setStatusFilter("ALL")
                setSearchQuery("")
              }}
            >
              Đặt lại bộ lọc
            </Button>
          }
        />
      ) : (
        <section className="grid gap-6 lg:grid-cols-5">
          {/* Ticket Queue List */}
          <div className="h-fit overflow-hidden rounded-xl border border-border bg-card lg:col-span-3">
            <div className="divide-y divide-border">
              {filteredTickets.map((ticket) => {
                const objMeta = OBJECT_TYPE_META[ticket.objectType]
                const stMeta = ISSUE_STATUS_META[ticket.status]
                const sevMeta = SEVERITY_META[ticket.severity]
                const isSelected = activeTicket?.ticketId === ticket.ticketId
                const deepHref = ticket.linkedActionRoute ?? objMeta.defaultRoute

                return (
                  <div
                    key={ticket.ticketId}
                    className={cn(
                      "flex flex-col gap-3 p-4 transition-colors hover:bg-muted/30",
                      isSelected && "bg-[#F5F3EC]/80",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedTicketId(ticket.ticketId)}
                      className="flex w-full cursor-pointer flex-col gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="metric-value font-semibold text-foreground">
                            {ticket.ticketId}
                          </span>
                          <span className="rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {objMeta.labelVi}
                          </span>
                          <span className={cn("font-medium", sevMeta.textClass)}>
                            Mức {sevMeta.labelVi}
                          </span>
                        </div>

                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <span
                            className={cn("size-1.5 rounded-full", stMeta.dotClass)}
                            aria-hidden="true"
                          />
                          <span className={stMeta.textClass}>{stMeta.labelVi}</span>
                        </span>
                      </div>

                      <div className="flex flex-col gap-1">
                        <h2 className="text-sm font-semibold text-foreground">{ticket.categoryVi}</h2>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {ticket.descriptionVi}
                        </p>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
                        <span>
                          Báo cáo bởi:{" "}
                          <strong className="text-foreground">{ticket.reporterName}</strong>
                        </span>
                        <span className="metric-value">
                          {ticket.objectId} ({ticket.objectVersion})
                        </span>
                        <span className="metric-value tabular-nums">
                          {formatDateVi(ticket.createdAt)}
                        </span>
                      </div>

                      <Button variant="ghost" size="sm" asChild>
                        <Link href={deepHref}>
                          <span>{objMeta.deepLinkLabelVi}</span>
                          <ArrowUpRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right Pane: Public Resolution Form */}
          {activeTicket ? (
            <aside className="flex h-fit flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6 lg:sticky lg:top-6 lg:col-span-2">
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                    <MessageSquareText
                      className="size-4 text-primary-text"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Xử lý &amp; Phản hồi công khai</span>
                  </h2>
                  <span className="metric-value text-xs font-semibold text-muted-foreground">
                    {activeTicket.ticketId}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{activeTicket.categoryVi}</p>
              </div>

              <dl className="flex flex-col divide-y divide-border/80 border-y border-border/80 text-xs">
                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="text-muted-foreground">Đối tượng gắn kết</dt>
                  <dd className="metric-value font-semibold text-foreground">
                    {activeTicket.objectId}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="text-muted-foreground">Phiên bản đối tượng</dt>
                  <dd className="metric-value text-foreground">{activeTicket.objectVersion}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-2">
                  <dt className="text-muted-foreground">Phụ trách hiện tại</dt>
                  <dd className="font-medium text-foreground">
                    {activeTicket.assigneeName ?? "Chưa phân công"}
                  </dd>
                </div>
              </dl>

              {/* Deep link action */}
              <Button variant="outline" size="sm" asChild className="justify-between bg-card">
                <Link
                  href={
                    activeTicket.linkedActionRoute ??
                    OBJECT_TYPE_META[activeTicket.objectType].defaultRoute
                  }
                >
                  <span>{OBJECT_TYPE_META[activeTicket.objectType].deepLinkLabelVi}</span>
                  <ArrowUpRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </Button>

              {/* Target Status */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="triage-status" className="text-xs font-semibold text-foreground">
                  Trạng thái xử lý mới
                </label>
                <Select
                  value={nextStatus}
                  onValueChange={(val) =>
                    updateActiveDraft({ status: val as IssueTicketRecord["status"] })
                  }
                >
                  <SelectTrigger id="triage-status" className="bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(ISSUE_STATUS_META) as IssueTicketRecord["status"][]).map(
                      (st) => (
                        <SelectItem key={st} value={st}>
                          {ISSUE_STATUS_META[st].labelVi}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Public Resolution Textarea */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="public-resolution"
                  className="text-xs font-semibold text-foreground"
                >
                  Phản hồi công khai gửi người báo cáo
                </label>
                <Textarea
                  id="public-resolution"
                  value={publicResolutionVi}
                  onChange={(e) => updateActiveDraft({ publicResolutionVi: e.target.value })}
                  placeholder="Nhập kết quả kiểm tra, hành động khắc phục hoặc câu hỏi bổ sung hiển thị công khai cho người báo cáo..."
                  className="bg-card"
                />
              </div>

              {/* Quick Templates */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-foreground">Mẫu phản hồi nhanh</span>
                <div className="flex flex-col gap-1.5">
                  {QUICK_RESOLUTION_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => updateActiveDraft({ publicResolutionVi: tpl })}
                      className="rounded-lg border border-border bg-card px-2.5 py-2 text-left text-xs leading-relaxed text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                    >
                      {tpl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-start gap-2 border-t border-border/80 pt-3 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck
                  className="mt-0.5 size-4 shrink-0 text-domain-bio"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Phản hồi này sẽ hiển thị minh bạch trên trang theo dõi sự cố của người báo cáo,
                  không tiết lộ dữ liệu nội bộ hay thông tin học viên khác.
                </span>
              </div>

              <Button
                type="button"
                variant="tactile"
                disabled={resolveMutation.isPending || publicResolutionVi.trim().length < 8}
                onClick={() =>
                  resolveMutation.mutate({
                    ticketId: activeTicket.ticketId,
                    status: nextStatus,
                    publicResolutionVi: publicResolutionVi.trim(),
                  })
                }
              >
                {activeTicket.status === "RESOLVED" ? (
                  <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>Lưu trạng thái &amp; Công bố phản hồi</span>
              </Button>
            </aside>
          ) : null}
        </section>
      )}
    </div>
  )
}
