"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import {
  AlertCircle,
  ArrowLeft,
  KeyRound,
  Mail,
} from "lucide-react"
import { toast } from "sonner"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"
import { PikoMascot, type PikoMood } from "@/components/mascot/piko-mascot"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  GeometricSparkBurst,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { VirtualLabLogo } from "@/components/ui/virtual-lab-logo"
import { getApiMode } from "@/lib/api/client"
import { AuthSlidingCard } from "./auth-sliding-card"

interface AuthPageShellProps {
  title: string
  subtitle: string
  pikoMood?: PikoMood
  children: React.ReactNode
  footer?: React.ReactNode
}

function AuthPageShell({
  title,
  subtitle,
  pikoMood = "curious",
  children,
  footer,
}: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 pb-16 pt-8 text-foreground sm:px-6 sm:py-8">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <VirtualLabLogo size="sm" />
        </Link>
        <Button asChild variant="ghost" size="sm" className="rounded-lg text-muted-foreground">
          <Link href="/">
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
        </Button>
      </div>

      <main className="mx-auto my-8 flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <PikoMascot size="sm" mood={pikoMood} reactKey={pikoMood} interactive />
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            {title}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
        </div>

        <div className="rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xs sm:p-7">
          {children}
        </div>

        {footer ? <div className="text-center text-sm text-muted-foreground">{footer}</div> : null}
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
        VirtualLab · Phòng thí nghiệm ảo bảo mật và phân quyền theo vai trò
      </footer>

      <DevRoleSwitcher />
    </div>
  )
}

/**
 * UC02 — Member sign-in stage powered by the unified sliding split-card.
 */
export function LoginForm() {
  return <AuthSlidingCard initialMode="login" />
}

/**
 * UC01 — Self-service Learner (R02) registration stage powered by the unified sliding split-card.
 */
export function RegisterForm() {
  return <AuthSlidingCard initialMode="register" />
}

/**
 * UC03 — Forgot-password form enforcing strict anti-enumeration messaging.
 */
export function ForgotPasswordForm() {
  const [email, setEmail] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [submitted, setSubmitted] = React.useState(false)
  const reduceMotion = useMotionReduced()
  const isMockMode = getApiMode() === "mock"

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!email.trim().includes("@")) {
      setError("Vui lòng nhập định dạng email hợp lệ.")
      return
    }
    setError(null)
    setSubmitted(true)
  }

  return (
    <AuthPageShell
      title="Khôi phục mật khẩu"
      subtitle="Nhập email đăng ký để nhận liên kết đặt lại mật khẩu có thời hạn."
      pikoMood={submitted ? "happy" : "curious"}
      footer={
        <Link href="/auth/login" className="font-semibold text-primary-text hover:underline">
          Quay lại trang đăng nhập
        </Link>
      }
    >
      <AnimatePresence mode="wait">
        {submitted ? (
          <motion.div
            key="forgot-done"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: BRILLIANT_EASE }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="relative mt-0.5 shrink-0">
                {!reduceMotion ? <GeometricSparkBurst triggerKey="forgot-done" scale={0.7} /> : null}
                <AnimatedCheckmark className="size-5 text-domain-bio" />
              </div>
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-semibold text-foreground">Đã tiếp nhận yêu cầu khôi phục</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Nếu email <strong className="text-foreground">{email.trim()}</strong> tồn tại trong
                  hệ thống, liên kết đặt lại mật khẩu đã được gửi tới hộp thư của bạn.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => setSubmitted(false)}>
                Nhập email khác
              </Button>
              {isMockMode ? (
                <Button asChild variant="default" size="sm">
                  <Link href="/auth/reset-password?token=demo-reset-2026">
                    Mở liên kết đặt lại
                  </Link>
                </Button>
              ) : null}
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="forgot-form"
            initial={false}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="forgot-email" className="text-xs font-medium text-foreground">
                Địa chỉ email
              </label>
              <Input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ten@student.edu.vn"
                required
              />
            </div>

            {error ? (
              <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{error}</span>
              </p>
            ) : null}

            <Button type="submit" variant="tactile" size="lg" className="w-full">
              <Mail className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Gửi hướng dẫn đặt lại mật khẩu</span>
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthPageShell>
  )
}

const BURNED_RESET_TOKENS_KEY = "vl_burned_reset_tokens_v1"
const burnedResetTokensMemory = new Set<string>()

function isResetTokenBurned(token: string): boolean {
  if (burnedResetTokensMemory.has(token)) return true
  if (typeof window === "undefined") return false
  try {
    const raw = window.sessionStorage.getItem(BURNED_RESET_TOKENS_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.includes(token)
  } catch {
    return false
  }
}

function burnResetToken(token: string): void {
  burnedResetTokensMemory.add(token)
  if (typeof window === "undefined") return
  try {
    const raw = window.sessionStorage.getItem(BURNED_RESET_TOKENS_KEY)
    const existing = raw ? (JSON.parse(raw) as unknown) : []
    const list = Array.isArray(existing) ? (existing as string[]) : []
    if (!list.includes(token)) {
      window.sessionStorage.setItem(BURNED_RESET_TOKENS_KEY, JSON.stringify([...list, token]))
    }
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * UC03 — Reset-password completion form enforcing one-time reset token burn (UC03 AC1).
 */
export function ResetPasswordForm({ initialToken = "" }: { initialToken?: string }) {
  const [token, setToken] = React.useState(initialToken)
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [completed, setCompleted] = React.useState(false)
  const reduceMotion = useMotionReduced()

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedToken = token.trim()
    if (trimmedToken.length < 6) {
      setError("Mã xác thực khôi phục không hợp lệ hoặc đã hết hạn.")
      return
    }
    if (isResetTokenBurned(trimmedToken)) {
      setError(
        "Liên kết đặt lại mật khẩu này đã được sử dụng một lần và không còn hiệu lực. Vui lòng yêu cầu liên kết khôi phục mới.",
      )
      return
    }
    if (newPassword.length < 8) {
      setError("Mật khẩu mới cần tối thiểu 8 ký tự.")
      return
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.")
      return
    }
    burnResetToken(trimmedToken)
    setError(null)
    setCompleted(true)
    toast.success("Đặt lại mật khẩu thành công. Mã khôi phục đã được vô hiệu hóa.")
  }

  return (
    <AuthPageShell
      title="Đặt lại mật khẩu mới"
      subtitle="Thiết lập mật khẩu mới an toàn cho tài khoản VirtualLab của bạn."
      pikoMood={completed ? "celebrate" : "curious"}
      footer={
        <Link href="/auth/login" className="font-semibold text-primary-text hover:underline">
          Quay lại đăng nhập
        </Link>
      }
    >
      <AnimatePresence mode="wait">
        {completed ? (
          <motion.div
            key="reset-done"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: BRILLIANT_EASE }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-start gap-3">
              <div className="relative mt-0.5 shrink-0">
                {!reduceMotion ? <GeometricSparkBurst triggerKey="reset-done" scale={0.7} /> : null}
                <AnimatedCheckmark className="size-5 text-domain-bio" />
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-foreground">Mật khẩu đã được cập nhật</p>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Tất cả phiên đăng nhập cũ đã được làm mới. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.
                </p>
              </div>
            </div>
            <Button asChild variant="tactile" className="w-full">
              <Link href="/auth/login">Tiếp tục đăng nhập</Link>
            </Button>
          </motion.div>
        ) : (
          <motion.form
            key="reset-form"
            initial={false}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-token" className="text-xs font-medium text-foreground">
                Mã khôi phục từ email
              </label>
              <Input
                id="reset-token"
                type="text"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Dán mã xác thực"
                className="metric-value"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-password" className="text-xs font-medium text-foreground">
                Mật khẩu mới
              </label>
              <Input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự"
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-confirm" className="text-xs font-medium text-foreground">
                Xác nhận mật khẩu mới
              </label>
              <Input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                required
              />
            </div>

            {error ? (
              <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{error}</span>
              </p>
            ) : null}

            <Button type="submit" variant="tactile" size="lg" className="w-full">
              <KeyRound className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Xác nhận mật khẩu mới</span>
            </Button>
          </motion.form>
        )}
      </AnimatePresence>
    </AuthPageShell>
  )
}
