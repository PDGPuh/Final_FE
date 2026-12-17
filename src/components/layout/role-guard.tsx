"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Lock, LogIn, ShieldAlert } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import {
  ROLE_LABELS_VI,
  type ScopedPermission,
  type SystemRole,
} from "@/lib/rbac/permissions"

const PERMISSION_LABELS_VI: Record<ScopedPermission, string> = {
  "content.review": "Thẩm định học liệu độc lập",
  "ai.release": "Kích hoạt & khôi phục mô hình AI",
  "challenge.manage": "Quản lý thử thách lớp học",
  "game.rules.manage": "Cấu hình quy tắc điểm thưởng XP",
  "game.reconcile": "Đối soát & ghi bút toán bù XP",
  "blog.write": "Soạn thảo bài viết Blog khoa học",
  "blog.review": "Phản biện & duyệt xuất bản Blog",
  "blog.moderate": "Đình chỉ khẩn cấp bài viết Blog",
  "blog.comment.review": "Kiểm duyệt bình luận Blog",
  "blog.taxonomy.manage": "Quản lý chuyên mục & thẻ chủ đề Blog",
}

export interface RoleGuardProps {
  allowedRoles?: readonly SystemRole[]
  requiredPermission?: ScopedPermission
  classId?: string
  requireGlobal?: boolean
  children: React.ReactNode
}

export interface PermissionGateProps {
  allowedRoles?: readonly SystemRole[]
  requiredPermission?: ScopedPermission
  classId?: string
  requireGlobal?: boolean
  fallback?: React.ReactNode
  children: React.ReactNode
}

function evaluateAccess(options: {
  isGuest: boolean
  hasRole: (role: SystemRole | readonly SystemRole[]) => boolean
  hasPermission: (flag: ScopedPermission, classId?: string) => boolean
  hasAnyPermission: (flag: ScopedPermission) => boolean
  allowedRoles?: readonly SystemRole[]
  requiredPermission?: ScopedPermission
  classId?: string
  requireGlobal?: boolean
}): boolean {
  const {
    isGuest,
    hasRole,
    hasPermission,
    hasAnyPermission,
    allowedRoles,
    requiredPermission,
    classId,
    requireGlobal,
  } = options

  if (isGuest) {
    if (allowedRoles && allowedRoles.includes("R01") && !requiredPermission) {
      return true
    }
    return false
  }

  const roleOk =
    !allowedRoles || allowedRoles.length === 0 || hasRole(allowedRoles)
  const permOk = !requiredPermission
    ? true
    : classId || requireGlobal
      ? hasPermission(requiredPermission, classId)
      : hasAnyPermission(requiredPermission)

  return roleOk && permOk
}

/**
 * Inline conditional UI visibility gate based on SystemRole and/or ScopedPermission.
 * Always pairs with server/API-level RBAC enforcement.
 */
export function PermissionGate({
  allowedRoles,
  requiredPermission,
  classId,
  requireGlobal,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { isLoading, isGuest, hasRole, hasPermission, hasAnyPermission } = useAuth()

  if (isLoading) return null

  const granted = evaluateAccess({
    isGuest,
    hasRole,
    hasPermission,
    hasAnyPermission,
    allowedRoles,
    requiredPermission,
    classId,
    requireGlobal,
  })

  return granted ? <>{children}</> : <>{fallback}</>
}

/**
 * Route-level RBAC guard rendering crisp Vietnamese unauthenticated or forbidden
 * guidance without leaking protected view data (M01 RBAC).
 */
export function RoleGuard({
  allowedRoles,
  requiredPermission,
  classId,
  requireGlobal,
  children,
}: RoleGuardProps) {
  const { principal, isLoading, isGuest, hasRole, hasPermission, hasAnyPermission } = useAuth()

  if (isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 py-12">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
    )
  }

  const granted = evaluateAccess({
    isGuest,
    hasRole,
    hasPermission,
    hasAnyPermission,
    allowedRoles,
    requiredPermission,
    classId,
    requireGlobal,
  })

  if (granted) {
    return <>{children}</>
  }

  const expectedRoleLabels =
    allowedRoles && allowedRoles.length > 0
      ? allowedRoles.map((role) => ROLE_LABELS_VI[role]).join(", ")
      : null

  return (
    <section
      role="alert"
      className="mx-auto my-12 flex max-w-xl flex-col items-start gap-5 rounded-xl border border-border bg-card p-6 text-card-foreground sm:p-8"
    >
      <div className="flex items-center gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
          {isGuest ? (
            <Lock className="size-5 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <ShieldAlert
              className="size-5 text-destructive"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          )}
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="metric-value text-xs font-medium text-muted-foreground">
            {isGuest ? "401 · Yêu cầu đăng nhập" : "403 · Không đủ quyền truy cập"}
          </span>
          <h1 className="font-display text-xl font-bold tracking-tight text-foreground">
            {isGuest
              ? "Đăng nhập để truy cập không gian này"
              : "Tài khoản hiện tại chưa được cấp quyền"}
          </h1>
        </div>
      </div>

      <p className="text-sm leading-relaxed text-muted-foreground">
        {isGuest
          ? "Chế độ Khách chỉ hỗ trợ xem thư viện, đọc bài blog công khai và dùng thử 2 bài Lab mẫu (BIO01, PHY01) không lưu dữ liệu. Hãy đăng nhập hoặc chuyển tài khoản mẫu ở thanh công cụ phía dưới để tiếp tục."
          : `Tài khoản ${principal?.displayName ?? ""} không đáp ứng điều kiện vai trò hoặc quyền phạm vi cho trang này.`}
      </p>

      {!isGuest && (expectedRoleLabels || requiredPermission) ? (
        <dl className="flex w-full flex-col gap-2 border-t border-border pt-4 text-xs">
          {expectedRoleLabels ? (
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between">
              <dt className="text-muted-foreground">Vai trò yêu cầu</dt>
              <dd className="font-medium text-foreground">{expectedRoleLabels}</dd>
            </div>
          ) : null}
          {requiredPermission ? (
            <div className="flex flex-col gap-0.5 sm:flex-row sm:justify-between">
              <dt className="text-muted-foreground">Quyền phạm vi</dt>
              <dd className="font-semibold text-foreground">
                {PERMISSION_LABELS_VI[requiredPermission] ?? requiredPermission}
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        {isGuest ? (
          <Button asChild variant="tactile">
            <Link href="/auth/login">
              <LogIn className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Đăng nhập ngay</span>
            </Link>
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link href="/labs">
            <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại Thư viện Lab</span>
          </Link>
        </Button>
      </div>
    </section>
  )
}
