"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion, useScroll, useSpring } from "framer-motion"
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookMarked,
  ChevronDown,
  Clock,
  CornerDownRight,
  ExternalLink,
  FileWarning,
  Lock,
  MessageSquare,
  PenLine,
  ShieldCheck,
  ThumbsUp,
  Trash2,
} from "lucide-react"
import { toast } from "sonner"
import { PikoMascot } from "@/components/mascot/piko-mascot"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import {
  PAudienceScopeBadge,
  PIdempotentSubmitBtn,
} from "@/components/ui/particles"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { BlogCommentRecord, BlogPostRecord } from "@/lib/api/contracts"
import { sanitizeBlogHtml, sanitizePlainComment } from "@/lib/security/sanitize-html"
import { cn, formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import {
  blogKeys,
  buildSanitizedEditorialSections,
  COMMENT_STATUS_META,
  estimateReadingMinutes,
  extractQuickTakeaways,
  getApiErrorCode,
  getApiErrorMessage,
  LAB_CATALOG,
  REVISION_STATUS_META,
  splitEditorialTitle,
} from "../lib/blog-helpers"
import { MitochondrionDiagram } from "./mitochondrion-diagram"

export interface BlogReaderViewProps {
  slug: string
}

export function BlogReaderView({ slug }: BlogReaderViewProps) {
  const queryClient = useQueryClient()
  const { principal, isGuest, hasAnyPermission } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const [activeTocId, setActiveTocId] = React.useState<string>("")
  const [summaryOpen, setSummaryOpen] = React.useState(false)
  const reduceMotion = useMotionReduced()
  const { scrollYProgress } = useScroll()
  const readingScaleX = useSpring(scrollYProgress, {
    stiffness: 260,
    damping: 32,
    restDelta: 0.001,
  })
  const [commentText, setCommentText] = React.useState("")
  const [replyParentId, setReplyParentId] = React.useState<string | null>(null)
  const [replyText, setReplyText] = React.useState("")
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(null)
  const [editingCommentText, setEditingCommentText] = React.useState("")
  const [commentSubmitTick, setCommentSubmitTick] = React.useState(0)
  const [replySubmitTick, setReplySubmitTick] = React.useState(0)

  const postQuery = useQuery({
    queryKey: blogKeys.postBySlug(scopeKey, slug),
    queryFn: () => getApiClient().blogModeration.getPostBySlug(slug),
    retry: false,
  })

  const post = postQuery.data
  // BR38 / AT20: Always display publishedRevision on reader view when ACTIVE.
  // Only fall back to workingRevision if the post is UNPUBLISHED and viewed by author/reviewer.
  const displayRev = post?.publishedRevision ?? post?.workingRevision ?? null
  const isUnpublishedPreview = Boolean(post && !post.publishedRevision && post.workingRevision)

  const commentsQuery = useQuery({
    queryKey: blogKeys.comments(scopeKey, post?.postId ?? "", false),
    queryFn: () => getApiClient().blogModeration.listComments(post!.postId, false),
    enabled: Boolean(post?.postId && post.postStatus === "ACTIVE" && post.publishedRevision),
  })

  // Fetch accessible peer posts for subtle bottom-left curatorial cross-link (strictly respects BR39 / AT21)
  const relatedPostsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { relatedFor: slug }),
    queryFn: () => getApiClient().blogModeration.listPosts(),
    enabled: Boolean(post),
  })

  const relatedPost = React.useMemo(() => {
    const list = relatedPostsQuery.data ?? []
    return (
      list.find(
        (item) =>
          item.slug !== slug &&
          item.postStatus === "ACTIVE" &&
          Boolean(item.publishedRevision),
      ) ?? null
    )
  }, [relatedPostsQuery.data, slug])

  const linkedLab = displayRev?.linkedLabCode ? LAB_CATALOG[displayRev.linkedLabCode] : null

  const hasCommentsSection = Boolean(
    post && post.postStatus === "ACTIVE" && post.publishedRevision,
  )

  const { htmlWithIds, toc } = React.useMemo(() => {
    if (!displayRev) return { htmlWithIds: "", toc: [] }
    const sanitized = sanitizeBlogHtml(displayRev.contentHtml)
    return buildSanitizedEditorialSections(sanitized, {
      hasLinkedLab: Boolean(linkedLab),
      hasSources: displayRev.sourcesVi.length > 0,
      hasComments: hasCommentsSection,
    })
  }, [displayRev, linkedLab, hasCommentsSection])

  const readMinutes = React.useMemo(
    () => (displayRev ? estimateReadingMinutes(displayRev.contentHtml, displayRev.excerptVi) : 2),
    [displayRev],
  )

  const quickTakeaways = React.useMemo(
    () =>
      displayRev
        ? extractQuickTakeaways(displayRev.contentHtml, displayRev.excerptVi, linkedLab)
        : [],
    [displayRev, linkedLab],
  )

  const effectiveActiveTocId =
    activeTocId && toc.some((t) => t.id === activeTocId) ? activeTocId : (toc[0]?.id ?? "")

  React.useEffect(() => {
    if (toc.length === 0 || typeof IntersectionObserver === "undefined") return
    const elements = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null)
    if (elements.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting)
        if (visible?.target.id) {
          setActiveTocId(visible.target.id)
        }
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0.05 },
    )
    for (const el of elements) observer.observe(el)
    return () => observer.disconnect()
  }, [toc])

  const bookmarkMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.toggleBookmark(postId),
    onSuccess: (result) => {
      queryClient.setQueryData<BlogPostRecord | undefined>(
        blogKeys.postBySlug(scopeKey, slug),
        (prev) => (prev ? { ...prev, userBookmarked: result.bookmarked } : prev),
      )
      void queryClient.invalidateQueries({ queryKey: blogKeys.bookmarks(scopeKey) })
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        result.bookmarked
          ? "Đã lưu bài viết vào danh sách đọc sau."
          : "Đã bỏ lưu bài viết khỏi danh sách của bạn.",
      )
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const helpfulMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.toggleHelpful(postId),
    onSuccess: (result) => {
      queryClient.setQueryData<BlogPostRecord | undefined>(
        blogKeys.postBySlug(scopeKey, slug),
        (prev) =>
          prev
            ? {
                ...prev,
                userMarkedHelpful: result.helpful,
                helpfulCount: result.helpfulCount,
              }
            : prev,
      )
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        result.helpful
          ? "Đã ghi nhận đánh giá hữu ích cho phiên bản hiện tại."
          : "Đã rút lại đánh giá hữu ích.",
      )
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  const editCommentMutation = useMutation({
    mutationFn: async (input: { commentId: string; bodyText: string }) => {
      const cleaned = sanitizePlainComment(input.bodyText)
      if (cleaned.length < 2) {
        throw new Error("Nội dung bình luận sau chỉnh sửa cần tối thiểu 2 ký tự.")
      }
      return getApiClient().blogModeration.editOwnComment({
        commentId: input.commentId,
        bodyText: cleaned,
      })
    },
    onSuccess: () => {
      setEditingCommentId(null)
      setEditingCommentText("")
      if (post) {
        void queryClient.invalidateQueries({
          queryKey: blogKeys.comments(scopeKey, post.postId, false),
        })
      }
      toast.success("Đã cập nhật bình luận — chuyển sang trạng thái Chờ duyệt lại.")
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const withdrawCommentMutation = useMutation({
    mutationFn: (commentId: string) =>
      getApiClient().blogModeration.withdrawOwnComment(commentId),
    onSuccess: () => {
      if (post) {
        void queryClient.invalidateQueries({
          queryKey: blogKeys.comments(scopeKey, post.postId, false),
        })
      }
      toast.success("Đã thu hồi bình luận của bạn.")
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const handleSubmitTopLevelComment = async (idempotencyKey: string) => {
    if (!post) return
    const cleaned = sanitizePlainComment(commentText)
    if (!cleaned) {
      throw new Error("Vui lòng nhập nội dung bình luận hợp lệ (văn bản thuần, không chứa thẻ HTML).")
    }
    const created = await getApiClient().blogModeration.submitComment({
      postId: post.postId,
      bodyText: cleaned,
      idempotencyKey,
    })
    setCommentText("")
    setCommentSubmitTick((n) => n + 1)
    await queryClient.invalidateQueries({
      queryKey: blogKeys.comments(scopeKey, post.postId, false),
    })
    toast.success("Đã gửi bình luận — đang chờ kiểm duyệt trước khi hiển thị.")
    return { receiptId: created.commentId, confirmed: true }
  }

  const handleSubmitReplyComment = async (parentId: string, idempotencyKey: string) => {
    if (!post) return
    const cleaned = sanitizePlainComment(replyText)
    if (!cleaned) {
      throw new Error("Vui lòng nhập nội dung phản hồi hợp lệ.")
    }
    const created = await getApiClient().blogModeration.submitComment({
      postId: post.postId,
      parentCommentId: parentId,
      bodyText: cleaned,
      idempotencyKey,
    })
    setReplyText("")
    setReplyParentId(null)
    setReplySubmitTick((n) => n + 1)
    await queryClient.invalidateQueries({
      queryKey: blogKeys.comments(scopeKey, post.postId, false),
    })
    toast.success("Đã gửi phản hồi — đang chờ kiểm duyệt trước khi hiển thị.")
    return { receiptId: created.commentId, confirmed: true }
  }

  // Group comments into strictly 2 levels: top-level + max 1 reply level (UC48 / BR43)
  const { rootComments, repliesByParent } = React.useMemo(() => {
    const all = commentsQuery.data ?? []
    const roots: BlogCommentRecord[] = []
    const repliesMap = new Map<string, BlogCommentRecord[]>()

    for (const cmt of all) {
      if (!cmt.parentCommentId) {
        roots.push(cmt)
      } else {
        const list = repliesMap.get(cmt.parentCommentId) ?? []
        list.push(cmt)
        repliesMap.set(cmt.parentCommentId, list)
      }
    }
    return { rootComments: roots, repliesByParent: repliesMap }
  }, [commentsQuery.data])

  // Loading skeleton state
  if (postQuery.isLoading) {
    return (
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(220px,24%)_minmax(0,1fr)] lg:px-8">
        <div className="flex flex-col gap-4 lg:border-r lg:border-border lg:pr-8">
          <Skeleton className="h-4 w-24 rounded-md" />
          <Skeleton className="h-4 w-36 rounded-md" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 lg:pl-4">
          <Skeleton className="h-12 w-5/6 rounded-lg" />
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    )
  }

  // Zero-leak access-revoked / suspended / retired / not-found states (BR39 / AT21 / UC44)
  if (postQuery.isError || !post || !displayRev) {
    const errCode = getApiErrorCode(postQuery.error)
    const isRevoked = errCode === "CLASS_ACCESS_REVOKED"
    const isSuspended = errCode === "POST_SUSPENDED"
    const isRetired = errCode === "POST_RETIRED"
    const isForbidden = errCode === "FORBIDDEN"
    const isNotFound = errCode === "POST_NOT_FOUND"

    if (isRevoked || isSuspended || isRetired || isForbidden || isNotFound) {
      return (
        <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-16 sm:px-6">
          <EmptyState
            icon={isSuspended ? FileWarning : isRetired ? Archive : Lock}
            title={
              isRevoked
                ? "Nội dung không nằm trong phạm vi truy cập của bạn"
                : isSuspended
                  ? "Bài viết tạm ngưng hiển thị"
                  : isRetired
                    ? "Bài viết đã ngừng hiển thị"
                    : isForbidden
                      ? "Không có quyền xem bản thảo này"
                      : "Không tìm thấy bài viết"
            }
            description={
              isRevoked
                ? "Bài viết thuộc phạm vi nội bộ lớp mà bạn không còn là thành viên hoạt động. Hệ thống ẩn hoàn toàn tiêu đề và thông tin liên quan để bảo vệ dữ liệu lớp học."
                : isSuspended
                  ? "Bài viết đã được quản trị viên tạm đình chỉ hiển thị theo quy trình kiểm duyệt cộng đồng."
                  : isRetired
                    ? "Tác giả đã ngừng phát hành bài viết này khỏi danh sách công khai."
                    : isForbidden
                      ? "Bản nháp riêng tư chỉ hiển thị cho tác giả và người phản biện được phân công."
                      : "Đường dẫn bài viết không tồn tại hoặc đã thay đổi."
            }
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/blog">
                  <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Quay lại Tạp chí khoa học</span>
                </Link>
              </Button>
            }
          />
        </div>
      )
    }

    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
        <ErrorRetryBanner
          title="Không thể tải bài viết"
          message={getApiErrorMessage(postQuery.error)}
          onRetry={() => void postQuery.refetch()}
        />
      </div>
    )
  }

  const titleParts = splitEditorialTitle(displayRev.titleVi)
  const isOwner = principal?.userId === post.authorId
  const canReview = hasAnyPermission("blog.review") || hasAnyPermission("blog.moderate")
  const scrollToSection = (sectionId: string) => {
    setActiveTocId(sectionId)
    const target = document.getElementById(sectionId)
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" })
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      {/* Razor-thin top reading progress bar */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: reduceMotion ? scrollYProgress : readingScaleX }}
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-domain-bio"
      />
      {/* Open 24/76 editorial spread directly on #FAF9F5 — zero enclosing cards or stacked sidebar boxes */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(220px,24%)_minmax(0,1fr)] lg:gap-0">
        {/* LEFT STICKY CURATORIAL RAIL (~24%) — stacks below article on mobile */}
        <aside
          aria-label="Thông tin biên tập và mục lục bài viết"
          className="flex flex-col gap-5 border-t border-border pt-8 lg:sticky lg:top-20 lg:self-start lg:border-r lg:border-t-0 lg:pr-8 lg:pt-0"
        >
          <Link
            href="/blog"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Tạp chí khoa học</span>
          </Link>

          {/* Audience, revision, category & attribution */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <PAudienceScopeBadge scope={displayRev.proposedAudience} />
              {displayRev.proposedAudience === "CLASS" && displayRev.classNameVi ? (
                <span className="text-xs font-medium text-foreground">
                  · {displayRev.classNameVi}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>{isUnpublishedPreview ? "Xem trước bản thảo" : "Đã phản biện"}</span>
              <span aria-hidden="true">·</span>
              <PAudienceScopeBadge scope="REV" revisionNumber={displayRev.revisionNumber} />
            </div>

            <p className="text-sm font-semibold text-foreground">{post.categoryNameVi}</p>

            <dl className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
              <div>
                <dt className="inline">Tác giả: </dt>
                <dd className="inline font-medium text-foreground">{post.authorName}</dd>
              </div>
              <div>
                <dt className="inline">Phản biện: </dt>
                <dd className="inline font-medium text-foreground">
                  {isUnpublishedPreview ? "Chưa phát hành" : "Phản biện độc lập"}
                </dd>
              </div>
              {post.publishedAt ? (
                <div>
                  <dt className="inline">Xuất bản: </dt>
                  <dd className="inline metric-value tabular-nums">
                    {formatVNDate(post.publishedAt)}
                  </dd>
                </div>
              ) : null}
            </dl>

            {/* Mandatory non-official community disclaimer */}
            <p className="pt-1 text-xs italic leading-relaxed text-muted-foreground">
              Bài chia sẻ cộng đồng — không thay thế học liệu chính thức
            </p>
          </div>

          <Separator />

          {/* Editorial Table of Contents */}
          {toc.length > 0 ? (
            <nav aria-label="Trong bài viết này" className="flex flex-col gap-2.5">
              <p className="text-xs font-semibold text-foreground">
                Trong bài viết
              </p>
              <ol className="flex flex-col gap-2">
                {toc.map((item) => {
                  const isActive = effectiveActiveTocId === item.id
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => scrollToSection(item.id)}
                        className={cn(
                          "group flex w-full items-baseline gap-2.5 rounded-md py-0.5 text-left text-xs leading-snug transition-colors",
                          item.level === 3 && "pl-2",
                          isActive
                            ? "font-semibold text-primary-text"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "metric-value tabular-nums shrink-0 text-[11px]",
                            isActive ? "text-primary-text" : "text-muted-foreground/80",
                          )}
                        >
                          {item.indexLabel}
                        </span>
                        <span>{item.label}</span>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </nav>
          ) : null}

          <Separator />

          {/* Flat editorial reader actions (Bookmark, Revision-scoped Helpful 0 XP, Issue Report) */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isGuest || isUnpublishedPreview || bookmarkMutation.isPending}
                onClick={() => bookmarkMutation.mutate(post.postId)}
                aria-pressed={post.userBookmarked}
                className={cn(
                  "h-8 rounded-lg px-2.5 text-xs",
                  post.userBookmarked && "text-primary-text",
                )}
              >
                <Bookmark
                  className={cn("size-3.5", post.userBookmarked && "fill-current")}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{post.userBookmarked ? "Đã lưu" : "Lưu bài"}</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isGuest || isUnpublishedPreview || helpfulMutation.isPending}
                onClick={() => helpfulMutation.mutate(post.postId)}
                aria-pressed={post.userMarkedHelpful}
                title={`Đánh giá hữu ích gắn với Phiên bản #${displayRev.revisionNumber}`}
                className={cn(
                  "h-8 rounded-lg px-2.5 text-xs",
                  post.userMarkedHelpful && "text-primary-text",
                )}
              >
                <ThumbsUp
                  className={cn("size-3.5", post.userMarkedHelpful && "fill-current")}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>
                  Hữu ích (
                  <span className="metric-value tabular-nums">{post.helpfulCount}</span>)
                </span>
              </Button>

              <IssueReportTrigger
                objectType="BLOG_POST"
                objectId={post.postId}
                objectLabel={displayRev.titleVi}
                version={`rev-${displayRev.revisionNumber}`}
                variant="ghost"
              />
            </div>

            <p className="metric-value tabular-nums text-[11px] text-muted-foreground">
              Gắn với Phiên bản #{displayRev.revisionNumber} · 0 XP
              {isGuest ? " · Đăng nhập để tương tác" : ""}
            </p>
          </div>

          {/* Owner / Reviewer quick jump when a separate workingRevision exists (BR38 / AT20) */}
          {(isOwner || canReview) && post.workingRevision ? (
            <>
              <Separator />
              <div className="flex flex-col gap-2 text-xs">
                <p className="font-medium text-foreground">
                  Có bản làm việc Phiên bản{" "}
                  <span className="metric-value tabular-nums">
                    #{post.workingRevision.revisionNumber}
                  </span>{" "}
                  ({REVISION_STATUS_META[post.workingRevision.status].labelVi})
                </p>
                <p className="leading-relaxed text-muted-foreground">
                  {post.publishedRevision
                    ? "Độc giả hiện tại chỉ nhìn thấy bản đã xuất bản ở trang này."
                    : "Bản thảo chưa xuất bản — chỉ tác giả và kiểm duyệt viên nhìn thấy."}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  {isOwner ? (
                    <Link
                      href={`/blog/studio/${post.postId}/edit`}
                      className="inline-flex items-center gap-1 font-medium text-primary-text hover:underline"
                    >
                      <PenLine className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Mở trình soạn thảo</span>
                    </Link>
                  ) : null}
                  {canReview && post.workingRevision.status === "IN_REVIEW" ? (
                    <Link
                      href="/studio/blog-reviews"
                      className="inline-flex items-center gap-1 font-medium text-primary-text hover:underline"
                    >
                      <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Tới hàng đợi phản biện</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}

          {/* Subtle curatorial cross-link to another permitted post (mirrors final_05 bottom-left) */}
          {relatedPost?.publishedRevision ? (
            <>
              <Separator />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <PAudienceScopeBadge scope={relatedPost.publishedRevision.proposedAudience} />
                  {relatedPost.publishedRevision.classNameVi ? (
                    <span className="text-[11px] font-medium text-muted-foreground">
                      · {relatedPost.publishedRevision.classNameVi}
                    </span>
                  ) : null}
                </div>
                <Link
                  href={`/blog/${relatedPost.slug}`}
                  className="group inline-flex items-start gap-1 text-xs font-medium leading-snug text-foreground transition-colors hover:text-primary-text"
                >
                  <span>{relatedPost.publishedRevision.titleVi}</span>
                  <ArrowRight
                    className="mt-0.5 size-3 shrink-0 transition-transform group-hover:translate-x-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </Link>
              </div>
            </>
          ) : null}
        </aside>

        {/* RIGHT EDITORIAL READING COLUMN (~76%) — renders first on mobile */}
        <article className="order-first flex min-w-0 flex-col gap-8 lg:order-none lg:pl-12">
          {/* Mobile quick back-link above headline */}
          <Link
            href="/blog"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text lg:hidden"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Tạp chí khoa học</span>
          </Link>
          {/* Monumental Fraunces headline & lead */}
          <div className="flex max-w-[68ch] flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-primary-text">{post.categoryNameVi}</span>
              <span aria-hidden="true">·</span>
              <span className="metric-value inline-flex items-center gap-1">
                <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                <span>{readMinutes} phút đọc</span>
              </span>
              {linkedLab ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="metric-value font-medium text-foreground">
                    {linkedLab.code} · {linkedLab.telemetryPreview}
                  </span>
                </>
              ) : null}
            </div>

            <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[2.75rem] lg:leading-[1.13]">
              <span>{titleParts.lead}</span>
              {titleParts.accent ? (
                <>
                  {" "}
                  <span className="italic text-primary-text">{titleParts.accent}</span>
                </>
              ) : null}
            </h1>
            <p className="text-base leading-relaxed text-muted-foreground sm:text-lg">
              {displayRev.excerptVi}
            </p>
          </div>

          {/* Collapsible 30-second Piko Quick Takeaways */}
          {quickTakeaways.length > 0 ? (
            <div className="max-w-[68ch] overflow-hidden rounded-xl border border-border bg-card">
              <button
                type="button"
                aria-expanded={summaryOpen}
                onClick={() => setSummaryOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#FAF9F5]"
              >
                <div className="flex items-center gap-2.5">
                  <PikoMascot size="xs" mood={summaryOpen ? "happy" : "curious"} reactKey={String(summaryOpen)} />
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-foreground">
                      Tóm tắt nhanh 30 giây cùng Piko
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {quickTakeaways.length} ý cốt lõi trước khi đọc chi tiết
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    summaryOpen && "rotate-180",
                  )}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence initial={false}>
                {summaryOpen ? (
                  <motion.div
                    initial={reduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={reduceMotion ? undefined : { height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
                    className="overflow-hidden"
                  >
                    <ul className="flex flex-col gap-2 border-t border-border bg-[#FAF9F5] px-4 py-3.5 text-xs leading-relaxed text-foreground">
                      {quickTakeaways.map((point, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="metric-value mt-0.5 inline-flex size-4.5 shrink-0 items-center justify-center rounded-md bg-[#14181F] text-[10px] font-bold text-[#FAF9F5]">
                            {idx + 1}
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : null}

          {/* Bespoke botanical mitochondrion SVG diagram for BIO01, or Sunlit 3D PBR Specimen Banner for other Labs */}
          {displayRev.linkedLabCode === "BIO01" ? (
            <MitochondrionDiagram
              captionVi={
                displayRev.coverImageAlt ||
                "Cấu trúc mào ti thể (Cristae) & chuỗi tổng hợp ATP"
              }
              licenseVi={displayRev.coverImageLicenseVi || "CC BY 4.0"}
            />
          ) : linkedLab ? (
            <figure className="flex max-w-[68ch] flex-col overflow-hidden rounded-xl border border-border bg-[#F5F3EC]">
              <div className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
                <div className="relative flex size-40 shrink-0 items-center justify-center sm:size-44">
                  <Image
                    src={linkedLab.specimenSrc}
                    alt={displayRev.coverImageAlt || linkedLab.titleVi}
                    fill
                    unoptimized
                    sizes="176px"
                    className="object-contain drop-shadow-[0_14px_18px_rgba(20,24,31,0.14)]"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2 text-center sm:text-left">
                  <span className="metric-value text-[11px] font-semibold text-primary-text">
                    Minh họa thực nghiệm · {linkedLab.code} {linkedLab.version}
                  </span>
                  <p className="font-display text-lg font-bold text-foreground">
                    {linkedLab.titleVi}
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {displayRev.coverImageAlt || linkedLab.subtitleVi}
                  </p>
                  <div className="pt-1">
                    <Link
                      href={linkedLab.workbenchHref}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
                    >
                      <span>Mở phòng Lab {linkedLab.code} kiểm chứng trực tiếp</span>
                      <ArrowUpRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
              {displayRev.coverImageLicenseVi ? (
                <figcaption className="metric-value border-t border-border/70 bg-card/70 px-5 py-2 text-[11px] text-muted-foreground">
                  Nguồn &amp; Giấy phép: {displayRev.coverImageLicenseVi}
                </figcaption>
              ) : null}
            </figure>
          ) : displayRev.coverImageAlt ? (
            <figure className="flex max-w-[68ch] flex-col gap-1 border-l border-border pl-4 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                Mô tả hình minh họa: {displayRev.coverImageAlt}
              </span>
              {displayRev.coverImageLicenseVi ? (
                <figcaption className="metric-value tabular-nums">
                  Nguồn &amp; Giấy phép: {displayRev.coverImageLicenseVi}
                </figcaption>
              ) : null}
            </figure>
          ) : null}

          {/* Sanitized HTML editorial body (DOMPurify strict allowlist) */}
          <div
            className="editorial-prose text-[15.5px] text-foreground [&_a]:font-medium [&_a]:text-primary-text [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:my-6 [&_blockquote]:border-l [&_blockquote]:border-border [&_blockquote]:pl-5 [&_blockquote]:italic [&_blockquote]:text-foreground/85 [&_code]:rounded-md [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.88em] [&_em]:italic [&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:scroll-mt-24 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:scroll-mt-24 [&_h3]:font-display [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-foreground [&_hr]:my-6 [&_hr]:border-border [&_li]:mb-1.5 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-4 [&_p]:leading-[1.78] [&_p]:text-foreground/90 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: htmlWithIds }}
          />

          {/* Crisp Linked 3D Lab Verification Bar with Real PBR Specimen */}
          {linkedLab ? (
            <section
              id="phong-thi-nghiem-lien-ket"
              aria-label="Phòng thí nghiệm liên kết"
              className="max-w-[68ch] scroll-mt-24 rounded-xl border border-border bg-card p-5 shadow-2xs"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative flex size-20 shrink-0 items-center justify-center rounded-xl bg-[#F5F3EC] p-2">
                    <Image
                      src={linkedLab.specimenSrc}
                      alt={linkedLab.titleVi}
                      fill
                      unoptimized
                      sizes="80px"
                      className="object-contain p-1.5 drop-shadow-[0_6px_10px_rgba(20,24,31,0.12)]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="metric-value tabular-nums text-xs font-medium text-primary-text">
                      {linkedLab.code} · {linkedLab.telemetryPreview}
                    </p>
                    <h2 className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                      {linkedLab.titleVi}
                    </h2>
                    <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
                      {linkedLab.subtitleVi}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                  <Button asChild variant="tactile" size="default" className="px-5">
                    <Link href={linkedLab.workbenchHref}>
                      <span>{linkedLab.ctaLabelVi}</span>
                      <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                  <Link
                    href={linkedLab.href}
                    className="text-center text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline sm:text-right"
                  >
                    Xem tóm tắt lý thuyết {linkedLab.code}
                  </Link>
                </div>
              </div>
            </section>
          ) : null}

          {/* Sources & Attribution block */}
          {displayRev.sourcesVi.length > 0 ? (
            <section
              id="tai-lieu-tham-khao"
              aria-label="Nguồn và tài liệu tham khảo"
              className="flex max-w-[68ch] scroll-mt-24 flex-col gap-3 border-t border-border pt-6"
            >
              <h2 className="font-display text-lg font-semibold text-foreground">
                Nguồn &amp; Tài liệu tham khảo
              </h2>
              <ol className="flex flex-col gap-2 pl-5 text-sm leading-relaxed text-muted-foreground list-decimal">
                {displayRev.sourcesVi.map((source, idx) => (
                  <li key={`${idx}-${source}`}>{source}</li>
                ))}
              </ol>

              {post.tags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {post.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="rounded-lg font-normal">
                      {tag}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {/* Pre-Moderated Comments Section (UC48 / BR43) */}
          {post.postStatus === "ACTIVE" && post.publishedRevision ? (
            <section
              id="thao-luan"
              aria-label="Thảo luận tiền kiểm duyệt"
              className="flex max-w-[68ch] scroll-mt-24 flex-col gap-6 border-t border-border pt-8"
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <MessageSquare
                    className="size-4 text-primary-text"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h2 className="font-display text-xl font-semibold text-foreground">
                    Bình luận kiểm duyệt trước khi hiển thị
                  </h2>
                </div>
                <p className="text-xs text-muted-foreground">
                  Duyệt trước khi hiển thị · Tối đa 1 cấp trả lời
                </p>
              </div>

              {/* Composer */}
              {isGuest ? (
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    Vui lòng đăng nhập để tham gia thảo luận khoa học.
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <Link href="/auth/login">
                      <span>Đăng nhập</span>
                      <ExternalLink className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <label
                    htmlFor="m10-new-comment"
                    className="text-xs font-semibold text-foreground"
                  >
                    Đặt câu hỏi hoặc trao đổi học thuật (Phiên bản{" "}
                    <span className="metric-value tabular-nums">
                      #{displayRev.revisionNumber}
                    </span>
                    )
                  </label>
                  <Textarea
                    id="m10-new-comment"
                    value={commentText}
                    onChange={(event) => setCommentText(event.target.value)}
                    placeholder="Viết nhận xét hoặc câu hỏi của bạn bằng văn bản thuần..."
                    rows={3}
                  />
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-muted-foreground">
                      Bình luận mới sẽ ở trạng thái{" "}
                      <strong className="font-medium text-domain-phy-text">Chờ duyệt</strong>{" "}
                      cho tới khi kiểm duyệt viên độc lập thông qua.
                    </p>
                    <PIdempotentSubmitBtn
                      onSubmit={handleSubmitTopLevelComment}
                      intentSignature={`cmt-${post.postId}-${commentSubmitTick}-${commentText.trim()}`}
                      label="Gửi bình luận"
                      submittingLabel="Đang gửi..."
                      confirmedLabel="Đã gửi chờ duyệt"
                      disabled={commentText.trim().length < 3}
                      size="sm"
                    />
                  </div>
                </div>
              )}

              {/* Comment list */}
              {commentsQuery.isError ? (
                <ErrorRetryBanner
                  title="Không thể tải bình luận"
                  message={getApiErrorMessage(commentsQuery.error)}
                  onRetry={() => void commentsQuery.refetch()}
                />
              ) : commentsQuery.isLoading ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-20 w-full rounded-xl" />
                  <Skeleton className="h-20 w-full rounded-xl" />
                </div>
              ) : rootComments.length === 0 ? (
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4 py-6 text-sm text-muted-foreground">
                  <BookMarked className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Chưa có bình luận nào được duyệt cho phiên bản bài viết này.</span>
                </div>
              ) : (
                <ol className="flex flex-col divide-y divide-border">
                  {rootComments.map((cmt) => {
                    const statusMeta = COMMENT_STATUS_META[cmt.status]
                    const replies = repliesByParent.get(cmt.commentId) ?? []
                    const isReplyingHere = replyParentId === cmt.commentId

                    return (
                      <li key={cmt.commentId} className="flex flex-col gap-3 py-5 first:pt-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-semibold text-foreground">{cmt.authorName}</span>
                            <span aria-hidden="true" className="text-border">
                              ·
                            </span>
                            <time
                              dateTime={cmt.createdAt}
                              className="metric-value tabular-nums text-muted-foreground"
                            >
                              {formatVNDate(cmt.createdAt, { withTime: true })}
                            </time>
                            <span aria-hidden="true" className="text-border">
                              ·
                            </span>
                            <span className="metric-value tabular-nums text-muted-foreground">
                              Phiên bản #{cmt.publicationRevision}
                            </span>

                            {cmt.status === "PENDING" ? (
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-lg border border-domain-phy/40 bg-card px-2 py-0.5 text-[11px] font-medium",
                                  statusMeta.textClassName,
                                )}
                              >
                                <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>Chờ duyệt</span>
                              </span>
                            ) : null}
                          </div>

                          <IssueReportTrigger
                            objectType="BLOG_COMMENT"
                            objectId={cmt.commentId}
                            objectLabel={`Bình luận của ${cmt.authorName}`}
                            version={`rev-${cmt.publicationRevision}`}
                            variant="link"
                          />
                        </div>

                        {editingCommentId === cmt.commentId ? (
                          <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
                            <Textarea
                              value={editingCommentText}
                              onChange={(event) => setEditingCommentText(event.target.value)}
                              rows={2}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setEditingCommentId(null)}
                              >
                                Hủy
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                disabled={
                                  editingCommentText.trim().length < 2 ||
                                  editCommentMutation.isPending
                                }
                                onClick={() =>
                                  editCommentMutation.mutate({
                                    commentId: cmt.commentId,
                                    bodyText: editingCommentText,
                                  })
                                }
                              >
                                Lưu chỉnh sửa
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm leading-relaxed text-foreground/90">{cmt.bodyText}</p>
                        )}

                        {cmt.status === "PENDING" ? (
                          <p className="text-xs text-muted-foreground">
                            Chỉ mình bạn và kiểm duyệt viên nhìn thấy bình luận này trước khi được
                            duyệt hiển thị công khai.
                          </p>
                        ) : null}

                        {/* Action bar: Reply (top-level APPROVED) + Author Edit/Withdraw */}
                        <div className="flex flex-wrap items-center gap-3">
                          {!isGuest && cmt.status === "APPROVED" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReplyParentId(isReplyingHere ? null : cmt.commentId)
                                setReplyText("")
                              }}
                              className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
                            >
                              <CornerDownRight
                                className="size-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>{isReplyingHere ? "Hủy trả lời" : "Trả lời (cấp 1)"}</span>
                            </button>
                          ) : null}
                          {!isGuest &&
                          principal?.userId === cmt.authorId &&
                          (cmt.status === "PENDING" || cmt.status === "APPROVED") ? (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId(cmt.commentId)
                                  setEditingCommentText(cmt.bodyText)
                                }}
                                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                              >
                                <PenLine className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>Chỉnh sửa</span>
                              </button>
                              <button
                                type="button"
                                disabled={withdrawCommentMutation.isPending}
                                onClick={() => withdrawCommentMutation.mutate(cmt.commentId)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
                              >
                                <Trash2 className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>Thu hồi</span>
                              </button>
                            </>
                          ) : null}
                        </div>

                        {/* Inline 1-level reply composer */}
                        {isReplyingHere ? (
                          <div className="ml-6 flex flex-col gap-2.5 rounded-xl border border-border bg-card p-3.5">
                            <label
                              htmlFor={`reply-${cmt.commentId}`}
                              className="text-xs font-medium text-foreground"
                            >
                              Trả lời {cmt.authorName} (tối đa 1 cấp lồng nhau)
                            </label>
                            <Textarea
                              id={`reply-${cmt.commentId}`}
                              value={replyText}
                              onChange={(event) => setReplyText(event.target.value)}
                              placeholder="Nhập phản hồi của bạn..."
                              rows={2}
                            />
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setReplyParentId(null)}
                              >
                                Đóng
                              </Button>
                              <PIdempotentSubmitBtn
                                onSubmit={(key) => handleSubmitReplyComment(cmt.commentId, key)}
                                intentSignature={`reply-${cmt.commentId}-${replySubmitTick}-${replyText.trim()}`}
                                label="Gửi phản hồi"
                                submittingLabel="Đang gửi..."
                                confirmedLabel="Đã gửi chờ duyệt"
                                disabled={replyText.trim().length < 2}
                                size="sm"
                              />
                            </div>
                          </div>
                        ) : null}

                        {/* Level-1 nested replies (never show nested reply button inside replies) */}
                        {replies.length > 0 ? (
                          <ol className="ml-6 flex flex-col gap-3 border-l border-border pl-4 pt-1">
                            {replies.map((reply) => {
                              const replyStatusMeta = COMMENT_STATUS_META[reply.status]
                              return (
                                <li key={reply.commentId} className="flex flex-col gap-1.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-semibold text-foreground">
                                        {reply.authorName}
                                      </span>
                                      <span aria-hidden="true" className="text-border">
                                        ·
                                      </span>
                                      <time
                                        dateTime={reply.createdAt}
                                        className="metric-value tabular-nums text-muted-foreground"
                                      >
                                        {formatVNDate(reply.createdAt, { withTime: true })}
                                      </time>
                                      {reply.status === "PENDING" ? (
                                        <span
                                          className={cn(
                                            "inline-flex items-center gap-1 rounded-lg border border-domain-phy/40 bg-card px-2 py-0.5 text-[11px] font-medium",
                                            replyStatusMeta.textClassName,
                                          )}
                                        >
                                          <Clock
                                            className="size-3"
                                            strokeWidth={1.75}
                                            aria-hidden="true"
                                          />
                                          <span>Chờ duyệt</span>
                                        </span>
                                      ) : null}
                                    </div>
                                    <IssueReportTrigger
                                      objectType="BLOG_COMMENT"
                                      objectId={reply.commentId}
                                      objectLabel={`Phản hồi của ${reply.authorName}`}
                                      version={`rev-${reply.publicationRevision}`}
                                      variant="link"
                                    />
                                  </div>
                                  {editingCommentId === reply.commentId ? (
                                    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
                                      <Textarea
                                        value={editingCommentText}
                                        onChange={(event) => setEditingCommentText(event.target.value)}
                                        rows={2}
                                      />
                                      <div className="flex items-center justify-end gap-2">
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => setEditingCommentId(null)}
                                        >
                                          Hủy
                                        </Button>
                                        <Button
                                          type="button"
                                          size="sm"
                                          disabled={
                                            editingCommentText.trim().length < 2 ||
                                            editCommentMutation.isPending
                                          }
                                          onClick={() =>
                                            editCommentMutation.mutate({
                                              commentId: reply.commentId,
                                              bodyText: editingCommentText,
                                            })
                                          }
                                        >
                                          Lưu chỉnh sửa
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-sm leading-relaxed text-foreground/90">
                                      {reply.bodyText}
                                    </p>
                                  )}
                                  {!isGuest &&
                                  principal?.userId === reply.authorId &&
                                  (reply.status === "PENDING" || reply.status === "APPROVED") ? (
                                    <div className="flex items-center gap-3 pt-0.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingCommentId(reply.commentId)
                                          setEditingCommentText(reply.bodyText)
                                        }}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                                      >
                                        <PenLine className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                        <span>Chỉnh sửa</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={withdrawCommentMutation.isPending}
                                        onClick={() => withdrawCommentMutation.mutate(reply.commentId)}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-destructive"
                                      >
                                        <Trash2 className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                        <span>Thu hồi</span>
                                      </button>
                                    </div>
                                  ) : null}
                                </li>
                              )
                            })}
                          </ol>
                        ) : null}
                      </li>
                    )
                  })}
                </ol>
              )}
            </section>
          ) : null}
        </article>
      </div>
    </div>
  )
}
