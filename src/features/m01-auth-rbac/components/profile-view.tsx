"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  AlertCircle,
  ArrowRight,
  ChevronDown,
  Clock,
  Loader2,
  Palette,
  Save,
  Shield,
  Sparkles,
} from "lucide-react"
import { toast } from "sonner"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { UserAvatar } from "@/components/ui/user-avatar"
import { PRINCIPAL_QUERY_KEY, useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { ApiError, type Discipline } from "@/lib/api/contracts"
import { ROLE_LABELS_VI } from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"
import {
  ACCENT_THEME_PRESETS,
  AVATAR_COLOR_SWATCHES,
  usePreferencesStore,
  type AvatarEmblemId,
  type OnboardingDailyMinutes,
} from "@/stores/use-preferences-store"

const EMBLEM_OPTIONS: ReadonlyArray<{ id: AvatarEmblemId; labelVi: string }> = [
  { id: "initials", labelVi: "Chữ cái" },
  { id: "microscope", labelVi: "Kính hiển vi" },
  { id: "atom", labelVi: "Nguyên tử" },
  { id: "flask", labelVi: "Bình cầu" },
  { id: "compass", labelVi: "La bàn" },
  { id: "dna", labelVi: "Xoắn DNA" },
]

const DISCIPLINE_OPTIONS: ReadonlyArray<{ id: Discipline; labelVi: string }> = [
  { id: "BIOLOGY", labelVi: "Sinh học 3D" },
  { id: "PHYSICS", labelVi: "Vật lý" },
  { id: "CHEMISTRY", labelVi: "Hóa học" },
]

const GOAL_OPTIONS: readonly OnboardingDailyMinutes[] = [5, 10, 15]

/**
 * UC04 — Visual-first Personalization Studio, Profile Identity, Independent Privacy Toggles,
 * and NFR18 Reduced Motion controls.
 */
export function ProfileView() {
  const queryClient = useQueryClient()
  const { principal, isLoading } = useAuth()
  const reduceMotion = useMotionReduced()

  const reducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const setReducedMotion = usePreferencesStore((state) => state.setReducedMotion)
  const personalization = usePreferencesStore((state) => state.personalization)
  const updatePersonalization = usePreferencesStore((state) => state.updatePersonalization)

  const [showPermissions, setShowPermissions] = React.useState(false)
  const [draft, setDraft] = React.useState<{
    forVersion: number
    forUserId: string
    displayName: string
    aiDataConsent: boolean
    leaderboardOptIn: boolean
  } | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  const currentForm = React.useMemo(() => {
    if (!principal) return null
    if (
      draft &&
      draft.forUserId === principal.userId &&
      draft.forVersion === principal.profileVersion
    ) {
      return draft
    }
    return {
      forVersion: principal.profileVersion,
      forUserId: principal.userId,
      displayName: principal.displayName,
      aiDataConsent: principal.aiDataConsent,
      leaderboardOptIn: principal.leaderboardOptIn,
    }
  }, [draft, principal])

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!principal || !currentForm) {
        throw new ApiError(401, "UNAUTHORIZED", "Không tìm thấy phiên đăng nhập.")
      }
      const regOverride = useDevRoleStore.getState().registeredLearnerOverride
      if (regOverride) {
        useDevRoleStore.getState().setRegisteredLearnerOverride({
          ...regOverride,
          displayName: currentForm.displayName.trim(),
          aiDataConsent: currentForm.aiDataConsent,
          leaderboardOptIn: currentForm.leaderboardOptIn,
        })
        return {
          ...principal,
          displayName: currentForm.displayName.trim(),
          aiDataConsent: currentForm.aiDataConsent,
          leaderboardOptIn: currentForm.leaderboardOptIn,
        }
      }
      return getApiClient().identity.updateProfile({
        displayName: currentForm.displayName.trim(),
        aiDataConsent: currentForm.aiDataConsent,
        leaderboardOptIn: currentForm.leaderboardOptIn,
        expectedVersion: principal.profileVersion,
      })
    },
    onSuccess: () => {
      setFormError(null)
      setDraft(null)
      void queryClient.invalidateQueries({ queryKey: PRINCIPAL_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ["gamification", "leaderboard"] })
      void queryClient.invalidateQueries({ queryKey: ["gamification", "profile"] })
      toast.success("Đã lưu thay đổi hồ sơ.")
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể cập nhật hồ sơ lúc này. Vui lòng thử lại."
      setFormError(msg)
    },
  })

  if (isLoading || !principal || !currentForm) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 py-4">
        <Skeleton className="h-20 w-full max-w-xs" />
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <Skeleton className="h-96 rounded-xl lg:col-span-7" />
          <Skeleton className="h-96 rounded-xl lg:col-span-5" />
        </div>
      </div>
    )
  }

  const isDirty =
    currentForm.displayName.trim() !== principal.displayName ||
    currentForm.aiDataConsent !== principal.aiDataConsent ||
    currentForm.leaderboardOptIn !== principal.leaderboardOptIn

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (currentForm.displayName.trim().length < 2) {
      setFormError("Tên hiển thị cần tối thiểu 2 ký tự.")
      return
    }
    setFormError(null)
    updateMutation.mutate()
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-10 py-2">
      {/* Open-Air Identity Masthead */}
      <section className="flex flex-col justify-between gap-5 border-b border-border pb-8 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <motion.div
            key={`${personalization.avatarColor}-${personalization.avatarEmblem}`}
            initial={reduceMotion ? false : { scale: 0.88 }}
            animate={{ scale: 1 }}
            transition={reduceMotion ? { duration: 0 } : BOUNCY_SPRING}
          >
            <UserAvatar initials={principal.avatarInitials} size="xl" />
          </motion.div>

          <div className="flex flex-col gap-1">
            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {currentForm.displayName.trim() || principal.displayName}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span>{principal.email}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-foreground">
                {principal.roles.map((r) => ROLE_LABELS_VI[r]).join(" · ")}
              </span>
            </div>
          </div>
        </div>

        <Link
          href="/welcome"
          className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary-text transition-colors hover:underline sm:self-center"
        >
          <span>Thiết lập lại cùng Piko</span>
          <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </section>

      {/* Main 2-Column Editorial Studio */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* LEFT 7 COLS: Visual Appearance & Learning Personalization */}
        <section className="flex flex-col gap-7 lg:col-span-7">
          <div className="flex items-center gap-2">
            <Palette className="size-4 text-primary-text" strokeWidth={1.85} aria-hidden="true" />
            <h2 className="text-base font-semibold tracking-tight text-foreground">
              Cá nhân hóa không gian
            </h2>
          </div>

          {/* 1. Avatar Mineral Color */}
          <div className="flex flex-col gap-3 rounded-xl bg-[#F5F3EC] p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-foreground">Màu đại diện</span>
              <span className="text-xs text-muted-foreground">
                {AVATAR_COLOR_SWATCHES.find((s) => s.id === personalization.avatarColor)?.labelVi}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {AVATAR_COLOR_SWATCHES.map((swatch) => {
                const selected = personalization.avatarColor === swatch.id
                return (
                  <motion.button
                    key={swatch.id}
                    type="button"
                    aria-label={swatch.labelVi}
                    aria-pressed={selected}
                    whileHover={reduceMotion ? undefined : { scale: 1.08 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                    transition={BRILLIANT_SPRING}
                    onClick={() => updatePersonalization({ avatarColor: swatch.id })}
                    className={cn(
                      "relative inline-flex size-11 items-center justify-center rounded-full transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      selected && "ring-2 ring-foreground ring-offset-2 ring-offset-[#F5F3EC]",
                    )}
                    style={{ backgroundColor: swatch.bgHex }}
                  >
                    {selected ? (
                      <AnimatedCheckmark className="size-5 text-white" />
                    ) : null}
                  </motion.button>
                )
              })}
            </div>

            {/* 2. Avatar Emblem Picker */}
            <div className="mt-3 flex flex-col gap-2.5 border-t border-border/70 pt-4">
              <span className="text-xs font-semibold text-foreground">Biểu tượng đại diện</span>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {EMBLEM_OPTIONS.map((opt) => {
                  const selected = personalization.avatarEmblem === opt.id
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      whileHover={reduceMotion ? undefined : { y: -2 }}
                      whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                      transition={BRILLIANT_SPRING}
                      onClick={() => updatePersonalization({ avatarEmblem: opt.id })}
                      className={cn(
                        "flex flex-col items-center gap-1.5 rounded-lg p-2.5 text-center transition-colors",
                        selected
                          ? "bg-card shadow-xs ring-1 ring-foreground/20"
                          : "hover:bg-card/60",
                      )}
                    >
                      <UserAvatar
                        initials={principal.avatarInitials}
                        color={personalization.avatarColor}
                        emblem={opt.id}
                        size="md"
                      />
                      <span
                        className={cn(
                          "text-[11px] font-medium",
                          selected ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {opt.labelVi}
                      </span>
                    </motion.button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 3. Live System Accent Color Theme */}
          <div className="flex flex-col gap-3">
            <span className="text-xs font-semibold text-foreground">Màu nhấn giao diện</span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ACCENT_THEME_PRESETS.map((theme) => {
                const selected = personalization.accentTheme === theme.id
                return (
                  <motion.button
                    key={theme.id}
                    type="button"
                    aria-pressed={selected}
                    whileHover={reduceMotion ? undefined : { y: -2 }}
                    whileTap={reduceMotion ? undefined : { scale: 0.97 }}
                    transition={BRILLIANT_SPRING}
                    onClick={() => {
                      updatePersonalization({ accentTheme: theme.id })
                      toast.success(`Đã đổi màu nhấn: ${theme.labelVi}`)
                    }}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-left transition-colors",
                      selected
                        ? "border-foreground shadow-xs"
                        : "border-border hover:border-foreground/30",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-4 shrink-0 rounded-full shadow-xs"
                      style={{
                        backgroundColor: theme.swatchHex,
                        boxShadow: `0 2px 0 0 ${theme.lipHex}`,
                      }}
                    />
                    <span className="truncate text-xs font-semibold text-foreground">
                      {theme.shortLabelVi}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          </div>

          {/* 4. Preferred Discipline & Daily Goal */}
          <div className="grid grid-cols-1 gap-5 border-t border-border pt-6 sm:grid-cols-2">
            <div className="flex flex-col gap-2.5">
              <span className="text-xs font-semibold text-foreground">Phân môn yêu thích</span>
              <div className="flex flex-wrap gap-1.5">
                {DISCIPLINE_OPTIONS.map((opt) => {
                  const selected = personalization.favoriteDiscipline === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => updatePersonalization({ favoriteDiscipline: opt.id })}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                        selected
                          ? "bg-[#14181F] text-[#FAF9F5]"
                          : "bg-[#EFECE4] text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {opt.labelVi}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Clock className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                <span>Mục tiêu mỗi ngày</span>
              </span>
              <div className="flex gap-1.5">
                {GOAL_OPTIONS.map((mins) => {
                  const selected = personalization.dailyGoalMinutes === mins
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => updatePersonalization({ dailyGoalMinutes: mins })}
                      className={cn(
                        "metric-value rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                        selected
                          ? "bg-[#14181F] text-[#FAF9F5]"
                          : "bg-[#EFECE4] text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {mins} phút
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT 5 COLS: Account Name, Privacy & Accessibility */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-6 border-t border-border pt-8 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-display-name" className="text-xs font-semibold text-foreground">
              Tên hiển thị
            </label>
            <Input
              id="profile-display-name"
              type="text"
              value={currentForm.displayName}
              onChange={(e) =>
                setDraft({
                  ...currentForm,
                  displayName: e.target.value,
                })
              }
              className="h-10 bg-card"
              placeholder="Nhập họ tên hiển thị"
            />
          </div>

          <div className="flex flex-col divide-y divide-border border-y border-border">
            <div className="flex flex-col gap-2 py-4">
              <div className="flex items-center justify-between gap-4">
                <label htmlFor="toggle-ai-consent" className="flex cursor-pointer flex-col gap-0.5">
                  <span className="text-sm font-semibold text-foreground">
                    Góp dữ liệu ẩn danh cho AI
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Tùy chọn độc lập, tắt không ảnh hưởng việc học.
                  </span>
                </label>
                <Switch
                  id="toggle-ai-consent"
                  checked={currentForm.aiDataConsent}
                  onCheckedChange={(checked) =>
                    setDraft({
                      ...currentForm,
                      aiDataConsent: checked,
                    })
                  }
                />
              </div>
              {!currentForm.aiDataConsent ? (
                <p className="rounded-lg bg-[#F5F3EC] px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
                  Rút đồng ý sẽ ngừng thu thập dữ liệu mới cho AI nhưng không tự động xóa ảnh hưởng
                  từ dữ liệu đã dùng huấn luyện các phiên bản mô hình trước đó.
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <label
                htmlFor="toggle-leaderboard-optin"
                className="flex cursor-pointer flex-col gap-0.5"
              >
                <span className="text-sm font-semibold text-foreground">
                  Hiện tên trên Bảng xếp hạng lớp
                </span>
                <span className="text-xs text-muted-foreground">
                  Mặc định tắt với tài khoản mới.
                </span>
              </label>
              <Switch
                id="toggle-leaderboard-optin"
                checked={currentForm.leaderboardOptIn}
                onCheckedChange={(checked) =>
                  setDraft({
                    ...currentForm,
                    leaderboardOptIn: checked,
                  })
                }
              />
            </div>

            <div className="flex items-center justify-between gap-4 py-4">
              <label
                htmlFor="toggle-reduced-motion"
                className="flex cursor-pointer flex-col gap-0.5"
              >
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <Sparkles className="size-3.5 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
                  <span>Giảm hiệu ứng chuyển động</span>
                </span>
                <span className="text-xs text-muted-foreground">
                  Tắt chuyển động trang trí trên thiết bị này.
                </span>
              </label>
              <Switch
                id="toggle-reduced-motion"
                checked={reducedMotion}
                onCheckedChange={(checked) => {
                  setReducedMotion(checked)
                  toast.success(
                    checked ? "Đã bật Giảm chuyển động." : "Đã bật hiệu ứng chuyển động mượt.",
                  )
                }}
              />
            </div>
          </div>

          {formError ? (
            <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-destructive">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{formError}</span>
            </p>
          ) : null}

          <button
            type="submit"
            disabled={!isDirty || updateMutation.isPending}
            className="cta-tactile inline-flex h-11 w-full items-center justify-center gap-2 px-6 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {updateMutation.isPending ? (
              <Loader2
                className="size-4 animate-spin motion-reduce:animate-none"
                strokeWidth={2}
                aria-hidden="true"
              />
            ) : (
              <Save className="size-4" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{updateMutation.isPending ? "Đang lưu..." : "Lưu thông tin hồ sơ"}</span>
          </button>

          {/* Optional Collapsible Scoped Permissions (Staff only — zero clutter by default!) */}
          {principal.permissions.length > 0 ? (
            <div className="border-t border-border pt-4">
              <button
                type="button"
                onClick={() => setShowPermissions((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Quyền phạm vi ({principal.permissions.length})</span>
                </span>
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform duration-200",
                    showPermissions && "rotate-180",
                  )}
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </button>

              <AnimatePresence initial={false}>
                {showPermissions ? (
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                    transition={
                      reduceMotion ? { duration: 0 } : { duration: 0.22, ease: BRILLIANT_EASE }
                    }
                    className="overflow-hidden"
                  >
                    <div className="flex flex-wrap gap-1.5 pt-3">
                      {principal.permissions.map((grant) => (
                        <span
                          key={`${grant.flag}-${grant.scopeType}-${grant.scopeId ?? "all"}`}
                          className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground"
                        >
                          {grant.flag}
                          {grant.scopeType === "CLASS" && grant.scopeId
                            ? ` (${grant.scopeId})`
                            : ""}
                        </span>
                      ))}
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : null}
        </form>
      </div>
    </div>
  )
}
