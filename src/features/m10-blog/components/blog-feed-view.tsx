"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion"
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  ClipboardCheck,
  Clock,
  Lock,
  PenLine,
  Search,
  ThumbsUp,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { BRILLIANT_EASE } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { BlogPostRecord, Discipline } from "@/lib/api/contracts"
import { cn, formatVNDate } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import { usePreferencesStore } from "@/stores/use-preferences-store"
import {
  blogKeys,
  estimateReadingMinutes,
  getApiErrorMessage,
  LAB_CATALOG,
  splitEditorialTitle,
} from "../lib/blog-helpers"

type AudienceFilter = "ALL" | "PUBLIC" | "CLASS"

const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 29,
  mass: 0.9,
}

const DISCIPLINE_STYLE: Record<Discipline, { dot: string; text: string }> = {
  BIOLOGY: { dot: "bg-domain-bio", text: "text-domain-bio" },
  PHYSICS: { dot: "bg-domain-phy", text: "text-domain-phy-text" },
  CHEMISTRY: { dot: "bg-domain-che", text: "text-domain-che-text" },
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(TS\.|ThS\.|PGS\.|GS\.)\s*/i, "")
    .trim()
    .split(/\s+/)
  if (parts.length === 0) return "VL"
  if (parts.length === 1) return (parts[0] ?? "VL").slice(0, 2).toUpperCase()
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase()
}

function getDisciplineForPost(post: BlogPostRecord): Discipline {
  const code = post.publishedRevision?.linkedLabCode
  if (code) return LAB_CATALOG[code].discipline
  if (post.categoryId === "cat-phy") return "PHYSICS"
  if (post.categoryId === "cat-che") return "CHEMISTRY"
  return "BIOLOGY"
}

export function BlogFeedView() {
  const queryClient = useQueryClient()
  const { isGuest, hasAnyPermission } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const scopeKey = `${activePersonaId}:${String(classRevoked)}`

  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const reduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const [query, setQuery] = React.useState("")
  const [audience, setAudience] = React.useState<AudienceFilter>("ALL")
  const [categorySlug, setCategorySlug] = React.useState<string>("ALL")

  const canWrite = hasAnyPermission("blog.write")
  const canReview = hasAnyPermission("blog.review") || hasAnyPermission("blog.moderate")

  const taxonomyQuery = useQuery({
    queryKey: blogKeys.taxonomy(scopeKey),
    queryFn: () => getApiClient().blogModeration.listTaxonomy(),
  })

  const postsQuery = useQuery({
    queryKey: blogKeys.posts(scopeKey, {}),
    queryFn: () => getApiClient().blogModeration.listPosts(),
    staleTime: 30_000,
  })

  const bookmarkMutation = useMutation({
    mutationFn: (postId: string) => getApiClient().blogModeration.toggleBookmark(postId),
    onSuccess: (result, postId) => {
      queryClient.setQueryData<readonly BlogPostRecord[] | undefined>(
        blogKeys.posts(scopeKey, {}),
        (prev) =>
          prev?.map((item) =>
            item.postId === postId ? { ...item, userBookmarked: result.bookmarked } : item,
          ),
      )
      void queryClient.invalidateQueries({ queryKey: blogKeys.bookmarks(scopeKey) })
      toast.success(
        result.bookmarked ? "Đã lưu vào danh sách đọc sau." : "Đã bỏ lưu bài viết.",
      )
    },
    onError: (err) => toast.error(getApiErrorMessage(err)),
  })

  const activeCategories = React.useMemo(
    () => (taxonomyQuery.data?.categories ?? []).filter((cat) => cat.active),
    [taxonomyQuery.data?.categories],
  )

  const { publishedPosts, pendingReviewCount, visibleCountByCategory, totalBeforeCategory } =
    React.useMemo(() => {
      const raw = postsQuery.data ?? []
      const q = query.trim().toLowerCase()
      const selectedCategory = activeCategories.find((c) => c.slug === categorySlug)

      const activeList: BlogPostRecord[] = []
      const countsByCategory = new Map<string, number>()
      let pendingCount = 0
      let preCategoryTotal = 0

      for (const post of raw) {
        if (post.workingRevision?.status === "IN_REVIEW") {
          pendingCount += 1
        }
        if (post.postStatus !== "ACTIVE" || !post.publishedRevision) continue

        const rev = post.publishedRevision
        if (audience !== "ALL" && rev.proposedAudience !== audience) continue
        if (q) {
          const hay =
            `${rev.titleVi} ${rev.excerptVi} ${post.categoryNameVi} ${rev.linkedLabCode ?? ""} ${post.tags.join(" ")}`.toLowerCase()
          if (!hay.includes(q)) continue
        }

        preCategoryTotal += 1
        countsByCategory.set(post.categoryId, (countsByCategory.get(post.categoryId) ?? 0) + 1)

        if (selectedCategory && post.categoryId !== selectedCategory.categoryId) continue
        activeList.push(post)
      }

      return {
        publishedPosts: activeList,
        pendingReviewCount: pendingCount,
        visibleCountByCategory: countsByCategory,
        totalBeforeCategory: preCategoryTotal,
      }
    }, [postsQuery.data, query, audience, categorySlug, activeCategories])

  const hasActiveFilters =
    query.trim().length > 0 || audience !== "ALL" || categorySlug !== "ALL"

  const resetFilters = () => {
    setQuery("")
    setAudience("ALL")
    setCategorySlug("ALL")
  }

  const featuredPost = publishedPosts[0] ?? null
  const remainingPosts = publishedPosts.slice(1)

  const gridColsClass =
    remainingPosts.length === 1
      ? "grid-cols-1"
      : remainingPosts.length === 2 || remainingPosts.length === 4
        ? "grid-cols-1 md:grid-cols-2"
        : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-20 pt-6 sm:px-6 lg:px-8">
      {/* Crisp Editorial Journal Masthead */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Tạp chí <span className="italic text-domain-bio">khoa học</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Phân tích thực nghiệm Sinh học 3D, Vật lý và Hóa học từ cộng đồng học viên &amp; giảng viên.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isGuest ? (
            <Button asChild variant="outline" size="sm" className="rounded-lg">
              <Link href="/blog/bookmarks">
                <Bookmark className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Bài đã lưu</span>
              </Link>
            </Button>
          ) : null}

          {canWrite ? (
            <Button asChild variant="tactile" size="sm" className="px-4">
              <Link href="/blog/studio">
                <PenLine className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Viết bài mới</span>
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Reviewer Queue Strip (staff roles only when items are awaiting review) */}
      {canReview && pendingReviewCount > 0 ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs text-foreground sm:text-sm">
            <ClipboardCheck
              className="size-4 shrink-0 text-domain-phy-text"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>
              Có{" "}
              <strong className="metric-value tabular-nums font-semibold">
                {pendingReviewCount}
              </strong>{" "}
              bản thảo đang chờ phản biện độc lập.
            </span>
          </div>
          <Link
            href="/studio/blog-reviews"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary-text hover:underline"
          >
            <span>Mở hàng đợi phản biện</span>
            <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      ) : null}

      {/* Single-Row Unified Open-Air Filter Bar */}
      <div className="flex flex-col gap-3 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Lọc theo chuyên mục khoa học"
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={categorySlug === "ALL"}
            onClick={() => setCategorySlug("ALL")}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
              categorySlug === "ALL"
                ? "text-[#FAF9F5]"
                : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
            )}
          >
            {categorySlug === "ALL" ? (
              reduceMotion ? (
                <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
              ) : (
                <motion.span
                  layoutId="blog-category-active-pill"
                  layout="position"
                  transition={TAB_SPRING}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[#14181F]"
                />
              )
            ) : null}
            <span className="relative z-10">Tất cả</span>
            <span
              className={cn(
                "metric-value relative z-10 text-[11px]",
                categorySlug === "ALL" ? "text-[#FAF9F5]/75" : "text-muted-foreground",
              )}
            >
              {totalBeforeCategory}
            </span>
          </button>

          {activeCategories.map((cat) => {
            const isSelected = categorySlug === cat.slug
            const count = visibleCountByCategory.get(cat.categoryId) ?? 0
            return (
              <button
                key={cat.categoryId}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setCategorySlug(cat.slug)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                  isSelected
                    ? "text-[#FAF9F5]"
                    : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E5E1D6] hover:text-foreground",
                )}
              >
                {isSelected ? (
                  reduceMotion ? (
                    <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                  ) : (
                    <motion.span
                      layoutId="blog-category-active-pill"
                      layout="position"
                      transition={TAB_SPRING}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-lg bg-[#14181F]"
                    />
                  )
                ) : null}
                <span className="relative z-10">{cat.nameVi}</span>
                <span
                  className={cn(
                    "metric-value relative z-10 text-[11px]",
                    isSelected ? "text-[#FAF9F5]/75" : "text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isGuest ? (
            <div
              role="group"
              aria-label="Lọc phạm vi bài viết"
              className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-muted p-0.5"
            >
              {(
                [
                  { value: "ALL", label: "Mọi phạm vi" },
                  { value: "PUBLIC", label: "Công khai" },
                  { value: "CLASS", label: "Nội bộ lớp" },
                ] as const
              ).map((opt) => {
                const active = opt.value === audience
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAudience(opt.value)}
                    className={cn(
                      "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                      active
                        ? "bg-card font-semibold text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          ) : null}

          <div className="relative min-w-44 flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm bài viết, mã Lab..."
              aria-label="Tìm kiếm bài viết khoa học"
              className="h-9 bg-card pl-8 pr-8 text-xs sm:text-sm"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Magazine Content Area: Featured Editorial Hero + Adaptive 3D Specimen Grid */}
      {postsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách bài viết"
          message={getApiErrorMessage(postsQuery.error)}
          onRetry={() => void postsQuery.refetch()}
        />
      ) : postsQuery.isLoading ? (
        <div className="flex flex-col gap-6" aria-busy="true" aria-label="Đang tải bài viết">
          <Skeleton className="h-80 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      ) : !featuredPost || !featuredPost.publishedRevision ? (
        <EmptyState
          icon={BookOpen}
          title={
            audience === "CLASS"
              ? "Không có bài viết nội bộ lớp khả dụng"
              : "Không tìm thấy bài viết phù hợp"
          }
          description={
            audience === "CLASS"
              ? "Bài viết phạm vi nội bộ lớp chỉ hiển thị khi bạn là thành viên hoạt động của lớp tương ứng."
              : "Thử đổi chuyên mục hoặc xóa từ khóa tìm kiếm để xem tất cả bài viết đã phản biện."
          }
          action={
            hasActiveFilters ? (
              <Button type="button" variant="outline" size="sm" onClick={resetFilters}>
                Xem tất cả bài viết
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="flex flex-col gap-8">
          {/* 1. FEATURED EDITORIAL HERO SPREAD */}
          {(() => {
            const rev = featuredPost.publishedRevision!
            const linkedLab = rev.linkedLabCode ? LAB_CATALOG[rev.linkedLabCode] : null
            const disc = getDisciplineForPost(featuredPost)
            const style = DISCIPLINE_STYLE[disc]
            const titleParts = splitEditorialTitle(rev.titleVi)
            const readMin = estimateReadingMinutes(rev.contentHtml, rev.excerptVi)

            return (
              <motion.article
                key={featuredPost.postId}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, ease: BRILLIANT_EASE }}
                className="group grid grid-cols-1 overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-md lg:grid-cols-12"
              >
                {/* Left 7 Cols: Editorial Story */}
                <div className="flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-7">
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                        <span className={cn("size-2 rounded-full", style.dot)} aria-hidden="true" />
                        <span>Tiêu điểm</span>
                      </span>
                      <span className="text-border" aria-hidden="true">
                        ·
                      </span>
                      <span className={cn("font-semibold", style.text)}>
                        {featuredPost.categoryNameVi}
                      </span>
                      <span className="text-border" aria-hidden="true">
                        ·
                      </span>
                      <span className="metric-value inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>{readMin} phút đọc</span>
                      </span>
                      {rev.proposedAudience === "CLASS" ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-medium text-foreground">
                          <Lock className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                          <span>{rev.classNameVi ?? "Nội bộ lớp"}</span>
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <h2 className="font-display text-2xl font-bold leading-[1.16] tracking-tight text-foreground sm:text-3xl lg:text-[2.15rem]">
                        <Link
                          href={`/blog/${featuredPost.slug}`}
                          className="transition-colors hover:text-primary-text focus-visible:outline-none focus-visible:underline"
                        >
                          <span>{titleParts.lead}</span>
                          {titleParts.accent ? (
                            <>
                              {" "}
                              <span className="italic text-domain-bio">{titleParts.accent}</span>
                            </>
                          ) : null}
                        </Link>
                      </h2>
                      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
                        {rev.excerptVi}
                      </p>
                    </div>
                  </div>

                  {/* Clean Author Lockup + Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="metric-value inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-[#F5F3EC] text-[11px] font-bold text-foreground"
                      >
                        {getInitials(featuredPost.authorName)}
                      </span>
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-foreground">
                          {featuredPost.authorName}
                        </span>
                        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                          {featuredPost.publishedAt ? (
                            <time dateTime={featuredPost.publishedAt} className="metric-value">
                              {formatVNDate(featuredPost.publishedAt)}
                            </time>
                          ) : null}
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <ThumbsUp className="size-3" strokeWidth={1.75} aria-hidden="true" />
                            <span className="metric-value">{featuredPost.helpfulCount}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isGuest ? (
                        <button
                          type="button"
                          disabled={bookmarkMutation.isPending}
                          onClick={() => bookmarkMutation.mutate(featuredPost.postId)}
                          aria-label={featuredPost.userBookmarked ? "Bỏ lưu bài viết" : "Lưu bài đọc sau"}
                          aria-pressed={featuredPost.userBookmarked}
                          className={cn(
                            "inline-flex size-9 items-center justify-center rounded-lg border transition-colors",
                            featuredPost.userBookmarked
                              ? "border-domain-bio/35 bg-[#F5F3EC] text-domain-bio"
                              : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                          )}
                        >
                          <Bookmark
                            className={cn("size-4", featuredPost.userBookmarked && "fill-current")}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </button>
                      ) : null}

                      <Link
                        href={`/blog/${featuredPost.slug}`}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#14181F] px-4 text-xs font-semibold text-[#FAF9F5] transition-colors hover:bg-[#14181F]/90"
                      >
                        <span>Đọc bài viết</span>
                        <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Sunlit 3D Specimen Stage */}
                <div className="relative flex min-h-60 flex-col items-center justify-center bg-[#F5F3EC] p-6 lg:col-span-5">
                  {linkedLab ? (
                    <>
                      <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-md bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-xs">
                        <span className={cn("size-1.5 rounded-full", style.dot)} aria-hidden="true" />
                        <span className="metric-value">{linkedLab.code}</span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-muted-foreground">{linkedLab.telemetryPreview}</span>
                      </div>

                      <Link
                        href={`/blog/${featuredPost.slug}`}
                        aria-label={`Đọc bài ${rev.titleVi}`}
                        className="relative flex size-48 items-center justify-center transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:scale-[1.03] sm:size-56"
                      >
                        <Image
                          src={linkedLab.specimenSrc}
                          alt={rev.coverImageAlt || linkedLab.titleVi}
                          fill
                          unoptimized
                          sizes="224px"
                          className="object-contain drop-shadow-[0_18px_22px_rgba(20,24,31,0.14)]"
                        />
                      </Link>

                      <Link
                        href={linkedLab.workbenchHref}
                        className="absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-md bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-primary-text shadow-xs transition-colors hover:bg-card"
                      >
                        <span>Mở Lab {linkedLab.code}</span>
                        <ArrowUpRight className="size-3" strokeWidth={2} aria-hidden="true" />
                      </Link>
                    </>
                  ) : (
                    <BookOpen className="size-16 text-muted-foreground/40" strokeWidth={1.25} />
                  )}
                </div>
              </motion.article>
            )
          })()}

          {/* 2. ADAPTIVE VISUAL 3D SPECIMEN GRID (Remaining Articles) */}
          {remainingPosts.length > 0 ? (
            <LayoutGroup>
              <motion.div
                layout={!reduceMotion}
                className={cn("grid gap-6", gridColsClass)}
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {remainingPosts.map((post, idx) => {
                    const rev = post.publishedRevision
                    if (!rev) return null
                    const linkedLab = rev.linkedLabCode ? LAB_CATALOG[rev.linkedLabCode] : null
                    const disc = getDisciplineForPost(post)
                    const style = DISCIPLINE_STYLE[disc]
                    const readMin = estimateReadingMinutes(rev.contentHtml, rev.excerptVi)

                    return (
                      <motion.article
                        key={post.postId}
                        layout={!reduceMotion}
                        initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : {
                                layout: TAB_SPRING,
                                duration: 0.24,
                                delay: Math.min(idx * 0.05, 0.2),
                                ease: BRILLIANT_EASE,
                              }
                        }
                        className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground transition-[transform,border-color,box-shadow] duration-200 hover:border-foreground/25 hover:shadow-md [@media(hover:hover)]:hover:-translate-y-1"
                      >
                        {/* Top Visual 3D Specimen Strip */}
                        <div className="relative flex h-44 items-center justify-center bg-[#F5F3EC] px-4 py-3">
                          {linkedLab ? (
                            <span className="metric-value absolute left-3.5 top-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                              <span
                                className={cn("size-1.5 rounded-full", style.dot)}
                                aria-hidden="true"
                              />
                              <span className="text-foreground">{linkedLab.code}</span>
                              <span>· {linkedLab.disciplineLabelVi}</span>
                            </span>
                          ) : null}

                          {!isGuest ? (
                            <button
                              type="button"
                              disabled={bookmarkMutation.isPending}
                              onClick={() => bookmarkMutation.mutate(post.postId)}
                              aria-label={post.userBookmarked ? "Bỏ lưu bài viết" : "Lưu bài đọc sau"}
                              aria-pressed={post.userBookmarked}
                              className={cn(
                                "absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-lg bg-card/90 shadow-xs transition-colors hover:bg-card",
                                post.userBookmarked
                                  ? "text-domain-bio"
                                  : "text-muted-foreground hover:text-foreground",
                              )}
                            >
                              <Bookmark
                                className={cn("size-3.5", post.userBookmarked && "fill-current")}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </button>
                          ) : null}

                          <Link
                            href={`/blog/${post.slug}`}
                            aria-label={`Đọc bài ${rev.titleVi}`}
                            className="relative flex size-32 items-center justify-center transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-[1.04]"
                          >
                            {linkedLab ? (
                              <Image
                                src={linkedLab.specimenSrc}
                                alt={rev.coverImageAlt || linkedLab.titleVi}
                                fill
                                unoptimized
                                sizes="128px"
                                className="object-contain drop-shadow-[0_12px_16px_rgba(20,24,31,0.13)]"
                              />
                            ) : (
                              <BookOpen className="size-10 text-muted-foreground/50" strokeWidth={1.5} />
                            )}
                          </Link>
                        </div>

                        {/* Concise Low-Text Magazine Card Body */}
                        <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                          <div className="flex flex-col gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className={cn("font-semibold", style.text)}>
                                {post.categoryNameVi}
                              </span>
                              <span className="metric-value inline-flex items-center gap-1 text-muted-foreground">
                                <Clock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>{readMin} phút</span>
                              </span>
                            </div>

                            {rev.proposedAudience === "CLASS" ? (
                              <span className="inline-flex w-fit items-center gap-1 rounded-md border border-border bg-[#FAF9F5] px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span>{rev.classNameVi ?? "Nội bộ lớp"}</span>
                              </span>
                            ) : null}

                            <h3 className="font-display text-lg font-bold leading-snug tracking-tight text-foreground">
                              <Link
                                href={`/blog/${post.slug}`}
                                className="line-clamp-2 transition-colors group-hover:text-primary-text"
                              >
                                {rev.titleVi}
                              </Link>
                            </h3>

                            <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                              {rev.excerptVi}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-2 border-t border-border pt-3.5 text-xs">
                            <div className="flex min-w-0 items-center gap-2 text-muted-foreground">
                              <span className="truncate font-medium text-foreground">
                                {post.authorName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex shrink-0 items-center gap-1">
                                <ThumbsUp className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                <span className="metric-value">{post.helpfulCount}</span>
                              </span>
                            </div>

                            <Link
                              href={`/blog/${post.slug}`}
                              className="inline-flex shrink-0 items-center gap-1 font-semibold text-primary-text transition-transform group-hover:translate-x-0.5"
                            >
                              <span>Đọc bài</span>
                              <ArrowRight className="size-3.5" strokeWidth={2} aria-hidden="true" />
                            </Link>
                          </div>
                        </div>
                      </motion.article>
                    )
                  })}
                </AnimatePresence>
              </motion.div>
            </LayoutGroup>
          ) : null}

          {/* Quiet Colophon Footer preserving SRS non-official 0 XP disclosure */}
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-xs text-muted-foreground">
            <span>
              Bài chia sẻ cộng đồng đã qua phản biện độc lập — mang tính tham khảo và không thay thế học liệu chính thức.
            </span>
            <span className="metric-value tabular-nums">
              {publishedPosts.length} bài viết · 0 XP thưởng
            </span>
          </footer>
        </div>
      )}
    </div>
  )
}
