"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  CornerDownRight,
  Eye,
  EyeOff,
  FileText,
  FlaskConical,
  History,
  Lock,
  MessageSquare,
  PenLine,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import { PermissionGate, RoleGuard } from "@/components/layout/role-guard"
import { Badge } from "@/components/ui/badge"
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
import { Input } from "@/components/ui/input"
import {
  PAudienceScopeBadge,
  PSegmentedPillTabs,
  type SegmentedPillTabOption,
} from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type {
  BlogCategoryRecord,
  BlogCommentRecord,
  BlogCommentStatus,
  BlogPostRecord,
} from "@/lib/api/contracts"
import { canIndependentlyReview } from "@/lib/rbac/permissions"
import { sanitizeBlogHtml } from "@/lib/security/sanitize-html"
import { cn, formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import {
  blogKeys,
  COMMENT_STATUS_META,
  getApiErrorCode,
  getApiErrorMessage,
  LAB_CATALOG,
  POST_STATUS_META,
  REVISION_STATUS_META,
} from "../lib/blog-helpers"

const BLOG_AUDIT_ACTION_VI: Record<string, string> = {
  BLOG_APPROVED: "Duyệt xuất bản",
  BLOG_APPROVE_PUBLISH: "Duyệt xuất bản",
  BLOG_PUBLISHED: "Đã xuất bản bài viết",
  BLOG_NEEDS_REVISION: "Yêu cầu chỉnh sửa",
  BLOG_SUSPENDED: "Đình chỉ khẩn cấp",
  BLOG_SUSPEND: "Đình chỉ khẩn cấp",
  BLOG_RESTORED: "Khôi phục hiển thị",
  BLOG_RETIRED: "Ngừng phát hành",
  BLOG_COMMENT_APPROVED: "Duyệt bình luận",
  BLOG_COMMENT_REJECTED: "Từ chối bình luận",
  BLOG_COMMENT_HIDDEN: "Ẩn bình luận",
  BLOG_CATEGORY_RETIRED: "Ngừng dùng chuyên mục",
}

function formatBlogAuditActionVi(action: string): string {
  return BLOG_AUDIT_ACTION_VI[action] ?? action.toLowerCase().replace(/_/g, " ")
}

function ModerationAccessFallback({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
      <EmptyState
        icon={Lock}
        title={title}
        description={description}
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/blog">Quay lại Tạp chí khoa học</Link>
          </Button>
        }
      />
    </div>
  )
}

// ============================================================================
// 1. /studio/blog-reviews — INDEPENDENT BLOG REVIEW QUEUE (UC47 / BR36 / AT19)
// ============================================================================

type ReviewQueueTab = "PENDING" | "PUBLISHED"

export function BlogReviewQueueView() {
  const queryClient = useQueryClient()
  const { principal, hasAnyPermission } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const [tab, setTab] = React.useState<ReviewQueueTab>("PENDING")
  const [expandedPostId, setExpandedPostId] = React.useState<string | null>(null)
  const [notesByPost, setNotesByPost] = React.useState<Record<string, string>>({})

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { reviewQueue: true }),
    queryFn: () => getApiClient().blogModeration.listPosts({ includeMine: true }),
  })

  const { pendingPosts, activePosts } = React.useMemo(() => {
    const all = postsQuery.data ?? []
    const pending = all.filter((p) => p.workingRevision?.status === "IN_REVIEW")
    const active = all.filter((p) => p.postStatus === "ACTIVE" && Boolean(p.publishedRevision))
    return { pendingPosts: pending, activePosts: active }
  }, [postsQuery.data])

  const reviewMutation = useMutation({
    mutationFn: async (input: {
      postId: string
      decision: "APPROVE_PUBLISH" | "NEEDS_REVISION"
      reasonVi: string
    }) => {
      if (input.reasonVi.trim().length < 6) {
        throw new Error("Vui lòng nhập nhận xét phản biện tối thiểu 6 ký tự trước khi xác nhận.")
      }
      return getApiClient().blogModeration.reviewBlogPost(input)
    },
    onSuccess: (updated, vars) => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      setNotesByPost((prev) => ({ ...prev, [vars.postId]: "" }))
      toast.success(
        vars.decision === "APPROVE_PUBLISH"
          ? `Đã phê duyệt và xuất bản Phiên bản #${updated.publishedRevision?.revisionNumber ?? 1}.`
          : "Đã chuyển bản thảo về trạng thái Cần chỉnh sửa.",
      )
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const tabOptions: readonly SegmentedPillTabOption<ReviewQueueTab>[] = [
    { value: "PENDING", label: "Chờ phản biện", badge: pendingPosts.length },
    { value: "PUBLISHED", label: "Đang xuất bản", badge: activePosts.length },
  ]

  const canAccessReviews = hasAnyPermission("blog.review") || hasAnyPermission("blog.moderate")

  if (!canAccessReviews) {
    return (
      <ModerationAccessFallback
        title="Không có quyền truy cập hàng đợi phản biện blog"
        description="Trang này dành cho Giảng viên, Biên tập viên hoặc Quản trị viên có quyền phản biện bài viết."
      />
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Hàng đợi phản biện bài viết khoa học
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Áp dụng nghiêm ngặt nguyên tắc phản biện độc lập: tác giả không thể tự phê duyệt bản
            thảo của chính mình kể cả khi đảm nhận nhiều vai trò kiểm duyệt.
          </p>
        </div>

        <PSegmentedPillTabs<ReviewQueueTab>
          options={tabOptions}
          value={tab}
          onValueChange={setTab}
          layoutId="m10-review-queue-tabs"
          ariaLabel="Chuyển đổi danh sách bài chờ phản biện và bài đã xuất bản"
          size="sm"
        />
      </div>

      {postsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải hàng đợi phản biện"
          message={getApiErrorMessage(postsQuery.error)}
          onRetry={() => void postsQuery.refetch()}
        />
      ) : postsQuery.isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ) : tab === "PENDING" ? (
        pendingPosts.length === 0 ? (
          <EmptyState
            icon={ShieldCheck}
            title="Hàng đợi phản biện hiện đang trống"
            description="Tất cả bản thảo đang chờ phản biện đã được xử lý xong."
          />
        ) : (
          <div className="flex flex-col gap-5">
            {pendingPosts.map((post) => {
              const rev = post.workingRevision
              if (!rev) return null

              const isSelfAuthor = principal?.userId === post.authorId
              const canApproveThis = canIndependentlyReview(
                principal,
                post.authorId,
                "blog.review",
                rev.classId,
              )
              const isSuspended = post.postStatus === "SUSPENDED"
              const isExpanded = expandedPostId === post.postId
              const noteValue = notesByPost[post.postId] ?? ""
              const isClassToPublic =
                post.publishedRevision?.proposedAudience === "CLASS" &&
                rev.proposedAudience === "PUBLIC"
              const linkedLab = rev.linkedLabCode ? LAB_CATALOG[rev.linkedLabCode] : null

              return (
                <article
                  key={post.postId}
                  className={cn(
                    "flex flex-col gap-4 rounded-xl border bg-card p-5 sm:p-6",
                    isSelfAuthor ? "border-destructive/40" : "border-border",
                  )}
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <PAudienceScopeBadge scope={rev.proposedAudience} showBorder />
                        <PAudienceScopeBadge scope="REV" revisionNumber={rev.revisionNumber} showBorder />
                        <Badge variant="outline">{post.categoryNameVi}</Badge>
                        {linkedLab ? (
                          <Badge variant="bio" className="metric-value tabular-nums">
                            <FlaskConical className="size-3" strokeWidth={1.75} aria-hidden="true" />
                            <span>{linkedLab.code}</span>
                          </Badge>
                        ) : null}
                      </div>

                      <time
                        dateTime={rev.updatedAt}
                        className="metric-value tabular-nums text-xs text-muted-foreground"
                      >
                        Gửi duyệt {formatVNDate(rev.updatedAt, { withTime: true })}
                      </time>
                    </div>

                    <h2 className="font-display pt-1 text-xl font-semibold text-foreground">{rev.titleVi}</h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">{rev.excerptVi}</p>

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                      <span>
                        Tác giả:{" "}
                        <strong className="font-semibold text-foreground">{post.authorName}</strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Trạng thái bài:{" "}
                        <strong className={POST_STATUS_META[post.postStatus].textClassName}>
                          {POST_STATUS_META[post.postStatus].labelVi}
                        </strong>
                      </span>
                      {post.publishedRevision ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="metric-value tabular-nums">
                            Đang hiển thị Phiên bản #{post.publishedRevision.revisionNumber}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    {/* Expandable DOMPurify preview & metadata inspection */}
                    <div className="flex flex-col gap-3 border-t border-border pt-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Nội dung bản thảo (đã lọc an toàn) &amp; Nguồn tham chiếu
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setExpandedPostId(isExpanded ? null : post.postId)
                          }
                        >
                          <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>{isExpanded ? "Thu gọn nội dung" : "Xem nội dung đầy đủ"}</span>
                        </Button>
                      </div>

                      {isExpanded ? (
                        <div className="flex flex-col gap-4 pt-2">
                          <div
                            className="editorial-prose text-sm [&_blockquote]:my-3 [&_blockquote]:border-l [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_h2]:mt-3 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:mb-1 [&_h3]:font-display [&_h3]:text-base [&_h3]:font-semibold [&_p]:mb-2.5"
                            dangerouslySetInnerHTML={{ __html: sanitizeBlogHtml(rev.contentHtml) }}
                          />
                          {rev.sourcesVi.length > 0 ? (
                            <div className="border-t border-border pt-2.5 text-xs text-muted-foreground">
                              <p className="font-semibold text-foreground">Nguồn tham khảo:</p>
                              <ul className="mt-1 list-disc pl-4">
                                {rev.sourcesVi.map((s, i) => (
                                  <li key={`${i}-${s}`}>{s}</li>
                                ))}
                              </ul>
                            </div>
                          ) : null}
                          {rev.coverImageAlt || rev.coverImageLicenseVi ? (
                            <div className="border-t border-border pt-2.5 text-xs text-muted-foreground">
                              <p>
                                <strong>Alt ảnh:</strong> {rev.coverImageAlt || "—"} ·{" "}
                                <strong>Giấy phép:</strong> {rev.coverImageLicenseVi || "—"}
                              </p>
                            </div>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    {isClassToPublic ? (
                      <div className="flex items-start gap-2 border-t border-border pt-3 text-xs text-foreground">
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0 text-domain-phy-text"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span>
                          Phê duyệt bản này sẽ mở rộng phạm vi từ <strong>nội bộ lớp sang công khai</strong>:
                          không di chuyển bình luận nội bộ lớp trước đó và khởi tạo lại lượt Hữu ích
                          cho bản xuất bản mới.
                        </span>
                      </div>
                    ) : null}

                    {/* Explicit Separation-of-Duties Self-Review Blocker */}
                    {isSelfAuthor ? (
                      <div
                        role="alert"
                        className="flex items-start gap-3 border-t border-destructive/30 pt-4 text-sm"
                      >
                        <ShieldBan
                          className="mt-0.5 size-5 shrink-0 text-destructive"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-1">
                          <p className="font-semibold text-destructive">
                            Không thể tự phê duyệt bài viết của chính mình
                          </p>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Bạn (<strong>{principal?.displayName}</strong>) là tác giả của bản thảo
                            này. Hệ thống vô hiệu hóa nút phê duyệt và yêu cầu một người phản biện
                            độc lập khác xử lý.
                          </p>
                        </div>
                      </div>
                    ) : !canApproveThis ? (
                      <div className="flex items-start gap-2.5 border-t border-border pt-3.5 text-xs text-muted-foreground">
                        <Lock className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          Tài khoản hiện tại không có phạm vi quyền phản biện phù hợp cho đối tượng
                          hiển thị này.
                        </span>
                      </div>
                    ) : isSuspended ? (
                      <div className="flex items-start gap-2.5 border-t border-destructive/30 pt-3.5 text-xs text-destructive">
                        <ShieldAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          Bài viết đang bị đình chỉ nên không thể xuất bản lại qua bản chỉnh sửa
                          mới.
                        </span>
                      </div>
                    ) : null}

                    {/* Reviewer notes & decision buttons */}
                    <div className="flex flex-col gap-3 border-t border-border pt-4">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`review-note-${post.postId}`}
                          className="text-xs font-semibold text-foreground"
                        >
                          Nhận xét phản biện (ghi vào nhật ký kiểm toán — bắt buộc)
                        </label>
                        <Textarea
                          id={`review-note-${post.postId}`}
                          value={noteValue}
                          disabled={!canApproveThis || isSuspended}
                          onChange={(event) =>
                            setNotesByPost((prev) => ({
                              ...prev,
                              [post.postId]: event.target.value,
                            }))
                          }
                          placeholder="Ví dụ: Đã kiểm tra tính chính xác khoa học, nguồn tham chiếu và giấy phép hình ảnh minh họa..."
                          rows={2}
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            !canApproveThis || isSuspended || reviewMutation.isPending
                          }
                          onClick={() =>
                            reviewMutation.mutate({
                              postId: post.postId,
                              decision: "NEEDS_REVISION",
                              reasonVi: noteValue,
                            })
                          }
                        >
                          <XCircle className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Yêu cầu chỉnh sửa</span>
                        </Button>

                        <Button
                          type="button"
                          variant="tactile"
                          size="sm"
                          disabled={
                            !canApproveThis || isSuspended || reviewMutation.isPending
                          }
                          onClick={() =>
                            reviewMutation.mutate({
                              postId: post.postId,
                              decision: "APPROVE_PUBLISH",
                              reasonVi: noteValue,
                            })
                          }
                        >
                          <CheckCircle2 className="size-4" strokeWidth={1.75} aria-hidden="true" />
                          <span>Phê duyệt &amp; Xuất bản</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )
      ) : activePosts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="Chưa có bài viết nào đang xuất bản"
          description="Các bài viết sau khi được phản biện độc lập phê duyệt sẽ hiển thị tại đây."
        />
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {activePosts.map((post) => {
            const rev = post.publishedRevision
            if (!rev) return null
            return (
              <div
                key={post.postId}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <PAudienceScopeBadge scope={rev.proposedAudience} />
                    <PAudienceScopeBadge scope="REV" revisionNumber={rev.revisionNumber} />
                    <span className="text-muted-foreground">· {post.authorName}</span>
                  </div>
                  <p className="font-display text-base font-semibold text-foreground">
                    {rev.titleVi}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm" className="shrink-0">
                  <Link href={`/blog/${post.slug}`}>
                    <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Mở bài đọc</span>
                  </Link>
                </Button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ============================================================================
// 2. /studio/blog-comments — COMMENT PRE-MODERATION QUEUE (UC48 / BR43)
// ============================================================================

type CommentFilterTab = "PENDING" | "APPROVED" | "REJECTED_HIDDEN" | "ALL"

interface EnrichedCommentItem {
  comment: BlogCommentRecord
  postTitleVi: string
  postSlug: string
  classId?: string
}

export function BlogCommentsModerationView() {
  const queryClient = useQueryClient()
  const { principal } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const [filterTab, setFilterTab] = React.useState<CommentFilterTab>("PENDING")
  const [reasonsByComment, setReasonsByComment] = React.useState<Record<string, string>>({})

  const commentsQuery = useQuery({
    queryKey: blogKeys.allModComments(scopeKey),
    queryFn: async (): Promise<EnrichedCommentItem[]> => {
      const api = getApiClient().blogModeration
      const posts = await api.listPosts({ includeMine: true })
      const activePosts = posts.filter((p) => p.postStatus === "ACTIVE" && p.publishedRevision)
      const results = await Promise.all(
        activePosts.map(async (post) => {
          const list = await api.listComments(post.postId, true)
          return list.map((comment) => ({
            comment,
            postTitleVi: post.publishedRevision?.titleVi ?? post.slug,
            postSlug: post.slug,
            classId: post.publishedRevision?.classId,
          }))
        }),
      )
      return results
        .flat()
        .sort((a, b) => Date.parse(b.comment.createdAt) - Date.parse(a.comment.createdAt))
    },
  })

  const moderateMutation = useMutation({
    mutationFn: (input: {
      commentId: string
      decision: "APPROVED" | "REJECTED" | "HIDDEN"
      reasonVi: string
    }) => getApiClient().blogModeration.moderateComment(input),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        `Đã cập nhật trạng thái bình luận thành ${COMMENT_STATUS_META[updated.status].labelVi}.`,
      )
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const allItems = React.useMemo(() => commentsQuery.data ?? [], [commentsQuery.data])
  const pendingCount = allItems.filter((i) => i.comment.status === "PENDING").length
  const approvedCount = allItems.filter((i) => i.comment.status === "APPROVED").length
  const rejectedCount = allItems.filter(
    (i) => i.comment.status === "REJECTED" || i.comment.status === "HIDDEN",
  ).length

  const filteredItems = React.useMemo(() => {
    return allItems.filter((item) => {
      const st: BlogCommentStatus = item.comment.status
      if (filterTab === "PENDING") return st === "PENDING"
      if (filterTab === "APPROVED") return st === "APPROVED"
      if (filterTab === "REJECTED_HIDDEN") return st === "REJECTED" || st === "HIDDEN"
      return true
    })
  }, [allItems, filterTab])

  const tabOptions: readonly SegmentedPillTabOption<CommentFilterTab>[] = [
    { value: "PENDING", label: "Chờ duyệt", badge: pendingCount },
    { value: "APPROVED", label: "Đã duyệt", badge: approvedCount },
    { value: "REJECTED_HIDDEN", label: "Từ chối / Ẩn", badge: rejectedCount },
    { value: "ALL", label: "Tất cả", badge: allItems.length },
  ]

  return (
    <PermissionGate
      requiredPermission="blog.comment.review"
      fallback={
        <ModerationAccessFallback
          title="Không có quyền kiểm duyệt bình luận"
          description="Chức năng kiểm duyệt bình luận trước khi hiển thị dành cho Giảng viên phụ trách lớp hoặc Biên tập viên."
        />
      }
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-col gap-3 border-b border-border pb-5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Bình luận kiểm duyệt trước khi hiển thị
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Mọi bình luận mới đều chờ kiểm duyệt trước khi hiển thị và cần người kiểm duyệt độc lập
            (khác tác giả bình luận) phê duyệt.
          </p>
          <div className="pt-1">
            <PSegmentedPillTabs<CommentFilterTab>
              options={tabOptions}
              value={filterTab}
              onValueChange={setFilterTab}
              layoutId="m10-comments-mod-tabs"
              ariaLabel="Lọc bình luận theo trạng thái kiểm duyệt"
              size="sm"
            />
          </div>
        </div>

        {commentsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải hàng đợi bình luận"
            message={getApiErrorMessage(commentsQuery.error)}
            onRetry={() => void commentsQuery.refetch()}
          />
        ) : commentsQuery.isLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        ) : filteredItems.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title="Không có bình luận nào trong mục này"
            description="Thử chuyển sang thẻ trạng thái khác để xem các bình luận đã xử lý."
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {filteredItems.map(({ comment, postTitleVi, postSlug, classId }) => {
              const statusMeta = COMMENT_STATUS_META[comment.status]
              const isSelfComment = principal?.userId === comment.authorId
              const canModerate = canIndependentlyReview(
                principal,
                comment.authorId,
                "blog.comment.review",
                classId,
              )
              const reasonText = reasonsByComment[comment.commentId] ?? ""

              return (
                <div key={comment.commentId} className="flex flex-col gap-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold",
                          statusMeta.textClassName,
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("size-1.5 rounded-full", statusMeta.dotClassName)}
                        />
                        <span>{statusMeta.labelVi}</span>
                      </span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="font-semibold text-foreground">{comment.authorName}</span>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <span className="metric-value tabular-nums text-muted-foreground">
                        Phiên bản #{comment.publicationRevision}
                      </span>
                      {comment.parentCommentId ? (
                        <Badge variant="outline" className="gap-1">
                          <CornerDownRight
                            className="size-3"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span>Phản hồi cấp 1</span>
                        </Badge>
                      ) : null}
                    </div>

                    <time
                      dateTime={comment.createdAt}
                      className="metric-value tabular-nums text-muted-foreground"
                    >
                      {formatVNDate(comment.createdAt, { withTime: true })}
                    </time>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <Link
                      href={`/blog/${postSlug}`}
                      className="w-fit text-xs font-medium text-primary-text hover:underline"
                    >
                      Bài viết: {postTitleVi}
                    </Link>
                    <p className="text-sm leading-relaxed text-foreground">{comment.bodyText}</p>
                  </div>

                  {comment.reviewerNotesVi ? (
                    <p className="text-xs text-muted-foreground">
                      <strong>Ghi chú xử lý gần nhất:</strong> {comment.reviewerNotesVi}
                    </p>
                  ) : null}

                  {isSelfComment ? (
                    <div className="flex items-center gap-2 border-t border-border pt-3 text-xs text-destructive">
                      <ShieldBan className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Bạn là tác giả bình luận này — không thể tự kiểm duyệt bình luận của chính
                        mình.
                      </span>
                    </div>
                  ) : !canModerate ? (
                    <div className="flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                      <Lock className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Bình luận thuộc bài viết công khai hoặc lớp nằm ngoài phạm vi kiểm duyệt của
                        tài khoản hiện tại.
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center">
                      <Input
                        value={reasonText}
                        onChange={(event) =>
                          setReasonsByComment((prev) => ({
                            ...prev,
                            [comment.commentId]: event.target.value,
                          }))
                        }
                        placeholder="Ghi chú kiểm duyệt (tùy chọn khi duyệt, khuyến nghị khi từ chối/ẩn)..."
                        className="h-9 flex-1 text-xs"
                      />

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="default"
                          size="sm"
                          disabled={
                            !canModerate ||
                            moderateMutation.isPending ||
                            comment.status === "APPROVED"
                          }
                          onClick={() =>
                            moderateMutation.mutate({
                              commentId: comment.commentId,
                              decision: "APPROVED",
                              reasonVi: reasonText.trim() || "Nội dung thảo luận học thuật hợp lệ.",
                            })
                          }
                        >
                          <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Duyệt</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={
                            !canModerate ||
                            moderateMutation.isPending ||
                            comment.status === "REJECTED"
                          }
                          onClick={() =>
                            moderateMutation.mutate({
                              commentId: comment.commentId,
                              decision: "REJECTED",
                              reasonVi:
                                reasonText.trim() ||
                                "Không phù hợp quy chuẩn thảo luận học thuật.",
                            })
                          }
                        >
                          <XCircle className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Từ chối</span>
                        </Button>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={
                            !canModerate ||
                            moderateMutation.isPending ||
                            comment.status === "HIDDEN"
                          }
                          onClick={() =>
                            moderateMutation.mutate({
                              commentId: comment.commentId,
                              decision: "HIDDEN",
                              reasonVi: reasonText.trim() || "Ẩn hiển thị theo yêu cầu kiểm duyệt.",
                            })
                          }
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <EyeOff className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Ẩn</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </PermissionGate>
  )
}

// ============================================================================
// 3. /admin/blog-moderation — EMERGENCY SUSPEND CONSOLE (UC47 / BR38 / AT20)
// ============================================================================

export function AdminBlogModerationView() {
  const queryClient = useQueryClient()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const [search, setSearch] = React.useState("")
  const [suspendTarget, setSuspendTarget] = React.useState<BlogPostRecord | null>(null)
  const [suspendReason, setSuspendReason] = React.useState("")
  const [restoreTarget, setRestoreTarget] = React.useState<BlogPostRecord | null>(null)
  const [restoreReason, setRestoreReason] = React.useState("")
  const [sessionSuspended, setSessionSuspended] = React.useState<BlogPostRecord[]>([])

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { adminModeration: true }),
    queryFn: () => getApiClient().blogModeration.listPosts({ includeMine: true }),
  })

  const auditLogsQuery = useQuery({
    queryKey: blogKeys.auditLogs(scopeKey),
    queryFn: () => getApiClient().identity.listAuditLogs(),
  })

  const suspendMutation = useMutation({
    mutationFn: async (input: { postId: string; reasonVi: string }) => {
      if (input.reasonVi.trim().length < 10) {
        throw new Error("Bắt buộc nhập lý do đình chỉ khẩn cấp tối thiểu 10 ký tự (ghi nhật ký kiểm toán).")
      }
      return getApiClient().blogModeration.reviewBlogPost({
        postId: input.postId,
        decision: "SUSPEND",
        reasonVi: input.reasonVi.trim(),
      })
    },
    onSuccess: (updated) => {
      setSessionSuspended((prev) => [
        updated,
        ...prev.filter((item) => item.postId !== updated.postId),
      ])
      setSuspendTarget(null)
      setSuspendReason("")
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã đình chỉ khẩn cấp bài viết "${updated.publishedRevision?.titleVi ?? updated.slug}".`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const restoreMutation = useMutation({
    mutationFn: async (input: { postId: string; reasonVi: string }) => {
      if (input.reasonVi.trim().length < 6) {
        throw new Error("Bắt buộc nhập lý do khôi phục bài viết tối thiểu 6 ký tự.")
      }
      return getApiClient().blogModeration.restoreBlogPost({
        postId: input.postId,
        reasonVi: input.reasonVi.trim(),
      })
    },
    onSuccess: (updated) => {
      setSessionSuspended((prev) => prev.filter((item) => item.postId !== updated.postId))
      setRestoreTarget(null)
      setRestoreReason("")
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã khôi phục hiển thị bài viết "${updated.publishedRevision?.titleVi ?? updated.slug}".`)
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const mergedPosts = React.useMemo(() => {
    const map = new Map<string, BlogPostRecord>()
    for (const p of postsQuery.data ?? []) {
      map.set(p.postId, p)
    }
    for (const sp of sessionSuspended) {
      map.set(sp.postId, sp)
    }
    const q = search.trim().toLowerCase()
    return Array.from(map.values()).filter((p) => {
      if (!q) return true
      const rev = p.publishedRevision ?? p.workingRevision
      const hay = `${rev?.titleVi ?? ""} ${p.authorName} ${p.slug} ${p.postStatus}`.toLowerCase()
      return hay.includes(q)
    })
  }, [postsQuery.data, sessionSuspended, search])

  const blogAuditLogs = React.useMemo(
    () => (auditLogsQuery.data ?? []).filter((entry) => entry.targetType === "BlogPost"),
    [auditLogsQuery.data],
  )

  return (
    <RoleGuard allowedRoles={["R05"]} requiredPermission="blog.moderate">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
              Đình chỉ &amp; Kiểm toán Blog Khoa học
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Thực hiện đình chỉ khẩn cấp đối với bài viết vi phạm bản quyền, sai lệch khoa học
              nghiêm trọng hoặc rò rỉ đáp án, thông tin cá nhân. Bài bị đình chỉ lập tức ẩn khỏi
              công khai và mục bài đã lưu, không thể tự xuất bản lại qua bản sửa mới.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Lọc theo tiêu đề, tác giả..."
              aria-label="Lọc bài viết cần quản trị"
              className="pl-9"
            />
          </div>
        </div>

        {postsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải danh sách bài viết"
            message={getApiErrorMessage(postsQuery.error)}
            onRetry={() => void postsQuery.refetch()}
          />
        ) : postsQuery.isLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-28 w-full rounded-xl" />
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        ) : mergedPosts.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Không có bài viết nào khớp bộ lọc"
            description="Thử xóa từ khóa tìm kiếm để xem danh sách bài viết hiện có."
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {mergedPosts.map((post) => {
              const rev = post.publishedRevision ?? post.workingRevision
              const postMeta = POST_STATUS_META[post.postStatus]
              const isSuspended = post.postStatus === "SUSPENDED"

              return (
                <div
                  key={post.postId}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-semibold",
                          postMeta.textClassName,
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn("size-1.5 rounded-full", postMeta.dotClassName)}
                        />
                        <span>{postMeta.labelVi}</span>
                      </span>

                      {rev ? (
                        <>
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <PAudienceScopeBadge scope={rev.proposedAudience} />
                          <PAudienceScopeBadge scope="REV" revisionNumber={rev.revisionNumber} />
                        </>
                      ) : null}

                      {post.workingRevision ? (
                        <Badge variant="outline" className="metric-value tabular-nums">
                          Bản làm việc #{post.workingRevision.revisionNumber} ·{" "}
                          {REVISION_STATUS_META[post.workingRevision.status].labelVi}
                        </Badge>
                      ) : null}
                    </div>

                    <h2 className="font-display text-lg font-semibold text-foreground">
                      {rev?.titleVi ?? post.slug}
                    </h2>

                    <p className="text-xs text-muted-foreground">
                      Mã bài:{" "}
                      <span className="metric-value text-foreground">{post.postId}</span> · Tác
                      giả: <strong className="text-foreground">{post.authorName}</strong> ·{" "}
                      {post.categoryNameVi}
                    </p>

                    {isSuspended && post.suspendedReasonVi ? (
                      <p className="text-xs font-medium text-destructive">
                        Lý do đình chỉ: {post.suspendedReasonVi}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {!isSuspended && post.postStatus === "ACTIVE" ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/blog/${post.slug}`}>
                          <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Xem bài</span>
                        </Link>
                      </Button>
                    ) : null}

                    {isSuspended ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRestoreTarget(post)
                          setRestoreReason("")
                        }}
                      >
                        <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Khôi phục hiển thị</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          setSuspendTarget(post)
                          setSuspendReason("")
                        }}
                      >
                        <ShieldBan className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Đình chỉ khẩn cấp</span>
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* Audit log trail for BlogPost moderation actions */}
        <section className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-5 sm:p-6">
          <div className="flex flex-col gap-1 border-b border-border/80 pb-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <History className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
              <span>Nhật ký kiểm toán Blog gần đây</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Mọi thao tác phê duyệt, yêu cầu chỉnh sửa và đình chỉ khẩn cấp đều được lưu bất biến.
            </p>
          </div>
          <div>
            {auditLogsQuery.isError ? (
              <ErrorRetryBanner
                title="Không thể tải nhật ký kiểm toán Blog"
                message={getApiErrorMessage(auditLogsQuery.error)}
                onRetry={() => void auditLogsQuery.refetch()}
              />
            ) : blogAuditLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Chưa có bản ghi kiểm toán nào cho bài viết Blog.
              </p>
            ) : (
              <ol className="flex flex-col divide-y divide-border/80">
                {blogAuditLogs.map((log) => (
                  <li
                    key={log.auditId}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={log.action.includes("SUSPEND") ? "destructive" : "default"}
                        >
                          {formatBlogAuditActionVi(log.action)}
                        </Badge>
                        <span className="font-semibold text-foreground">{log.actorName}</span>
                        <span className="metric-value text-muted-foreground">{log.targetId}</span>
                      </div>
                      <time
                        dateTime={log.createdAt}
                        className="metric-value tabular-nums text-muted-foreground"
                      >
                        {formatVNDate(log.createdAt, { withTime: true })}
                      </time>
                    </div>
                    <p className="text-muted-foreground">{log.reason}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        {/* Emergency SUSPEND confirmation Dialog */}
        <Dialog
          open={Boolean(suspendTarget)}
          onOpenChange={(open) => {
            if (!open) setSuspendTarget(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="size-5" strokeWidth={1.75} aria-hidden="true" />
                <span>Xác nhận đình chỉ khẩn cấp</span>
              </DialogTitle>
              <DialogDescription>
                Bài viết{" "}
                <strong>
                  {suspendTarget?.publishedRevision?.titleVi ??
                    suspendTarget?.workingRevision?.titleVi ??
                    suspendTarget?.slug}
                </strong>{" "}
                sẽ lập tức chuyển sang trạng thái <strong>Đã đình chỉ</strong>, ẩn khỏi danh sách
                công khai &amp; bài đã lưu và không thể xuất bản lại qua bản sửa mới.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m10-suspend-reason" className="text-xs font-semibold text-foreground">
                Lý do đình chỉ bắt buộc (ghi vào nhật ký kiểm toán) <span className="text-destructive">*</span>
              </label>
              <Textarea
                id="m10-suspend-reason"
                value={suspendReason}
                onChange={(event) => setSuspendReason(event.target.value)}
                placeholder="Nêu rõ vi phạm (ví dụ: sai lệch công thức khoa học, chứa đáp án kiểm tra nội bộ, vi phạm bản quyền ảnh)..."
                rows={3}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSuspendTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={suspendReason.trim().length < 10 || suspendMutation.isPending}
                onClick={() => {
                  if (!suspendTarget) return
                  suspendMutation.mutate({
                    postId: suspendTarget.postId,
                    reasonVi: suspendReason,
                  })
                }}
              >
                <ShieldBan className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{suspendMutation.isPending ? "Đang xử lý..." : "Xác nhận đình chỉ"}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Restore Suspended Post Confirmation Dialog */}
        <Dialog
          open={Boolean(restoreTarget)}
          onOpenChange={(open) => {
            if (!open) setRestoreTarget(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-foreground">
                <RotateCcw className="size-5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                <span>Xác nhận khôi phục bài viết</span>
              </DialogTitle>
              <DialogDescription>
                Bài viết{" "}
                <strong>
                  {restoreTarget?.publishedRevision?.titleVi ??
                    restoreTarget?.workingRevision?.titleVi ??
                    restoreTarget?.slug}
                </strong>{" "}
                sẽ được khôi phục lại trạng thái hiển thị trước khi đình chỉ và ghi nhận vào nhật ký
                kiểm toán.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="m10-restore-reason" className="text-xs font-semibold text-foreground">
                Lý do khôi phục bắt buộc (ghi nhật ký kiểm toán)
              </label>
              <Textarea
                id="m10-restore-reason"
                value={restoreReason}
                onChange={(event) => setRestoreReason(event.target.value)}
                placeholder="VD: Đã xác minh lại bản quyền hình minh họa hợp lệ theo phản hồi tác giả."
                rows={3}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRestoreTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="tactile"
                size="sm"
                disabled={restoreReason.trim().length < 6 || restoreMutation.isPending}
                onClick={() => {
                  if (!restoreTarget) return
                  restoreMutation.mutate({
                    postId: restoreTarget.postId,
                    reasonVi: restoreReason,
                  })
                }}
              >
                <RotateCcw className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{restoreMutation.isPending ? "Đang khôi phục..." : "Xác nhận khôi phục"}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </RoleGuard>
  )
}

// ============================================================================
// 4. /studio/blog-taxonomy — TAXONOMY SOFT-RETIRE CONSOLE (UC50 / BR45 / AT23)
// ============================================================================

export function BlogTaxonomyView() {
  const queryClient = useQueryClient()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const [retireTarget, setRetireTarget] = React.useState<BlogCategoryRecord | null>(null)
  const [renameTarget, setRenameTarget] = React.useState<BlogCategoryRecord | null>(null)
  const [renameValue, setRenameValue] = React.useState("")
  const [newCatName, setNewCatName] = React.useState("")
  const [newCatSlug, setNewCatSlug] = React.useState("")
  const [newTagName, setNewTagName] = React.useState("")
  const [newTagSlug, setNewTagSlug] = React.useState("")
  const [conflictMsg, setConflictMsg] = React.useState<string | null>(null)

  const taxonomyQuery = useQuery({
    queryKey: blogKeys.taxonomy(scopeKey),
    queryFn: () => getApiClient().blogModeration.listTaxonomy(),
  })

  const createCategoryMutation = useMutation({
    mutationFn: () => {
      const nameVi = newCatName.trim()
      const slug =
        newCatSlug.trim() ||
        nameVi
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
      return getApiClient().blogModeration.createCategory({ nameVi, slug })
    },
    onSuccess: (created) => {
      setNewCatName("")
      setNewCatSlug("")
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã thêm chuyên mục “${created.nameVi}”.`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const renameCategoryMutation = useMutation({
    mutationFn: (input: { categoryId: string; nameVi: string; expectedRevision: number }) =>
      getApiClient().blogModeration.renameCategory(input),
    onSuccess: (updated) => {
      setRenameTarget(null)
      setRenameValue("")
      setConflictMsg(null)
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã đổi tên chuyên mục thành “${updated.nameVi}” (Phiên bản #${updated.revision}).`)
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err)
      if (getApiErrorCode(err) === "CONFLICT") setConflictMsg(msg)
      toast.error(msg)
    },
  })

  const createTagMutation = useMutation({
    mutationFn: () => {
      const nameVi = newTagName.trim()
      const slug =
        newTagSlug.trim() ||
        nameVi
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
      return getApiClient().blogModeration.createTag({ nameVi, slug })
    },
    onSuccess: (created) => {
      setNewTagName("")
      setNewTagSlug("")
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã thêm thẻ chủ đề “${created.nameVi}”.`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const retireTagMutation = useMutation({
    mutationFn: (tagId: string) => getApiClient().blogModeration.retireTag(tagId),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(`Đã ngừng dùng mềm thẻ “${updated.nameVi}”.`)
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const retireMutation = useMutation({
    mutationFn: (cat: BlogCategoryRecord) =>
      getApiClient().blogModeration.retireCategory(cat.categoryId, cat.revision),
    onSuccess: (updated) => {
      setRetireTarget(null)
      setConflictMsg(null)
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        `Đã ngừng sử dụng mềm chuyên mục "${updated.nameVi}" (Phiên bản #${updated.revision}).`,
      )
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err)
      if (getApiErrorCode(err) === "CONFLICT") {
        setConflictMsg(msg)
      }
      toast.error(msg)
    },
  })

  const categories = taxonomyQuery.data?.categories ?? []
  const tags = taxonomyQuery.data?.tags ?? []

  return (
    <PermissionGate
      requiredPermission="blog.taxonomy.manage"
      fallback={
        <ModerationAccessFallback
          title="Không có quyền quản lý danh mục blog"
          description="Quản trị chuyên mục và thẻ chủ đề dành cho Biên tập viên hoặc Quản trị viên."
        />
      }
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="flex flex-col gap-2 border-b border-border pb-5">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Chuyên mục &amp; Thẻ chủ đề Blog
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Để bảo toàn lịch sử bài viết, chuyên mục đang được sử dụng chỉ áp dụng{" "}
            <strong>ngừng sử dụng mềm</strong> kèm kiểm soát phiên bản đồng thời — không xóa cứng
            làm gãy liên kết bài đã xuất bản.
          </p>
        </div>

        {conflictMsg ? (
          <ErrorRetryBanner
            title="Xung đột phiên bản danh mục"
            message={conflictMsg}
            retryLabel="Tải lại danh mục"
            onRetry={() => {
              setConflictMsg(null)
              void taxonomyQuery.refetch()
            }}
          />
        ) : null}

        {taxonomyQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải danh mục và thẻ chủ đề"
            message={getApiErrorMessage(taxonomyQuery.error)}
            onRetry={() => void taxonomyQuery.refetch()}
          />
        ) : taxonomyQuery.isLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-52 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : (
          <>
            {/* Categories Table Section */}
            <section className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-col gap-4 p-5 sm:p-6">
                <div className="flex flex-col gap-1">
                  <h2 className="text-lg font-semibold text-foreground">Chuyên mục khoa học</h2>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Chuyên mục ngừng sử dụng mềm sẽ ẩn khỏi bộ lọc tạo bài mới nhưng giữ nguyên nhãn
                    trên các bài đã xuất bản.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#F5F3EC] p-3">
                  <Input
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Tên chuyên mục mới (VD: Quang học sóng)"
                    aria-label="Tên chuyên mục mới"
                    className="h-9 flex-1 bg-card text-xs sm:min-w-48"
                  />
                  <Input
                    value={newCatSlug}
                    onChange={(e) => setNewCatSlug(e.target.value)}
                    placeholder="slug-tuy-chon"
                    aria-label="Đường dẫn chuyên mục mới"
                    className="metric-value h-9 w-full bg-card text-xs sm:w-44"
                  />
                  <Button
                    type="button"
                    variant="tactile"
                    size="sm"
                    disabled={newCatName.trim().length < 2 || createCategoryMutation.isPending}
                    onClick={() => createCategoryMutation.mutate()}
                  >
                    <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    <span>Thêm chuyên mục</span>
                  </Button>
                </div>
              </div>
              <div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-border bg-background text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      <tr>
                        <th className="px-6 py-3">Tên chuyên mục</th>
                        <th className="px-4 py-3">Đường dẫn (Slug)</th>
                        <th className="px-4 py-3 text-right">Bài hiển thị</th>
                        <th className="px-4 py-3 text-right">Phiên bản</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-6 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {categories.map((cat) => (
                        <tr key={cat.categoryId} className="transition-colors hover:bg-background/60">
                          <td className="px-6 py-3.5 font-medium text-foreground">{cat.nameVi}</td>
                          <td className="metric-value px-4 py-3.5 text-xs text-muted-foreground">
                            {cat.slug}
                          </td>
                          <td className="metric-value tabular-nums px-4 py-3.5 text-right text-foreground">
                            {cat.visiblePostCount}
                          </td>
                          <td className="metric-value tabular-nums whitespace-nowrap px-4 py-3.5 text-right text-muted-foreground">
                            Phiên bản #{cat.revision}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 text-xs font-medium",
                                cat.active ? "text-domain-bio" : "text-muted-foreground",
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cn(
                                  "size-1.5 rounded-full",
                                  cat.active ? "bg-domain-bio" : "bg-muted-foreground",
                                )}
                              />
                              <span>{cat.active ? "Đang hoạt động" : "Đã ngừng sử dụng"}</span>
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {cat.active ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={renameCategoryMutation.isPending}
                                  onClick={() => {
                                    setRenameTarget(cat)
                                    setRenameValue(cat.nameVi)
                                  }}
                                >
                                  <PenLine className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                  <span>Đổi tên</span>
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={!cat.active || retireMutation.isPending}
                                onClick={() => setRetireTarget(cat)}
                              >
                                <Archive className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                <span>{cat.active ? "Ngừng dùng mềm" : "Đã ngừng dùng"}</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* Governed Tags Section */}
            <section className="flex flex-col gap-4 border-t border-border pt-7">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-semibold text-foreground">Thẻ chủ đề chuẩn hóa</h2>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Các thẻ gắn với nội dung thực nghiệm 3D Sinh học, Vật lý và Hóa học.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[#F5F3EC] p-3">
                <Input
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="Tên thẻ chủ đề mới (VD: Hô hấp tế bào)"
                  aria-label="Tên thẻ chủ đề mới"
                  className="h-9 flex-1 bg-card text-xs sm:min-w-48"
                />
                <Input
                  value={newTagSlug}
                  onChange={(e) => setNewTagSlug(e.target.value)}
                  placeholder="slug-the-moi"
                  aria-label="Đường dẫn thẻ mới"
                  className="metric-value h-9 w-full bg-card text-xs sm:w-44"
                />
                <Button
                  type="button"
                  variant="tactile"
                  size="sm"
                  disabled={newTagName.trim().length < 2 || createTagMutation.isPending}
                  onClick={() => createTagMutation.mutate()}
                >
                  <Plus className="size-3.5" strokeWidth={2} aria-hidden="true" />
                  <span>Thêm thẻ mới</span>
                </Button>
              </div>

              <div className="flex flex-col gap-4">
                <div className="grid grid-cols-1 gap-x-8 border-t border-border sm:grid-cols-2">
                  {tags.map((tag) => (
                    <div
                      key={tag.tagId}
                      className="flex items-center justify-between gap-3 border-b border-border py-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {tag.nameVi}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 rounded-full",
                              tag.active ? "bg-domain-bio" : "bg-muted-foreground",
                            )}
                          />
                        </div>
                        <span className="metric-value text-[11px] text-muted-foreground">
                          #{tag.slug} · {tag.visiblePostCount} bài hiển thị
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={!tag.active || retireTagMutation.isPending}
                        onClick={() => retireTagMutation.mutate(tag.tagId)}
                        className="text-xs text-muted-foreground hover:text-destructive"
                      >
                        <Archive className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>{tag.active ? "Ngừng dùng" : "Đã ngừng"}</span>
                      </Button>
                    </div>
                  ))}
                </div>

                <div className="flex items-start gap-2 pt-1 text-xs text-muted-foreground">
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0 text-primary-text"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    Hệ thống không cung cấp thao tác xóa cứng danh mục hoặc thẻ đang có bài viết
                    nhằm bảo đảm tính toàn vẹn đường dẫn và lịch sử xuất bản.
                  </span>
                </div>
              </div>
            </section>
          </>
        )}

        {/* Rename Category Dialog */}
        <Dialog
          open={Boolean(renameTarget)}
          onOpenChange={(open) => {
            if (!open) setRenameTarget(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Đổi tên chuyên mục khoa học</DialogTitle>
              <DialogDescription>
                Cập nhật tên hiển thị cho chuyên mục{" "}
                <strong className="metric-value">{renameTarget?.slug}</strong> (Phiên bản #
                {renameTarget?.revision ?? 1}). Đường dẫn cũ vẫn được giữ nguyên.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="m10-rename-cat" className="text-xs font-semibold text-foreground">
                Tên chuyên mục mới
              </label>
              <Input
                id="m10-rename-cat"
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRenameTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="tactile"
                size="sm"
                disabled={renameValue.trim().length < 2 || renameCategoryMutation.isPending}
                onClick={() => {
                  if (!renameTarget) return
                  renameCategoryMutation.mutate({
                    categoryId: renameTarget.categoryId,
                    nameVi: renameValue.trim(),
                    expectedRevision: renameTarget.revision,
                  })
                }}
              >
                <span>{renameCategoryMutation.isPending ? "Đang lưu..." : "Lưu tên mới"}</span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Soft-Retire Confirmation Dialog */}
        <Dialog
          open={Boolean(retireTarget)}
          onOpenChange={(open) => {
            if (!open) setRetireTarget(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Xác nhận ngừng sử dụng mềm chuyên mục</DialogTitle>
              <DialogDescription>
                Chuyên mục <strong>{retireTarget?.nameVi}</strong> (hiện có{" "}
                <span className="metric-value tabular-nums font-semibold text-foreground">
                  {retireTarget?.visiblePostCount ?? 0}
                </span>{" "}
                bài viết, phiên bản{" "}
                <span className="metric-value tabular-nums font-semibold text-foreground">
                  Phiên bản #{retireTarget?.revision ?? 1}
                </span>
                ) sẽ chuyển sang trạng thái ngừng sử dụng mềm. Các bài viết đã xuất bản vẫn giữ
                nguyên liên kết lịch sử; tác giả mới sẽ không chọn thêm chuyên mục này.
              </DialogDescription>
            </DialogHeader>

            <div className="flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <Clock className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Phiên bản đối chiếu:{" "}
                <strong className="metric-value tabular-nums text-foreground">
                  Phiên bản #{retireTarget?.revision ?? 1}
                </strong>
              </span>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRetireTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                disabled={retireMutation.isPending}
                onClick={() => {
                  if (!retireTarget) return
                  retireMutation.mutate(retireTarget)
                }}
              >
                <Archive className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {retireMutation.isPending ? "Đang cập nhật..." : "Xác nhận ngừng dùng mềm"}
                </span>
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </PermissionGate>
  )
}
