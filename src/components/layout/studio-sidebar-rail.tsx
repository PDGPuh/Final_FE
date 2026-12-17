"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Box,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  Database,
  FileCheck2,
  Flag,
  GraduationCap,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Scale,
  ShieldCheck,
  Sliders,
  Tags,
  Trophy,
  Users,
  X,
  type LucideIcon,
} from "lucide-react"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"
import {
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { UserAvatar } from "@/components/ui/user-avatar"
import { VirtualLabLogo, VirtualLabMark } from "@/components/ui/virtual-lab-logo"
import { useAuth } from "@/hooks/use-auth"
import {
  ROLE_LABELS_VI,
  type ScopedPermission,
  type SystemRole,
} from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"

interface StudioNavItem {
  href: string
  label: string
  icon: LucideIcon
  roles?: readonly SystemRole[]
  permission?: ScopedPermission
}

interface StudioNavGroup {
  id: string
  label: string
  shortLabel: string
  icon: LucideIcon
  items: readonly StudioNavItem[]
}

const STUDIO_NAV_GROUPS: readonly StudioNavGroup[] = [
  {
    id: "instructor",
    label: "Giảng dạy & Lớp học",
    shortLabel: "Giảng dạy",
    icon: GraduationCap,
    items: [
      {
        href: "/instructor/classes",
        label: "Quản lý lớp học",
        icon: GraduationCap,
        roles: ["R03", "R05"],
      },
      {
        href: "/instructor/grading",
        label: "Chấm Rubric & Điểm",
        icon: ClipboardCheck,
        roles: ["R03"],
      },
      {
        href: "/instructor/challenges",
        label: "Thử thách lớp học",
        icon: Trophy,
        roles: ["R03", "R05"],
        permission: "challenge.manage",
      },
    ],
  },
  {
    id: "studio",
    label: "Biên soạn Học liệu & Blog",
    shortLabel: "Biên soạn & Blog",
    icon: BookOpen,
    items: [
      {
        href: "/studio/lessons",
        label: "Bài thí nghiệm",
        icon: BookOpen,
        roles: ["R03", "R04", "R05"],
      },
      {
        href: "/studio/assets-3d",
        label: "Tài sản 3D & Bào quan",
        icon: Box,
        roles: ["R04", "R05"],
      },
      {
        href: "/studio/scenarios",
        label: "Kịch bản & Golden Test",
        icon: Sliders,
        roles: ["R03", "R04", "R05"],
      },
      {
        href: "/studio/quizzes",
        label: "Kho câu hỏi dùng chung",
        icon: ClipboardCheck,
        roles: ["R03", "R04", "R05"],
      },
      {
        href: "/studio/reviews",
        label: "Thẩm định học liệu",
        icon: FileCheck2,
        permission: "content.review",
      },
      {
        href: "/studio/blog-reviews",
        label: "Duyệt bài Blog",
        icon: CheckSquare,
        permission: "blog.review",
      },
      {
        href: "/studio/blog-comments",
        label: "Kiểm duyệt bình luận",
        icon: MessageSquare,
        permission: "blog.comment.review",
      },
      {
        href: "/studio/blog-taxonomy",
        label: "Chuyên mục & Thẻ Blog",
        icon: Tags,
        permission: "blog.taxonomy.manage",
      },
    ],
  },
  {
    id: "ai-ops",
    label: "Vận hành AI PhoBERT",
    shortLabel: "AI PhoBERT",
    icon: Bot,
    items: [
      {
        href: "/ai-ops/datasets",
        label: "Bộ dữ liệu & Rò rỉ",
        icon: Database,
        roles: ["R06", "R05", "R03"],
      },
      {
        href: "/ai-ops/training",
        label: "Huấn luyện & Đánh giá",
        icon: Cpu,
        roles: ["R06", "R05", "R03"],
      },
      {
        href: "/ai-ops/models",
        label: "Mô hình & Kích hoạt",
        icon: Bot,
        roles: ["R06", "R05", "R03"],
      },
    ],
  },
  {
    id: "admin",
    label: "Quản trị hệ thống",
    shortLabel: "Quản trị",
    icon: ShieldCheck,
    items: [
      {
        href: "/admin/users",
        label: "Tài khoản & Phân quyền",
        icon: Users,
        roles: ["R05"],
      },
      {
        href: "/admin/issues",
        label: "Hàng đợi báo lỗi",
        icon: Flag,
        roles: ["R05"],
      },
      {
        href: "/admin/gamification/rules",
        label: "Quy tắc XP & Dry-Run",
        icon: Scale,
        roles: ["R05"],
        permission: "game.rules.manage",
      },
      {
        href: "/admin/gamification/reconcile",
        label: "Đối soát & Bù trừ XP",
        icon: ShieldCheck,
        roles: ["R05"],
        permission: "game.reconcile",
      },
      {
        href: "/admin/blog-moderation",
        label: "Gỡ khẩn cấp Blog",
        icon: Flag,
        roles: ["R05"],
        permission: "blog.moderate",
      },
    ],
  },
]

export interface StudioSidebarRailProps {
  children: React.ReactNode
}

/**
 * Spacious warm-sand (#F4F1EA) left navigation rail for all staff studios
 * (Instructor, Content/Blog Editor, AI Ops, and System Admin).
 * Automatically focuses the active workspace group while keeping secondary
 * workspaces cleanly collapsible, plus optional desktop icon-rail collapse.
 */
export function StudioSidebarRail({ children }: StudioSidebarRailProps) {
  const pathname = usePathname()
  const { principal, hasRole, hasAnyPermission } = useAuth()
  const reduceMotion = useMotionReduced()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [railCollapsed, setRailCollapsed] = React.useState(false)
  const [groupOverrides, setGroupOverrides] = React.useState<{
    pathname: string
    map: Record<string, boolean>
  }>({ pathname, map: {} })

  const drawerRef = React.useRef<HTMLElement | null>(null)

  React.useEffect(() => {
    if (!mobileOpen) return
    drawerRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Esc") {
        event.preventDefault()
        setMobileOpen(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown, true)
    document.addEventListener("keydown", handleKeyDown, true)
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true)
      document.removeEventListener("keydown", handleKeyDown, true)
    }
  }, [mobileOpen])

  const visibleGroups = React.useMemo(() => {
    return STUDIO_NAV_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const roleMatch = !item.roles || hasRole(item.roles)
        const permMatch = !item.permission || hasAnyPermission(item.permission)
        return roleMatch && permMatch
      }),
    })).filter((group) => group.items.length > 0)
  }, [hasAnyPermission, hasRole])

  const activeGroupId = React.useMemo(() => {
    const matched = visibleGroups.find((group) =>
      group.items.some(
        (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
      ),
    )
    return matched?.id ?? visibleGroups[0]?.id ?? null
  }, [pathname, visibleGroups])

  // Put the active workspace group first so the primary domain is always front-and-center
  const orderedGroups = React.useMemo(() => {
    if (!activeGroupId || visibleGroups.length <= 1) return visibleGroups
    const active = visibleGroups.find((g) => g.id === activeGroupId)
    const others = visibleGroups.filter((g) => g.id !== activeGroupId)
    return active ? [active, ...others] : visibleGroups
  }, [activeGroupId, visibleGroups])

  const activeOverrideMap = React.useMemo(
    () => (groupOverrides.pathname === pathname ? groupOverrides.map : {}),
    [groupOverrides, pathname],
  )

  const isGroupExpanded = (groupId: string): boolean => {
    if (visibleGroups.length === 1) return true
    if (groupId in activeOverrideMap) {
      return Boolean(activeOverrideMap[groupId])
    }
    return groupId === activeGroupId
  }

  const toggleGroup = (groupId: string) => {
    const currentlyOpen = isGroupExpanded(groupId)
    setGroupOverrides({
      pathname,
      map: {
        ...activeOverrideMap,
        [groupId]: !currentlyOpen,
      },
    })
  }

  const renderExpandedNav = (options: {
    onNavigate?: () => void
    showCollapseBtn?: boolean
  }) => {
    const { onNavigate, showCollapseBtn = false } = options
    const hasMultipleGroups = orderedGroups.length > 1

    return (
      <div className="flex h-full min-h-0 flex-col justify-between">
        {/* Top Brand + Profile */}
        <div className="flex shrink-0 flex-col gap-4 border-b border-border/70 px-4 py-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              onClick={onNavigate}
              className="inline-flex items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <VirtualLabLogo size="sm" subtitle="Studio" />
            </Link>

            {showCollapseBtn ? (
              <button
                type="button"
                onClick={() => setRailCollapsed(true)}
                aria-label="Thu gọn thanh điều hướng"
                title="Thu gọn thanh điều hướng"
                className="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PanelLeftClose className="size-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {principal ? (
            <Link
              href="/profile"
              onClick={onNavigate}
              className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/85 px-3 py-2.5 transition-colors hover:border-foreground/20 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <UserAvatar initials={principal.avatarInitials} size="md" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="truncate text-sm font-semibold leading-tight text-foreground">
                  {principal.displayName}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {principal.roles.map((role) => ROLE_LABELS_VI[role]).join(" · ")}
                </span>
              </div>
            </Link>
          ) : null}
        </div>

        {/* Spacious Scrollable Navigation */}
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-5">
          <nav aria-label="Điều hướng không gian vận hành Studio" className="flex flex-col gap-4">
            {orderedGroups.map((group, groupIndex) => {
              const expanded = isGroupExpanded(group.id)
              const isPrimaryActiveGroup = group.id === activeGroupId
              const GroupIcon = group.icon

              return (
                <div
                  key={group.id}
                  className={cn(
                    "flex flex-col gap-1.5",
                    groupIndex === 1 && hasMultipleGroups && "border-t border-border/80 pt-4",
                  )}
                >
                  {hasMultipleGroups ? (
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={expanded}
                      className={cn(
                        "group flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        expanded
                          ? "text-foreground"
                          : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                      )}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2">
                        <GroupIcon
                          className={cn(
                            "size-3.5 shrink-0",
                            isPrimaryActiveGroup ? "text-primary-text" : "text-muted-foreground",
                          )}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-semibold tracking-wide">
                          {group.label}
                        </span>
                      </span>

                      <span className="inline-flex shrink-0 items-center gap-1.5">
                        <span className="metric-value rounded-md bg-muted/80 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground">
                          {group.items.length}
                        </span>
                        <ChevronDown
                          className={cn(
                            "size-3.5 text-muted-foreground transition-transform duration-200",
                            expanded && "rotate-180",
                          )}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  ) : (
                    <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-muted-foreground">
                      {group.label}
                    </p>
                  )}

                  <AnimatePresence initial={false}>
                    {expanded ? (
                      <motion.div
                        initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.18, ease: BRILLIANT_EASE }}
                        className="flex flex-col gap-1 overflow-hidden"
                      >
                        {group.items.map((item) => {
                          const Icon = item.icon
                          const isActive =
                            pathname === item.href || pathname.startsWith(`${item.href}/`)
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={onNavigate}
                              aria-current={isActive ? "page" : undefined}
                              className={cn(
                                "relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                isActive
                                  ? "font-semibold text-foreground"
                                  : "font-medium text-sidebar-foreground/85 hover:bg-card/70 hover:text-foreground",
                              )}
                            >
                              {isActive ? (
                                reduceMotion ? (
                                  <span
                                    aria-hidden="true"
                                    className="absolute inset-0 rounded-lg bg-card shadow-xs ring-1 ring-border"
                                  />
                                ) : (
                                  <motion.span
                                    layoutId="studio-rail-active-pill"
                                    layout="position"
                                    transition={BRILLIANT_SPRING}
                                    aria-hidden="true"
                                    className="absolute inset-0 rounded-lg bg-card shadow-xs ring-1 ring-border"
                                  />
                                )
                              ) : null}
                              <Icon
                                className={cn(
                                  "relative z-10 size-[18px] shrink-0",
                                  isActive ? "text-primary-text" : "text-muted-foreground",
                                )}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span className="relative z-10 truncate">{item.label}</span>
                            </Link>
                          )
                        })}
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              )
            })}
          </nav>
        </div>

        {/* Clean Spacious Footer */}
        <div className="shrink-0 border-t border-border/70 bg-sidebar px-4 py-3.5">
          <Button
            asChild
            variant="outline"
            size="default"
            className="w-full justify-start gap-2.5 bg-card/70 text-sm hover:bg-card"
          >
            <Link href="/labs" onClick={onNavigate}>
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Về cổng học viên</span>
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const renderCollapsedDesktopRail = () => {
    const activeGroup = orderedGroups[0]
    const otherGroups = orderedGroups.slice(1)

    return (
      <div className="flex h-full min-h-0 flex-col items-center justify-between py-4">
        <div className="flex flex-col items-center gap-3">
          <Link
            href="/"
            title="VirtualLab Studio"
            className="inline-flex size-10 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <VirtualLabMark sizeClassName="size-7" />
          </Link>

          <button
            type="button"
            onClick={() => setRailCollapsed(false)}
            aria-label="Mở rộng thanh điều hướng"
            title="Mở rộng thanh điều hướng"
            className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PanelLeftOpen className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <div className="h-px w-8 bg-border" aria-hidden="true" />

          <nav
            aria-label="Điều hướng thu gọn Studio"
            className="flex flex-col items-center gap-1.5"
          >
            {(activeGroup?.items ?? []).map((item) => {
              const Icon = item.icon
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "inline-flex size-10 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive
                      ? "bg-card text-primary-text shadow-xs ring-1 ring-border"
                      : "text-muted-foreground hover:bg-card/70 hover:text-foreground",
                  )}
                >
                  <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              )
            })}

            {otherGroups.length > 0 ? (
              <>
                <div className="my-1.5 h-px w-8 bg-border" aria-hidden="true" />
                {otherGroups.map((group) => {
                  const GroupIcon = group.icon
                  const firstHref = group.items[0]?.href ?? "/labs"
                  return (
                    <Link
                      key={group.id}
                      href={firstHref}
                      title={group.label}
                      aria-label={group.label}
                      className="inline-flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <GroupIcon className="size-[18px]" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  )
                })}
              </>
            ) : null}
          </nav>
        </div>

        <Link
          href="/labs"
          title="Về cổng học viên"
          aria-label="Về cổng học viên"
          className="inline-flex size-10 items-center justify-center rounded-lg border border-border bg-card/70 text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop Warm-Sand Sidebar Rail */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-sidebar transition-[width] duration-200 ease-out lg:block",
          railCollapsed ? "w-[72px]" : "w-[276px] xl:w-[288px]",
        )}
      >
        {railCollapsed
          ? renderCollapsedDesktopRail()
          : renderExpandedNav({ showCollapseBtn: true })}
      </aside>

      {/* Mobile Top Bar & Slide-over Rail */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-border bg-sidebar px-4 py-3 lg:hidden">
          <Link href="/" className="inline-flex items-center">
            <VirtualLabLogo size="sm" subtitle="Studio" />
          </Link>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Đóng menu Studio" : "Mở menu Studio"}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? (
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </Button>
        </div>

        {mobileOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Điều hướng không gian vận hành Studio"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: reduceMotion ? 0 : 0.14 }}
              className="fixed inset-0 bg-foreground/30 backdrop-blur-[1px]"
              aria-hidden="true"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              ref={drawerRef}
              tabIndex={-1}
              initial={reduceMotion ? false : { x: "-100%" }}
              animate={{ x: 0 }}
              transition={reduceMotion ? { duration: 0 } : BRILLIANT_SPRING}
              className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-border bg-sidebar shadow-lg focus:outline-none"
            >
              {renderExpandedNav({ onNavigate: () => setMobileOpen(false) })}
            </motion.aside>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-20 pt-8 sm:px-8 lg:px-10">
          {children}
        </main>
      </div>

      <DevRoleSwitcher />
    </div>
  )
}
