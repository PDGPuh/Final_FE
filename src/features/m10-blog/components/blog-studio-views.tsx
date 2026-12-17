"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Eye,
  FileCheck2,
  FileEdit,
  FileWarning,
  Heading2,
  Heading3,
  ImagePlus,
  Info,
  List,
  Lock,
  PenLine,
  Plus,
  Quote,
  RefreshCw,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react"
import { toast } from "sonner"
import { PermissionGate } from "@/components/layout/role-guard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { PAudienceScopeBadge } from "@/components/ui/particles"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { BlogAudience, BlogPostRecord, LabCode } from "@/lib/api/contracts"
import { sanitizeBlogHtml } from "@/lib/security/sanitize-html"
import {
  validateImageUpload,
  type ImageUploadValidationResult,
} from "@/lib/security/upload-validator"
import { cn, formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import {
  ALL_LAB_CODES,
  AUDIENCE_DESCRIPTION_VI,
  blogKeys,
  getApiErrorCode,
  getApiErrorMessage,
  LAB_CATALOG,
  POST_STATUS_META,
  REVISION_STATUS_META,
} from "../lib/blog-helpers"

function StudioAccessFallback({ isGuest }: { isGuest: boolean }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
      <EmptyState
        icon={Lock}
        title={isGuest ? "Đăng nhập để mở Studio tác giả" : "Tài khoản chưa có quyền viết bài"}
        description={
          isGuest
            ? "Bạn cần đăng nhập tài khoản học viên, giảng viên hoặc biên tập viên để soạn thảo và gửi phản biện bài viết khoa học."
            : "Tài khoản hiện tại chưa được cấp quyền biên soạn bài viết. Hãy liên hệ quản trị viên hoặc chuyển sang vai trò phù hợp."
        }
        action={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/blog">Quay lại Tạp chí</Link>
            </Button>
            {isGuest ? (
              <Button asChild variant="tactile" size="sm">
                <Link href="/auth/login">Đăng nhập</Link>
              </Button>
            ) : null}
          </div>
        }
      />
    </div>
  )
}

/**
 * Reusable Dual-Lifecycle status banner clearly distinguishing BlogPostStatus vs PostRevision (BR38 / AT20).
 */
function DualLifecycleBanner({ post }: { post: BlogPostRecord | null }) {
  if (!post) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-foreground">
          <span>Bản thảo mới · Chưa xuất bản · Phiên bản làm việc #1 (Bản nháp)</span>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Bản thảo mới mặc định ở chế độ riêng tư và chỉ hiển thị công khai hoặc trong lớp sau khi
          gửi duyệt và được người phản biện độc lập thông qua.
        </p>
      </div>
    )
  }

  const postMeta = POST_STATUS_META[post.postStatus]
  const workingRev = post.workingRevision
  const publishedRev = post.publishedRevision
  const workingMeta = workingRev ? REVISION_STATUS_META[workingRev.status] : null

  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        post.postStatus === "SUSPENDED"
          ? "border-destructive/45"
          : post.postStatus === "ACTIVE"
            ? "border-domain-bio/35"
            : "border-border",
      )}
    >
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
          <span aria-hidden="true" className={cn("size-1.5 rounded-full", postMeta.dotClassName)} />
          <span>Trạng thái bài viết:</span>
          <span className={postMeta.textClassName}>{postMeta.labelVi}</span>
        </span>

        <span aria-hidden="true" className="text-border">
          |
        </span>

        {publishedRev ? (
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span>Bản đang xuất bản:</span>
            <PAudienceScopeBadge scope="REV" revisionNumber={publishedRev.revisionNumber} />
            <PAudienceScopeBadge scope={publishedRev.proposedAudience} />
          </span>
        ) : (
          <span className="text-muted-foreground">Chưa có bản đã xuất bản</span>
        )}

        {workingRev && workingMeta ? (
          <>
            <span aria-hidden="true" className="text-border">
              |
            </span>
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span>Bản làm việc:</span>
              <span className="metric-value tabular-nums font-semibold text-foreground">
                Phiên bản #{workingRev.revisionNumber}
              </span>
              <span className={cn("font-medium", workingMeta.textClassName)}>
                · {workingMeta.labelVi}
              </span>
            </span>
          </>
        ) : null}
      </div>

      {post.postStatus === "ACTIVE" && publishedRev ? (
        <div className="flex items-start gap-2.5 border-t border-border pt-2.5 text-xs leading-relaxed text-foreground">
          <Info
            className="mt-0.5 size-4 shrink-0 text-domain-bio"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p>
            <strong>Đang chỉnh sửa song song với bản đã xuất bản:</strong> Độc giả hiện vẫn tiếp tục
            đọc bản đã duyệt{" "}
            <span className="metric-value tabular-nums font-semibold">
              Phiên bản #{publishedRev.revisionNumber}
            </span>{" "}
            (<Link href={`/blog/${post.slug}`} className="text-primary-text underline underline-offset-2">xem bản công khai</Link>).
            Mọi chỉnh sửa ở đây được lưu vào bản làm việc mới và không thay đổi nội dung công khai
            cho tới khi được phản biện độc lập phê duyệt.
          </p>
        </div>
      ) : null}

      {post.postStatus === "SUSPENDED" ? (
        <div className="flex items-start gap-2.5 border-t border-border pt-2.5 text-xs leading-relaxed text-destructive">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <p>
            <strong>Bài viết đang bị đình chỉ:</strong>{" "}
            {post.suspendedReasonVi || "Đã bị tạm ngưng hiển thị bởi quản trị viên."} Không thể
            xuất bản lại bằng cách gửi bản chỉnh sửa mới.
          </p>
        </div>
      ) : null}

      {workingRev?.status === "NEEDS_REVISION" && workingRev.reviewerNotesVi ? (
        <div className="flex items-start gap-2.5 border-t border-border pt-2.5 text-xs leading-relaxed text-foreground">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-domain-phy-text"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p>
            <strong>Góp ý từ người phản biện:</strong> {workingRev.reviewerNotesVi}
          </p>
        </div>
      ) : null}
    </div>
  )
}

// ============================================================================
// 1. /blog/studio — AUTHOR WORKSPACE LIST (UC45)
// ============================================================================

export function BlogStudioListView() {
  const queryClient = useQueryClient()
  const { principal, isGuest } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { includeMine: true, studio: true }),
    queryFn: () => getApiClient().blogModeration.listPosts({ includeMine: true }),
    enabled: !isGuest,
  })

  const withdrawReviewMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.withdrawBlogReview(postId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success("Đã rút bản thảo khỏi hàng đợi phản biện về trạng thái Bản nháp.")
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const retirePostMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.retirePost(postId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success("Đã ngừng phát hành bài viết khỏi danh sách công khai.")
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const myPosts = React.useMemo(() => {
    if (!principal) return []
    return (postsQuery.data ?? []).filter((post) => post.authorId === principal.userId)
  }, [postsQuery.data, principal])

  return (
    <PermissionGate
      requiredPermission="blog.write"
      fallback={<StudioAccessFallback isGuest={isGuest} />}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1.5">
            <Link
              href="/blog"
              className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
            >
              <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Tạp chí khoa học</span>
            </Link>
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Studio <span className="italic text-domain-bio">tác giả</span>
            </h1>
            <p className="text-sm text-muted-foreground">
              Soạn thảo bản nháp, cập nhật bài đã xuất bản và gửi phản biện độc lập.
            </p>
          </div>

          <Button asChild variant="tactile" size="sm" className="shrink-0 px-4">
            <Link href="/blog/studio/new/edit">
              <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Tạo bản thảo mới</span>
            </Link>
          </Button>
        </div>

        {postsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải danh sách bài viết của bạn"
            message={getApiErrorMessage(postsQuery.error)}
            onRetry={() => void postsQuery.refetch()}
          />
        ) : postsQuery.isLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : myPosts.length === 0 ? (
          <EmptyState
            icon={PenLine}
            title="Bạn chưa có bài viết nào trong Studio"
            description="Bắt đầu soạn thảo một bài phân tích thực nghiệm hoặc ghi chú phòng lab 3D. Mọi bài viết đều qua kiểm duyệt độc lập trước khi xuất bản."
            action={
              <Button asChild variant="tactile" size="sm">
                <Link href="/blog/studio/new/edit">
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tạo bản thảo đầu tiên</span>
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            {myPosts.map((post) => {
              const postMeta = POST_STATUS_META[post.postStatus]
              const displayRev = post.workingRevision ?? post.publishedRevision
              const workingMeta = post.workingRevision
                ? REVISION_STATUS_META[post.workingRevision.status]
                : null
              const canSubmit =
                post.postStatus !== "SUSPENDED" &&
                Boolean(post.workingRevision) &&
                post.workingRevision?.status !== "IN_REVIEW"

              return (
                <div key={post.postId} className="flex flex-col gap-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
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

                      {post.publishedRevision ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>Đang hiển thị:</span>
                          <span className="metric-value tabular-nums font-semibold text-foreground">
                            Phiên bản #{post.publishedRevision.revisionNumber}
                          </span>
                          <PAudienceScopeBadge scope={post.publishedRevision.proposedAudience} />
                        </span>
                      ) : null}

                      {post.workingRevision && workingMeta ? (
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <span aria-hidden="true" className="text-border">
                            ·
                          </span>
                          <span>Bản làm việc:</span>
                          <span className="metric-value tabular-nums font-semibold text-foreground">
                            Phiên bản #{post.workingRevision.revisionNumber}
                          </span>
                          <span className={cn("font-medium", workingMeta.textClassName)}>
                            ({workingMeta.labelVi})
                          </span>
                        </span>
                      ) : null}
                    </div>

                    {displayRev?.updatedAt ? (
                      <time
                        dateTime={displayRev.updatedAt}
                        className="metric-value tabular-nums text-xs text-muted-foreground"
                      >
                        Cập nhật {formatVNDate(displayRev.updatedAt, { withTime: true })}
                      </time>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <h2 className="font-display text-xl font-semibold leading-snug text-foreground">
                      {displayRev?.titleVi || post.slug}
                    </h2>
                    {displayRev?.excerptVi ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {displayRev.excerptVi}
                      </p>
                    ) : null}
                  </div>

                  {post.workingRevision?.reviewerNotesVi ? (
                    <div className="flex items-start gap-2 border-t border-border pt-3 text-xs text-foreground">
                      <AlertTriangle
                        className="mt-0.5 size-3.5 shrink-0 text-domain-phy-text"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Ghi chú phản biện:</strong> {post.workingRevision.reviewerNotesVi}
                      </span>
                    </div>
                  ) : null}

                  {post.postStatus === "SUSPENDED" && post.suspendedReasonVi ? (
                    <div className="flex items-start gap-2 border-t border-border pt-3 text-xs text-destructive">
                      <ShieldAlert
                        className="mt-0.5 size-3.5 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>
                        <strong>Lý do đình chỉ:</strong> {post.suspendedReasonVi}
                      </span>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{post.categoryNameVi}</span>
                      {displayRev?.linkedLabCode ? (
                        <Badge variant="outline" className="metric-value tabular-nums">
                          {displayRev.linkedLabCode}
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {post.postStatus === "ACTIVE" && post.publishedRevision ? (
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/blog/${post.slug}`}>
                            <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Xem bản công khai</span>
                          </Link>
                        </Button>
                      ) : null}

                      {post.workingRevision?.status === "IN_REVIEW" ? (
                        <>
                          <Button type="button" variant="outline" size="sm" disabled>
                            <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Đang chờ phản biện</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={withdrawReviewMutation.isPending}
                            onClick={() => withdrawReviewMutation.mutate(post.postId)}
                          >
                            <Undo2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Rút khỏi hàng đợi</span>
                          </Button>
                        </>
                      ) : (
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/blog/studio/${post.postId}/edit`}>
                            <FileEdit className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              {post.workingRevision ? "Chỉnh sửa bản thảo" : "Tạo bản sửa mới"}
                            </span>
                          </Link>
                        </Button>
                      )}

                      {canSubmit ? (
                        <Button asChild variant="default" size="sm">
                          <Link href={`/blog/studio/${post.postId}/submit`}>
                            <Send className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                            <span>Gửi duyệt</span>
                          </Link>
                        </Button>
                      ) : null}

                      {post.postStatus === "ACTIVE" ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={retirePostMutation.isPending}
                          onClick={() => retirePostMutation.mutate(post.postId)}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Archive className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Ngừng phát hành</span>
                        </Button>
                      ) : null}
                    </div>
                  </div>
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
// 2. /blog/studio/[postId]/edit — STRUCTURED SAFE EDITOR + DOMPURIFY + UPLOAD
// ============================================================================

export interface BlogEditorViewProps {
  postId: string
}

interface ValidatedUploadState {
  fileName: string
  sizeBytes: number
  result: ImageUploadValidationResult
  previewUrl: string | null
}

const DEFAULT_HTML_TEMPLATE =
  "<h2>Bối cảnh khoa học</h2>\n<p>Trình bày ngắn gọn câu hỏi thí nghiệm hoặc cấu trúc 3D mà bạn quan sát.</p>\n<h3>Liên hệ thực hành trên VirtualLab</h3>\n<p>Ghi rõ các thông số đã kiểm chứng (không chứa đáp án bài kiểm tra nội bộ).</p>"

interface BlogEditorFormProps {
  postId: string
  isNew: boolean
  existingPost: BlogPostRecord | null
  scopeKey: string
  onReloadPost: () => void
}

function BlogEditorForm({
  postId,
  isNew,
  existingPost,
  scopeKey,
  onReloadPost,
}: BlogEditorFormProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()

  const initialRev = existingPost?.workingRevision ?? existingPost?.publishedRevision ?? null

  const taxonomyQuery = useQuery({
    queryKey: blogKeys.taxonomy(scopeKey),
    queryFn: () => getApiClient().blogModeration.listTaxonomy(),
    enabled: !isGuest,
  })

  const classesQuery = useQuery({
    queryKey: blogKeys.myClasses(scopeKey),
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
    enabled: !isGuest,
  })

  const [titleVi, setTitleVi] = React.useState(initialRev?.titleVi ?? "")
  const [excerptVi, setExcerptVi] = React.useState(initialRev?.excerptVi ?? "")
  const [contentHtml, setContentHtml] = React.useState(
    initialRev?.contentHtml ?? DEFAULT_HTML_TEMPLATE,
  )
  const [categoryId, setCategoryId] = React.useState(
    initialRev?.proposedCategoryId ?? existingPost?.categoryId ?? "cat-bio",
  )
  const [selectedTags, setSelectedTags] = React.useState<string[]>(
    initialRev?.proposedTags
      ? [...initialRev.proposedTags]
      : existingPost
        ? [...existingPost.tags]
        : [],
  )
  const [proposedAudience, setProposedAudience] = React.useState<BlogAudience>(
    initialRev?.proposedAudience ?? "PRIVATE",
  )
  const [classId, setClassId] = React.useState<string>(initialRev?.classId ?? "")
  const [linkedLabCode, setLinkedLabCode] = React.useState<LabCode | "NONE">(
    initialRev?.linkedLabCode ?? "NONE",
  )
  const [sources, setSources] = React.useState<string[]>(
    initialRev
      ? [...initialRev.sourcesVi]
      : ["Ghi chú thực hành phòng thí nghiệm ảo VirtualLab."],
  )
  const [newSourceInput, setNewSourceInput] = React.useState("")
  const [coverImageAlt, setCoverImageAlt] = React.useState(initialRev?.coverImageAlt ?? "")
  const [coverImageLicenseVi, setCoverImageLicenseVi] = React.useState(
    initialRev?.coverImageLicenseVi ?? "",
  )
  const [uploadState, setUploadState] = React.useState<ValidatedUploadState | null>(null)
  const [conflictDetected, setConflictDetected] = React.useState(false)
  const [formError, setFormError] = React.useState<string | null>(null)

  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

  // Clean up object URLs on unmount or replacement
  React.useEffect(() => {
    return () => {
      if (uploadState?.previewUrl) {
        URL.revokeObjectURL(uploadState.previewUrl)
      }
    }
  }, [uploadState?.previewUrl])

  const activeCategories = React.useMemo(() => {
    const all = taxonomyQuery.data?.categories ?? []
    return all.filter((cat) => cat.active || cat.categoryId === categoryId)
  }, [taxonomyQuery.data?.categories, categoryId])

  const availableTags = React.useMemo(
    () => (taxonomyQuery.data?.tags ?? []).filter((t) => t.active),
    [taxonomyQuery.data?.tags],
  )

  const sanitizedPreviewHtml = React.useMemo(() => sanitizeBlogHtml(contentHtml), [contentHtml])
  const sanitizerStrippedUnsafe = React.useMemo(() => {
    return /<\s*(?:script|iframe|svg|style|object|embed|form)\b|on[a-z]+\s*=|javascript:/i.test(
      contentHtml,
    )
  }, [contentHtml])

  const insertSnippet = (before: string, after = "") => {
    const el = textareaRef.current
    if (!el) {
      setContentHtml((prev) => `${prev}\n${before}${after}`)
      return
    }
    const start = el.selectionStart
    const end = el.selectionEnd
    const selected = contentHtml.slice(start, end) || "Nội dung"
    const next = `${contentHtml.slice(0, start)}${before}${selected}${after}${contentHtml.slice(end)}`
    setContentHtml(next)
    requestAnimationFrame(() => {
      el.focus()
      const cursor = start + before.length + selected.length
      el.setSelectionRange(cursor, cursor)
    })
  }

  const handleImageFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (uploadState?.previewUrl) {
      URL.revokeObjectURL(uploadState.previewUrl)
    }

    const buffer = await file.arrayBuffer()
    const bytes = new Uint8Array(buffer)
    const result = validateImageUpload(file.name, file.type, bytes)
    const previewUrl = result.valid ? URL.createObjectURL(file) : null

    setUploadState({
      fileName: file.name,
      sizeBytes: file.size,
      result,
      previewUrl,
    })

    if (result.valid) {
      toast.success(`Ảnh "${file.name}" đạt kiểm tra chữ ký nhị phân (${result.detectedMime}).`)
    } else {
      toast.error(result.messageVi ?? "Tệp ảnh không hợp lệ.")
    }
  }

  const toggleTag = (tagName: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagName) ? prev.filter((t) => t !== tagName) : [...prev, tagName],
    )
  }

  const addSource = () => {
    const trimmed = newSourceInput.trim()
    if (!trimmed) return
    setSources((prev) => [...prev, trimmed])
    setNewSourceInput("")
  }

  const removeSource = (index: number) => {
    setSources((prev) => prev.filter((_, idx) => idx !== index))
  }

  const saveMutation = useMutation({
    mutationFn: async (redirectToSubmit: boolean) => {
      setFormError(null)
      setConflictDetected(false)

      if (titleVi.trim().length < 6) {
        throw new Error("Tiêu đề bài viết cần ít nhất 6 ký tự.")
      }
      if (excerptVi.trim().length < 15) {
        throw new Error("Tóm tắt bài viết cần ít nhất 15 ký tự.")
      }
      if (sanitizeBlogHtml(contentHtml).trim().length < 20) {
        throw new Error("Nội dung bài viết sau khi làm sạch HTML còn quá ngắn.")
      }
      if (proposedAudience === "CLASS" && !classId) {
        throw new Error("Vui lòng chọn lớp học áp dụng khi đặt phạm vi Nội bộ lớp.")
      }
      if (uploadState && !uploadState.result.valid) {
        throw new Error(
          uploadState.result.messageVi ??
            "Vui lòng thay thế tệp ảnh không hợp lệ bằng ảnh PNG/JPEG/WebP thật trước khi lưu.",
        )
      }
      const hasImageMeta =
        Boolean(uploadState?.result.valid) ||
        coverImageAlt.trim().length > 0 ||
        coverImageLicenseVi.trim().length > 0
      if (hasImageMeta) {
        if (!coverImageAlt.trim()) {
          throw new Error("Bắt buộc nhập mô tả ảnh (Alt text) cho ảnh minh họa.")
        }
        if (!coverImageLicenseVi.trim()) {
          throw new Error(
            "Bắt buộc khai báo nguồn và giấy phép ảnh minh họa (ví dụ: CC BY 4.0).",
          )
        }
      }

      const expectedRevision = existingPost
        ? (existingPost.workingRevision?.revisionNumber ??
          existingPost.publishedRevision?.revisionNumber)
        : undefined

      const saved = await getApiClient().blogModeration.saveDraft({
        postId: isNew ? undefined : postId,
        expectedRevision,
        titleVi: titleVi.trim(),
        excerptVi: excerptVi.trim(),
        contentHtml,
        categoryId,
        tags: selectedTags,
        proposedAudience,
        classId: proposedAudience === "CLASS" ? classId : undefined,
        linkedLabCode: linkedLabCode === "NONE" ? undefined : linkedLabCode,
        sourcesVi: sources.map((s) => s.trim()).filter(Boolean),
        coverImageAlt: coverImageAlt.trim() || undefined,
        coverImageLicenseVi: coverImageLicenseVi.trim() || undefined,
      })

      return { saved, redirectToSubmit }
    },
    onSuccess: ({ saved, redirectToSubmit }) => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        `Đã lưu bản thảo Phiên bản #${saved.workingRevision?.revisionNumber ?? 1} thành công.`,
      )
      if (redirectToSubmit) {
        router.push(`/blog/studio/${saved.postId}/submit`)
      } else if (isNew) {
        router.replace(`/blog/studio/${saved.postId}/edit`)
      }
    },
    onError: (err) => {
      if (getApiErrorCode(err) === "CONFLICT") {
        setConflictDetected(true)
      }
      const msg = getApiErrorMessage(err)
      setFormError(msg)
      toast.error(msg)
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/blog/studio"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại Studio tác giả</span>
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            {isNew ? "Soạn bản thảo bài viết mới" : "Chỉnh sửa bản thảo bài viết"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => saveMutation.mutate(false)}
          >
            <Save className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>{saveMutation.isPending ? "Đang lưu..." : "Lưu bản thảo"}</span>
          </Button>
          <Button
            type="button"
            variant="tactile"
            size="sm"
            disabled={saveMutation.isPending || existingPost?.postStatus === "SUSPENDED"}
            onClick={() => saveMutation.mutate(true)}
          >
            <span>Lưu &amp; sang bước gửi duyệt</span>
            <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <DualLifecycleBanner post={existingPost} />

      {conflictDetected ? (
        <ErrorRetryBanner
          title="Xung đột phiên bản bản thảo"
          message="Phiên bản bản thảo đã thay đổi từ một phiên làm việc khác. Tải lại dữ liệu mới nhất để tránh ghi đè."
          retryLabel="Tải lại bản mới nhất"
          onRetry={onReloadPost}
        />
      ) : null}

      {formError && !conflictDetected ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-card p-4 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* MAIN STRUCTURED SAFE EDITOR + LIVE DOMPURIFY PREVIEW */}
        <div className="flex min-w-0 flex-col gap-8">
          <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-col gap-1 border-b border-border pb-4">
              <h2 className="text-base font-semibold text-foreground">Thông tin chính của bài viết</h2>
              <p className="text-xs text-muted-foreground">
                Nội dung HTML được làm sạch bằng bộ lọc thẻ cho phép trước khi lưu và hiển thị.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="m10-title" className="text-xs font-semibold text-foreground">
                  Tiêu đề bài viết <span className="text-destructive">*</span>
                </label>
                <Input
                  id="m10-title"
                  value={titleVi}
                  onChange={(event) => setTitleVi(event.target.value)}
                  placeholder="Ví dụ: Vì sao màng trong ti thể gấp nếp thành mào (cristae)?"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="m10-excerpt" className="text-xs font-semibold text-foreground">
                  Tóm tắt ngắn <span className="text-destructive">*</span>
                </label>
                <Textarea
                  id="m10-excerpt"
                  value={excerptVi}
                  onChange={(event) => setExcerptVi(event.target.value)}
                  placeholder="Tóm tắt 1–2 câu về vấn đề khoa học và bài học thực hành liên quan..."
                  rows={2}
                />
              </div>

              {/* Safe Editor & Live DOMPurify Preview Tabs */}
              <Tabs defaultValue="split" className="w-full">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="m10-html-body"
                    className="text-xs font-semibold text-foreground"
                  >
                    Nội dung có cấu trúc (HTML an toàn)
                  </label>
                  <TabsList>
                    <TabsTrigger value="split" className="text-xs">
                      Song song
                    </TabsTrigger>
                    <TabsTrigger value="edit" className="text-xs">
                      Soạn thảo
                    </TabsTrigger>
                    <TabsTrigger value="preview" className="text-xs">
                      Xem trước
                    </TabsTrigger>
                  </TabsList>
                </div>

                {/* Safe formatting toolbar */}
                <div className="mt-3 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<h2>", "</h2>")}
                    title="Chèn tiêu đề mục cấp 2"
                  >
                    <Heading2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>H2</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<h3>", "</h3>")}
                    title="Chèn tiêu đề mục cấp 3"
                  >
                    <Heading3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>H3</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<strong>", "</strong>")}
                  >
                    <span className="font-bold">Đậm</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<em>", "</em>")}
                  >
                    <span className="italic">Nghiêng</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<blockquote>", "</blockquote>")}
                  >
                    <Quote className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Trích dẫn</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<ul>\n  <li>", "</li>\n</ul>")}
                  >
                    <List className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Danh sách</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => insertSnippet("<code>", "</code>")}
                  >
                    <Code2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Mã/Ký hiệu</span>
                  </Button>
                </div>

                {sanitizerStrippedUnsafe ? (
                  <div className="mt-2.5 flex items-start gap-2 border-t border-border pt-2.5 text-xs text-domain-phy-text">
                    <ShieldCheck
                      className="mt-0.5 size-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>
                      <strong>Bộ lọc HTML đang chủ động loại bỏ mã không an toàn:</strong> Thẻ{" "}
                      <code className="font-mono">&lt;script&gt;</code>,{" "}
                      <code className="font-mono">&lt;iframe&gt;</code>,{" "}
                      <code className="font-mono">&lt;svg&gt;</code>, sự kiện{" "}
                      <code className="font-mono">onerror/onclick</code> và đường dẫn{" "}
                      <code className="font-mono">javascript:</code> đã bị loại bỏ trong bản xem
                      trước và khi lưu.
                    </span>
                  </div>
                ) : null}

                <TabsContent value="split" className="mt-3">
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <Textarea
                      id="m10-html-body"
                      ref={textareaRef}
                      value={contentHtml}
                      onChange={(event) => setContentHtml(event.target.value)}
                      rows={14}
                      className="font-mono text-xs leading-relaxed"
                    />
                    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4">
                      <div className="flex items-center justify-between border-b border-border pb-2 text-xs font-semibold text-primary-text">
                        <span>Xem trước trực tiếp</span>
                        <ShieldCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </div>
                      <div
                        className="editorial-prose text-sm [&_blockquote]:my-3 [&_blockquote]:border-l [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:font-display [&_h3]:text-base [&_h3]:font-semibold [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5"
                        dangerouslySetInnerHTML={{ __html: sanitizedPreviewHtml }}
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="edit" className="mt-3">
                  <Textarea
                    value={contentHtml}
                    onChange={(event) => setContentHtml(event.target.value)}
                    rows={14}
                    className="font-mono text-xs leading-relaxed"
                  />
                </TabsContent>

                <TabsContent value="preview" className="mt-3">
                  <div className="rounded-lg border border-border bg-background p-5">
                    <div
                      className="editorial-prose text-sm [&_blockquote]:my-3 [&_blockquote]:border-l [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:italic [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-semibold [&_li]:mb-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5"
                      dangerouslySetInnerHTML={{ __html: sanitizedPreviewHtml }}
                    />
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </section>

          {/* Safe Image Upload Validator + Mandatory Alt & License */}
          <section className="flex flex-col gap-4 border-t border-border pt-7">
            <div className="flex flex-col gap-1">
              <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                <ImagePlus className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
                <span>Hình ảnh minh họa &amp; Kiểm định tệp ảnh</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Chỉ chấp nhận tệp ảnh PNG, JPEG hoặc WebP thật (≤ 5 MB), kiểm tra trực tiếp chữ ký
                tệp để chặn SVG, HTML, ZIP và định dạng giả mạo.
              </p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-background p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2.5 text-sm text-foreground">
                    <Upload className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <span>Chọn tệp ảnh kiểm định (PNG / JPEG / WebP)</span>
                  </div>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted">
                    <span>Chọn tệp...</span>
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                      onChange={(event) => void handleImageFileChange(event)}
                      className="sr-only"
                    />
                  </label>
                </div>

                {uploadState ? (
                  <div className="flex flex-col gap-2 border-t border-border pt-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        {uploadState.result.valid ? (
                          <CheckCircle2
                            className="mt-0.5 size-4 shrink-0 text-domain-bio"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        ) : (
                          <FileWarning
                            className="mt-0.5 size-4 shrink-0 text-destructive"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        )}
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-foreground">
                            {uploadState.fileName}{" "}
                            <span className="metric-value tabular-nums font-normal text-muted-foreground">
                              ({(uploadState.sizeBytes / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                          {uploadState.result.valid ? (
                            <span className="text-domain-bio">
                              Hợp lệ — Đã xác thực chữ ký nhị phân{" "}
                              <span className="metric-value">{uploadState.result.detectedMime}</span>.
                            </span>
                          ) : (
                            <span className="text-destructive">
                              [{uploadState.result.errorCode}] {uploadState.result.messageVi}
                            </span>
                          )}
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setUploadState(null)}
                      >
                        Xóa
                      </Button>
                    </div>

                    {uploadState.result.valid && uploadState.previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={uploadState.previewUrl}
                        alt={coverImageAlt || "Bản xem trước ảnh minh họa đã xác thực"}
                        className="max-h-48 w-fit rounded-lg border border-border object-contain"
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="m10-img-alt" className="text-xs font-semibold text-foreground">
                    Mô tả ảnh (Alt text — bắt buộc khi có ảnh)
                  </label>
                  <Input
                    id="m10-img-alt"
                    value={coverImageAlt}
                    onChange={(event) => setCoverImageAlt(event.target.value)}
                    placeholder="Ví dụ: Mặt cắt minh họa cấu trúc mào cristae trong ti thể"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="m10-img-license"
                    className="text-xs font-semibold text-foreground"
                  >
                    Nguồn &amp; Giấy phép ảnh (bắt buộc khi có ảnh)
                  </label>
                  <Input
                    id="m10-img-license"
                    value={coverImageLicenseVi}
                    onChange={(event) => setCoverImageLicenseVi(event.target.value)}
                    placeholder="Ví dụ: CC BY 4.0 — Đồ họa tự vẽ bởi tác giả"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Sources & Citations */}
          <section className="flex flex-col gap-4 border-t border-border pt-7">
            <div className="flex flex-col gap-1">
              <h2 className="text-base font-semibold text-foreground">Nguồn &amp; Tài liệu tham khảo</h2>
              <p className="text-xs text-muted-foreground">
                Liệt kê tài liệu học thuật hoặc bài thực hành đã đối chiếu.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              {sources.length > 0 ? (
                <ol className="flex flex-col divide-y divide-border border-y border-border">
                  {sources.map((src, idx) => (
                    <li
                      key={`${idx}-${src}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs text-foreground"
                    >
                      <span className="leading-relaxed">
                        <strong className="metric-value tabular-nums mr-2 text-muted-foreground">
                          {idx + 1}.
                        </strong>
                        {src}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Xóa nguồn tham khảo"
                        onClick={() => removeSource(idx)}
                        className="size-7 shrink-0 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ol>
              ) : null}

              <div className="flex items-center gap-2">
                <Input
                  value={newSourceInput}
                  onChange={(event) => setNewSourceInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault()
                      addSource()
                    }
                  }}
                  placeholder="Thêm trích dẫn hoặc nguồn tham khảo..."
                />
                <Button type="button" variant="outline" size="sm" onClick={addSource}>
                  <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Thêm</span>
                </Button>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT METADATA SIDEBAR — Calm Warm Matte Editorial Rail */}
        <aside className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-5">
            <h2 className="text-sm font-semibold text-foreground">Phạm vi &amp; Phân loại</h2>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Phạm vi hiển thị dự kiến
                </label>
                <Select
                  value={proposedAudience}
                  onValueChange={(val) => setProposedAudience(val as BlogAudience)}
                >
                  <SelectTrigger aria-label="Chọn phạm vi hiển thị dự kiến">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PRIVATE">Nháp riêng tư</SelectItem>
                    <SelectItem value="CLASS">Nội bộ lớp</SelectItem>
                    <SelectItem value="PUBLIC">Công khai</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {AUDIENCE_DESCRIPTION_VI[proposedAudience]}
                </p>
              </div>

              {proposedAudience === "CLASS" ? (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-foreground">
                    Lớp học áp dụng <span className="text-destructive">*</span>
                  </label>
                  <Select value={classId} onValueChange={setClassId}>
                    <SelectTrigger aria-label="Chọn lớp học áp dụng">
                      <SelectValue placeholder="Chọn lớp học của bạn..." />
                    </SelectTrigger>
                    <SelectContent>
                      {(classesQuery.data ?? []).map((cls) => (
                        <SelectItem key={cls.classId} value={cls.classId}>
                          {cls.code} · {cls.nameVi}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              <Separator />

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-foreground">Chuyên mục</label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger aria-label="Chọn chuyên mục khoa học">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCategories.map((cat) => (
                      <SelectItem key={cat.categoryId} value={cat.categoryId}>
                        {cat.nameVi}
                        {!cat.active ? " (Đã ngừng dùng)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Phòng thí nghiệm 3D / Mô phỏng liên kết
                </label>
                <Select
                  value={linkedLabCode}
                  onValueChange={(val) => setLinkedLabCode(val as LabCode | "NONE")}
                >
                  <SelectTrigger aria-label="Chọn phòng thí nghiệm liên kết">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">Không liên kết bài lab</SelectItem>
                    {ALL_LAB_CODES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code} · {LAB_CATALOG[code].titleVi}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Separator />

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-foreground">Thẻ chủ đề</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableTags.map((tag) => {
                    const active = selectedTags.includes(tag.nameVi)
                    return (
                      <button
                        key={tag.tagId}
                        type="button"
                        onClick={() => toggleTag(tag.nameVi)}
                        aria-pressed={active}
                        className={cn(
                          "rounded-lg px-2.5 py-1 text-xs font-medium transition-colors",
                          active
                            ? "bg-[#14181F] text-[#FAF9F5]"
                            : "bg-[#EFECE4] text-foreground hover:bg-[#E4E0D5]",
                        )}
                      >
                        {tag.nameVi}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Lưu ý trước khi xuất bản</p>
            <ul className="flex list-disc flex-col gap-1.5 pl-4">
              <li>Tác giả không thể tự duyệt bài của mình kể cả khi có quyền phản biện.</li>
              <li>Mọi hoạt động viết, đọc, lưu hay bình luận blog đều không cộng điểm XP.</li>
              <li>Không đính kèm đáp án kiểm tra nội bộ hoặc dữ liệu cá nhân (PII).</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

export function BlogEditorView({ postId }: BlogEditorViewProps) {
  const { principal, isGuest } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const isNew = postId === "new"
  const [reloadNonce, setReloadNonce] = React.useState(0)

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { includeMine: true, editorFor: postId }),
    queryFn: () => getApiClient().blogModeration.listPosts({ includeMine: true }),
    enabled: !isGuest && !isNew,
  })

  const existingPost = React.useMemo(() => {
    if (isNew) return null
    return (postsQuery.data ?? []).find((p) => p.postId === postId) ?? null
  }, [isNew, postsQuery.data, postId])

  const notOwner =
    !isNew && existingPost && principal && existingPost.authorId !== principal.userId

  const activeRev = existingPost?.workingRevision ?? existingPost?.publishedRevision ?? null
  const formKey = isNew
    ? `new-${scopeKey}`
    : `${existingPost?.postId ?? postId}-${activeRev?.revisionNumber ?? 0}-${activeRev?.updatedAt ?? ""}-${reloadNonce}`

  return (
    <PermissionGate
      requiredPermission="blog.write"
      fallback={<StudioAccessFallback isGuest={isGuest} />}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {!isNew && postsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải bản thảo bài viết"
            message={getApiErrorMessage(postsQuery.error)}
            onRetry={() => void postsQuery.refetch()}
          />
        ) : !isNew && postsQuery.isLoading ? (
          <div className="flex flex-col gap-4">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-96 w-full rounded-xl" />
          </div>
        ) : !isNew && (!existingPost || notOwner) ? (
          <EmptyState
            icon={Lock}
            title="Không tìm thấy bản thảo hoặc bạn không phải tác giả"
            description="Bạn chỉ có thể chỉnh sửa các bài viết do chính tài khoản của mình biên soạn."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/blog/studio">Về danh sách bài viết của tôi</Link>
              </Button>
            }
          />
        ) : (
          <BlogEditorForm
            key={formKey}
            postId={postId}
            isNew={isNew}
            existingPost={existingPost}
            scopeKey={scopeKey}
            onReloadPost={() => {
              setReloadNonce((n) => n + 1)
              void postsQuery.refetch()
            }}
          />
        )}
      </div>
    </PermissionGate>
  )
}

// ============================================================================
// 3. /blog/studio/[postId]/submit — SUBMIT WORKING REVISION FOR REVIEW (UC46)
// ============================================================================

export interface BlogSubmitReviewViewProps {
  postId: string
}

export function BlogSubmitReviewView({ postId }: BlogSubmitReviewViewProps) {
  const queryClient = useQueryClient()
  const { principal, isGuest } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, { includeMine: true, submitFor: postId }),
    queryFn: () => getApiClient().blogModeration.listPosts({ includeMine: true }),
    enabled: !isGuest,
  })

  const classesQuery = useQuery({
    queryKey: blogKeys.myClasses(scopeKey),
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
    enabled: !isGuest,
  })

  const post = React.useMemo(
    () => (postsQuery.data ?? []).find((p) => p.postId === postId) ?? null,
    [postsQuery.data, postId],
  )
  const workingRev = post?.workingRevision ?? null

  const [selectedAudience, setSelectedAudience] = React.useState<"CLASS" | "PUBLIC" | null>(null)
  const [selectedClassId, setSelectedClassId] = React.useState<string>("")
  const [publicRightsConfirmed, setPublicRightsConfirmed] = React.useState(false)
  const [submittedPost, setSubmittedPost] = React.useState<BlogPostRecord | null>(null)
  const [conflictError, setConflictError] = React.useState<string | null>(null)

  const targetAudience: "CLASS" | "PUBLIC" =
    selectedAudience ?? (workingRev?.proposedAudience === "CLASS" ? "CLASS" : "PUBLIC")
  const setTargetAudience = setSelectedAudience

  const availableClasses = classesQuery.data ?? []
  const effectiveClassId =
    selectedClassId || workingRev?.classId || availableClasses[0]?.classId || ""

  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!post || !workingRev) {
        throw new Error("Không tìm thấy bản thảo làm việc để gửi duyệt.")
      }
      if (targetAudience === "CLASS" && !effectiveClassId) {
        throw new Error("Vui lòng chọn lớp học áp dụng trước khi gửi duyệt bài nội bộ lớp.")
      }
      setConflictError(null)

      let expectedRevision = workingRev.revisionNumber
      if (
        targetAudience === "CLASS" &&
        (workingRev.proposedAudience !== "CLASS" || workingRev.classId !== effectiveClassId)
      ) {
        const synced = await getApiClient().blogModeration.saveDraft({
          postId: post.postId,
          expectedRevision: workingRev.revisionNumber,
          titleVi: workingRev.titleVi,
          excerptVi: workingRev.excerptVi,
          contentHtml: workingRev.contentHtml,
          categoryId: workingRev.proposedCategoryId ?? post.categoryId,
          tags: workingRev.proposedTags ?? post.tags,
          proposedAudience: "CLASS",
          classId: effectiveClassId,
          linkedLabCode: workingRev.linkedLabCode,
          sourcesVi: workingRev.sourcesVi,
          coverImageAlt: workingRev.coverImageAlt,
          coverImageLicenseVi: workingRev.coverImageLicenseVi,
        })
        expectedRevision = synced.workingRevision?.revisionNumber ?? expectedRevision
      }

      return getApiClient().blogModeration.submitForReview({
        postId: post.postId,
        expectedRevision,
        proposedAudience: targetAudience,
        publicRightsConfirmed: targetAudience === "PUBLIC" ? publicRightsConfirmed : true,
      })
    },
    onSuccess: (updated) => {
      setSubmittedPost(updated)
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success(
        `Đã gửi Phiên bản #${updated.workingRevision?.revisionNumber ?? ""} sang hàng đợi phản biện độc lập.`,
      )
    },
    onError: (err) => {
      const msg = getApiErrorMessage(err)
      if (getApiErrorCode(err) === "CONFLICT") {
        setConflictError(msg)
      }
      toast.error(msg)
    },
  })

  const isOwner = Boolean(post && principal && post.authorId === principal.userId)
  const isUpgradingClassToPublic =
    post?.publishedRevision?.proposedAudience === "CLASS" && targetAudience === "PUBLIC"

  const checklist = React.useMemo(() => {
    if (!workingRev) return []
    const cleanLen = sanitizeBlogHtml(workingRev.contentHtml).trim().length
    return [
      {
        label: "Tiêu đề & tóm tắt đầy đủ",
        ok: workingRev.titleVi.trim().length >= 6 && workingRev.excerptVi.trim().length >= 10,
      },
      {
        label: "Nội dung đã được làm sạch an toàn qua bộ lọc HTML",
        ok: cleanLen >= 20,
      },
      {
        label: "Có ít nhất 1 nguồn tham khảo hoặc ghi chú đối chiếu",
        ok: workingRev.sourcesVi.length > 0,
      },
      {
        label: "Khai báo Alt & Giấy phép cho hình ảnh minh họa (nếu có)",
        ok:
          (!workingRev.coverImageAlt && !workingRev.coverImageLicenseVi) ||
          (Boolean(workingRev.coverImageAlt) && Boolean(workingRev.coverImageLicenseVi)),
      },
    ]
  }, [workingRev])

  const allChecksPassed = checklist.every((c) => c.ok)
  const hasValidAudienceTarget =
    targetAudience === "PUBLIC" ? publicRightsConfirmed : Boolean(effectiveClassId)
  const canConfirmSubmit =
    Boolean(workingRev) &&
    workingRev?.status !== "IN_REVIEW" &&
    post?.postStatus !== "SUSPENDED" &&
    allChecksPassed &&
    hasValidAudienceTarget

  return (
    <PermissionGate
      requiredPermission="blog.write"
      fallback={<StudioAccessFallback isGuest={isGuest} />}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-2 border-b border-border pb-5">
          <Link
            href={`/blog/studio/${postId}/edit`}
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại chỉnh sửa bản thảo</span>
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Gửi bản thảo phản biện độc lập
          </h1>
          <p className="text-sm text-muted-foreground">
            Kiểm tra danh sách điều kiện xuất bản và xác nhận phạm vi công khai trước khi đưa vào
            hàng đợi phản biện.
          </p>
        </div>

        {postsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải dữ liệu bản thảo"
            message={getApiErrorMessage(postsQuery.error)}
            onRetry={() => void postsQuery.refetch()}
          />
        ) : postsQuery.isLoading ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : !post || !isOwner ? (
          <EmptyState
            icon={Lock}
            title="Không tìm thấy bài viết hoặc không có quyền gửi duyệt"
            description="Chỉ tác giả của bài viết mới được phép gửi bản thảo lên hàng đợi phản biện."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href="/blog/studio">Về Studio tác giả</Link>
              </Button>
            }
          />
        ) : !workingRev ? (
          <EmptyState
            icon={FileEdit}
            title="Chưa có bản làm việc mới để gửi duyệt"
            description="Bài viết hiện đã xuất bản và chưa có thay đổi mới nào trong bản làm việc. Hãy mở trình soạn thảo để tạo bản sửa mới trước."
            action={
              <Button asChild variant="outline" size="sm">
                <Link href={`/blog/studio/${post.postId}/edit`}>Mở trình soạn thảo</Link>
              </Button>
            }
          />
        ) : submittedPost ? (
          <section className="flex flex-col items-start gap-4 rounded-xl border border-domain-bio/35 bg-card p-6">
              <div className="flex items-center gap-2.5 text-domain-bio">
                <CheckCircle2 className="size-5" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="font-display text-xl font-semibold text-foreground">
                  Đã gửi bản thảo Phiên bản{" "}
                  <span className="metric-value tabular-nums">
                    #{submittedPost.workingRevision?.revisionNumber}
                  </span>{" "}
                  sang hàng đợi phản biện
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Bản thảo đang ở trạng thái <strong>Chờ phản biện</strong> với phạm vi dự kiến{" "}
                <PAudienceScopeBadge scope={targetAudience} />. Một người phản biện độc lập khác tác
                giả sẽ thẩm định trước khi phát hành.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button asChild variant="tactile" size="sm">
                  <Link href="/blog/studio">Về Studio tác giả</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/blog">Xem Tạp chí khoa học</Link>
                </Button>
              </div>
          </section>
        ) : (
          <>
            <DualLifecycleBanner post={post} />

            {conflictError ? (
              <ErrorRetryBanner
                title="Xung đột phiên bản bản thảo"
                message={conflictError}
                retryLabel="Tải lại"
                onRetry={() => void postsQuery.refetch()}
              />
            ) : null}

            <section className="flex flex-col gap-5 rounded-xl bg-[#F5F3EC] p-5 sm:p-6">
              <div className="flex flex-col gap-1 border-b border-border/80 pb-4">
                <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
                  <FileCheck2 className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
                  <span>Kiểm tra trước khi gửi · Phiên bản #{workingRev.revisionNumber}</span>
                </h2>
                <p className="text-xs text-muted-foreground">{workingRev.titleVi}</p>
              </div>
              <div className="flex flex-col gap-5">
                <ul className="flex flex-col gap-2.5">
                  {checklist.map((item) => (
                    <li key={item.label} className="flex items-center gap-2.5 text-sm">
                      {item.ok ? (
                        <CheckCircle2
                          className="size-4 shrink-0 text-domain-bio"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <AlertCircle
                          className="size-4 shrink-0 text-destructive"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                      <span className={item.ok ? "text-foreground" : "text-destructive"}>
                        {item.label}
                      </span>
                    </li>
                  ))}
                </ul>

                <Separator />

                {/* Target audience selection */}
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-semibold text-foreground">
                    Chọn phạm vi đề nghị xuất bản
                  </span>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setTargetAudience("CLASS")}
                      className={cn(
                        "flex flex-col items-start gap-1.5 rounded-lg border p-4 text-left transition-colors",
                        targetAudience === "CLASS"
                          ? "border-primary-text bg-card"
                          : "border-border bg-background hover:bg-card",
                      )}
                    >
                      <PAudienceScopeBadge scope="CLASS" />
                      <span className="text-xs leading-relaxed text-muted-foreground">
                        Chỉ chia sẻ cho thành viên hoạt động của lớp học. Phản biện bởi giảng viên
                        phụ trách lớp hoặc biên tập viên.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTargetAudience("PUBLIC")}
                      className={cn(
                        "flex flex-col items-start gap-1.5 rounded-lg border p-4 text-left transition-colors",
                        targetAudience === "PUBLIC"
                          ? "border-primary-text bg-card"
                          : "border-border bg-background hover:bg-card",
                      )}
                    >
                      <PAudienceScopeBadge scope="PUBLIC" />
                      <span className="text-xs leading-relaxed text-muted-foreground">
                        Hiển thị công khai trên toàn hệ thống cho mọi người học và khách tham quan
                        sau khi được duyệt độc lập.
                      </span>
                    </button>
                  </div>
                </div>

                {/* Mandatory Class Selector when CLASS audience is chosen */}
                {targetAudience === "CLASS" ? (
                  <div className="flex flex-col gap-2 border-t border-border pt-4">
                    <label className="text-xs font-semibold text-foreground">
                      Chọn lớp học hiển thị bài viết (bắt buộc)
                    </label>
                    {availableClasses.length > 0 ? (
                      <Select value={effectiveClassId} onValueChange={setSelectedClassId}>
                        <SelectTrigger className="bg-card sm:max-w-md">
                          <SelectValue placeholder="Chọn lớp học..." />
                        </SelectTrigger>
                        <SelectContent>
                          {availableClasses.map((cls) => (
                            <SelectItem key={cls.classId} value={cls.classId}>
                              {cls.code} · {cls.nameVi}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <p role="alert" className="text-xs font-medium text-destructive">
                        Tài khoản hiện chưa thuộc lớp học hoạt động nào. Hãy tham gia lớp hoặc chọn
                        phạm vi Công khai.
                      </p>
                    )}
                  </div>
                ) : null}

                {isUpgradingClassToPublic ? (
                  <div className="flex items-start gap-2.5 border-t border-border pt-3.5 text-xs leading-relaxed text-foreground">
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0 text-domain-phy-text"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <p>
                      <strong>Lưu ý khi mở rộng từ nội bộ lớp sang công khai:</strong> Khi bản mới
                      được duyệt công khai, toàn bộ bình luận nội bộ lớp trước đây sẽ{" "}
                      <strong>không</strong> được chuyển sang phạm vi công khai và số lượt Hữu ích
                      sẽ khởi tạo lại cho phiên bản xuất bản mới.
                    </p>
                  </div>
                ) : null}

                {/* Mandatory explicit PUBLIC confirmation checkbox */}
                {targetAudience === "PUBLIC" ? (
                  <label className="flex cursor-pointer items-start gap-3 border-t border-border pt-4 text-sm leading-relaxed text-foreground">
                    <input
                      type="checkbox"
                      checked={publicRightsConfirmed}
                      onChange={(event) => setPublicRightsConfirmed(event.target.checked)}
                      className="mt-1 size-4 shrink-0 rounded border-border accent-primary-text"
                    />
                    <span>
                      <strong>Xác nhận xuất bản công khai:</strong> Tôi xác nhận nội dung bài viết
                      và hình ảnh minh họa có đầy đủ quyền chia sẻ công khai, không vi phạm bản
                      quyền, không chứa thông tin định danh cá nhân (PII) và không làm lộ đáp án bài
                      kiểm tra nội bộ.
                    </span>
                  </label>
                ) : null}

                <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-xs text-muted-foreground">
                    Phiên bản đối chiếu:{" "}
                    <span className="metric-value tabular-nums font-medium text-foreground">
                      Phiên bản #{workingRev.revisionNumber}
                    </span>
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/blog/studio/${post.postId}/edit`}>Chỉnh sửa thêm</Link>
                    </Button>
                    <Button
                      type="button"
                      variant="tactile"
                      size="sm"
                      disabled={!canConfirmSubmit || submitMutation.isPending}
                      onClick={() => submitMutation.mutate()}
                    >
                      {submitMutation.isPending ? (
                        <RefreshCw
                          className="size-4 animate-spin motion-reduce:animate-none"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : (
                        <Send className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span>
                        {workingRev.status === "IN_REVIEW"
                          ? "Đang chờ phản biện"
                          : "Xác nhận gửi phản biện"}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </PermissionGate>
  )
}
