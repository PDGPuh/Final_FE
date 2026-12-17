"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeft, ArrowRight, Bookmark, BookmarkX, FlaskConical, Lock } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PAudienceScopeBadge } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import { blogKeys, getApiErrorMessage, LAB_CATALOG } from "../lib/blog-helpers"

/**
 * UC49 — Saved Blog Bookmarks.
 * Strictly re-checks ACTIVE & CLASS membership access via listBookmarks() so revoked CLASS
 * articles disappear cleanly with ZERO metadata leak (BR39 / AT21).
 */
export function BlogBookmarksView() {
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const bookmarksQuery = useQuery({
    queryKey: blogKeys.bookmarks(scopeKey),
    queryFn: () => getApiClient().blogModeration.listBookmarks(),
    enabled: !isGuest,
  })

  const removeMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.toggleBookmark(postId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: blogKeys.bookmarks(scopeKey) })
      void queryClient.invalidateQueries({ queryKey: blogKeys.all })
      toast.success("Đã bỏ lưu bài viết khỏi danh sách.")
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err))
    },
  })

  if (isGuest) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6">
        <EmptyState
          icon={Lock}
          title="Đăng nhập để xem danh sách bài đã lưu"
          description="Tính năng lưu bài đọc sau chỉ dành cho tài khoản đã đăng nhập và không cộng điểm XP."
          action={
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/blog">Quay lại Tạp chí</Link>
              </Button>
              <Button asChild variant="tactile" size="sm">
                <Link href="/auth/login">Đăng nhập</Link>
              </Button>
            </div>
          }
        />
      </div>
    )
  }

  const bookmarks = bookmarksQuery.data ?? []

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Link
            href="/blog"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-primary-text"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Tạp chí khoa học</span>
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            Bài viết đã lưu
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Danh sách bài khoa học bạn đánh dấu đọc sau. Hệ thống chỉ hiển thị các bài đang hoạt
            động và còn nằm trong phạm vi truy cập hiện tại của bạn (0 XP).
          </p>
        </div>

        <span className="metric-value tabular-nums text-xs text-muted-foreground">
          {bookmarks.length} bài khả dụng
        </span>
      </div>

      {bookmarksQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách bài đã lưu"
          message={getApiErrorMessage(bookmarksQuery.error)}
          onRetry={() => void bookmarksQuery.refetch()}
        />
      ) : bookmarksQuery.isLoading ? (
        <div className="flex flex-col gap-5" aria-busy="true">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : bookmarks.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Chưa có bài viết khả dụng trong danh sách lưu"
          description="Khi bạn lưu bài viết ở Tạp chí khoa học, bài sẽ xuất hiện tại đây chừng nào bài còn đang hoạt động và bạn còn quyền truy cập phạm vi tương ứng."
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/blog">
                <span>Khám phá Tạp chí khoa học</span>
                <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </Button>
          }
        />
      ) : (
        <ol className="flex flex-col divide-y divide-border">
          {bookmarks.map((post) => {
            const rev = post.publishedRevision
            if (!rev) return null
            const linkedLab = rev.linkedLabCode ? LAB_CATALOG[rev.linkedLabCode] : null

            return (
              <li key={post.postId} className="flex flex-col gap-3 py-6 first:pt-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                  <PAudienceScopeBadge scope={rev.proposedAudience} />
                  {rev.proposedAudience === "CLASS" && rev.classNameVi ? (
                    <span className="font-medium text-foreground">{rev.classNameVi}</span>
                  ) : null}
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <PAudienceScopeBadge scope="REV" revisionNumber={rev.revisionNumber} />
                  <span aria-hidden="true" className="text-border">
                    ·
                  </span>
                  <span>{post.categoryNameVi}</span>
                  {post.publishedAt ? (
                    <>
                      <span aria-hidden="true" className="text-border">
                        ·
                      </span>
                      <time dateTime={post.publishedAt} className="metric-value tabular-nums">
                        {formatVNDate(post.publishedAt)}
                      </time>
                    </>
                  ) : null}
                  {linkedLab ? (
                    <Badge variant="outline" className="ml-auto metric-value tabular-nums">
                      <FlaskConical className="size-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>{linkedLab.code}</span>
                    </Badge>
                  ) : null}
                </div>

                <h2 className="font-display text-xl font-semibold leading-snug text-foreground sm:text-2xl">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="transition-colors hover:text-primary-text"
                  >
                    {rev.titleVi}
                  </Link>
                </h2>

                <p className="text-sm leading-relaxed text-muted-foreground">{rev.excerptVi}</p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="text-xs text-muted-foreground">
                    Tác giả: <strong className="font-medium text-foreground">{post.authorName}</strong>
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={removeMutation.isPending}
                      onClick={() => removeMutation.mutate(post.postId)}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      <BookmarkX className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Bỏ lưu</span>
                    </Button>
                    <Button asChild variant="outline" size="sm" className="rounded-lg text-xs">
                      <Link href={`/blog/${post.slug}`}>
                        <span>Đọc bài</span>
                        <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
