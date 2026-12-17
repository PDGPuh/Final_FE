"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Box,
  ChevronDown,
  Cpu,
  Eye,
  EyeOff,
  Flame,
  Loader2,
  LogIn,
  UserPlus,
} from "lucide-react"
import { toast } from "sonner"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"
import { PikoMascot } from "@/components/mascot/piko-mascot"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  GeometricSparkBurst,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Input } from "@/components/ui/input"
import { UserAvatar } from "@/components/ui/user-avatar"
import { VirtualLabLogo } from "@/components/ui/virtual-lab-logo"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient, getApiMode } from "@/lib/api/client"
import type { Discipline } from "@/lib/api/contracts"
import { ROLE_LABELS_VI, type SystemRole } from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"
import {
  useDevRoleStore,
  type DemoPersonaId,
} from "@/stores/use-dev-role-store"
import {
  ACCENT_THEME_PRESETS,
  AVATAR_COLOR_SWATCHES,
  usePreferencesStore,
  type AvatarEmblemId,
} from "@/stores/use-preferences-store"
import { AuthMotionBackdrop, type AuthSlideMode } from "./auth-motion-backdrop"

export const DEMO_LOGIN_PRESETS: ReadonlyArray<{
  personaId: DemoPersonaId
  email: string
  label: string
  roles: readonly SystemRole[]
  redirectHref: string
}> = [
  {
    personaId: "user-learner-anh",
    email: "minhanh.nguyen@student.edu.vn",
    label: "Nguyễn Minh Anh",
    roles: ["R02"],
    redirectHref: "/labs",
  },
  {
    personaId: "user-instructor-bao",
    email: "quocbao.tran@faculty.edu.vn",
    label: "TS. Trần Quốc Bảo",
    roles: ["R03"],
    redirectHref: "/instructor/classes",
  },
  {
    personaId: "user-editor-ha",
    email: "thuha.le@content.edu.vn",
    label: "Lê Thu Hà",
    roles: ["R04"],
    redirectHref: "/studio/lessons",
  },
  {
    personaId: "user-dual-lan",
    email: "hoanglan.du@faculty.edu.vn",
    label: "TS. Hoàng Lan",
    roles: ["R03", "R04"],
    redirectHref: "/studio/reviews",
  },
  {
    personaId: "user-admin-huy",
    email: "duchuy.pham@admin.edu.vn",
    label: "Phạm Đức Huy",
    roles: ["R05"],
    redirectHref: "/admin/users",
  },
  {
    personaId: "user-ai-nam",
    email: "hoangnam.vu@ai.edu.vn",
    label: "Vũ Hoàng Nam",
    roles: ["R06"],
    redirectHref: "/ai-ops/models",
  },
]

const OVERLAY_SPRING = {
  type: "spring" as const,
  stiffness: 215,
  damping: 27,
  mass: 0.95,
}

const FEATURE_CHIPS = [
  { icon: Box, label: "3D WebGL" },
  { icon: Cpu, label: "PhoBERT AI" },
  { icon: Flame, label: "Chuỗi XP" },
] as const

const SETUP_EMBLEMS: ReadonlyArray<{ id: AvatarEmblemId; label: string }> = [
  { id: "initials", label: "Chữ cái" },
  { id: "microscope", label: "Sinh học" },
  { id: "atom", label: "Vật lý" },
  { id: "flask", label: "Hóa học" },
  { id: "compass", label: "La bàn" },
  { id: "dna", label: "DNA" },
]

const SETUP_DISCIPLINES: ReadonlyArray<{ id: Discipline; label: string }> = [
  { id: "BIOLOGY", label: "Sinh học 3D" },
  { id: "PHYSICS", label: "Vật lý" },
  { id: "CHEMISTRY", label: "Hóa học" },
]

const REGISTERED_ACCOUNTS_STORAGE_KEY = "vl_registered_accounts_v1"

interface LocalRegisteredAccount {
  email: string
  password: string
  displayName: string
  aiDataConsent: boolean
}

function readRegisteredAccounts(): LocalRegisteredAccount[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.sessionStorage.getItem(REGISTERED_ACCOUNTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as LocalRegisteredAccount[]) : []
  } catch {
    return []
  }
}

function writeRegisteredAccounts(accounts: LocalRegisteredAccount[]): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(REGISTERED_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts))
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "VL"
  if (parts.length === 1) return (parts[0] ?? "VL").slice(0, 2).toUpperCase()
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase()
}

interface AuthSlidingCardProps {
  initialMode: AuthSlideMode
}

/**
 * Brilliant.org-caliber Sliding Split-Card Authentication Stage (UC01 + UC02).
 * Desktop renders both forms side-by-side inside one unified architectural card while a live
 * 60 FPS cinemagraph showcase panel glides horizontally with spring physics & particle swirl.
 */
export function AuthSlidingCard({ initialMode }: AuthSlidingCardProps) {
  const router = useRouter()
  const { switchDemoPersona } = useAuth()
  const reduceMotion = useMotionReduced()
  const isMockMode = getApiMode() === "mock"
  const personalization = usePreferencesStore((s) => s.personalization)
  const updatePersonalization = usePreferencesStore((s) => s.updatePersonalization)

  const [mode, setMode] = React.useState<AuthSlideMode>(initialMode)
  const [showPersonalizeStep, setShowPersonalizeStep] = React.useState(false)
  const [slideDirection, setSlideDirection] = React.useState<1 | -1>(
    initialMode === "login" ? 1 : -1,
  )
  const [transitionPulse, setTransitionPulse] = React.useState(0)
  const [isPasswordFocused, setIsPasswordFocused] = React.useState(false)
  const [pointerOffset, setPointerOffset] = React.useState({ x: 0, y: 0 })

  // Login state
  const [loginEmail, setLoginEmail] = React.useState("minhanh.nguyen@student.edu.vn")
  const [loginPassword, setLoginPassword] = React.useState("VirtualLab@2026")
  const [showLoginPassword, setShowLoginPassword] = React.useState(false)
  const [loginError, setLoginError] = React.useState<string | null>(null)
  const [loginSubmitting, setLoginSubmitting] = React.useState(false)
  const [demoDrawerOpen, setDemoDrawerOpen] = React.useState(false)

  // Register state
  const [regName, setRegName] = React.useState("")
  const [regEmail, setRegEmail] = React.useState("")
  const [regPassword, setRegPassword] = React.useState("")
  const [regConfirm, setRegConfirm] = React.useState("")
  const [showRegPassword, setShowRegPassword] = React.useState(false)
  const [termsAccepted, setTermsAccepted] = React.useState(false)
  const [aiDataConsent, setAiDataConsent] = React.useState(false)
  const [regError, setRegError] = React.useState<string | null>(null)
  const [regSubmitting, setRegSubmitting] = React.useState(false)

  const isLogin = mode === "login"

  const switchMode = React.useCallback(
    (nextMode: AuthSlideMode) => {
      if (nextMode === mode) return
      // Going login -> register moves overlay right->left (-1); register -> login moves left->right (+1)
      setSlideDirection(nextMode === "register" ? -1 : 1)
      setMode(nextMode)
      setTransitionPulse((prev) => prev + 1)
      setLoginError(null)
      setRegError(null)
      setIsPasswordFocused(false)
      if (typeof window !== "undefined") {
        const targetPath = nextMode === "login" ? "/auth/login" : "/auth/register"
        if (window.location.pathname !== targetPath) {
          window.history.replaceState(null, "", targetPath)
        }
      }
    },
    [mode],
  )

  const handleOverlayPointerMove = React.useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (reduceMotion) return
      const rect = event.currentTarget.getBoundingClientRect()
      const nx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2
      const ny = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2
      setPointerOffset({ x: nx, y: ny })
    },
    [reduceMotion],
  )

  const handleOverlayPointerLeave = React.useCallback(() => {
    setPointerOffset({ x: 0, y: 0 })
  }, [])

  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const normalizedEmail = loginEmail.trim().toLowerCase()
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      setLoginError("Vui lòng nhập địa chỉ email hợp lệ.")
      return
    }
    if (loginPassword.length < 6) {
      setLoginError("Mật khẩu phải có tối thiểu 6 ký tự.")
      return
    }

    setLoginError(null)
    setLoginSubmitting(true)
    try {
      const matchedDemo = DEMO_LOGIN_PRESETS.find(
        (preset) => preset.email.toLowerCase() === normalizedEmail,
      )
      const registeredAccounts = readRegisteredAccounts()
      const matchedRegistered = registeredAccounts.find(
        (acc) => acc.email.toLowerCase() === normalizedEmail,
      )

      if (matchedDemo) {
        if (loginPassword !== "VirtualLab@2026") {
          setLoginError("Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.")
          return
        }
        switchDemoPersona(matchedDemo.personaId)
        const verifiedPrincipal = await getApiClient().identity.getCurrentPrincipal()
        if (verifiedPrincipal.accountStatus === "LOCKED") {
          switchDemoPersona("user-guest")
          setLoginError(
            "Tài khoản này đang bị tạm khóa bởi quản trị viên. Vui lòng liên hệ hỗ trợ.",
          )
          return
        }
        toast.success(`Chào mừng trở lại, ${verifiedPrincipal.displayName}!`)
        router.push(matchedDemo.redirectHref)
        return
      }

      if (matchedRegistered) {
        if (loginPassword !== matchedRegistered.password) {
          setLoginError("Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.")
          return
        }
        switchDemoPersona("user-learner-anh")
        useDevRoleStore.getState().setRegisteredLearnerOverride({
          displayName: matchedRegistered.displayName,
          email: matchedRegistered.email,
          aiDataConsent: matchedRegistered.aiDataConsent,
        })
        toast.success(`Chào mừng trở lại, ${matchedRegistered.displayName}!`)
        router.push("/labs")
        return
      }

      setLoginError("Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.")
    } catch (err) {
      setLoginError(
        err instanceof Error ? err.message : "Không thể xác thực tài khoản lúc này. Vui lòng thử lại.",
      )
    } finally {
      setLoginSubmitting(false)
    }
  }

  const handleRegisterSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const trimmedName = regName.trim()
    const normalizedEmail = regEmail.trim().toLowerCase()

    if (trimmedName.length < 2) {
      setRegError("Vui lòng nhập họ tên hiển thị tối thiểu 2 ký tự.")
      return
    }
    if (!normalizedEmail.includes("@")) {
      setRegError("Địa chỉ email không hợp lệ.")
      return
    }
    if (regPassword.length < 8) {
      setRegError("Mật khẩu cần tối thiểu 8 ký tự.")
      return
    }
    if (regPassword !== regConfirm) {
      setRegError("Mật khẩu xác nhận không khớp.")
      return
    }
    if (!termsAccepted) {
      setRegError("Bạn cần đồng ý Điều khoản sử dụng trước khi tạo tài khoản.")
      return
    }

    const existingAccounts = readRegisteredAccounts()
    const isDuplicateEmail =
      DEMO_LOGIN_PRESETS.some((p) => p.email.toLowerCase() === normalizedEmail) ||
      existingAccounts.some((acc) => acc.email.toLowerCase() === normalizedEmail)

    if (isDuplicateEmail) {
      setRegError(
        "Email này đã được đăng ký trong hệ thống. Vui lòng đăng nhập hoặc sử dụng email khác.",
      )
      return
    }

    setRegError(null)
    setRegSubmitting(true)
    try {
      const nextAccount: LocalRegisteredAccount = {
        email: normalizedEmail,
        password: regPassword,
        displayName: trimmedName,
        aiDataConsent,
      }
      writeRegisteredAccounts([...existingAccounts, nextAccount])

      switchDemoPersona("user-learner-anh")
      useDevRoleStore.getState().setRegisteredLearnerOverride({
        displayName: trimmedName,
        email: normalizedEmail,
        aiDataConsent,
      })

      toast.success("Tạo tài khoản Học viên thành công! Bạn chưa tham gia lớp nào — có thể nhập mã mời sau.")
      setShowPersonalizeStep(true)
    } catch (err) {
      setRegError(
        err instanceof Error
          ? err.message
          : "Không thể khởi tạo tài khoản lúc này. Vui lòng thử lại.",
      )
    } finally {
      setRegSubmitting(false)
    }
  }

  const loginFormNode = (
    <form onSubmit={handleLoginSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Chào mừng <span className="italic text-domain-bio">trở lại</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Tiếp tục thực hành 3D và giữ trọn chuỗi ngày học.
        </p>
      </div>

      <div className="flex flex-col gap-3.5 pt-1">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="slide-login-email" className="text-xs font-medium text-foreground">
            Email
          </label>
          <Input
            id="slide-login-email"
            type="email"
            autoComplete="email"
            value={loginEmail}
            onChange={(e) => setLoginEmail(e.target.value)}
            placeholder="ten@student.edu.vn"
            className="h-10 bg-background/60 transition-colors focus-visible:bg-card"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="slide-login-password" className="text-xs font-medium text-foreground">
              Mật khẩu
            </label>
            <Link
              href="/auth/forgot-password"
              tabIndex={isLogin ? 0 : -1}
              className="text-xs font-medium text-primary-text hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="slide-login-password"
              type={showLoginPassword ? "text" : "password"}
              autoComplete="current-password"
              value={loginPassword}
              onFocus={() => setIsPasswordFocused(true)}
              onBlur={() => setIsPasswordFocused(false)}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="h-10 bg-background/60 pr-10 transition-colors focus-visible:bg-card"
              required
            />
            <button
              type="button"
              tabIndex={isLogin ? 0 : -1}
              onClick={() => setShowLoginPassword((v) => !v)}
              aria-label={showLoginPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              {showLoginPassword ? (
                <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye className="size-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {loginError ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{loginError}</span>
        </p>
      ) : null}

      <button
        type="submit"
        disabled={loginSubmitting}
        className="cta-tactile mt-1 inline-flex h-11 w-full items-center justify-center gap-2 px-6 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {loginSubmitting ? (
          <Loader2
            className="size-4 animate-spin motion-reduce:animate-none"
            strokeWidth={2}
            aria-hidden="true"
          />
        ) : (
          <LogIn className="size-4" strokeWidth={2} aria-hidden="true" />
        )}
        <span>{loginSubmitting ? "Đang xác thực..." : "Đăng nhập"}</span>
      </button>

      {/* Clean Collapsible Quick Demo Switcher */}
      {isMockMode ? (
        <div className="border-t border-border pt-3.5">
          <button
            type="button"
            onClick={() => setDemoDrawerOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>Đăng nhập nhanh tài khoản mẫu (6 vai trò)</span>
            <ChevronDown
              className={cn(
                "size-3.5 transition-transform duration-200",
                demoDrawerOpen && "rotate-180",
              )}
              strokeWidth={2}
              aria-hidden="true"
            />
          </button>

          <AnimatePresence initial={false}>
            {demoDrawerOpen ? (
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                transition={
                  reduceMotion ? { duration: 0 } : { duration: 0.24, ease: BRILLIANT_EASE }
                }
                className="overflow-hidden"
              >
                <div className="grid grid-cols-2 gap-1.5 pt-2.5">
                  {DEMO_LOGIN_PRESETS.map((preset) => (
                    <motion.button
                      key={preset.personaId}
                      type="button"
                      whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                      onClick={() => {
                        switchDemoPersona(preset.personaId)
                        toast.success(`Đã đăng nhập: ${preset.label}`)
                        router.push(preset.redirectHref)
                      }}
                      className="flex flex-col items-start gap-0.5 rounded-lg border border-border bg-background/70 px-2.5 py-2 text-left transition-colors hover:border-foreground/25 hover:bg-background"
                    >
                      <span className="w-full truncate text-xs font-semibold text-foreground">
                        {preset.label}
                      </span>
                      <span className="w-full truncate text-[11px] text-muted-foreground">
                        {preset.roles.map((r) => ROLE_LABELS_VI[r]).join(" · ")}
                      </span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      ) : null}

      <p className="pt-1 text-center text-xs text-muted-foreground">
        Chưa có tài khoản?{" "}
        <button
          type="button"
          onClick={() => switchMode("register")}
          className="font-semibold text-primary-text hover:underline"
        >
          Đăng ký ngay →
        </button>
      </p>
    </form>
  )

  const registerFormNode = (
    <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3.5" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Tạo tài khoản <span className="italic text-domain-bio">Học viên</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Mở khóa trọn bộ 6 bài thí nghiệm 3D và sổ XP cá nhân.
        </p>
      </div>

      <div className="flex flex-col gap-3 pt-0.5">
        <div className="flex flex-col gap-1">
          <label htmlFor="slide-reg-name" className="text-xs font-medium text-foreground">
            Họ và tên <span className="text-destructive">*</span>
          </label>
          <Input
            id="slide-reg-name"
            type="text"
            autoComplete="name"
            value={regName}
            onChange={(e) => setRegName(e.target.value)}
            placeholder="Nguyễn Minh Anh"
            className="h-9.5 bg-background/60 transition-colors focus-visible:bg-card"
            required
          />
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="slide-reg-email" className="text-xs font-medium text-foreground">
            Email <span className="text-destructive">*</span>
          </label>
          <Input
            id="slide-reg-email"
            type="email"
            autoComplete="email"
            value={regEmail}
            onChange={(e) => setRegEmail(e.target.value)}
            placeholder="minhanh@student.edu.vn"
            className="h-9.5 bg-background/60 transition-colors focus-visible:bg-card"
            required
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="slide-reg-password" className="text-xs font-medium text-foreground">
              Mật khẩu <span className="text-destructive">*</span>
            </label>
            <div className="relative">
              <Input
                id="slide-reg-password"
                type={showRegPassword ? "text" : "password"}
                autoComplete="new-password"
                value={regPassword}
                onFocus={() => setIsPasswordFocused(true)}
                onBlur={() => setIsPasswordFocused(false)}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="≥ 8 ký tự"
                className="h-9.5 bg-background/60 pr-9 transition-colors focus-visible:bg-card"
                required
              />
              <button
                type="button"
                tabIndex={!isLogin ? 0 : -1}
                onClick={() => setShowRegPassword((v) => !v)}
                aria-label={showRegPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                {showRegPassword ? (
                  <EyeOff className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="slide-reg-confirm" className="text-xs font-medium text-foreground">
              Xác nhận <span className="text-destructive">*</span>
            </label>
            <Input
              id="slide-reg-confirm"
              type={showRegPassword ? "text" : "password"}
              autoComplete="new-password"
              value={regConfirm}
              onFocus={() => setIsPasswordFocused(true)}
              onBlur={() => setIsPasswordFocused(false)}
              onChange={(e) => setRegConfirm(e.target.value)}
              placeholder="Nhập lại"
              className="h-9.5 bg-background/60 transition-colors focus-visible:bg-card"
              required
            />
          </div>
        </div>
      </div>

      {/* Required Terms + Strictly Independent Optional AI Consent (UC01) */}
      <div className="flex flex-col gap-2 pt-0.5 text-xs">
        <label className="flex cursor-pointer items-start gap-2 text-foreground">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-0.5 size-3.5 rounded border-input accent-primary-lip"
          />
          <span className="leading-snug">
            Đồng ý <strong>Điều khoản sử dụng</strong> &amp; trung thực học thuật{" "}
            <span className="text-destructive">*</span>
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2 rounded-lg bg-[#F5F3EC] px-3 py-2 text-muted-foreground">
          <input
            type="checkbox"
            checked={aiDataConsent}
            onChange={(e) => setAiDataConsent(e.target.checked)}
            className="mt-0.5 size-3.5 rounded border-input accent-primary-lip"
          />
          <span className="leading-snug">
            <strong className="font-medium text-foreground">Tùy chọn:</strong> Góp dữ liệu ẩn danh
            cải thiện gợi ý AI PhoBERT (có thể tắt bất cứ lúc nào).
          </span>
        </label>
      </div>

      {regError ? (
        <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{regError}</span>
        </p>
      ) : null}

      <button
        type="submit"
        disabled={regSubmitting}
        className="cta-tactile mt-0.5 inline-flex h-11 w-full items-center justify-center gap-2 px-6 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {regSubmitting ? (
          <Loader2
            className="size-4 animate-spin motion-reduce:animate-none"
            strokeWidth={2}
            aria-hidden="true"
          />
        ) : (
          <UserPlus className="size-4" strokeWidth={2} aria-hidden="true" />
        )}
        <span>{regSubmitting ? "Đang khởi tạo..." : "Tạo tài khoản Học viên"}</span>
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Đã có tài khoản?{" "}
        <button
          type="button"
          onClick={() => switchMode("login")}
          className="font-semibold text-primary-text hover:underline"
        >
          ← Quay lại đăng nhập
        </button>
      </p>
    </form>
  )

  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 pb-16 pt-6 text-foreground sm:px-6 sm:py-6">
      {/* Minimal Open-Air Header */}
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <VirtualLabLogo size="sm" />
        </Link>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Trang chủ</span>
        </Link>
      </header>

      {/* Main Centered Sliding Split-Card Stage (or Post-Signup Personalization Step) */}
      <main className="mx-auto my-6 flex w-full max-w-[960px] flex-1 items-center justify-center">
        <AnimatePresence mode="wait">
          {showPersonalizeStep ? (
            <motion.div
              key="new-account-personalize"
              initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.42, ease: BRILLIANT_EASE }}
              className="grid w-full overflow-hidden rounded-xl border border-border bg-card shadow-[0_28px_72px_-32px_rgba(20,24,31,0.22)] md:grid-cols-12"
            >
              {/* Left Cinemagraph Live Preview Stage */}
              <div className="relative flex flex-col items-center justify-center gap-5 overflow-hidden px-8 py-10 text-center md:col-span-5">
                <AuthMotionBackdrop
                  mode="register"
                  slideDirection={-1}
                  transitionPulse={transitionPulse + 1}
                  reduceMotion={reduceMotion}
                  pointerOffset={pointerOffset}
                />

                <motion.div
                  key={`${personalization.avatarColor}-${personalization.avatarEmblem}`}
                  initial={reduceMotion ? false : { scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={reduceMotion ? { duration: 0 } : BOUNCY_SPRING}
                  className="relative z-10 flex items-center justify-center"
                >
                  <GeometricSparkBurst triggerKey="signup-personalize" scale={1.25} />
                  <UserAvatar
                    initials={computeInitials(regName || "Học viên")}
                    size="xl"
                    className="size-20 ring-2 ring-white/40"
                  />
                </motion.div>

                <div className="relative z-10 flex flex-col items-center gap-1.5">
                  <p className="font-display text-2xl font-bold text-[#FAF9F5]">
                    {regName.trim() || "Nhà nghiên cứu mới"}
                  </p>
                  <span className="text-xs font-medium text-[#CBD5E1]">
                    Học viên ·{" "}
                    {SETUP_DISCIPLINES.find((d) => d.id === personalization.favoriteDiscipline)?.label}
                  </span>
                </div>

                <div className="relative z-10 pt-2">
                  <PikoMascot
                    size="sm"
                    mood="celebrate"
                    reactKey={`${personalization.avatarColor}-${personalization.accentTheme}`}
                    interactive
                  />
                </div>
              </div>

              {/* Right Interactive Mineral Color, Emblem & Theme Selector */}
              <div className="flex flex-col justify-between gap-6 p-7 sm:p-9 md:col-span-7">
                <div className="flex flex-col gap-5">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-primary-text">
                      Bước cuối · Cá nhân hóa
                    </span>
                    <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      Chọn sắc màu <span className="italic text-domain-bio">phòng Lab</span> của bạn
                    </h1>
                  </div>

                  {/* Avatar Mineral Color */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-foreground">Màu đại diện</span>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {AVATAR_COLOR_SWATCHES.map((swatch) => {
                        const selected = personalization.avatarColor === swatch.id
                        return (
                          <motion.button
                            key={swatch.id}
                            type="button"
                            aria-label={swatch.labelVi}
                            whileHover={reduceMotion ? undefined : { scale: 1.08 }}
                            whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                            onClick={() => updatePersonalization({ avatarColor: swatch.id })}
                            className={cn(
                              "inline-flex size-10 items-center justify-center rounded-full transition-shadow",
                              selected && "ring-2 ring-foreground ring-offset-2",
                            )}
                            style={{ backgroundColor: swatch.bgHex }}
                          >
                            {selected ? <AnimatedCheckmark className="size-4 text-white" /> : null}
                          </motion.button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Avatar Emblem */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-foreground">Biểu tượng</span>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {SETUP_EMBLEMS.map((opt) => {
                        const selected = personalization.avatarEmblem === opt.id
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updatePersonalization({ avatarEmblem: opt.id })}
                            className={cn(
                              "flex flex-col items-center gap-1 rounded-lg border p-2 text-[11px] font-medium transition-colors",
                              selected
                                ? "border-foreground bg-[#F5F3EC] text-foreground"
                                : "border-border bg-card text-muted-foreground hover:text-foreground",
                            )}
                          >
                            <UserAvatar
                              initials={computeInitials(regName || "HV")}
                              color={personalization.avatarColor}
                              emblem={opt.id}
                              size="sm"
                            />
                            <span>{opt.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Accent Theme + Favorite Discipline */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-semibold text-foreground">Màu nhấn giao diện</span>
                      <div className="grid grid-cols-2 gap-1.5">
                        {ACCENT_THEME_PRESETS.map((theme) => {
                          const selected = personalization.accentTheme === theme.id
                          return (
                            <button
                              key={theme.id}
                              type="button"
                              onClick={() => updatePersonalization({ accentTheme: theme.id })}
                              className={cn(
                                "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors",
                                selected
                                  ? "border-foreground bg-[#F5F3EC] text-foreground"
                                  : "border-border bg-card text-muted-foreground hover:text-foreground",
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className="size-3.5 shrink-0 rounded-full"
                                style={{ backgroundColor: theme.swatchHex }}
                              />
                              <span className="truncate">
                                {theme.labelVi.split(" ").slice(-2).join(" ")}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-xs font-semibold text-foreground">Môn học ưu tiên</span>
                      <div className="flex flex-wrap gap-1.5">
                        {SETUP_DISCIPLINES.map((disc) => {
                          const selected = personalization.favoriteDiscipline === disc.id
                          return (
                            <button
                              key={disc.id}
                              type="button"
                              onClick={() => updatePersonalization({ favoriteDiscipline: disc.id })}
                              className={cn(
                                "rounded-lg px-3 py-2 text-xs font-semibold transition-colors",
                                selected
                                  ? "bg-[#14181F] text-[#FAF9F5]"
                                  : "bg-[#EFECE4] text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {disc.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      updatePersonalization({ completedSetup: true })
                      router.push("/labs")
                    }}
                    className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Bỏ qua bước này
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      updatePersonalization({ completedSetup: true })
                      toast.success("Đã lưu phong cách cá nhân!")
                      router.push("/labs")
                    }}
                    className="cta-tactile inline-flex h-11 items-center justify-center gap-2 px-6 text-sm font-semibold"
                  >
                    <span>Hoàn tất &amp; Vào phòng Lab</span>
                    <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="auth-sliding-stage"
              initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97 }}
              transition={reduceMotion ? { duration: 0 } : { duration: 0.45, ease: BRILLIANT_EASE }}
              className="relative w-full overflow-hidden rounded-xl border border-border bg-card shadow-[0_28px_72px_-32px_rgba(20,24,31,0.22)]"
            >
          {/* ================================================================
              MOBILE (< md): Living Cinemagraph Header + Segmented Pill Tabs
             ================================================================ */}
          <div className="md:hidden">
            <div className="relative flex h-44 flex-col items-center justify-center gap-2 overflow-hidden px-5 text-center">
              <AuthMotionBackdrop
                mode={mode}
                slideDirection={slideDirection}
                transitionPulse={transitionPulse}
                reduceMotion={reduceMotion}
                pointerOffset={pointerOffset}
              />
              <div className="relative z-10 flex flex-col items-center gap-2">
                <PikoMascot
                  size="sm"
                  mood={isPasswordFocused ? "thinking" : isLogin ? "wave" : "celebrate"}
                  reactKey={`${mode}-${transitionPulse}`}
                  interactive
                />
                <p className="font-display text-xl font-bold text-[#FAF9F5]">
                  {isLogin ? "Phòng thí nghiệm ảo 3D" : "Bắt đầu hành trình khoa học"}
                </p>
              </div>
            </div>

            {/* Mobile Sliding Pill Switcher */}
            <div className="flex items-center justify-center gap-2 border-b border-border bg-[#F5F3EC] p-3">
              {(
                [
                  { id: "login" as const, label: "Đăng nhập" },
                  { id: "register" as const, label: "Đăng ký" },
                ] as const
              ).map((tab) => {
                const active = tab.id === mode
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchMode(tab.id)}
                    className={cn(
                      "relative flex-1 rounded-lg py-2 text-xs font-semibold transition-colors",
                      active ? "text-[#FAF9F5]" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="mobile-auth-mode-pill"
                        layout="position"
                        transition={BRILLIANT_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg bg-[#14181F]"
                      />
                    ) : null}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="p-6">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={mode}
                  initial={reduceMotion ? false : { opacity: 0, x: slideDirection * -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, x: slideDirection * 24 }}
                  transition={
                    reduceMotion ? { duration: 0 } : { duration: 0.24, ease: BRILLIANT_EASE }
                  }
                >
                  {isLogin ? loginFormNode : registerFormNode}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* ================================================================
              DESKTOP (md+): Iconic Dual-Panel Sliding Showcase Card
             ================================================================ */}
          <div className="relative hidden min-h-[620px] md:grid md:grid-cols-2">
            {/* LEFT PANEL — LOGIN FORM */}
            <motion.div
              animate={
                reduceMotion
                  ? { opacity: isLogin ? 1 : 0 }
                  : {
                      opacity: isLogin ? 1 : 0,
                      x: isLogin ? 0 : -34,
                      scale: isLogin ? 1 : 0.97,
                    }
              }
              transition={
                reduceMotion ? { duration: 0 } : { duration: 0.36, ease: BRILLIANT_EASE }
              }
              aria-hidden={!isLogin}
              className={cn(
                "flex flex-col justify-center px-6 py-9 lg:px-12 lg:py-10",
                !isLogin && "pointer-events-none select-none",
              )}
            >
              <fieldset disabled={!isLogin} className="min-w-0 border-0 p-0">
                {loginFormNode}
              </fieldset>
            </motion.div>

            {/* RIGHT PANEL — REGISTER FORM */}
            <motion.div
              animate={
                reduceMotion
                  ? { opacity: !isLogin ? 1 : 0 }
                  : {
                      opacity: !isLogin ? 1 : 0,
                      x: !isLogin ? 0 : 34,
                      scale: !isLogin ? 1 : 0.97,
                    }
              }
              transition={
                reduceMotion ? { duration: 0 } : { duration: 0.36, ease: BRILLIANT_EASE }
              }
              aria-hidden={isLogin}
              className={cn(
                "flex flex-col justify-center px-6 py-7 lg:px-11 lg:py-8",
                isLogin && "pointer-events-none select-none",
              )}
            >
              <fieldset disabled={isLogin} className="min-w-0 border-0 p-0">
                {registerFormNode}
              </fieldset>
            </motion.div>

            {/* GLIDING LIVING CINEMAGRAPH SHOWCASE OVERLAY PANEL */}
            <motion.div
              onMouseMove={handleOverlayPointerMove}
              onMouseLeave={handleOverlayPointerLeave}
              initial={false}
              animate={{ x: isLogin ? "100%" : "0%" }}
              transition={reduceMotion ? { duration: 0 } : OVERLAY_SPRING}
              className="absolute inset-y-0 left-0 z-20 flex w-1/2 flex-col justify-between overflow-hidden shadow-[0_0_52px_rgba(11,24,18,0.42)]"
            >
              {/* Full-Bleed Live 60 FPS Optical Cinemagraph Backdrop */}
              <AuthMotionBackdrop
                mode={mode}
                slideDirection={slideDirection}
                transitionPulse={transitionPulse}
                reduceMotion={reduceMotion}
                pointerOffset={pointerOffset}
              />

              {/* Top Subtle Status Indicator */}
              <div className="relative z-10 flex items-center justify-between px-8 pt-7">
                <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[#FAF9F5]/85">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2 rounded-full transition-colors duration-300",
                      isLogin ? "bg-[#34D399]" : "bg-[#38BDF8]",
                    )}
                  />
                  <span>VirtualLab Studio</span>
                </span>
                <span className="metric-value text-[11px] text-[#FAF9F5]/60">
                  {isLogin ? "01 / Đăng nhập" : "02 / Đăng ký"}
                </span>
              </div>

              {/* Center Interactive Piko + Choreographed Editorial Copy + Tactile Switch CTA */}
              <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-8 text-center lg:px-10">
                <motion.div
                  key={`piko-stage-${mode}`}
                  initial={reduceMotion ? false : { scale: 0.86, y: 10 }}
                  animate={{ scale: 1, y: 0 }}
                  transition={reduceMotion ? { duration: 0 } : BOUNCY_SPRING}
                  className="relative mb-6 flex items-center justify-center"
                >
                  {transitionPulse > 0 ? (
                    <GeometricSparkBurst triggerKey={transitionPulse} scale={1.15} />
                  ) : null}
                  <PikoMascot
                    size="md"
                    mood={isPasswordFocused ? "thinking" : isLogin ? "wave" : "celebrate"}
                    reactKey={`${mode}-${transitionPulse}-${isPasswordFocused}`}
                    interactive
                  />
                </motion.div>

                <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
                  <motion.div
                    key={mode}
                    custom={slideDirection}
                    initial={
                      reduceMotion
                        ? false
                        : { opacity: 0, x: slideDirection * -28, y: 6 }
                    }
                    animate={{ opacity: 1, x: 0, y: 0 }}
                    exit={
                      reduceMotion
                        ? undefined
                        : { opacity: 0, x: slideDirection * 28, y: -4 }
                    }
                    transition={
                      reduceMotion ? { duration: 0 } : { duration: 0.28, ease: BRILLIANT_EASE }
                    }
                    className="flex max-w-xs flex-col items-center gap-3"
                  >
                    <h2 className="font-display text-3xl font-bold leading-tight tracking-tight text-[#FAF9F5]">
                      {isLogin ? "Mới đến VirtualLab?" : "Đã có tài khoản?"}
                    </h2>
                    <p className="text-sm leading-relaxed text-[#CBD5E1]">
                      {isLogin
                        ? "Tạo tài khoản Học viên miễn phí để xoay mô hình 3D, chạy mô phỏng chuẩn và nhận gợi ý từ Piko."
                        : "Đăng nhập để tiếp tục các bài thực hành dang dở, nộp báo cáo lớp học và giữ chuỗi XP."}
                    </p>

                    <motion.button
                      type="button"
                      onClick={() => switchMode(isLogin ? "register" : "login")}
                      whileHover={reduceMotion ? undefined : { y: -2, scale: 1.02 }}
                      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                      transition={BRILLIANT_SPRING}
                      className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/12 px-7 text-sm font-semibold text-[#FAF9F5] backdrop-blur-md transition-colors hover:border-white/45 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    >
                      {!isLogin ? (
                        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden="true" />
                      ) : null}
                      <span>{isLogin ? "Đăng ký tài khoản" : "Đăng nhập ngay"}</span>
                      {isLogin ? (
                        <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                      ) : null}
                    </motion.button>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom Crisp Feature Whisper Strip */}
              <div className="relative z-10 flex items-center justify-center gap-5 border-t border-white/10 px-6 py-4 text-[11px] font-medium text-[#FAF9F5]/75">
                {FEATURE_CHIPS.map(({ icon: Icon, label }) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <Icon className="size-3.5 text-[#34D399]" strokeWidth={1.75} aria-hidden="true" />
                    <span>{label}</span>
                  </span>
                ))}
              </div>
            </motion.div>
          </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
        VirtualLab · Phòng thí nghiệm ảo 3D &amp; Trợ lý AI PhoBERT
      </footer>

      <DevRoleSwitcher />
    </div>
  )
}
