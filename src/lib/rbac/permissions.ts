export type SystemRole = "R01" | "R02" | "R03" | "R04" | "R05" | "R06"

export const ROLE_LABELS_VI: Record<SystemRole, string> = {
  R01: "Khách",
  R02: "Học viên",
  R03: "Giảng viên",
  R04: "Biên tập viên học liệu",
  R05: "Quản trị viên",
  R06: "Người phụ trách AI",
}

export type ScopedPermission =
  | "content.review"
  | "ai.release"
  | "challenge.manage"
  | "game.rules.manage"
  | "game.reconcile"
  | "blog.write"
  | "blog.review"
  | "blog.moderate"
  | "blog.comment.review"
  | "blog.taxonomy.manage"

export interface ScopedPermissionGrant {
  flag: ScopedPermission
  scopeType: "GLOBAL" | "CLASS"
  scopeId?: string
}

export interface SessionPrincipal {
  userId: string
  displayName: string
  email: string
  avatarInitials: string
  roles: readonly SystemRole[]
  permissions: readonly ScopedPermissionGrant[]
  enrolledClassIds: readonly string[]
  managedClassIds: readonly string[]
  aiDataConsent: boolean
  leaderboardOptIn: boolean
  accountStatus: "ACTIVE" | "LOCKED"
  profileVersion: number
}

export function isGuest(principal: SessionPrincipal | null | undefined): boolean {
  if (!principal) return true
  return principal.roles.length === 1 && principal.roles[0] === "R01"
}

export function hasRole(
  principal: SessionPrincipal | null | undefined,
  role: SystemRole | readonly SystemRole[],
): boolean {
  if (!principal || principal.accountStatus !== "ACTIVE") return false
  const expected = Array.isArray(role) ? role : [role]
  return expected.some((r) => principal.roles.includes(r))
}

/**
 * Strict scoped permission check.
 * - When `classId` is provided: matches either a GLOBAL grant or a CLASS grant for that exact `classId`.
 * - When `classId` is omitted (GLOBAL / PUBLIC target): ONLY matches a GLOBAL grant.
 *   A CLASS-scoped grant MUST NEVER satisfy a PUBLIC/GLOBAL check (BR36 / AT19).
 */
export function hasScopedPermission(
  principal: SessionPrincipal | null | undefined,
  flag: ScopedPermission,
  classId?: string,
): boolean {
  if (!principal || principal.accountStatus !== "ACTIVE") return false
  return principal.permissions.some((grant) => {
    if (grant.flag !== flag) return false
    if (grant.scopeType === "GLOBAL") return true
    if (grant.scopeType === "CLASS" && classId) return grant.scopeId === classId
    return false
  })
}

/**
 * Checks whether the principal holds the given permission in ANY scope (GLOBAL or any CLASS).
 * Use ONLY for UI navigation visibility and queue entry guards — never for PUBLIC object authorization.
 */
export function hasAnyScopedPermission(
  principal: SessionPrincipal | null | undefined,
  flag: ScopedPermission,
): boolean {
  if (!principal || principal.accountStatus !== "ACTIVE") return false
  return principal.permissions.some((grant) => grant.flag === flag)
}

export type IndependentReviewFlag = "content.review" | "blog.review" | "blog.comment.review"

/**
 * Enforces BR16, BR36, BR43, AT10 & AT19:
 * Separation of duties — an author may NEVER review/approve their own lesson, blog revision, or comment,
 * even when holding multiple roles (e.g. R03 + R04).
 */
export function canIndependentlyReview(
  principal: SessionPrincipal | null | undefined,
  authorId: string,
  flag: IndependentReviewFlag,
  classId?: string,
): boolean {
  if (!principal || principal.accountStatus !== "ACTIVE") return false
  if (principal.userId === authorId) return false
  return hasScopedPermission(principal, flag, classId)
}
