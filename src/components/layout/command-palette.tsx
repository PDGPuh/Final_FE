"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  Award,
  BookOpen,
  FileText,
  Flag,
  FlaskConical,
  GraduationCap,
  LayoutDashboard,
  Search,
  User,
  Users,
  X,
} from "lucide-react"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"

const GUEST_SANDBOX_LABS = new Set<LabCode>(["BIO01", "PHY01"])

export const COMMAND_PALETTE_OPEN_EVENT = "virtuallab:open-command-palette"

export function openCommandPalette() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(COMMAND_PALETTE_OPEN_EVENT))
  }
}

export function getLabWorkbenchHref(labCode: LabCode): string {
  if (labCode === "BIO01" || labCode === "BIO02") {
    return `/labs/${labCode}/bio-3d`
  }
  if (labCode === "PHY01" || labCode === "PHY02") {
    return `/labs/${labCode}/physics`
  }
  return `/labs/${labCode}/chemistry`
}

const DISCIPLINE_DOT: Record<"BIOLOGY" | "PHYSICS" | "CHEMISTRY", string> = {
  BIOLOGY: "bg-domain-bio",
  PHYSICS: "bg-domain-phy",
  CHEMISTRY: "bg-domain-che",
}

interface SearchResultItem {
  id: string
  group: "labs" | "blog" | "nav"
  href: string
  title: string
  meta?: string
  code?: string
  dotClass?: string
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>
  keywords: string
}

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

export interface HeaderSearchDropdownProps {
  /** Compact mode when the top header collapses into its scrolled floating pill. */
  compact?: boolean
  /** Mobile dropdown presentation anchored neatly under the header. */
  variant?: "desktop" | "mobile-panel"
  /** Optional controlled open handler for the mobile dropdown bar. */
  onCloseMobile?: () => void
  /** Auto-focus the input immediately (used when opening the mobile search bar). */
  autoFocus?: boolean
}

/**
 * Inline Header Search Input with attached Dropdown (zero detached modal popup).
 * Supports instant Vietnamese accent-insensitive filtering, ⌘K / Ctrl+K shortcut,
 * ↑/↓ keyboard highlight, Enter navigation, and Escape / outside-click dismissal.
 */
export function HeaderSearchDropdown({
  compact = false,
  variant = "desktop",
  onCloseMobile,
  autoFocus = false,
}: HeaderSearchDropdownProps) {
  const router = useRouter()
  const reduceMotion = useMotionReduced()
  const { isGuest, hasRole } = useAuth()
  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)

  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const listboxId = React.useId()
  const [open, setOpen] = React.useState(variant === "mobile-panel")
  const [query, setQuery] = React.useState("")
  const [activeIdx, setActiveIdx] = React.useState(0)

  const isDesktop = variant === "desktop"

  // Global ⌘K / Ctrl+K focuses the inline header search input directly instead of opening a modal window
  React.useEffect(() => {
    if (!isDesktop) return
    const focusInlineSearch = () => {
      const input = inputRef.current
      if (!input) return
      // Only handle desktop shortcut when desktop search container is visible
      if (input.offsetParent === null) return
      setOpen(true)
      input.focus()
      input.select()
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        if (document.activeElement === inputRef.current && open) {
          setOpen(false)
          inputRef.current?.blur()
        } else {
          focusInlineSearch()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener(COMMAND_PALETTE_OPEN_EVENT, focusInlineSearch)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener(COMMAND_PALETTE_OPEN_EVENT, focusInlineSearch)
    }
  }, [isDesktop, open])

  React.useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus()
    }
  }, [autoFocus])

  // Close dropdown cleanly when clicking outside
  React.useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        onCloseMobile?.()
      }
    }
    document.addEventListener("mousedown", handlePointerDown)
    return () => document.removeEventListener("mousedown", handlePointerDown)
  }, [onCloseMobile, open])

  const lessonsQuery = useQuery({
    queryKey: ["command-palette", "lessons"],
    queryFn: () => getApiClient().learningContent.listLessons(),
    enabled: open,
    staleTime: 60_000,
  })

  const postsQuery = useQuery({
    queryKey: ["command-palette", "blog-posts", isGuest, activePersonaId, classRevoked],
    queryFn: () => getApiClient().blogModeration.listPosts({ audience: "ALL" }),
    enabled: open,
    staleTime: 10_000,
  })

  const studioHref = hasRole("R05")
    ? "/admin/users"
    : hasRole("R06")
      ? "/ai-ops/models"
      : hasRole("R04")
        ? "/studio/lessons"
        : hasRole("R03")
          ? "/instructor/classes"
          : null

  const allItems = React.useMemo<SearchResultItem[]>(() => {
    const items: SearchResultItem[] = []

    for (const lesson of lessonsQuery.data ?? []) {
      const targetHref =
        isGuest && !GUEST_SANDBOX_LABS.has(lesson.labCode)
          ? `/labs/${lesson.labCode}`
          : getLabWorkbenchHref(lesson.labCode)
      items.push({
        id: `lab-${lesson.labCode}`,
        group: "labs",
        href: targetHref,
        code: lesson.labCode,
        title: lesson.titleVi,
        meta:
          isGuest && !GUEST_SANDBOX_LABS.has(lesson.labCode)
            ? "Xem lý thuyết"
            : lesson.telemetryPreview,
        dotClass: DISCIPLINE_DOT[lesson.discipline],
        keywords: `${lesson.labCode} ${lesson.titleVi} ${lesson.subtitleVi} ${lesson.discipline}`,
      })
    }

    const activePosts = (postsQuery.data ?? []).filter(
      (p) => p.postStatus === "ACTIVE" && p.publishedRevision,
    )
    for (const post of activePosts) {
      const rev = post.publishedRevision
      if (!rev) continue
      items.push({
        id: `blog-${post.postId}`,
        group: "blog",
        href: `/blog/${post.slug}`,
        title: rev.titleVi,
        meta: post.categoryNameVi,
        icon: FileText,
        keywords: `${rev.titleVi} ${post.categoryNameVi} ${post.tags.join(" ")}`,
      })
    }

    items.push(
      {
        id: "nav-labs",
        group: "nav",
        href: "/labs",
        title: "Thư viện 6 bài thí nghiệm",
        icon: FlaskConical,
        keywords: "thư viện bài thí nghiệm labs sinh lý hóa",
      },
      {
        id: "nav-classes",
        group: "nav",
        href: "/classes",
        title: "Lớp học & Bài tập",
        icon: GraduationCap,
        keywords: "lớp học bài tập classes rubric",
      },
      {
        id: "nav-join",
        group: "nav",
        href: "/classes/join",
        title: "Tham gia lớp học bằng mã mời",
        icon: Users,
        keywords: "tham gia lớp mã mời join invite",
      },
      {
        id: "nav-blog",
        group: "nav",
        href: "/blog",
        title: "Blog Khoa học",
        icon: BookOpen,
        keywords: "blog khoa học bài viết",
      },
    )

    if (!isGuest) {
      items.push(
        {
          id: "nav-achievements",
          group: "nav",
          href: "/achievements",
          title: "Thành tích & Sổ cái XP",
          icon: Award,
          keywords: "thành tích xp huy hiệu chuỗi học tập achievements",
        },
        {
          id: "nav-profile",
          group: "nav",
          href: "/profile",
          title: "Hồ sơ & Quyền riêng tư",
          icon: User,
          keywords: "hồ sơ cá nhân quyền riêng tư ai consent profile",
        },
        {
          id: "nav-reports",
          group: "nav",
          href: "/reports/mine",
          title: "Báo cáo sự cố của tôi",
          icon: Flag,
          keywords: "báo cáo sự cố phiếu của tôi reports",
        },
      )
    }

    if (studioHref) {
      items.push({
        id: "nav-studio",
        group: "nav",
        href: studioHref,
        title: "Mở không gian Studio vận hành",
        icon: LayoutDashboard,
        keywords: "studio giảng viên biên tập quản trị ai ops",
      })
    }

    return items
  }, [isGuest, lessonsQuery.data, postsQuery.data, studioHref])

  const filteredItems = React.useMemo(() => {
    const q = normalizeSearch(query)
    if (!q) return allItems
    return allItems.filter((item) => normalizeSearch(item.keywords).includes(q))
  }, [allItems, query])

  const safeActiveIdx =
    filteredItems.length > 0 ? Math.min(activeIdx, filteredItems.length - 1) : 0

  const labItems = React.useMemo(
    () => filteredItems.filter((item) => item.group === "labs"),
    [filteredItems],
  )
  const blogItems = React.useMemo(
    () => filteredItems.filter((item) => item.group === "blog"),
    [filteredItems],
  )
  const navItems = React.useMemo(
    () => filteredItems.filter((item) => item.group === "nav"),
    [filteredItems],
  )

  const navigateTo = React.useCallback(
    (href: string) => {
      setOpen(false)
      setQuery("")
      inputRef.current?.blur()
      onCloseMobile?.()
      router.push(href)
    },
    [onCloseMobile, router],
  )

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault()
      setOpen(false)
      inputRef.current?.blur()
      onCloseMobile?.()
      return
    }
    if (event.key === "ArrowDown") {
      event.preventDefault()
      if (!open) setOpen(true)
      setActiveIdx((prev) =>
        filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length,
      )
      return
    }
    if (event.key === "ArrowUp") {
      event.preventDefault()
      if (!open) setOpen(true)
      setActiveIdx((prev) =>
        filteredItems.length === 0
          ? 0
          : (prev - 1 + filteredItems.length) % filteredItems.length,
      )
      return
    }
    if (event.key === "Enter" && filteredItems[safeActiveIdx]) {
      event.preventDefault()
      navigateTo(filteredItems[safeActiveIdx]!.href)
    }
  }

  const renderGroup = (heading: string, groupItems: readonly SearchResultItem[]) => {
    if (groupItems.length === 0) return null
    return (
      <div className="flex flex-col gap-0.5 py-1">
        <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {heading}
        </div>
        {groupItems.map((item) => {
          const flatIdx = filteredItems.findIndex((x) => x.id === item.id)
          const selected = flatIdx === safeActiveIdx
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={selected}
              onMouseEnter={() => setActiveIdx(flatIdx)}
              onMouseDown={(e) => {
                // Keep input blur from firing before click navigation
                e.preventDefault()
                navigateTo(item.href)
              }}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                selected
                  ? "bg-[#F5F3EC] text-foreground"
                  : "text-foreground hover:bg-[#F5F3EC]/70",
              )}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {item.dotClass ? (
                  <span
                    aria-hidden="true"
                    className={cn("size-1.5 shrink-0 rounded-full", item.dotClass)}
                  />
                ) : Icon ? (
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      item.id === "nav-studio" ? "text-primary-text" : "text-muted-foreground",
                    )}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : null}

                {item.code ? (
                  <span className="metric-value shrink-0 text-xs font-semibold text-muted-foreground">
                    {item.code}
                  </span>
                ) : null}

                <span className="truncate font-medium">{item.title}</span>
              </div>

              {item.meta ? (
                <span className="metric-value shrink-0 text-[11px] text-muted-foreground">
                  {item.meta}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    )
  }

  const listboxContent = (
    <div
      id={listboxId}
      role="listbox"
      aria-label="Kết quả tìm kiếm nhanh"
      className="flex max-h-[min(24rem,65vh)] flex-col divide-y divide-border/70 overflow-y-auto p-2"
    >
      {filteredItems.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          Không tìm thấy kết quả phù hợp cho &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <>
          {renderGroup("6 Bài thí nghiệm chuẩn", labItems)}
          {renderGroup("Blog Khoa học", blogItems)}
          {renderGroup("Điều hướng nhanh", navItems)}
        </>
      )}
    </div>
  )

  return (
    <div
      ref={containerRef}
      data-tour={isDesktop ? "header-search" : undefined}
      className={cn(
        "relative",
        isDesktop ? "hidden shrink-0 md:block" : "w-full",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 rounded-full border transition-[width,border-color,background-color,box-shadow] duration-200",
          isDesktop
            ? open
              ? "h-9 w-60 border-foreground/30 bg-card px-3 shadow-xs lg:w-68"
              : compact
                ? "h-8 w-36 border-border bg-muted px-2.5 hover:border-foreground/25 xl:w-44"
                : "h-9 w-40 border-border bg-muted px-3 hover:border-foreground/25 lg:w-48 xl:w-52"
            : "h-10 w-full border-foreground/25 bg-card px-3.5 shadow-xs",
        )}
      >
        <Search
          className="size-3.5 shrink-0 text-muted-foreground"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-label="Tìm 6 bài thí nghiệm, bài viết hoặc trang"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIdx(0)
            if (!open) setOpen(true)
          }}
          onKeyDown={handleInputKeyDown}
          placeholder={
            isDesktop
              ? open
                ? "Tìm BIO01, Ohm, pH, lớp học..."
                : compact
                  ? "Tìm bài..."
                  : "Tìm bài Lab..."
              : "Tìm bài thí nghiệm, blog hoặc lớp học..."
          }
          className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground sm:text-[13px]"
        />

        {query ? (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setQuery("")
              setActiveIdx(0)
              inputRef.current?.focus()
            }}
            aria-label="Xóa từ khóa"
            className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3" strokeWidth={2} aria-hidden="true" />
          </button>
        ) : isDesktop ? (
          <kbd className="metric-value shrink-0 rounded-md border border-border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
            ⌘K
          </kbd>
        ) : (
          <button
            type="button"
            onClick={() => {
              setOpen(false)
              onCloseMobile?.()
            }}
            aria-label="Đóng tìm kiếm"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Attached Dropdown Panel directly underneath the Search Input (zero modal popup) */}
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.985 }}
            transition={{ duration: 0.16, ease: BRILLIANT_EASE }}
            className={cn(
              "z-50 overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl",
              isDesktop
                ? "absolute left-0 top-[calc(100%+10px)] w-[min(440px,calc(100vw-2rem))]"
                : "mt-2 w-full",
            )}
          >
            {listboxContent}
            <div className="flex items-center justify-between border-t border-border bg-[#F5F3EC] px-3 py-1.5 text-[11px] text-muted-foreground">
              <span>↑ ↓ chọn · Enter mở · Esc đóng</span>
              <span className="metric-value font-medium">
                {filteredItems.length} kết quả
              </span>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/**
 * Legacy layout mount retained as a no-op so existing layout imports remain valid
 * while search lives directly inside PublicHeader as an inline dropdown.
 */
export function CommandPalette() {
  return null
}
