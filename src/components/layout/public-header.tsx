"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  ChevronDown,
  CircleHelp,
  Compass,
  Flag,
  FolderClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { HeaderSearchDropdown } from "@/components/layout/command-palette"
import {
  openStudentTutorial,
  StudentAppTutorialModal,
} from "@/components/layout/student-tutorial-modal"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { UserAvatar } from "@/components/ui/user-avatar"
import { VirtualLabLogo } from "@/components/ui/virtual-lab-logo"
import { useAuth } from "@/hooks/use-auth"
import { ROLE_LABELS_VI } from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

const NAV_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 29,
  mass: 0.9,
}

/**
 * Approved 2C-3 borderless open-air sunlit portal header with Brilliant-inspired
 * floating glass pill elevation on scroll (scrollY > 24).
 * Strictly avoids full-width bottom dividers on the public <header> element.
 */
export function PublicHeader() {
  const pathname = usePathname()
  const router = useRouter()
  const { principal, isGuest, hasRole, logout } = useAuth()
  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const reduceMotion = Boolean(osReducedMotion || appReducedMotion)
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [mobileSearchOpen, setMobileSearchOpen] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24)
    }
    handleScroll()
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  React.useEffect(() => {
    if (!mobileMenuOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [mobileMenuOpen])

  const staffStudioTarget = React.useMemo(() => {
    if (isGuest) return null
    if (hasRole("R05")) return { href: "/admin/users", label: "Studio Quản trị" }
    if (hasRole("R06")) return { href: "/ai-ops/models", label: "AI Ops Studio" }
    if (hasRole("R04")) return { href: "/studio/lessons", label: "Studio Học liệu" }
    if (hasRole("R03")) return { href: "/instructor/classes", label: "Studio Giảng viên" }
    return null
  }, [hasRole, isGuest])

  const navLinks = React.useMemo(() => {
    const base = [
      { href: "/welcome", label: "Piko" },
      { href: "/labs", label: "Thư viện" },
      { href: "/classes", label: "Lớp học" },
      { href: "/blog", label: "Blog" },
    ]
    if (!isGuest) {
      base.push({ href: "/achievements", label: "Thành tích" })
    }
    return base
  }, [isGuest])

  const handleLogout = () => {
    setUserMenuOpen(false)
    setMobileMenuOpen(false)
    logout()
    toast.success("Đã đăng xuất và xóa bộ nhớ phiên học tập.")
    router.push("/")
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-30 w-full transition-[background-color,box-shadow,border-color] duration-200 motion-reduce:transition-none",
        isScrolled ? "px-3 pt-2.5 sm:px-6" : "bg-background/90 backdrop-blur-md",
      )}
    >
      <div
        className={cn(
          "mx-auto flex items-center justify-between gap-2.5 transition-[background-color,box-shadow,border-color] duration-200 motion-reduce:transition-none lg:gap-3",
          isScrolled
            ? "h-14 max-w-7xl rounded-full border border-border/80 bg-card/90 px-3.5 shadow-sm backdrop-blur-md sm:px-5"
            : "h-16 max-w-7xl px-4 sm:px-6 lg:px-8",
        )}
      >
        {/* Left: Brand Lockup + Adaptive Search Pill + Non-Overlapping Primary Nav */}
        <div className="flex min-w-0 items-center gap-2.5 lg:gap-3.5">
          <Link
            href="/"
            className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <VirtualLabLogo size="sm" />
          </Link>

          <HeaderSearchDropdown compact={isScrolled} variant="desktop" />

          <nav aria-label="Điều hướng chính" className="hidden shrink-0 items-center gap-0.5 lg:flex">
            {navLinks.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
              const isPikoRoute = item.href === "/welcome"
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  data-tour={
                    item.href === "/labs"
                      ? "header-nav-labs"
                      : item.href === "/classes"
                        ? "header-nav-classes"
                        : item.href === "/achievements"
                          ? "header-nav-achievements"
                          : undefined
                  }
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:px-3",
                    active
                      ? "text-foreground"
                      : isPikoRoute
                        ? "text-primary-text hover:bg-muted/80"
                        : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active ? (
                    reduceMotion ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg border border-border/70 bg-card shadow-xs"
                      />
                    ) : (
                      <motion.span
                        layoutId="public-header-active-nav"
                        layout="position"
                        transition={NAV_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg border border-border/70 bg-card shadow-xs"
                      />
                    )
                  ) : null}
                  {isPikoRoute ? (
                    <span
                      aria-hidden="true"
                      className="relative z-10 size-1.5 shrink-0 rounded-full bg-domain-bio"
                    />
                  ) : null}
                  <span className="relative z-10 whitespace-nowrap">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>

        {/* Right: Student Tutorial + Guest CTAs or Authenticated Role + Studio + Account Menu */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => openStudentTutorial(0)}
            aria-label="Hướng dẫn tương tác trên trang"
            title="Hướng dẫn tương tác"
            className="hidden size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/25 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
          >
            <CircleHelp className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tour="header-search-mobile"
            aria-expanded={mobileSearchOpen}
            onClick={() => {
              setMobileMenuOpen(false)
              setMobileSearchOpen((prev) => !prev)
            }}
            aria-label="Mở tìm kiếm nhanh"
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-full border border-border transition-colors md:hidden",
              mobileSearchOpen
                ? "border-foreground/30 bg-card text-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            <Search className="size-4" strokeWidth={1.75} aria-hidden="true" />
          </button>

          {isGuest ? (
            <div data-tour="header-account" className="hidden items-center gap-2 sm:flex">
              <Button asChild variant="ghost" size="sm" className="rounded-lg text-sm">
                <Link href="/auth/login">Đăng nhập</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="rounded-lg text-sm">
                <Link href="/classes/join">Tham gia lớp</Link>
              </Button>
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              {staffStudioTarget ? (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="rounded-lg border-border bg-card text-xs font-semibold"
                >
                  <Link href={staffStudioTarget.href}>
                    <LayoutDashboard
                      className="size-3.5 text-primary-text"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>{staffStudioTarget.label}</span>
                  </Link>
                </Button>
              ) : null}

              <Popover open={userMenuOpen} onOpenChange={setUserMenuOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    data-tour="header-account"
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <UserAvatar initials={principal?.avatarInitials ?? "VL"} size="sm" />
                    <span className="max-w-28 truncate font-semibold">
                      {principal?.displayName}
                    </span>
                    <ChevronDown
                      className="size-3.5 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                </PopoverTrigger>

                <PopoverContent align="end" className="w-64 p-2">
                  <div className="flex flex-col gap-1 border-b border-border px-2.5 pb-2.5 pt-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {principal?.displayName}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{principal?.email}</p>
                    <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">
                      {principal?.roles.map((role) => ROLE_LABELS_VI[role]).join(" · ")}
                    </p>
                  </div>

                  <div className="mt-1.5 flex flex-col gap-0.5">
                    <Link
                      href="/welcome"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <Compass
                        className="size-4 text-primary-text"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Lộ trình Piko cá nhân hóa</span>
                    </Link>

                    <Link
                      href="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <User className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                      <span>Hồ sơ &amp; Quyền riêng tư</span>
                    </Link>

                    <Link
                      href="/sessions"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <FolderClock
                        className="size-4 text-muted-foreground"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Phiên thí nghiệm đã lưu</span>
                    </Link>

                    <Link
                      href="/reports/mine"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-foreground transition-colors hover:bg-muted"
                    >
                      <Flag className="size-4 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                      <span>Báo cáo sự cố của tôi</span>
                    </Link>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex w-full items-center gap-2 rounded-b-lg border-t border-border px-2.5 pb-1.5 pt-2.5 text-left text-sm font-medium text-destructive transition-colors hover:bg-muted"
                    >
                      <LogOut className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Đóng điều hướng" : "Mở điều hướng"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-card text-foreground lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Menu className="size-4" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Inline Search Dropdown anchored directly below the Header (zero modal popup) */}
      <AnimatePresence>
        {mobileSearchOpen ? (
          <motion.div
            key="mobile-search-dropdown"
            initial={reduceMotion ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-40 mx-auto max-w-7xl px-4 pb-3 pt-2 md:hidden"
          >
            <HeaderSearchDropdown
              variant="mobile-panel"
              autoFocus
              onCloseMobile={() => setMobileSearchOpen(false)}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Responsive Mobile Navigation Panel with Backdrop Scrim & Smooth Motion */}
      <AnimatePresence>
        {mobileMenuOpen ? (
          <>
            <motion.div
              key="mobile-nav-backdrop"
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.16 }}
              aria-hidden="true"
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-x-0 bottom-0 top-16 z-20 bg-foreground/20 backdrop-blur-[1px] lg:hidden"
            />
            <motion.div
              key="mobile-nav-panel"
              role="dialog"
              aria-label="Điều hướng di động"
              initial={reduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: reduceMotion ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-30 mx-auto max-w-7xl px-4 pb-4 pt-2 lg:hidden"
            >
              <div className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4 shadow-md">
            <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
              {navLinks.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-muted font-semibold text-foreground"
                        : "text-foreground hover:bg-muted",
                    )}
                  >
                    {item.label}
                  </Link>
                )
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false)
                  openStudentTutorial(0)
                }}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-primary-text hover:bg-muted sm:hidden"
              >
                <CircleHelp className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Hướng dẫn tương tác</span>
              </button>
              {staffStudioTarget ? (
                <Link
                  href={staffStudioTarget.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-primary-text hover:bg-muted"
                >
                  {staffStudioTarget.label}
                </Link>
              ) : null}
            </nav>

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              {isGuest ? (
                <div className="flex items-center gap-2">
                  <Button asChild variant="outline" size="sm" className="flex-1 rounded-lg">
                    <Link href="/auth/login" onClick={() => setMobileMenuOpen(false)}>
                      Đăng nhập
                    </Link>
                  </Button>
                  <Button asChild variant="tactile" size="sm" className="flex-1">
                    <Link href="/classes/join" onClick={() => setMobileMenuOpen(false)}>
                      Tham gia lớp
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                  >
                    Hồ sơ ({principal?.displayName})
                  </Link>
                  <Link
                    href="/sessions"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                  >
                    Phiên thí nghiệm đã lưu
                  </Link>
                  <Link
                    href="/reports/mine"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-foreground hover:bg-muted"
                  >
                    Báo cáo sự cố của tôi
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg px-3 py-2 text-left text-sm font-medium text-destructive hover:bg-muted"
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
      <StudentAppTutorialModal />
    </header>
  )
}
