"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertOctagon,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Lock,
  RotateCcw,
  ShieldAlert,
  UserCheck,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { ApiError, type ContentReviewItem } from "@/lib/api/contracts"
import { canIndependentlyReview, ROLE_LABELS_VI } from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"
import { formatDateTimeVi, LESSON_STATUS_META } from "../lib/authoring-helpers"

export function ContentReviewQueueView() {
  const queryClient = useQueryClient()
  const { principal, hasRole, hasPermission } = useAuth()

  const reviewsQuery = useQuery({
    queryKey: ["studio", "content-reviews"],
    queryFn: () => getApiClient().learningContent.listReviewQueue(),
  })

  const [reasonByReviewId, setReasonByReviewId] = React.useState<Record<string, string>>({})
  const [at10ErrorByReviewId, setAt10ErrorByReviewId] = React.useState<Record<string, string>>({})
  const [suspendTarget, setSuspendTarget] = React.useState<ContentReviewItem | null>(null)
  const [suspendReason, setSuspendReason] = React.useState("")

  const reviewMutation = useMutation({
    mutationFn: (input: {
      reviewId: string
      decision: "APPROVE_PUBLISH" | "NEEDS_REVISION" | "SUSPEND"
      reasonVi: string
    }) => getApiClient().learningContent.reviewLesson(input),
    onSuccess: (updated, vars) => {
      queryClient.invalidateQueries({ queryKey: ["studio", "content-reviews"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      const label =
        vars.decision === "APPROVE_PUBLISH"
          ? "Đã phê duyệt & xuất bản học liệu"
          : vars.decision === "NEEDS_REVISION"
            ? "Đã yêu cầu tác giả chỉnh sửa"
            : "Đã đình chỉ khẩn cấp học liệu"
      toast.success(label, {
        description: `${updated.lessonCode} ${updated.version} · Nhật ký kiểm toán đã được ghi nhận.`,
      })
      if (vars.decision === "SUSPEND") {
        setSuspendTarget(null)
        setSuspendReason("")
      }
    },
    onError: (err, vars) => {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Không thể thực hiện quyết định thẩm định."
      if (err instanceof ApiError && err.code === "SELF_REVIEW_FORBIDDEN") {
        setAt10ErrorByReviewId((prev) => ({ ...prev, [vars.reviewId]: msg }))
      }
      toast.error("Bị từ chối bởi chính sách thẩm định", { description: msg })
    },
  })

  const items = reviewsQuery.data ?? []
  const canEmergencySuspend = hasRole("R05") || hasPermission("content.review")

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header */}
      <header className="flex flex-col gap-3 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Thẩm định <span className="italic text-domain-bio">học liệu</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Phê duyệt độc lập các bản thảo đã vượt kiểm định tự động (tác giả không thể tự duyệt).
          </p>
        </div>

        {principal ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <UserCheck className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-semibold text-foreground">{principal.displayName}</span>
            <span aria-hidden="true">·</span>
            <span>{principal.roles.map((r) => ROLE_LABELS_VI[r]).join(" · ")}</span>
          </div>
        ) : null}
      </header>

      {/* Queue List */}
      {reviewsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải hàng đợi thẩm định"
          message={
            reviewsQuery.error instanceof Error
              ? reviewsQuery.error.message
              : "Lỗi truy vấn hàng đợi thẩm định."
          }
          onRetry={() => reviewsQuery.refetch()}
        />
      ) : reviewsQuery.isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Chưa có hồ sơ chờ thẩm định"
          description="Khi biên tập viên đóng băng phiên bản gửi duyệt, hồ sơ sẽ hiển thị tại đây."
          action={
            <Button variant="outline" asChild>
              <Link href="/studio/lessons">Mở danh mục học liệu</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-5">
          {items.map((item) => {
            const st = LESSON_STATUS_META[item.status]
            const isSelfAuthor = principal?.userId === item.authorId
            const canApprove = canIndependentlyReview(principal, item.authorId, "content.review")
            const reasonText = reasonByReviewId[item.reviewId] ?? ""
            const at10Error = at10ErrorByReviewId[item.reviewId]

            return (
              <article
                key={item.reviewId}
                className={cn(
                  "flex flex-col gap-5 rounded-xl bg-card p-6 ring-1",
                  isSelfAuthor || item.status === "SUSPENDED"
                    ? "ring-destructive/45"
                    : "ring-border",
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="metric-value rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 font-semibold tabular-nums text-foreground">
                        {item.lessonCode} · {item.version}
                      </span>
                      <span className="metric-value text-muted-foreground">{item.reviewId}</span>
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span
                          className={cn("size-1.5 rounded-full", st.dotClass)}
                          aria-hidden="true"
                        />
                        <span className={st.textClass}>{st.labelVi}</span>
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          item.preflightPassed ? "text-domain-bio" : "text-destructive",
                        )}
                      >
                        {item.preflightPassed ? "Đạt kiểm định tự động" : "Chưa đạt kiểm định"}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-foreground">
                      {item.titleVi}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        Tác giả: <strong className="text-foreground">{item.authorName}</strong>
                      </span>
                      <span className="metric-value tabular-nums">
                        Gửi lúc: {formatDateTimeVi(item.submittedAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/studio/lessons/${item.lessonCode}/edit`}>
                        <Edit3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Xem bản biên tập</span>
                      </Link>
                    </Button>
                    {canEmergencySuspend && item.status !== "SUSPENDED" ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-destructive/40 text-destructive hover:bg-muted"
                        onClick={() => {
                          setSuspendTarget(item)
                          setSuspendReason("")
                        }}
                      >
                        <AlertOctagon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Đình chỉ khẩn cấp</span>
                      </Button>
                    ) : null}
                  </div>
                </div>

                <div className="divide-y divide-border">
                  {/* Pre-flight notes */}
                  <div className="flex flex-col gap-2 border-t border-border py-4">
                    <p className="text-xs font-semibold text-foreground">
                      Biên bản kiểm tra tự động
                    </p>
                    <ul className="flex flex-col gap-1.5">
                      {item.preflightNotesVi.map((note) => (
                        <li
                          key={note}
                          className="flex items-start gap-2 text-xs leading-relaxed text-foreground"
                        >
                          <CheckCircle2
                            className="mt-0.5 size-3.5 shrink-0 text-domain-bio"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Existing reviewer decision note */}
                  {item.reviewerNotesVi ? (
                    <div className="flex flex-col gap-1 py-4 text-xs">
                      <span className="font-semibold text-foreground">
                        Ghi chú quyết định gần nhất
                      </span>
                      <p className="leading-relaxed text-muted-foreground">{item.reviewerNotesVi}</p>
                    </div>
                  ) : null}

                  {/* Separation of Duties Enforcement Block */}
                  {isSelfAuthor ? (
                    <div role="alert" className="flex flex-col gap-3 pt-4">
                      <div className="flex items-start gap-2.5">
                        <Lock
                          className="mt-0.5 size-4 shrink-0 text-destructive"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-1">
                          <p className="text-sm font-semibold text-destructive">
                            Không thể tự phê duyệt bài do chính bạn biên tập
                          </p>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Phiên hiện tại ({principal?.displayName}) trùng với tác giả hồ sơ này.
                            Hệ thống tự động khóa mọi thao tác phê duyệt hoặc trả sửa.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" variant="default" size="sm" disabled>
                          <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Phê duyệt &amp; Xuất bản (Đã khóa)</span>
                        </Button>
                      </div>

                      <details className="rounded-lg border border-border bg-[#F5F3EC]/70 px-3 py-2 text-xs">
                        <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                          Công cụ kiểm thử chặn tự duyệt (Mock)
                        </summary>
                        <div className="mt-2.5 flex flex-col gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={reviewMutation.isPending}
                            onClick={() =>
                              reviewMutation.mutate({
                                reviewId: item.reviewId,
                                decision: "APPROVE_PUBLISH",
                                reasonVi: "Kiểm thử cơ chế chặn tự phê duyệt từ phía máy chủ.",
                              })
                            }
                            className="w-fit bg-card"
                          >
                            <ShieldAlert
                              className="size-3.5 text-destructive"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Kiểm chứng chặn phía máy chủ</span>
                          </Button>
                          {at10Error ? (
                            <p className="rounded-lg border border-destructive/35 bg-card px-3 py-2 text-xs text-destructive">
                              Máy chủ từ chối (HTTP 403): {at10Error}
                            </p>
                          ) : null}
                        </div>
                      </details>
                    </div>
                  ) : !canApprove ? (
                    <div className="flex items-center gap-2 pt-4 text-xs text-muted-foreground">
                      <Lock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Tài khoản hiện tại không có quyền thẩm định học liệu độc lập (chỉ có thể xem
                        hoặc đình chỉ khẩn cấp nếu là Quản trị viên).
                      </span>
                    </div>
                  ) : item.status === "IN_REVIEW" ? (
                    <div className="flex flex-col gap-3 pt-4">
                      <label
                        htmlFor={`reason-${item.reviewId}`}
                        className="text-xs font-semibold text-foreground"
                      >
                        Nhận xét thẩm định độc lập (ghi vào nhật ký kiểm toán)
                      </label>
                      <Textarea
                        id={`reason-${item.reviewId}`}
                        value={reasonText}
                        onChange={(e) =>
                          setReasonByReviewId((prev) => ({
                            ...prev,
                            [item.reviewId]: e.target.value,
                          }))
                        }
                        placeholder="Ví dụ: Đã đối chiếu ca chuẩn vàng và xác nhận nguồn giấy phép hợp lệ..."
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={reviewMutation.isPending || reasonText.trim().length < 6}
                          onClick={() =>
                            reviewMutation.mutate({
                              reviewId: item.reviewId,
                              decision: "APPROVE_PUBLISH",
                              reasonVi: reasonText.trim(),
                            })
                          }
                        >
                          <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Phê duyệt &amp; Xuất bản</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={reviewMutation.isPending || reasonText.trim().length < 6}
                          onClick={() =>
                            reviewMutation.mutate({
                              reviewId: item.reviewId,
                              decision: "NEEDS_REVISION",
                              reasonVi: reasonText.trim(),
                            })
                          }
                        >
                          <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Yêu cầu chỉnh sửa</span>
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Emergency SUSPEND Dialog */}
      <Dialog
        open={Boolean(suspendTarget)}
        onOpenChange={(open) => {
          if (!open) setSuspendTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertOctagon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              <span>Đình chỉ khẩn cấp học liệu</span>
            </DialogTitle>
            <DialogDescription>
              Hành động này lập tức chuyển{" "}
              <span className="metric-value font-semibold text-foreground">
                {suspendTarget?.lessonCode} {suspendTarget?.version}
              </span>{" "}
              sang trạng thái đình chỉ và ghi nhật ký kiểm toán bắt buộc.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <label htmlFor="suspend-reason" className="text-xs font-semibold text-foreground">
              Lý do đình chỉ khẩn cấp (bắt buộc)
            </label>
            <Textarea
              id="suspend-reason"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Nêu rõ sự cố học thuật, lỗi an toàn hoặc vi phạm bản quyền cần tạm ngưng..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSuspendTarget(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={reviewMutation.isPending || suspendReason.trim().length < 8}
              onClick={() => {
                if (!suspendTarget) return
                reviewMutation.mutate({
                  reviewId: suspendTarget.reviewId,
                  decision: "SUSPEND",
                  reasonVi: suspendReason.trim(),
                })
              }}
            >
              Xác nhận đình chỉ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
