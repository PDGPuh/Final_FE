import { BIO_CELL_ASSETS, BIO_QUIZ_BANK, type BioLabCode } from "@/engines/bio3d/cell-data"
import { computeScenario } from "@/engines/sim"
import { estimatePhoBertTokens } from "@/lib/ai/token-budget"
import {
  ApiError,
  computeNetXp,
  type AiMisconceptionLabel,
  type AiModelVersionRecord,
  type AiPredictionRequest,
  type AiPredictionResponse,
  type AiRagResponse,
  type AssignmentRecord,
  type AuditLogEntry,
  type BioQuizAttemptResult,
  type BlindBioQuizItem,
  type BlogCategoryRecord,
  type BlogCommentRecord,
  type BlogPostRecord,
  type BlogTagRecord,
  type ChallengeRecord,
  type ClassMemberRecord,
  type ClassroomSummary,
  type ContentReviewItem,
  type FaultSimulatorConfig,
  type GamificationProfile,
  type IssueTicketRecord,
  type LabCode,
  type LeaderboardSnapshot,
  type LessonDetail,
  type ManagedUserRecord,
  type RewardPolicyVersionRecord,
  type SavedLabSession,
  type SimulationTrialRun,
  type SubmissionRecord,
  type VirtualLabApiClient,
  type XpLedgerEntry,
} from "@/lib/api/contracts"
import {
  canIndependentlyReview,
  hasRole,
  hasScopedPermission,
  isGuest,
  type SessionPrincipal,
} from "@/lib/rbac/permissions"
import { sanitizeBlogHtml, sanitizePlainComment } from "@/lib/security/sanitize-html"
import {
  DEFAULT_FAULTS,
  useDevRoleStore,
  type DemoPersonaId,
  type RegisteredLearnerOverride,
} from "@/stores/use-dev-role-store"
import {
  DEMO_PERSONAS,
  SEED_AI_DATASETS,
  SEED_AI_MODELS,
  SEED_AI_TRAINING_RUNS,
  SEED_ASSIGNMENTS,
  SEED_AUDIT_LOGS,
  SEED_BADGES,
  SEED_BLOG_CATEGORIES,
  SEED_BLOG_COMMENTS,
  SEED_BLOG_POSTS,
  SEED_BLOG_TAGS,
  SEED_CHALLENGES,
  SEED_CLASSES,
  SEED_CLASS_MEMBERS,
  SEED_CONTENT_REVIEWS,
  SEED_ISSUES,
  SEED_LESSONS,
  SEED_LEVELS,
  SEED_MANAGED_USERS,
  SEED_SAVED_SESSIONS,
  SEED_STREAK_CALENDAR,
  SEED_SUBMISSIONS,
  SEED_TRIALS,
  SEED_XP_LEDGER,
} from "./fixtures"

const STORAGE_KEY = "virtuallab-mock-db-v4"
const PILOT_AI_LABS = new Set<LabCode>(["BIO01", "BIO02", "PHY01"])

const BIO_INCOMPLETE_HINTS: Record<
  string,
  { feedbackVi: string; recommendedSectionVi: string }
> = {
  "NUC-01": {
    feedbackVi:
      "Lời giải thích đã đúng hướng nhưng còn thiếu liên kết giữa cấu trúc và chức năng của Nhân tế bào (NUC-01). Hãy nêu rõ vai trò của màng nhân (kèm lỗ nhân), chất nhiễm sắc chứa ADN và hoạt động điều khiển di truyền/phiên mã.",
    recommendedSectionVi: "BIO01 · Nhân tế bào (NUC-01) & Vật chất di truyền ADN",
  },
  "MIT-02": {
    feedbackVi:
      "Lời giải thích còn thiếu cơ chế gắn kết cấu tạo với chức năng của Ti thể (MIT-02). Hãy nêu rõ đặc điểm màng kép với màng trong gấp nếp tạo mào (cristae) giúp thực hiện hô hấp tế bào hiếu khí tạo ATP.",
    recommendedSectionVi: "BIO01 · Ti thể (MIT-02) · Mào cristae & Tổng hợp ATP",
  },
  "GOL-03": {
    feedbackVi:
      "Lời giải thích cần làm rõ hơn vai trò của Bộ máy Golgi (GOL-03): hệ thống túi màng dẹt xếp chồng tiếp nhận, biến đổi, đóng gói và vận chuyển protein, lipid đến đúng đích trong hoặc ngoài tế bào.",
    recommendedSectionVi: "BIO01 · Bộ máy Golgi (GOL-03) & Vận chuyển protein",
  },
  "ER-04": {
    feedbackVi:
      "Hãy bổ sung mối liên hệ cấu trúc–chức năng của Lưới nội chất hạt (ER-04): mạng lưới túi dẹt đính nhiều ribosome ở mặt ngoài giúp tổng hợp và gấp cuộn chuỗi polypeptide/protein.",
    recommendedSectionVi: "BIO01 · Lưới nội chất hạt (ER-04) & Ribosome",
  },
  "MEM-05": {
    feedbackVi:
      "Hãy nêu rõ hơn cấu tạo lớp kép phospholipid khảm protein của Màng sinh chất (MEM-05) gắn với vai trò bảo vệ, kiểm soát trao đổi chất có chọn lọc và tiếp nhận tín hiệu.",
    recommendedSectionVi: "BIO01 · Màng sinh chất (MEM-05) & Trao đổi chất chọn lọc",
  },
  "LYS-06": {
    feedbackVi:
      "Hãy bổ sung đặc điểm cấu trúc và chức năng của Lysosome (LYS-06): túi màng đơn chứa hệ enzyme thủy phân hoạt động ở môi trường axit giúp phân giải đại phân tử và bào quan già hỏng.",
    recommendedSectionVi: "BIO01 · Lysosome (LYS-06) & Enzyme thủy phân",
  },
  "CW-01": {
    feedbackVi:
      "Hãy liên kết rõ khung sợi cellulose của Thành tế bào (CW-01) với chức năng định hình ổn định, nâng đỡ cơ học và bảo vệ tế bào thực vật không bị vỡ khi hút nước trương.",
    recommendedSectionVi: "BIO02 · Thành tế bào (CW-01) & Lớp vỏ cellulose",
  },
  "CHL-02": {
    feedbackVi:
      "Hãy nêu rõ hơn mối liên hệ giữa hệ sắc tố diệp lục trên các hạt grana của Lục lạp (CHL-02) với quá trình hấp thụ quang năng thực hiện quang hợp tổng hợp chất hữu cơ từ CO₂ và H₂O.",
    recommendedSectionVi: "BIO02 · Lục lạp (CHL-02) & Quang hợp ở thực vật",
  },
  "VAC-03": {
    feedbackVi:
      "Hãy nêu rõ hơn vai trò của Không bào trung tâm (VAC-03) ở tế bào thực vật trưởng thành: túi dịch lớn dự trữ nước, ion khoáng và tạo sức trương giúp nâng đỡ mô thực vật.",
    recommendedSectionVi: "BIO02 · Không bào trung tâm (VAC-03) & Sức trương",
  },
}

function resolveBioStructureId(input: AiPredictionRequest): string | undefined {
  const fromFacts = input.verifiedFacts?.structureId
  if (typeof fromFacts === "string" && fromFacts in BIO_INCOMPLETE_HINTS) {
    return fromFacts
  }
  for (const id of Object.keys(BIO_INCOMPLETE_HINTS)) {
    if (input.questionId.includes(id)) {
      return id
    }
  }
  return undefined
}

interface MockDatabaseState {
  personas: Record<DemoPersonaId, SessionPrincipal>
  registeredLearners: Record<string, SessionPrincipal>
  managedUsers: ManagedUserRecord[]
  auditLogs: AuditLogEntry[]
  lessons: LessonDetail[]
  contentReviews: ContentReviewItem[]
  trials: SimulationTrialRun[]
  sessions: SavedLabSession[]
  classes: ClassroomSummary[]
  classMembers: Record<string, ClassMemberRecord[]>
  assignments: AssignmentRecord[]
  submissions: SubmissionRecord[]
  bioQuizResultsByKey: Record<string, BioQuizAttemptResult>
  xpLedger: XpLedgerEntry[]
  challenges: ChallengeRecord[]
  challengeEnrollmentsByUser: Record<string, Record<string, { joinedAt: string }>>
  dailyGoalByUser: Record<string, number>
  rewardPolicy: RewardPolicyVersionRecord
  blogCategories: BlogCategoryRecord[]
  blogTags: BlogTagRecord[]
  blogPosts: BlogPostRecord[]
  blogComments: BlogCommentRecord[]
  bookmarkedByUser: Record<string, string[]>
  helpfulByUserRev: Record<string, string[]>
  aiModels: AiModelVersionRecord[]
  issues: IssueTicketRecord[]
  processedIdempotencyKeys: Record<string, string>
}

function createInitialDb(): MockDatabaseState {
  return structuredClone({
    personas: DEMO_PERSONAS,
    registeredLearners: {},
    managedUsers: [...SEED_MANAGED_USERS],
    auditLogs: [...SEED_AUDIT_LOGS],
    lessons: [...SEED_LESSONS],
    contentReviews: [...SEED_CONTENT_REVIEWS],
    trials: [...SEED_TRIALS],
    sessions: [...SEED_SAVED_SESSIONS],
    classes: [...SEED_CLASSES],
    classMembers: Object.fromEntries(
      Object.entries(SEED_CLASS_MEMBERS).map(([k, v]) => [k, [...v]]),
    ),
    assignments: [...SEED_ASSIGNMENTS],
    submissions: [...SEED_SUBMISSIONS],
    bioQuizResultsByKey: {},
    xpLedger: [...SEED_XP_LEDGER],
    challenges: [...SEED_CHALLENGES],
    challengeEnrollmentsByUser: {
      "user-learner-anh": {
        "CHG-VL10-W12": { joinedAt: "2026-12-08T07:00:00Z" },
      },
    },
    dailyGoalByUser: {
      "user-learner-anh": 1,
    },
    rewardPolicy: {
      ruleVersion: "rule-v1.0",
      completionXp: 10,
      masteryXp: 20,
      updatedByName: "Phạm Đức Huy",
      updatedAt: "2026-12-01T08:00:00Z",
      reasonVi: "Chính sách XP chuẩn ban hành đầu kỳ (Hoàn thành +10 XP, Thành thạo +20 XP).",
    },
    blogCategories: [...SEED_BLOG_CATEGORIES],
    blogTags: [...SEED_BLOG_TAGS],
    blogPosts: [...SEED_BLOG_POSTS],
    blogComments: [...SEED_BLOG_COMMENTS],
    bookmarkedByUser: {
      "user-learner-anh": ["post-mitochondria-atp", "post-ohm-class-guide"],
    },
    helpfulByUserRev: {
      "user-learner-anh": ["post-ohm-class-guide:rev1"],
    },
    aiModels: [...SEED_AI_MODELS],
    issues: [...SEED_ISSUES],
    processedIdempotencyKeys: {},
  })
}

export interface MockAdapterOptions {
  /** Optional explicit persona, faults & registered-learner overrides for deterministic Vitest testing. */
  getPersonaId?: () => DemoPersonaId
  getFaults?: () => FaultSimulatorConfig
  getRegisteredLearnerOverride?: () => RegisteredLearnerOverride | null
  persistToStorage?: boolean
  latencyMs?: number
}

export class MockApiAdapter implements VirtualLabApiClient {
  readonly mode = "mock" as const
  private db: MockDatabaseState
  private readonly getPersonaIdFn: () => DemoPersonaId
  private readonly getFaultsFn: () => FaultSimulatorConfig
  private readonly getRegisteredLearnerOverrideFn: () => RegisteredLearnerOverride | null
  private readonly persistToStorage: boolean
  private readonly latencyMs: number

  constructor(options: MockAdapterOptions = {}) {
    this.getPersonaIdFn =
      options.getPersonaId ?? (() => useDevRoleStore.getState().activePersonaId)
    this.getFaultsFn = options.getFaults ?? (() => useDevRoleStore.getState().faults)
    this.getRegisteredLearnerOverrideFn =
      options.getRegisteredLearnerOverride ??
      (() => useDevRoleStore.getState().registeredLearnerOverride)
    this.persistToStorage = options.persistToStorage ?? typeof window !== "undefined"
    this.latencyMs = options.latencyMs ?? 0
    this.db = this.loadDb()
  }

  private loadDb(): MockDatabaseState {
    if (this.persistToStorage && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as MockDatabaseState
          parsed.registeredLearners ??= {}
          return parsed
        }
      } catch {
        // Ignore corrupted local storage and fall back to fresh seed
      }
    }
    return createInitialDb()
  }

  private saveDb(): void {
    if (this.persistToStorage && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.db))
      } catch {
        // Ignore storage quota errors in mock mode
      }
    }
  }

  resetDb(): void {
    this.db = createInitialDb()
    this.saveDb()
  }

  private async delay(): Promise<void> {
    if (this.latencyMs <= 0) return
    await new Promise((resolve) => setTimeout(resolve, this.latencyMs))
  }

  private getRegisteredLearnerId(email: string): string {
    return `user-registered-${email.trim().toLowerCase()}`
  }

  private getStoredPersona(userId: string): SessionPrincipal | undefined {
    this.db.registeredLearners ??= {}
    if (userId in this.db.registeredLearners) {
      return this.db.registeredLearners[userId]
    }
    return this.db.personas[userId as DemoPersonaId]
  }

  private setStoredPersona(userId: string, next: SessionPrincipal): void {
    this.db.registeredLearners ??= {}
    if (userId.startsWith("user-registered-") || userId in this.db.registeredLearners) {
      this.db.registeredLearners[userId] = next
      return
    }
    this.db.personas[userId as DemoPersonaId] = next
  }

  private getPrincipal(): SessionPrincipal {
    const id = this.getPersonaIdFn()
    const override = this.getRegisteredLearnerOverrideFn()
    let base: SessionPrincipal
    if (id === "user-learner-anh" && override) {
      this.db.registeredLearners ??= {}
      const regId = this.getRegisteredLearnerId(override.email)
      let regPrincipal = this.db.registeredLearners[regId]
      if (!regPrincipal) {
        const displayName = override.displayName.trim() || "Học viên mới"
        const initials =
          displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("") || "HV"
        regPrincipal = {
          userId: regId,
          displayName,
          email: override.email.trim().toLowerCase(),
          avatarInitials: initials,
          roles: ["R02"],
          permissions: [],
          enrolledClassIds: [...(override.enrolledClassIds ?? [])],
          managedClassIds: [],
          accountStatus: "ACTIVE",
          aiDataConsent: override.aiDataConsent,
          leaderboardOptIn: override.leaderboardOptIn ?? false,
          profileVersion: 1,
        }
        this.db.registeredLearners[regId] = regPrincipal
      }
      base = regPrincipal
    } else {
      base = this.db.personas[id] ?? this.db.personas["user-guest"]
    }
    const faults = this.getFaultsFn()
    if (faults.classRevoked && base.enrolledClassIds.length > 0) {
      return { ...base, enrolledClassIds: [] }
    }
    return base
  }

  private getFaults(): FaultSimulatorConfig {
    return this.getFaultsFn() ?? DEFAULT_FAULTS
  }

  private requireAuthenticated(): SessionPrincipal {
    const principal = this.getPrincipal()
    if (isGuest(principal)) {
      throw new ApiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập để sử dụng chức năng này.")
    }
    if (principal.accountStatus !== "ACTIVE") {
      throw new ApiError(403, "ACCOUNT_LOCKED", "Tài khoản của bạn hiện đang bị khóa.")
    }
    return principal
  }

  private hasClassReadAccess(principal: SessionPrincipal, classId: string): boolean {
    if (hasRole(principal, "R05")) return true
    return (
      principal.enrolledClassIds.includes(classId) ||
      principal.managedClassIds.includes(classId)
    )
  }

  private appendAudit(
    actor: SessionPrincipal,
    action: string,
    targetType: string,
    targetId: string,
    reason: string,
  ): void {
    this.db.auditLogs.unshift({
      auditId: `AUD-${Date.now().toString().slice(-5)}`,
      actorId: actor.userId,
      actorName: actor.displayName,
      action,
      targetType,
      targetId,
      reason,
      createdAt: this.getServerNowIso(),
    })
  }

  getServerNowIso(): string {
    return new Date().toISOString()
  }

  // ==========================================================================
  // M01 — IDENTITY & RBAC
  // ==========================================================================
  identity: VirtualLabApiClient["identity"] = {
    getCurrentPrincipal: async () => {
      await this.delay()
      return structuredClone(this.getPrincipal())
    },

    updateProfile: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (input.expectedVersion !== principal.profileVersion) {
        throw new ApiError(
          409,
          "CONFLICT",
          "Hồ sơ đã được cập nhật ở phiên khác. Vui lòng tải lại trước khi lưu.",
        )
      }
      const updated: SessionPrincipal = {
        ...principal,
        displayName: input.displayName.trim() || principal.displayName,
        aiDataConsent: input.aiDataConsent,
        leaderboardOptIn: input.leaderboardOptIn,
        profileVersion: principal.profileVersion + 1,
      }
      this.setStoredPersona(principal.userId, updated)
      this.saveDb()
      return structuredClone(updated)
    },

    listManagedUsers: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên (R05) có quyền quản lý tài khoản.")
      }
      return structuredClone(this.db.managedUsers)
    },

    updateUserAccess: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên (R05) được cấp hoặc thu hồi quyền.")
      }
      if (!input.reason.trim()) {
        throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do thay đổi quyền.")
      }
      const target = this.db.managedUsers.find((u) => u.userId === input.userId)
      if (!target) {
        throw new ApiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản.")
      }
      // Protect last active Admin (UC32)
      const activeAdmins = this.db.managedUsers.filter(
        (u) => u.status === "ACTIVE" && u.roles.includes("R05"),
      )
      const removingLastAdmin =
        activeAdmins.length === 1 &&
        activeAdmins[0]?.userId === target.userId &&
        (input.status !== "ACTIVE" || !input.roles.includes("R05"))
      if (removingLastAdmin) {
        throw new ApiError(
          400,
          "LAST_ADMIN_PROTECTED",
          "Không thể khóa hoặc tước quyền của Quản trị viên hoạt động cuối cùng.",
        )
      }

      target.roles = [...input.roles]
      target.permissions = [...input.permissions]
      target.status = input.status

      const persona = this.db.personas[target.userId as DemoPersonaId]
      if (persona) {
        this.db.personas[target.userId as DemoPersonaId] = {
          ...persona,
          roles: [...input.roles],
          permissions: [...input.permissions],
          accountStatus: input.status,
        }
      }

      this.appendAudit(principal, "RBAC_UPDATED", "User", target.userId, input.reason.trim())
      this.saveDb()
      return structuredClone(target)
    },

    listAuditLogs: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R05", "R03", "R04", "R06"])) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền xem nhật ký kiểm toán.")
      }
      return structuredClone(this.db.auditLogs)
    },
  }

  // ==========================================================================
  // M02 & M06 — LEARNING CONTENT
  // ==========================================================================
  learningContent: VirtualLabApiClient["learningContent"] = {
    listLessons: async (filters) => {
      await this.delay()
      const principal = this.getPrincipal()
      const guest = isGuest(principal)
      let items = this.db.lessons.filter((l) => l.status === "PUBLISHED")

      if (filters?.discipline && filters.discipline !== "ALL") {
        items = items.filter((l) => l.discipline === filters.discipline)
      }
      if (filters?.activityType && filters.activityType !== "ALL") {
        items = items.filter((l) => l.activityType === filters.activityType)
      }
      if (filters?.aiOnly) {
        items = items.filter((l) => l.aiPilotSupported)
      }
      if (filters?.query?.trim()) {
        const q = filters.query.trim().toLowerCase()
        items = items.filter(
          (l) =>
            l.labCode.toLowerCase().includes(q) ||
            l.titleVi.toLowerCase().includes(q) ||
            l.subtitleVi.toLowerCase().includes(q) ||
            l.summaryVi.toLowerCase().includes(q),
        )
      }

      return items.map((l) => ({
        ...structuredClone(l),
        learnerStatus: guest ? undefined : l.learnerStatus,
      }))
    },

    getLessonDetail: async (labCode, pinnedVersion) => {
      await this.delay()
      const found = this.db.lessons.find((l) => l.labCode === labCode)
      if (!found || found.status !== "PUBLISHED") {
        throw new ApiError(404, "LESSON_NOT_AVAILABLE", "Học liệu không tồn tại hoặc đã bị thu hồi.")
      }
      const copy = structuredClone(found)
      if (pinnedVersion) {
        copy.version = pinnedVersion
      }
      if (isGuest(this.getPrincipal())) {
        copy.learnerStatus = undefined
      }
      return copy
    },

    listReviewQueue: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R03", "R04", "R05"])) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền xem hàng đợi thẩm định học liệu.")
      }
      return structuredClone(this.db.contentReviews)
    },

    submitLessonForReview: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R03", "R04", "R05"])) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền gửi thẩm định học liệu.")
      }
      if (!input.preflightPassed) {
        throw new ApiError(
          400,
          "PREFLIGHT_FAILED",
          "Bản thảo chưa đạt đủ tiêu chí kiểm định tự động trước khi gửi duyệt.",
        )
      }
      const existingId = this.db.processedIdempotencyKeys[`lesson-review:${input.idempotencyKey}`]
      if (existingId) {
        const existing = this.db.contentReviews.find((r) => r.reviewId === existingId)
        if (existing) return structuredClone(existing)
      }

      const reviewId = `REV-LES-${String(this.db.contentReviews.length + 1).padStart(2, "0")}`
      const created: ContentReviewItem = {
        reviewId,
        lessonCode: input.labCode,
        version: input.version.trim() || "v1.1-draft",
        titleVi: input.titleVi.trim(),
        authorId: principal.userId,
        authorName: principal.displayName,
        submittedAt: this.getServerNowIso(),
        status: "IN_REVIEW",
        preflightPassed: true,
        preflightNotesVi: [
          ...input.preflightNotesVi,
          `Ghi chú tác giả: ${input.changeNoteVi.trim()}`,
        ],
      }
      this.db.contentReviews.unshift(created)
      this.db.processedIdempotencyKeys[`lesson-review:${input.idempotencyKey}`] = reviewId
      this.appendAudit(
        principal,
        "CONTENT_SUBMITTED_FOR_REVIEW",
        "ContentReview",
        reviewId,
        input.changeNoteVi.trim(),
      )
      this.saveDb()
      return structuredClone(created)
    },

    reviewLesson: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const item = this.db.contentReviews.find((r) => r.reviewId === input.reviewId)
      if (!item) {
        throw new ApiError(404, "REVIEW_NOT_FOUND", "Không tìm thấy hồ sơ duyệt học liệu.")
      }
      const trimmedReason = input.reasonVi.trim()
      if (input.decision === "SUSPEND") {
        if (!hasRole(principal, "R05") && !hasScopedPermission(principal, "content.review")) {
          throw new ApiError(403, "FORBIDDEN", "Không có quyền đình chỉ học liệu.")
        }
        if (!trimmedReason) {
          throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do khi đình chỉ học liệu.")
        }
        item.status = "SUSPENDED"
        item.reviewerNotesVi = trimmedReason
        const lesson = this.db.lessons.find((l) => l.labCode === item.lessonCode)
        if (lesson) {
          lesson.status = "SUSPENDED"
        }
      } else {
        if (!canIndependentlyReview(principal, item.authorId, "content.review")) {
          throw new ApiError(
            403,
            "SELF_REVIEW_FORBIDDEN",
            "Vi phạm nguyên tắc phản biện độc lập: người soạn không thể tự thẩm định phiên bản học liệu của chính mình.",
          )
        }
        if (input.decision === "APPROVE_PUBLISH") {
          if (!item.preflightPassed) {
            throw new ApiError(
              400,
              "PREFLIGHT_FAILED",
              "Không thể phê duyệt phát hành: bản thảo chưa vượt qua kiểm định tự động.",
            )
          }
          item.status = "PUBLISHED"
          item.reviewerNotesVi = trimmedReason || "Đã thẩm định độc lập và phê duyệt phát hành."
          const lesson = this.db.lessons.find((l) => l.labCode === item.lessonCode)
          if (lesson) {
            lesson.status = "PUBLISHED"
            lesson.version = item.version
            lesson.publishedAt = this.getServerNowIso()
          }
        } else {
          if (!trimmedReason) {
            throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do yêu cầu chỉnh sửa.")
          }
          item.status = "NEEDS_REVISION"
          item.reviewerNotesVi = trimmedReason
        }
      }

      this.appendAudit(principal, `CONTENT_${input.decision}`, "ContentReview", item.reviewId, trimmedReason || item.reviewerNotesVi || "")
      this.saveDb()
      return structuredClone(item)
    },
  }

  // ==========================================================================
  // M03 — SIMULATION RUNS, SESSIONS & 3D IDENTIFICATION QUIZ
  // ==========================================================================
  simulationRecords: VirtualLabApiClient["simulationRecords"] = {
    listTrials: async (labCode) => {
      await this.delay()
      this.requireAuthenticated()
      const list = labCode
        ? this.db.trials.filter((t) => t.labCode === labCode)
        : this.db.trials
      return structuredClone(list)
    },

    recordTrial: async (input) => {
      await this.delay()
      this.requireAuthenticated()
      // Server-side deterministic re-computation (BR08 / NFR03)
      const result = computeScenario(input.labCode, input.inputs)
      if (!result.ok) {
        throw new ApiError(
          400,
          "INVALID_SIMULATION_INPUT",
          result.errors[0]?.messageVi ?? "Tham số đầu vào ngoài miền cho phép.",
        )
      }

      const run: SimulationTrialRun = {
        runId: `RUN-${input.labCode}-${String(this.db.trials.length + 1).padStart(2, "0")}`,
        labCode: input.labCode,
        lessonVersion: input.lessonVersion,
        engineVersion: result.engineVersion,
        seed: `seed-${Date.now().toString(36)}`,
        inputs: { ...input.inputs },
        outputs: result.outputs as unknown as Record<string, number | string>,
        serverVerified: true,
        recordedAt: this.getServerNowIso(),
        studentNote: input.studentNote?.trim() || undefined,
      }
      this.db.trials.unshift(run)
      this.saveDb()
      return structuredClone(run)
    },

    listSessions: async () => {
      await this.delay()
      this.requireAuthenticated()
      return structuredClone(this.db.sessions)
    },

    saveSession: async (input) => {
      await this.delay()
      this.requireAuthenticated()
      const session: SavedLabSession = {
        sessionId: `SES-${String(this.db.sessions.length + 1).padStart(3, "0")}`,
        labCode: input.labCode,
        lessonVersion: input.lessonVersion,
        engineVersion: input.engineVersion,
        seed: input.seed?.trim() || `seed-${Date.now().toString(36)}`,
        titleVi: input.titleVi,
        params: { ...input.params },
        savedAt: this.getServerNowIso(),
        compatible: true,
        status: "ACTIVE",
      }
      this.db.sessions.unshift(session)
      this.saveDb()
      return structuredClone(session)
    },

    getBlindBioQuiz: async (labCode: BioLabCode): Promise<readonly BlindBioQuizItem[]> => {
      await this.delay()
      this.requireAuthenticated()
      // Strictly strip correctStructureId before delivery (BR13 / UC08)
      return BIO_QUIZ_BANK.filter((q) => q.labCode === labCode).map((q) => ({
        questionId: q.questionId,
        promptVi: q.promptVi,
        hintCategoryVi: q.hintCategoryVi,
        requiresExplanation: q.requiresExplanation,
      }))
    },

    submitBioQuiz: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const existing = this.db.bioQuizResultsByKey[input.idempotencyKey]
      if (existing) {
        return structuredClone(existing)
      }
      if (this.getFaults().networkSubmitDrop) {
        throw new ApiError(503, "NETWORK_TIMEOUT", "Mất kết nối tạm thời khi xác nhận lượt nộp.")
      }

      const validStructureIds = new Set(
        BIO_CELL_ASSETS[input.labCode].structures.map((s) => s.structureId),
      )
      for (const answer of input.answers) {
        if (!answer.selectedStructureId || !validStructureIds.has(answer.selectedStructureId)) {
          throw new ApiError(
            400,
            "INVALID_STRUCTURE_ID",
            `Mã cấu trúc 3D "${answer.selectedStructureId || "(trống)"}" không tồn tại trong danh mục ${input.labCode}.`,
          )
        }
      }

      const questions = BIO_QUIZ_BANK.filter((q) => q.labCode === input.labCode)
      const itemResults = questions.map((q) => {
        const answer = input.answers.find((a) => a.questionId === q.questionId)
        const selected = answer?.selectedStructureId ?? ""
        return {
          questionId: q.questionId,
          selectedStructureId: selected,
          isCorrect: selected === q.correctStructureId,
        }
      })
      const correctCount = itemResults.filter((i) => i.isCorrect).length
      const scorePercent =
        questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0
      const nowIso = this.getServerNowIso()
      const result: BioQuizAttemptResult = {
        attemptId: `ATT-BIO-${Date.now().toString(36).toUpperCase()}`,
        receiptId: `RCP-BIO-${Date.now().toString().slice(-5)}`,
        labCode: input.labCode,
        submittedAt: nowIso,
        totalQuestions: questions.length,
        correctCount,
        scorePercent,
        released: true,
        itemResults,
      }
      this.db.bioQuizResultsByKey[input.idempotencyKey] = result

      // Award idempotent COMPLETION XP on valid bio identification pass (UC08 / BR28 / BR29)
      if (correctCount > 0 && scorePercent >= 50) {
        const lesson = this.db.lessons.find((l) => l.labCode === input.labCode)
        const objectiveId = lesson?.stableObjectiveId ?? `OBJ-${input.labCode}`
        const currentCompletionXp = computeNetXp(
          this.db.xpLedger.filter(
            (e) =>
              e.learnerId === principal.userId &&
              e.stableObjectiveId === objectiveId &&
              e.milestoneType === "COMPLETION",
          ),
        )
        if (currentCompletionXp === 0) {
          this.db.xpLedger.push({
            entryId: `LED-${String(this.db.xpLedger.length + 1).padStart(3, "0")}`,
            eventId: `EVT-${input.labCode}-COMP-${principal.userId}`,
            learnerId: principal.userId,
            programId: "PROG-STEM-2026",
            stableObjectiveId: objectiveId,
            objectiveTitleVi: lesson ? `${lesson.labCode} · ${lesson.titleVi}` : input.labCode,
            milestoneType: "COMPLETION",
            entryType: "CREDIT",
            deltaXp: this.db.rewardPolicy.completionXp,
            ruleVersion: this.db.rewardPolicy.ruleVersion,
            evidenceRoute: `/labs/${input.labCode}/bio-3d/quiz`,
            evidenceLabelVi: `Biên nhận ${result.receiptId} (${correctCount}/${questions.length})`,
            reasonVi: "Hoàn thành bài nhận diện cấu trúc 3D hợp lệ trên máy chủ.",
            activityAt: nowIso,
            releasedAt: nowIso,
            ledgerRecordedAt: nowIso,
          })
        }
      }

      this.saveDb()
      return structuredClone(result)
    },
  }

  // ==========================================================================
  // M04 & M05 — CLASSES, ASSIGNMENTS, SUBMISSIONS & GRADING
  // ==========================================================================
  classesAssessment: VirtualLabApiClient["classesAssessment"] = {
    listMyClasses: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (hasRole(principal, "R05")) {
        return structuredClone(this.db.classes)
      }
      return this.db.classes
        .filter((c) => this.hasClassReadAccess(principal, c.classId))
        .map((c) => ({
          ...structuredClone(c),
          myMembershipStatus: "ACTIVE" as const,
        }))
    },

    joinClassByCode: async (inviteCode) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const normalized = inviteCode.trim().toUpperCase()
      const cls = this.db.classes.find((c) => c.inviteCode?.toUpperCase() === normalized)
      if (!cls || cls.status !== "OPEN") {
        throw new ApiError(404, "INVALID_INVITE_CODE", "Mã mời lớp không hợp lệ hoặc đã bị thu hồi.")
      }
      const persona = this.getStoredPersona(principal.userId)
      if (cls.joinPolicy === "AUTO") {
        if (persona && !persona.enrolledClassIds.includes(cls.classId)) {
          this.setStoredPersona(principal.userId, {
            ...persona,
            enrolledClassIds: [...persona.enrolledClassIds, cls.classId],
          })
          cls.memberCount += 1
        }
        const members = this.db.classMembers[cls.classId] ?? []
        if (!members.some((m) => m.userId === principal.userId)) {
          members.push({
            userId: principal.userId,
            displayName: principal.displayName,
            email: principal.email,
            roleInClass: "LEARNER",
            status: "ACTIVE",
            joinedAt: this.getServerNowIso(),
          })
          this.db.classMembers[cls.classId] = members
        }
        this.saveDb()
        return { ...structuredClone(cls), myMembershipStatus: "ACTIVE" }
      }

      const members = this.db.classMembers[cls.classId] ?? []
      if (!members.some((m) => m.userId === principal.userId)) {
        members.push({
          userId: principal.userId,
          displayName: principal.displayName,
          email: principal.email,
          roleInClass: "LEARNER",
          status: "PENDING",
          joinedAt: this.getServerNowIso(),
        })
        this.db.classMembers[cls.classId] = members
      }
      this.saveDb()
      return { ...structuredClone(cls), myMembershipStatus: "PENDING" }
    },

    createClass: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R03", "R05"])) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Giảng viên (R03) hoặc Quản trị viên được tạo lớp.")
      }
      const code = `LAB-${Math.floor(100 + Math.random() * 900)}`
      const created: ClassroomSummary = {
        classId: `cls-${Date.now().toString(36)}`,
        code,
        nameVi: input.nameVi.trim(),
        subjectVi: input.subjectVi.trim(),
        instructorId: principal.userId,
        instructorName: principal.displayName,
        status: "OPEN",
        memberCount: 1,
        joinPolicy: input.joinPolicy,
        inviteCode: code.replace("-", ""),
        myMembershipStatus: "ACTIVE",
      }
      this.db.classes.unshift(created)
      const persona = this.db.personas[principal.userId as DemoPersonaId]
      if (persona) {
        this.db.personas[principal.userId as DemoPersonaId] = {
          ...persona,
          managedClassIds: [...persona.managedClassIds, created.classId],
        }
      }
      this.saveDb()
      return structuredClone(created)
    },

    listClassMembers: async (classId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!principal.managedClassIds.includes(classId) && !hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ giảng viên phụ trách lớp được xem danh sách thành viên.")
      }
      return structuredClone(this.db.classMembers[classId] ?? [])
    },

    updateMemberStatus: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!principal.managedClassIds.includes(input.classId) && !hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền cập nhật thành viên lớp này.")
      }
      const list = this.db.classMembers[input.classId] ?? []
      const member = list.find((m) => m.userId === input.userId)
      if (!member) {
        throw new ApiError(404, "MEMBER_NOT_FOUND", "Không tìm thấy thành viên trong lớp.")
      }
      if (member.roleInClass === "INSTRUCTOR" && input.status === "REMOVED") {
        throw new ApiError(400, "LAST_INSTRUCTOR_PROTECTED", "Lớp phải giữ ít nhất một giảng viên phụ trách.")
      }

      const prevStatus = member.status
      member.status = input.status

      const cls = this.db.classes.find((c) => c.classId === input.classId)
      const targetPersona = this.getStoredPersona(input.userId)
      if (input.status === "ACTIVE" && prevStatus !== "ACTIVE") {
        if (targetPersona && !targetPersona.enrolledClassIds.includes(input.classId)) {
          this.setStoredPersona(input.userId, {
            ...targetPersona,
            enrolledClassIds: [...targetPersona.enrolledClassIds, input.classId],
          })
        }
        if (cls) {
          cls.memberCount += 1
        }
      } else if (input.status === "REMOVED" && prevStatus !== "REMOVED") {
        if (targetPersona && targetPersona.enrolledClassIds.includes(input.classId)) {
          this.setStoredPersona(input.userId, {
            ...targetPersona,
            enrolledClassIds: targetPersona.enrolledClassIds.filter((id) => id !== input.classId),
          })
        }
        if (cls && prevStatus === "ACTIVE") {
          cls.memberCount = Math.max(1, cls.memberCount - 1)
        }
      }

      this.appendAudit(
        principal,
        `CLASS_MEMBER_${input.status}`,
        "ClassMember",
        `${input.classId}:${input.userId}`,
        input.status === "REMOVED"
          ? "Thu hồi tư cách thành viên lớp học."
          : "Phê duyệt tư cách thành viên lớp học.",
      )
      this.saveDb()
      return structuredClone(member)
    },

    listAssignments: async (classId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      return structuredClone(
        this.db.assignments.filter((a) => {
          if (classId && a.classId !== classId) return false
          return this.hasClassReadAccess(principal, a.classId)
        }),
      )
    },

    createAssignment: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!principal.managedClassIds.includes(input.classId) && !hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ giảng viên phụ trách lớp mới được giao nhiệm vụ.")
      }
      if (Date.parse(input.dueAt) < Date.parse(input.openAt)) {
        throw new ApiError(400, "INVALID_SCHEDULE", "Hạn nộp phải sau thời điểm mở nhận bài.")
      }
      if (Date.parse(input.closeAt) < Date.parse(input.dueAt)) {
        throw new ApiError(400, "INVALID_SCHEDULE", "Thời điểm đóng nhận bài phải lớn hơn hoặc bằng hạn nộp.")
      }
      const cls = this.db.classes.find((c) => c.classId === input.classId)
      const lesson = this.db.lessons.find((l) => l.labCode === input.labCode)
      if (!lesson || lesson.status !== "PUBLISHED") {
        throw new ApiError(
          400,
          "LESSON_NOT_PUBLISHED",
          "Chỉ được giao nhiệm vụ gắn với phiên bản học liệu đang xuất bản.",
        )
      }
      const parsedAttempts =
        typeof input.maxAttempts === "number" && Number.isFinite(input.maxAttempts)
          ? Math.min(10, Math.max(1, Math.trunc(input.maxAttempts)))
          : 2
      const created: AssignmentRecord = {
        assignmentId: `ASN-${input.labCode}-${Date.now().toString(36).toUpperCase()}`,
        classId: input.classId,
        classNameVi: cls?.nameVi ?? input.classId,
        titleVi: input.titleVi.trim(),
        labCode: input.labCode,
        pinnedLessonVersion: lesson.version,
        stableObjectiveId: lesson.stableObjectiveId,
        status: "OPEN",
        openAt: input.openAt,
        dueAt: input.dueAt,
        closeAt: input.closeAt,
        allowLate: input.allowLate,
        maxAttempts: parsedAttempts,
        usedAttempts: 0,
        aiPolicy: input.aiPolicy,
        rubric: [
          {
            criterionId: "CRIT-1",
            titleVi: "Bằng chứng số liệu xác thực",
            descriptionVi: "Đính kèm mốc đo hợp lệ từ mô phỏng.",
            maxPoints: 5,
          },
          {
            criterionId: "CRIT-2",
            titleVi: "Phân tích và giải thích khoa học",
            descriptionVi: "Trình bày chính xác mối quan hệ giữa các đại lượng.",
            maxPoints: 5,
          },
        ],
        mySubmissionStatus: "NOT_SUBMITTED",
      }
      this.db.assignments.unshift(created)
      this.saveDb()
      return structuredClone(created)
    },

    submitReport: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      // Idempotency deduplication (BR12 / NFR04 / AT06)
      const existing = this.db.submissions.find(
        (s) => s.idempotencyKey === input.idempotencyKey && s.learnerId === principal.userId,
      )
      if (existing) {
        return structuredClone(existing)
      }

      if (this.getFaults().networkSubmitDrop) {
        throw new ApiError(
          503,
          "NETWORK_TIMEOUT",
          "Không nhận được xác nhận từ máy chủ. Bản nháp vẫn được giữ — hãy nhấn gửi lại (cùng khóa chống trùng).",
        )
      }

      const assignment = this.db.assignments.find((a) => a.assignmentId === input.assignmentId)
      if (!assignment || !this.hasClassReadAccess(principal, assignment.classId)) {
        throw new ApiError(403, "FORBIDDEN", "Bạn không thuộc phạm vi lớp được giao nhiệm vụ này.")
      }
      if (assignment.status !== "OPEN") {
        throw new ApiError(400, "ASSIGNMENT_NOT_OPEN", "Nhiệm vụ hiện không ở trạng thái mở nhận bài.")
      }

      const nowMs = Date.now()
      const openMs = Date.parse(assignment.openAt)
      const dueMs = Date.parse(assignment.dueAt)
      const closeMs = Date.parse(assignment.closeAt)
      if (!Number.isNaN(openMs) && nowMs < openMs) {
        throw new ApiError(400, "ASSIGNMENT_NOT_OPEN_YET", "Chưa đến thời điểm mở nhận bài theo đồng hồ máy chủ.")
      }
      if (nowMs > closeMs) {
        throw new ApiError(400, "SUBMISSION_CLOSED", "Đã quá thời điểm đóng nhận bài theo đồng hồ máy chủ.")
      }
      const isLate = nowMs > dueMs
      if (isLate && !assignment.allowLate) {
        throw new ApiError(400, "LATE_NOT_ALLOWED", "Nhiệm vụ không cho phép nộp muộn sau hạn nộp.")
      }
      if (!input.commentaryVi.trim()) {
        throw new ApiError(400, "COMMENTARY_REQUIRED", "Bắt buộc nhập phân tích và nhận xét thực nghiệm.")
      }
      for (const runId of input.attachedRunIds) {
        const matchedTrial = this.db.trials.find((t) => t.runId === runId)
        if (!matchedTrial || matchedTrial.labCode !== assignment.labCode) {
          throw new ApiError(
            400,
            "INVALID_ATTACHED_RUN",
            `Mốc đo đính kèm "${runId}" không hợp lệ hoặc không thuộc bài thí nghiệm ${assignment.labCode}.`,
          )
        }
      }

      const priorCount = this.db.submissions.filter(
        (s) => s.assignmentId === assignment.assignmentId && s.learnerId === principal.userId,
      ).length
      if (priorCount >= assignment.maxAttempts) {
        throw new ApiError(
          400,
          "MAX_ATTEMPTS_EXCEEDED",
          `Bạn đã sử dụng tối đa ${assignment.maxAttempts} lượt nộp cho nhiệm vụ này.`,
        )
      }

      const submission: SubmissionRecord = {
        submissionId: `SUB-${assignment.labCode}-${Date.now().toString(36).toUpperCase()}`,
        receiptId: `RCP-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
        idempotencyKey: input.idempotencyKey,
        revision: priorCount + 1,
        assignmentId: assignment.assignmentId,
        assignmentTitleVi: assignment.titleVi,
        classId: assignment.classId,
        learnerId: principal.userId,
        learnerName: principal.displayName,
        labCode: assignment.labCode,
        pinnedLessonVersion: assignment.pinnedLessonVersion,
        attachedRunIds: [...input.attachedRunIds],
        commentaryVi: input.commentaryVi.trim(),
        submittedAt: this.getServerNowIso(),
        isLate,
        status: "SUBMITTED",
      }
      this.db.submissions.unshift(submission)
      assignment.usedAttempts += 1
      assignment.mySubmissionStatus = isLate ? "LATE" : "SUBMITTED"
      this.saveDb()
      return structuredClone(submission)
    },

    listSubmissions: async (classId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const isStaff = hasRole(principal, ["R03", "R05"])

      return this.db.submissions
        .filter((s) => {
          if (classId && s.classId !== classId) return false
          if (isStaff) {
            return hasRole(principal, "R05") || principal.managedClassIds.includes(s.classId)
          }
          // Learner sees strictly their own submissions (AT01 / BR02)
          return s.learnerId === principal.userId
        })
        .map((s) => {
          const copy = structuredClone(s)
          // Mask un-RELEASED grades from learners completely (BR13 / BR28 / AT15)
          if (!isStaff && copy.grade && copy.grade.status !== "RELEASED") {
            delete copy.grade
          }
          return copy
        })
    },

    gradeSubmission: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const sub = this.db.submissions.find((s) => s.submissionId === input.submissionId)
      if (!sub) {
        throw new ApiError(404, "SUBMISSION_NOT_FOUND", "Không tìm thấy bài nộp.")
      }
      if (!principal.managedClassIds.includes(sub.classId)) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ giảng viên phụ trách lớp được chấm bài.")
      }
      const wasReleased = sub.grade?.status === "RELEASED"
      if (wasReleased && !input.releaseNow) {
        throw new ApiError(
          400,
          "CANNOT_UNRELEASE_GRADE",
          "Không thể hạ điểm đã công bố về trạng thái bản nháp.",
        )
      }
      if (wasReleased && !input.revisionReasonVi?.trim()) {
        throw new ApiError(400, "REASON_REQUIRED", "Sửa điểm đã công bố bắt buộc phải nhập lý do.")
      }

      const assignment = this.db.assignments.find((a) => a.assignmentId === sub.assignmentId)
      const rubricCriteria = assignment?.rubric ?? []
      const sanitizedScores: Record<string, number> = {}
      let totalScore = 0
      if (rubricCriteria.length > 0) {
        const validIds = new Set(rubricCriteria.map((c) => c.criterionId))
        for (const submittedKey of Object.keys(input.criteriaScores)) {
          if (!validIds.has(submittedKey)) {
            throw new ApiError(
              400,
              "INVALID_RUBRIC_SCORE",
              `Tiêu chí rubric "${submittedKey}" không thuộc cấu trúc chấm của bài tập này.`,
            )
          }
        }
        for (const criterion of rubricCriteria) {
          const val = input.criteriaScores[criterion.criterionId]
          if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > criterion.maxPoints) {
            throw new ApiError(
              400,
              "INVALID_RUBRIC_SCORE",
              `Điểm tiêu chí "${criterion.titleVi}" phải nằm trong khoảng [0; ${criterion.maxPoints}].`,
            )
          }
          sanitizedScores[criterion.criterionId] = val
          totalScore += val
        }
      } else {
        for (const [key, val] of Object.entries(input.criteriaScores)) {
          if (typeof val !== "number" || !Number.isFinite(val) || val < 0) {
            throw new ApiError(400, "INVALID_RUBRIC_SCORE", "Điểm tiêu chí rubric không hợp lệ.")
          }
          sanitizedScores[key] = val
          totalScore += val
        }
      }

      const maxScore = rubricCriteria.reduce((sum, c) => sum + c.maxPoints, 0) || 10
      totalScore = Number(totalScore.toFixed(2))
      const nextRevision = (sub.grade?.gradeRevision ?? 0) + 1
      const nowIso = this.getServerNowIso()

      sub.grade = {
        gradeRevision: nextRevision,
        status: input.releaseNow ? "RELEASED" : "DRAFT",
        criteriaScores: sanitizedScores,
        totalScore,
        maxScore,
        feedbackVi: input.feedbackVi.trim(),
        gradedByName: principal.displayName,
        releasedAt: input.releaseNow ? nowIso : undefined,
        revisionReasonVi: input.revisionReasonVi?.trim(),
      }
      sub.status = input.releaseNow ? "RELEASED" : "GRADED"

      if (assignment) {
        assignment.mySubmissionStatus = input.releaseNow ? "RELEASED" : "GRADED_DRAFT"
      }

      if (input.releaseNow) {
        this.appendAudit(
          principal,
          wasReleased ? "GRADE_REVISED" : "GRADE_RELEASED",
          "Submission",
          sub.submissionId,
          input.revisionReasonVi?.trim() || "Phát hành kết quả chấm theo rubric.",
        )

        // Append-only MASTERY XP ledger projection on RELEASED grade/regrade (AT14 / AT15 / BR28-29)
        const objectiveId = assignment?.stableObjectiveId ?? `OBJ-${sub.labCode}`
        const masteryPass = maxScore > 0 && totalScore / maxScore >= 0.8
        const priorMasteryEntries = this.db.xpLedger.filter(
          (e) =>
            e.learnerId === sub.learnerId &&
            e.stableObjectiveId === objectiveId &&
            e.milestoneType === "MASTERY",
        )
        const currentMasteryNet = computeNetXp(priorMasteryEntries)
        const masteryXp = this.db.rewardPolicy.masteryXp

        if (masteryPass && currentMasteryNet === 0) {
          const hasPriorReversal = priorMasteryEntries.some((e) => e.entryType === "REVERSAL")
          this.db.xpLedger.push({
            entryId: `LED-${String(this.db.xpLedger.length + 1).padStart(3, "0")}`,
            eventId: `EVT-${sub.submissionId}-MAST-REV${nextRevision}`,
            learnerId: sub.learnerId,
            programId: "PROG-STEM-2026",
            stableObjectiveId: objectiveId,
            objectiveTitleVi: `${sub.labCode} · ${sub.assignmentTitleVi}`,
            milestoneType: "MASTERY",
            entryType: hasPriorReversal ? "RESTORE" : "CREDIT",
            deltaXp: masteryXp,
            ruleVersion: this.db.rewardPolicy.ruleVersion,
            evidenceRoute: "/progress",
            evidenceLabelVi: `Rubric Rev #${nextRevision} (${totalScore}/${maxScore} RELEASED)`,
            reasonVi: hasPriorReversal
              ? "Khôi phục quyền thưởng thành thạo sau phúc khảo hợp lệ."
              : "Đạt ngưỡng thành thạo rubric (≥ 80%) khi công bố điểm.",
            activityAt: sub.submittedAt,
            releasedAt: nowIso,
            ledgerRecordedAt: nowIso,
          })
        } else if (!masteryPass && currentMasteryNet > 0) {
          this.db.xpLedger.push({
            entryId: `LED-${String(this.db.xpLedger.length + 1).padStart(3, "0")}`,
            eventId: `EVT-${sub.submissionId}-MAST-REV${nextRevision}-REVERSAL`,
            learnerId: sub.learnerId,
            programId: "PROG-STEM-2026",
            stableObjectiveId: objectiveId,
            objectiveTitleVi: `${sub.labCode} · ${sub.assignmentTitleVi}`,
            milestoneType: "MASTERY",
            entryType: "REVERSAL",
            deltaXp: -currentMasteryNet,
            ruleVersion: this.db.rewardPolicy.ruleVersion,
            evidenceRoute: "/progress",
            evidenceLabelVi: `Phúc khảo đợt #${nextRevision} (${totalScore}/${maxScore} đã công bố)`,
            reasonVi:
              input.revisionReasonVi?.trim() ||
              "Bút toán thu hồi XP thành thạo do điểm sau phúc khảo dưới ngưỡng 80%.",
            activityAt: sub.submittedAt,
            releasedAt: nowIso,
            ledgerRecordedAt: nowIso,
          })
        }
      }
      this.saveDb()
      return structuredClone(sub)
    },
  }

  // ==========================================================================
  // M07 — AI MISCONCEPTION COACH (ALL 7 CODES), RAG TUTOR & AI OPS
  // ==========================================================================
  aiIntegration: VirtualLabApiClient["aiIntegration"] = {
    predictMisconception: async (input: AiPredictionRequest): Promise<AiPredictionResponse> => {
      await this.delay()
      this.requireAuthenticated()
      const faults = this.getFaults()
      const activeModel =
        this.db.aiModels.find((m) => m.status === "ACTIVE") ?? this.db.aiModels[0]!
      const tokens = estimatePhoBertTokens(input.explanationVi)

      const baseMeta = {
        predictionId: `PRED-${Date.now().toString().slice(-5)}`,
        requestId: `REQ-${Date.now().toString(36)}`,
        labCode: input.labCode,
        questionId: input.questionId,
        modelVersion: activeModel.modelVersion,
        datasetVersion: activeModel.datasetVersion,
        labelSchemaVersion: activeModel.labelSchemaVersion,
        estimatedTokens: tokens,
      }

      // 1. POLICY_BLOCKED (AT07 / BR18)
      if (faults.aiPolicyBlocked || input.assignmentAiPolicy === "DISABLED_FOR_ASSESSMENT") {
        return {
          ...baseMeta,
          reasonCode: "POLICY_BLOCKED",
          label: null,
          confidence: null,
          abstained: true,
          feedbackTemplateId: null,
          templateVersion: null,
          feedbackVi:
            "Trợ lý AI đang tắt theo chính sách của bài đánh giá này. Bạn vẫn tiếp tục làm và nộp bài bình thường.",
        }
      }

      // 2. MODEL_UNAVAILABLE (NFR07 / NFR09 / AT08)
      if (faults.aiModelUnavailable) {
        return {
          ...baseMeta,
          reasonCode: "MODEL_UNAVAILABLE",
          label: null,
          confidence: null,
          abstained: true,
          feedbackTemplateId: null,
          templateVersion: null,
          feedbackVi:
            "Dịch vụ phân tích AI tạm thời gián đoạn hoặc quá thời gian phản hồi (5 giây). Bạn có thể tham khảo hướng dẫn bài học và nộp bài bình thường.",
        }
      }

      // 3. UNSUPPORTED_LESSON (Pilot scope: BIO01, BIO02, PHY01 only)
      if (!PILOT_AI_LABS.has(input.labCode)) {
        return {
          ...baseMeta,
          reasonCode: "UNSUPPORTED_LESSON",
          label: null,
          confidence: null,
          abstained: true,
          feedbackTemplateId: null,
          templateVersion: null,
          feedbackVi: `Bài ${input.labCode} chưa nằm trong phạm vi nhãn đã kiểm định của PhoBERT pilot (hiện hỗ trợ BIO01, BIO02, PHY01). Hãy đối chiếu bảng số liệu đo và phần giả định mô hình.`,
        }
      }

      // 4. INPUT_TOO_LONG (PhoBERT 256-token guard — Ch. 7.3)
      if (tokens > 256) {
        return {
          ...baseMeta,
          reasonCode: "INPUT_TOO_LONG",
          label: null,
          confidence: null,
          abstained: true,
          feedbackTemplateId: null,
          templateVersion: null,
          feedbackVi:
            "Lời giải thích vượt giới hạn 256 token của PhoBERT-base. Hệ thống không tự cắt bớt nội dung — hãy cô đọng lại thành 1–3 câu tập trung vào quy luật chính.",
        }
      }

      // 5. INSUFFICIENT_INPUT
      const text = input.explanationVi.trim().toLowerCase()
      const isBioLab = input.labCode === "BIO01" || input.labCode === "BIO02"
      if (text.length < 12) {
        return {
          ...baseMeta,
          reasonCode: "INSUFFICIENT_INPUT",
          label: null,
          confidence: null,
          abstained: true,
          feedbackTemplateId: null,
          templateVersion: null,
          feedbackVi: isBioLab
            ? "Nội dung còn quá ngắn để phân tích lỗi khái niệm. Hãy nêu rõ tên bào quan, đặc điểm cấu trúc và chức năng sinh học tương ứng trong tế bào."
            : "Nội dung còn quá ngắn để phân tích lỗi khái niệm. Hãy nêu rõ đại lượng nào thay đổi và kéo theo kết quả nào trong thí nghiệm.",
        }
      }

      // 6. LOW_CONFIDENCE (Abstain — BR19 / AT08)
      if (faults.aiLowConfidence || text.includes("không biết") || text.includes("test lạ")) {
        return {
          ...baseMeta,
          reasonCode: "LOW_CONFIDENCE",
          label: null,
          confidence: 0.48,
          abstained: true,
          feedbackTemplateId: "TPL-ABSTAIN-GEN",
          templateVersion: "tpl-v1.0",
          feedbackVi:
            "Chưa đủ cơ sở kết luận chắc chắn cho câu trả lời này. Hãy đối chiếu trực tiếp với bảng số liệu vừa đo hoặc gửi câu hỏi cho giảng viên.",
        }
      }

      // 7. OK — Heuristic classification over the 6 canonical SP27SE068 pilot labels
      let label: AiMisconceptionLabel = "INCOMPLETE_REASONING"
      let feedbackVi =
        "Lời giải thích đã đúng hướng ban đầu nhưng còn thiếu lập luận liên kết trực tiếp giữa tham số đầu vào và đại lượng đo. Hãy nêu rõ đại lượng nào được giữ cố định."
      let recommendedSectionVi = "Mục 2: Quy trình khảo sát & bảng số liệu"

      if (input.labCode === "PHY01") {
        if (
          (text.includes("tăng điện trở") || text.includes("tăng r")) &&
          (text.includes("dòng điện tăng") || text.includes("i tăng"))
        ) {
          label = "CURRENT_RESISTANCE_CONFUSION"
          feedbackVi =
            "Cẩn thận nhầm lẫn giữa điện trở R và cường độ dòng điện I: theo I = U/R, khi giữ U cố định thì điện trở R càng lớn sẽ càng cản trở dòng điện nên I phải giảm."
          recommendedSectionVi = "PHY01 · So sánh mốc R = 100 Ω và R = 200 Ω"
        } else if (
          text.includes("hiệu điện thế") &&
          text.includes("tỷ lệ nghịch") &&
          text.includes("dòng")
        ) {
          label = "CURRENT_VOLTAGE_CONFUSION"
          feedbackVi =
            "Kiểm tra lại vai trò hiệu điện thế U: với điện trở thuần R cố định, I tỷ lệ thuận với U (tăng U làm tăng I), không phải tỷ lệ nghịch."
          recommendedSectionVi = "PHY01 · Đồ thị tuyến tính I theo U"
        } else if (
          (text.includes("tỷ lệ thuận") || text.includes("tỉ lệ thuận") || text.includes("giảm")) &&
          (text.includes("u/r") || text.includes("điện trở") || text.includes("hiệu điện thế"))
        ) {
          label = "CORRECT_EXPLANATION"
          feedbackVi =
            "Giải thích hợp lý và bám sát định luật Ohm I = U/R. Bạn có thể đính kèm thêm 2 mốc đo xác thực làm bằng chứng trong báo cáo thực hành."
          recommendedSectionVi = "Hoàn tất báo cáo thực hành"
        }
      } else {
        const structureId = resolveBioStructureId(input)
        const bioHint = structureId ? BIO_INCOMPLETE_HINTS[structureId] : undefined
        feedbackVi =
          bioHint?.feedbackVi ??
          "Lời giải thích đã đúng hướng ban đầu nhưng cần gắn kết cụ thể hơn giữa đặc điểm cấu tạo quan sát được trên mô hình 3D và chức năng sinh học tương ứng của bào quan đang xét."
        recommendedSectionVi =
          bioHint?.recommendedSectionVi ??
          (input.labCode === "BIO02"
            ? "BIO02 · Cấu trúc & chức năng bào quan tế bào thực vật"
            : "BIO01 · Cấu trúc & chức năng bào quan tế bào động vật")

        if (
          (text.includes("động vật") && text.includes("lục lạp")) ||
          (text.includes("thực vật") && text.includes("không có ti thể"))
        ) {
          label = "CELL_TYPE_CONFUSION"
          feedbackVi =
            "Lưu ý phân biệt loại tế bào: tế bào động vật không có lục lạp và thành cellulose; ngược lại, tế bào thực vật có cả lục lạp (quang hợp) lẫn ti thể (hô hấp tế bào)."
          recommendedSectionVi = "BIO02 · Bảng đối chiếu đặc trưng thực vật"
        } else if (
          (text.includes("ti thể") && text.includes("quang hợp")) ||
          (text.includes("golgi") && text.includes("atp")) ||
          (structureId === "NUC-01" && (text.includes("atp") || text.includes("quang hợp")))
        ) {
          label = "ORGANELLE_FUNCTION_CONFUSION"
          feedbackVi =
            structureId === "NUC-01"
              ? "Kiểm tra lại chức năng Nhân tế bào (NUC-01): Nhân lưu trữ ADN và điều khiển phiên mã di truyền; hoạt động tạo ATP thuộc về Ti thể (MIT-02)."
              : "Kiểm tra lại cặp cấu trúc–chức năng: Ti thể (MIT-02) đảm nhận hô hấp tạo ATP, Lục lạp (CHL-02) thực hiện quang hợp, còn Bộ máy Golgi (GOL-03) đóng gói và vận chuyển protein."
          recommendedSectionVi =
            structureId === "NUC-01"
              ? "BIO01 · Nhân tế bào (NUC-01) & Vật chất di truyền"
              : "BIO01 · Chú giải bào quan MIT-02 & GOL-03"
        } else if (
          (structureId === "NUC-01" &&
            (text.includes("adn") || text.includes("dna") || text.includes("màng nhân") || text.includes("di truyền"))) ||
          (structureId === "MIT-02" &&
            text.includes("atp") &&
            (text.includes("mào") || text.includes("cristae") || text.includes("màng trong") || text.includes("hô hấp"))) ||
          (structureId === "GOL-03" && (text.includes("đóng gói") || text.includes("vận chuyển") || text.includes("protein"))) ||
          (structureId === "ER-04" && text.includes("ribosome") && text.includes("protein")) ||
          (structureId === "MEM-05" && (text.includes("phospholipid") || text.includes("chọn lọc") || text.includes("trao đổi chất"))) ||
          (structureId === "LYS-06" && (text.includes("enzyme") || text.includes("thủy phân") || text.includes("phân giải"))) ||
          (structureId === "CW-01" && text.includes("cellulose")) ||
          (structureId === "CHL-02" && text.includes("quang hợp") && (text.includes("diệp lục") || text.includes("hóa năng") || text.includes("quang năng"))) ||
          (structureId === "VAC-03" && (text.includes("trương") || text.includes("áp suất"))) ||
          (!structureId &&
            (text.includes("atp") ||
              text.includes("quang hợp") ||
              text.includes("cellulose") ||
              text.includes("adn") ||
              text.includes("protein")))
        ) {
          label = "CORRECT_EXPLANATION"
          feedbackVi =
            "Lập luận rõ ràng, liên kết đúng cấu trúc bào quan với chức năng sinh học đã được kiểm duyệt."
          recommendedSectionVi = "Tiếp tục chế độ Kiểm tra nhận diện 3D"
        }
      }

      return {
        ...baseMeta,
        reasonCode: "OK",
        label,
        confidence: 0.89,
        abstained: false,
        feedbackTemplateId: `TPL-${label}`,
        templateVersion: "tpl-v1.0",
        feedbackVi,
        recommendedSectionVi,
      }
    },

    askRagTutor: async (input): Promise<AiRagResponse> => {
      await this.delay()
      this.requireAuthenticated()
      const faults = this.getFaults()
      const meta = {
        requestId: `RAG-${Date.now().toString(36)}`,
        llmVersion: "Qwen/Qwen3-4B (Demo Stub)",
        retrieverVersion: "intfloat/multilingual-e5-base",
        corpusIndexVersion: "corpus-approved-lessons-v1.0",
      }
      if (faults.aiPolicyBlocked || input.assignmentAiPolicy === "DISABLED_FOR_ASSESSMENT") {
        return {
          ...meta,
          status: "POLICY_BLOCKED",
          answerVi: "Trợ lý hỏi đáp học liệu tạm tắt trong thời gian làm bài đánh giá.",
          citations: [],
        }
      }
      if (faults.aiModelUnavailable) {
        return {
          ...meta,
          status: "MODEL_UNAVAILABLE",
          answerVi: "Dịch vụ hỏi đáp AI tạm gián đoạn. Câu hỏi của bạn được giữ nguyên để thử lại sau.",
          citations: [],
        }
      }
      const lesson = this.db.lessons.find((l) => l.labCode === input.labCode)
      if (!lesson) {
        return {
          ...meta,
          status: "INSUFFICIENT_CONTEXT",
          answerVi: "Chưa tìm thấy đoạn học liệu đã duyệt phù hợp — gợi ý hỏi trực tiếp giảng viên.",
          citations: [],
        }
      }
      return {
        ...meta,
        status: "OK",
        answerVi: `Dựa trên học liệu đã duyệt của ${lesson.titleVi} (${lesson.version}): ${lesson.theoryVi[0] ?? lesson.summaryVi} Lưu ý giới hạn mô hình: ${lesson.assumptionsAndLimitsVi[0] ?? ""}`,
        citations: [
          {
            chunkId: `CHK-${lesson.labCode}-01`,
            lessonCode: lesson.labCode,
            lessonVersion: lesson.version,
            sectionTitleVi: "Kiến thức nền & Giả định mô hình",
            excerptVi: lesson.theoryVi[0] ?? lesson.summaryVi,
          },
        ],
      }
    },

    listDatasets: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R06", "R05", "R03"])) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Người phụ trách AI / Giảng viên phân công được xem dataset.")
      }
      return structuredClone(SEED_AI_DATASETS)
    },

    listTrainingRuns: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R06", "R05", "R03"])) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền xem lịch sử huấn luyện AI.")
      }
      return structuredClone(SEED_AI_TRAINING_RUNS)
    },

    listModelVersions: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, ["R06", "R05", "R03"])) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền xem danh mục phiên bản mô hình AI.")
      }
      return structuredClone(this.db.aiModels)
    },

    activateModelVersion: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "ai.release")) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "Chỉ Quản trị viên có quyền phát hành AI mới được kích hoạt hoặc khôi phục mô hình.",
        )
      }
      const target = this.db.aiModels.find((m) => m.modelVersion === input.modelVersion)
      if (!target) {
        throw new ApiError(404, "MODEL_NOT_FOUND", "Không tìm thấy phiên bản mô hình.")
      }
      if (target.status !== "VALIDATED" && target.status !== "INACTIVE") {
        throw new ApiError(
          400,
          "MODEL_NOT_VALIDATED",
          "Chỉ phiên bản đã kiểm định mới được kích hoạt phục vụ.",
        )
      }
      for (const m of this.db.aiModels) {
        if (m.status === "ACTIVE") m.status = "INACTIVE"
      }
      target.status = "ACTIVE"
      target.updatedAt = this.getServerNowIso()
      this.appendAudit(principal, "AI_MODEL_ACTIVATED", "ModelVersion", target.modelVersion, input.reasonVi)
      this.saveDb()
      return structuredClone(target)
    },
  }

  private hydratePostForCaller(
    post: BlogPostRecord,
    principal: SessionPrincipal,
  ): BlogPostRecord {
    const copy = structuredClone(post)
    const bookmarks = this.db.bookmarkedByUser[principal.userId] ?? []
    copy.userBookmarked = bookmarks.includes(post.postId)

    const helpfulKeys = this.db.helpfulByUserRev[principal.userId] ?? []
    const revNum = post.publishedRevision?.revisionNumber
    copy.userMarkedHelpful = revNum ? helpfulKeys.includes(`${post.postId}:rev${revNum}`) : false

    const workingClassId =
      post.workingRevision?.proposedAudience === "CLASS" ? post.workingRevision.classId : undefined
    const canSeeWorking =
      post.authorId === principal.userId ||
      hasScopedPermission(principal, "blog.moderate") ||
      (post.workingRevision?.status === "IN_REVIEW" &&
        hasScopedPermission(principal, "blog.review", workingClassId))
    if (!canSeeWorking) {
      delete copy.workingRevision
    }
    return copy
  }

  // ==========================================================================
  // M09 — GAMIFICATION
  // ==========================================================================
  gamification: VirtualLabApiClient["gamification"] = {
    getMyProfile: async (): Promise<GamificationProfile> => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const entries = this.db.xpLedger.filter((e) => e.learnerId === principal.userId)
      const netXp = computeNetXp(entries)
      let currentLevel = SEED_LEVELS[0]!
      let nextLevel = SEED_LEVELS[1] ?? null
      for (let i = 0; i < SEED_LEVELS.length; i++) {
        const lvl = SEED_LEVELS[i]!
        if (netXp >= lvl.minXp) {
          currentLevel = lvl
          nextLevel = SEED_LEVELS[i + 1] ?? null
        }
      }

      const completedObjectives = new Set<string>()
      const masteredObjectives = new Set<string>()
      const byObjMilestone = new Map<string, XpLedgerEntry[]>()
      for (const e of entries) {
        const key = `${e.stableObjectiveId}::${e.milestoneType}`
        const list = byObjMilestone.get(key) ?? []
        list.push(e)
        byObjMilestone.set(key, list)
      }
      for (const [key, group] of byObjMilestone) {
        if (computeNetXp(group) > 0) {
          const [objId, mType] = key.split("::")
          if (mType === "COMPLETION" && objId) completedObjectives.add(objId)
          if (mType === "MASTERY" && objId) masteredObjectives.add(objId)
        }
      }

      const badges = SEED_BADGES.map((badge) => {
        let unlocked = false
        if (badge.badgeId === "BDG-FIRST-LAB") {
          unlocked = completedObjectives.size >= 1
        } else if (badge.badgeId === "BDG-CELL-ARCHITECT") {
          unlocked =
            masteredObjectives.has("OBJ-BIO01-ANIMAL-CELL") &&
            masteredObjectives.has("OBJ-BIO02-PLANT-CELL")
        } else if (badge.badgeId === "BDG-CIRCUIT-CALIBRATOR") {
          unlocked = masteredObjectives.has("OBJ-PHY01-OHM-LAW")
        } else if (badge.badgeId === "BDG-CHEM-ANALYST") {
          unlocked =
            masteredObjectives.has("OBJ-CHE01-PH-IDEAL") &&
            masteredObjectives.has("OBJ-CHE02-DILUTION")
        }
        return {
          ...structuredClone(badge),
          unlocked,
          unlockedAt: unlocked ? badge.unlockedAt ?? this.getServerNowIso() : undefined,
          evidenceLabelVi: unlocked ? badge.evidenceLabelVi : undefined,
        }
      })

      const hasSeededActivity = entries.length > 0
      const streakCalendar = hasSeededActivity
        ? structuredClone(SEED_STREAK_CALENDAR)
        : SEED_STREAK_CALENDAR.map((d) => ({
            dateIso: d.dateIso,
            qualified: false,
            activityCount: 0,
          }))

      return {
        learnerId: principal.userId,
        netXp,
        currentLevel,
        nextLevel,
        levels: SEED_LEVELS,
        projectionVersion: `proj-v${entries.length + 12}`,
        syncStatus: this.getFaults().xpWorkerPending ? "PENDING_RECONCILE" : "SYNCED",
        updatedAt: this.getServerNowIso(),
        badges,
        ledger: structuredClone(entries),
        currentStreakDays: hasSeededActivity ? 7 : 0,
        bestStreakDays: hasSeededActivity ? 7 : 0,
        dailyGoalActivities: this.db.dailyGoalByUser[principal.userId] ?? 1,
        timezone: "Asia/Ho_Chi_Minh",
        streakCalendar,
      }
    },

    updateDailyGoal: async (dailyGoalActivities) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const clamped = Math.trunc(dailyGoalActivities)
      if (!Number.isFinite(dailyGoalActivities) || clamped < 1 || clamped > 10) {
        throw new ApiError(
          400,
          "INVALID_DAILY_GOAL",
          "Mục tiêu mỗi ngày phải là số nguyên từ 1 đến 10 hoạt động.",
        )
      }
      this.db.dailyGoalByUser[principal.userId] = clamped
      this.saveDb()
      return this.gamification.getMyProfile()
    },

    listChallenges: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const userEnrollments = this.db.challengeEnrollmentsByUser[principal.userId] ?? {}
      return this.db.challenges
        .filter((c) => this.hasClassReadAccess(principal, c.classId))
        .map((c) => {
          const copy = structuredClone(c)
          const enr = userEnrollments[c.challengeId]
          if (enr) {
            copy.enrolled = true
            copy.joinedAt = enr.joinedAt
            if (copy.progressStatus === "NOT_ENROLLED") {
              copy.progressStatus = "ENROLLED"
            }
          } else {
            copy.enrolled = false
            copy.joinedAt = undefined
            copy.progressStatus = "NOT_ENROLLED"
            copy.objectives = copy.objectives.map((o) => ({ ...o, status: "NOT_STARTED" }))
          }
          return copy
        })
    },

    createChallenge: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "challenge.manage", input.classId)) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "Chỉ giảng viên có quyền quản lý thử thách trong lớp hoặc Quản trị viên mới được tạo thử thách.",
        )
      }
      if (!input.titleVi.trim() || !input.rewardBadgeTitleVi.trim()) {
        throw new ApiError(400, "INVALID_CHALLENGE", "Bắt buộc nhập tên thử thách và danh hiệu huy hiệu.")
      }
      if (Date.parse(input.endsAt) <= Date.parse(input.openAt)) {
        throw new ApiError(400, "INVALID_SCHEDULE", "Thời điểm kết thúc thử thách phải sau thời điểm mở.")
      }
      if (input.labCodes.length === 0) {
        throw new ApiError(400, "OBJECTIVES_REQUIRED", "Thử thách phải gắn ít nhất 1 bài thí nghiệm mục tiêu.")
      }

      const cls = this.db.classes.find((c) => c.classId === input.classId)
      const objectives = input.labCodes.map((code) => {
        const lesson = this.db.lessons.find((l) => l.labCode === code)
        return {
          stableObjectiveId: lesson?.stableObjectiveId ?? `OBJ-${code}`,
          labCode: code,
          titleVi: lesson ? `${code} · ${lesson.titleVi}` : code,
          status: "NOT_STARTED" as const,
        }
      })
      const created: ChallengeRecord = {
        challengeId: `CHG-${Date.now().toString(36).toUpperCase()}`,
        classId: input.classId,
        classNameVi: cls?.nameVi ?? input.classId,
        titleVi: input.titleVi.trim(),
        descriptionVi: input.descriptionVi.trim(),
        status: "OPEN",
        openAt: input.openAt,
        endsAt: input.endsAt,
        rewardBadgeTitleVi: input.rewardBadgeTitleVi.trim(),
        objectives,
        enrolled: false,
        progressStatus: "NOT_ENROLLED",
      }
      this.db.challenges.unshift(created)
      this.appendAudit(principal, "CHALLENGE_CREATED", "Challenge", created.challengeId, created.titleVi)
      this.saveDb()
      return structuredClone(created)
    },

    enrollChallenge: async (challengeId, idempotencyKey) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const challenge = this.db.challenges.find((c) => c.challengeId === challengeId)
      if (!challenge || !this.hasClassReadAccess(principal, challenge.classId)) {
        throw new ApiError(403, "FORBIDDEN", "Bạn không thuộc phạm vi lớp của thử thách này.")
      }
      if (challenge.status !== "OPEN") {
        throw new ApiError(400, "CHALLENGE_NOT_OPEN", "Thử thách hiện không ở trạng thái mở đăng ký.")
      }
      if (Date.now() > Date.parse(challenge.endsAt)) {
        throw new ApiError(400, "CHALLENGE_EXPIRED", "Thử thách đã kết thúc thời hạn tham gia.")
      }

      const userEnrollments = (this.db.challengeEnrollmentsByUser[principal.userId] ??= {})
      if (!userEnrollments[challengeId]) {
        userEnrollments[challengeId] = { joinedAt: this.getServerNowIso() }
        this.db.processedIdempotencyKeys[`challenge:${principal.userId}:${idempotencyKey}`] =
          challengeId
        this.saveDb()
      }

      const copy = structuredClone(challenge)
      copy.enrolled = true
      copy.joinedAt = userEnrollments[challengeId]!.joinedAt
      copy.progressStatus =
        copy.progressStatus === "NOT_ENROLLED" ? "ENROLLED" : copy.progressStatus
      return copy
    },

    getClassLeaderboard: async (classId): Promise<LeaderboardSnapshot> => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!this.hasClassReadAccess(principal, classId)) {
        throw new ApiError(403, "FORBIDDEN", "Không được phép xem bảng xếp hạng lớp ngoài phạm vi.")
      }
      const cls = this.db.classes.find((c) => c.classId === classId)
      const baseEntries = [
        {
          learnerId: "user-learner-vy",
          displayName: "Lê Khánh Vy",
          campaignScore: 60,
          completedMilestones: 4,
        },
        {
          learnerId: "user-learner-khang",
          displayName: "Trần Gia Khang",
          campaignScore: 50,
          completedMilestones: 3,
        },
        ...(principal.leaderboardOptIn
          ? [
              {
                learnerId: principal.userId,
                displayName: principal.displayName,
                campaignScore: 50,
                completedMilestones: 3,
              },
            ]
          : []),
      ].sort((a, b) => b.campaignScore - a.campaignScore)

      // Shared ranking on ties (1, 2, 2, 4 — BR33 / AT16)
      let currentRank = 1
      const ranked = baseEntries.map((item, idx) => {
        if (idx > 0 && item.campaignScore < baseEntries[idx - 1]!.campaignScore) {
          currentRank = idx + 1
        }
        return {
          ...item,
          rank: currentRank,
          isCurrentUser: item.learnerId === principal.userId,
        }
      })

      return {
        classId,
        classNameVi: cls?.nameVi ?? classId,
        campaignTitleVi: "Đợt thực hành Tuần 12 (Vật lý & Hóa học)",
        projectionVersion: "lb-proj-v4",
        updatedAt: this.getServerNowIso(),
        provisional: true,
        provisionalReasonVi:
          "Tạm tính — còn bài nộp CHE01 đang chờ giảng viên chấm và công bố kết quả.",
        currentUserOptedIn: principal.leaderboardOptIn,
        entries: ranked,
      }
    },

    listLedger: async (learnerId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "game.reconcile")) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "Chỉ Quản trị viên có quyền đối soát mới được truy xuất sổ cái XP toàn hệ thống.",
        )
      }
      const list = learnerId
        ? this.db.xpLedger.filter((e) => e.learnerId === learnerId)
        : this.db.xpLedger
      return structuredClone(list)
    },

    postReconciliationAdjustment: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "game.reconcile")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên có quyền đối soát mới được ghi bút toán bù.")
      }
      if (!input.reasonVi.trim()) {
        throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do đối soát sổ cái XP.")
      }
      const existing = this.db.xpLedger.find((e) => e.eventId === input.idempotencyKey)
      if (existing) return structuredClone(existing)

      // Enforce BR29 net invariant per (learner, stableObjectiveId, milestoneType): net ∈ {0, expectedXp}
      const expectedMilestoneXp =
        input.milestoneType === "MASTERY"
          ? this.db.rewardPolicy.masteryXp
          : this.db.rewardPolicy.completionXp
      const existingGroup = this.db.xpLedger.filter(
        (e) =>
          e.learnerId === input.learnerId &&
          e.stableObjectiveId === input.stableObjectiveId &&
          e.milestoneType === input.milestoneType,
      )
      const currentNet = computeNetXp(existingGroup)
      const netAfter = currentNet + input.deltaXp
      if (netAfter !== 0 && netAfter !== expectedMilestoneXp) {
        throw new ApiError(
          400,
          "LEDGER_INVARIANT_VIOLATION",
          `Vi phạm bất biến sổ cái XP: tổng ròng sau bút toán (${netAfter} XP) phải bằng 0 hoặc đúng mốc quy định (${expectedMilestoneXp} XP).`,
        )
      }

      const entry: XpLedgerEntry = {
        entryId: `LED-${String(this.db.xpLedger.length + 1).padStart(3, "0")}`,
        eventId: input.idempotencyKey,
        learnerId: input.learnerId,
        programId: "PROG-STEM-2026",
        stableObjectiveId: input.stableObjectiveId,
        objectiveTitleVi: input.stableObjectiveId,
        milestoneType: input.milestoneType,
        entryType: input.entryType,
        deltaXp: input.deltaXp,
        ruleVersion: this.db.rewardPolicy.ruleVersion,
        evidenceRoute: "/admin/gamification/reconcile",
        evidenceLabelVi: "Quyết định đối soát XP",
        reasonVi: input.reasonVi.trim(),
        activityAt: this.getServerNowIso(),
        releasedAt: this.getServerNowIso(),
        ledgerRecordedAt: this.getServerNowIso(),
      }
      this.db.xpLedger.push(entry)
      this.appendAudit(principal, "XP_RECONCILED", "XpLedger", entry.entryId, input.reasonVi.trim())
      this.saveDb()
      return structuredClone(entry)
    },

    saveRewardPolicyVersion: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "game.rules.manage")) {
        throw new ApiError(
          403,
          "FORBIDDEN",
          "Chỉ Quản trị viên có quyền quản lý quy tắc thưởng mới được cập nhật chính sách XP.",
        )
      }
      if (!input.reasonVi.trim()) {
        throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do ban hành phiên bản quy tắc thưởng.")
      }
      if (
        !Number.isFinite(input.completionXp) ||
        !Number.isFinite(input.masteryXp) ||
        input.completionXp <= 0 ||
        input.masteryXp <= 0
      ) {
        throw new ApiError(400, "INVALID_POLICY_XP", "Giá trị XP thưởng phải là số dương hợp lệ.")
      }
      const match = this.db.rewardPolicy.ruleVersion.match(/v(\d+)\.(\d+)/)
      const nextMinor = match ? Number(match[2]) + 1 : 1
      const nextVersion = `rule-v1.${nextMinor}`
      this.db.rewardPolicy = {
        ruleVersion: nextVersion,
        completionXp: Math.round(input.completionXp),
        masteryXp: Math.round(input.masteryXp),
        updatedByName: principal.displayName,
        updatedAt: this.getServerNowIso(),
        reasonVi: input.reasonVi.trim(),
      }
      this.appendAudit(
        principal,
        "REWARD_POLICY_UPDATED",
        "RewardPolicy",
        nextVersion,
        input.reasonVi.trim(),
      )
      this.saveDb()
      return structuredClone(this.db.rewardPolicy)
    },
  }

  // ==========================================================================
  // M10 — SCIENTIFIC BLOG & MODERATION
  // ==========================================================================
  blogModeration: VirtualLabApiClient["blogModeration"] = {
    listPosts: async (filters) => {
      await this.delay()
      const principal = this.getPrincipal()
      const hasGlobalModerate = hasScopedPermission(principal, "blog.moderate")

      return this.db.blogPosts
        .filter((post) => {
          if (filters?.includeMine && post.authorId === principal.userId) return true
          if (post.workingRevision?.status === "IN_REVIEW") {
            const rev = post.workingRevision
            const revClassId = rev.proposedAudience === "CLASS" ? rev.classId : undefined
            const canReviewThis =
              hasGlobalModerate || hasScopedPermission(principal, "blog.review", revClassId)
            if (canReviewThis) {
              if (filters?.audience && filters.audience !== "ALL" && rev.proposedAudience !== filters.audience) {
                return false
              }
              if (filters?.labCode && filters.labCode !== "ALL" && rev.linkedLabCode !== filters.labCode) {
                return false
              }
              if (filters?.categorySlug) {
                const cat = this.db.blogCategories.find((c) => c.slug === filters.categorySlug)
                const effectiveCatId = rev.proposedCategoryId ?? post.categoryId
                if (cat && effectiveCatId !== cat.categoryId) return false
              }
              if (filters?.query?.trim()) {
                const q = filters.query.trim().toLowerCase()
                const hay = `${rev.titleVi} ${rev.excerptVi}`.toLowerCase()
                if (!hay.includes(q)) return false
              }
              return true
            }
          }

          // Regular readers ONLY see ACTIVE posts with publishedRevision in permitted scope (BR38/39)
          if (post.postStatus !== "ACTIVE" || !post.publishedRevision) return false
          const aud = post.publishedRevision.proposedAudience
          if (aud === "CLASS") {
            const cid = post.publishedRevision.classId
            if (!cid || !this.hasClassReadAccess(principal, cid)) return false
          }
          if (filters?.audience && filters.audience !== "ALL" && aud !== filters.audience) {
            return false
          }
          if (filters?.labCode && filters.labCode !== "ALL") {
            if (post.publishedRevision.linkedLabCode !== filters.labCode) return false
          }
          if (filters?.categorySlug) {
            const cat = this.db.blogCategories.find((c) => c.slug === filters.categorySlug)
            if (cat && post.categoryId !== cat.categoryId) return false
          }
          if (filters?.query?.trim()) {
            const q = filters.query.trim().toLowerCase()
            const hay = `${post.publishedRevision.titleVi} ${post.publishedRevision.excerptVi}`.toLowerCase()
            if (!hay.includes(q)) return false
          }
          return true
        })
        .map((post) => this.hydratePostForCaller(post, principal))
    },

    getPostBySlug: async (slug) => {
      await this.delay()
      const principal = this.getPrincipal()
      const post = this.db.blogPosts.find((p) => p.slug === slug)
      if (!post) {
        throw new ApiError(404, "POST_NOT_FOUND", "Không tìm thấy bài viết.")
      }
      const isOwner = post.authorId === principal.userId
      const scopeClassId =
        post.publishedRevision?.proposedAudience === "CLASS"
          ? post.publishedRevision.classId
          : post.workingRevision?.proposedAudience === "CLASS"
            ? post.workingRevision.classId
            : undefined
      const isReviewer =
        hasScopedPermission(principal, "blog.review", scopeClassId) ||
        hasScopedPermission(principal, "blog.moderate")

      if (post.postStatus === "RETIRED" && !isOwner && !hasScopedPermission(principal, "blog.moderate")) {
        throw new ApiError(404, "POST_RETIRED", "Bài viết này đã được tác giả ngừng hiển thị.")
      }
      if (post.postStatus === "SUSPENDED" && !isReviewer) {
        throw new ApiError(403, "POST_SUSPENDED", "Bài viết hiện đang bị đình chỉ hiển thị.")
      }
      if (!post.publishedRevision && !isOwner && !isReviewer) {
        throw new ApiError(403, "FORBIDDEN", "Bản nháp riêng tư không được phép truy cập.")
      }
      if (
        post.publishedRevision?.proposedAudience === "CLASS" &&
        post.publishedRevision.classId &&
        !this.hasClassReadAccess(principal, post.publishedRevision.classId)
      ) {
        // Even author loses read access to CLASS post after leaving class (BR39 / AT21)
        throw new ApiError(
          403,
          "CLASS_ACCESS_REVOKED",
          "Bạn không còn quyền truy cập bài viết nội bộ lớp này.",
        )
      }

      return this.hydratePostForCaller(post, principal)
    },

    saveDraft: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.write")) {
        throw new ApiError(403, "FORBIDDEN", "Tài khoản chưa được cấp quyền soạn bài viết khoa học.")
      }
      const cleanHtml = sanitizeBlogHtml(input.contentHtml)
      const cat = this.db.blogCategories.find((c) => c.categoryId === input.categoryId)

      let resolvedClassName: string | undefined
      if (input.proposedAudience === "CLASS") {
        if (!input.classId || !this.hasClassReadAccess(principal, input.classId)) {
          throw new ApiError(
            403,
            "CLASS_ACCESS_REQUIRED",
            "Bạn phải chọn một lớp đang tham gia hoặc phụ trách khi soạn bài nội bộ lớp học.",
          )
        }
        resolvedClassName =
          this.db.classes.find((c) => c.classId === input.classId)?.nameVi ?? input.classId
      }

      if (input.postId) {
        const post = this.db.blogPosts.find((p) => p.postId === input.postId)
        if (!post || post.authorId !== principal.userId) {
          throw new ApiError(403, "FORBIDDEN", "Bạn chỉ được chỉnh sửa bài viết của chính mình.")
        }
        if (post.postStatus === "SUSPENDED") {
          throw new ApiError(
            400,
            "POST_SUSPENDED",
            "Bài viết đang bị đình chỉ, không thể chỉnh sửa trực tiếp trước khi được khôi phục.",
          )
        }
        if (post.workingRevision?.status === "IN_REVIEW") {
          throw new ApiError(
            409,
            "REVISION_IN_REVIEW",
            "Bản thảo đang trong hàng đợi phản biện — hãy rút khỏi hàng đợi trước khi chỉnh sửa.",
          )
        }
        const currentRev =
          post.workingRevision?.revisionNumber ?? post.publishedRevision?.revisionNumber ?? 0
        if (input.expectedRevision !== undefined && input.expectedRevision !== currentRev) {
          throw new ApiError(
            409,
            "CONFLICT",
            "Phiên bản bản thảo đã thay đổi ở tab khác. Vui lòng tải lại để tránh ghi đè.",
          )
        }
        const nextRevNumber = post.workingRevision
          ? post.workingRevision.revisionNumber
          : (post.publishedRevision?.revisionNumber ?? 0) + 1

        // BR38 / AT20: Never mutate live ACTIVE post metadata before approval!
        if (post.postStatus !== "ACTIVE") {
          post.categoryId = input.categoryId
          post.categoryNameVi = cat?.nameVi ?? post.categoryNameVi
          post.tags = [...input.tags]
        }

        post.workingRevision = {
          revisionNumber: nextRevNumber,
          status: "DRAFT",
          proposedAudience: input.proposedAudience,
          classId: input.proposedAudience === "CLASS" ? input.classId : undefined,
          classNameVi: resolvedClassName,
          titleVi: input.titleVi.trim(),
          excerptVi: input.excerptVi.trim(),
          contentHtml: cleanHtml,
          sourcesVi: [...input.sourcesVi],
          linkedLabCode: input.linkedLabCode,
          proposedCategoryId: input.categoryId,
          proposedCategoryNameVi: cat?.nameVi ?? post.categoryNameVi,
          proposedTags: [...input.tags],
          coverImageAlt: input.coverImageAlt,
          coverImageLicenseVi: input.coverImageLicenseVi,
          updatedAt: this.getServerNowIso(),
        }
        this.saveDb()
        return this.hydratePostForCaller(post, principal)
      }

      const slugBase = input.titleVi
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
      const created: BlogPostRecord = {
        postId: `post-${Date.now().toString(36)}`,
        slug: `${slugBase || "bai-viet"}-${Date.now().toString(36).slice(-4)}`,
        authorId: principal.userId,
        authorName: principal.displayName,
        postStatus: "UNPUBLISHED",
        categoryId: input.categoryId,
        categoryNameVi: cat?.nameVi ?? "Khoa học",
        tags: [...input.tags],
        helpfulCount: 0,
        userMarkedHelpful: false,
        userBookmarked: false,
        workingRevision: {
          revisionNumber: 1,
          status: "DRAFT",
          proposedAudience: input.proposedAudience,
          classId: input.proposedAudience === "CLASS" ? input.classId : undefined,
          classNameVi: resolvedClassName,
          titleVi: input.titleVi.trim(),
          excerptVi: input.excerptVi.trim(),
          contentHtml: cleanHtml,
          sourcesVi: [...input.sourcesVi],
          linkedLabCode: input.linkedLabCode,
          proposedCategoryId: input.categoryId,
          proposedCategoryNameVi: cat?.nameVi ?? "Khoa học",
          proposedTags: [...input.tags],
          coverImageAlt: input.coverImageAlt,
          coverImageLicenseVi: input.coverImageLicenseVi,
          updatedAt: this.getServerNowIso(),
        },
      }
      this.db.blogPosts.unshift(created)
      this.saveDb()
      return this.hydratePostForCaller(created, principal)
    },

    submitForReview: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === input.postId)
      if (!post || post.authorId !== principal.userId || !post.workingRevision) {
        throw new ApiError(403, "FORBIDDEN", "Không có quyền gửi duyệt bản thảo này.")
      }
      if (post.postStatus === "SUSPENDED") {
        throw new ApiError(
          400,
          "POST_SUSPENDED",
          "Bài viết đang bị đình chỉ không thể gửi duyệt lại.",
        )
      }
      if (post.workingRevision.status === "IN_REVIEW") {
        throw new ApiError(409, "ALREADY_IN_REVIEW", "Bản thảo này đã ở trong hàng đợi phản biện.")
      }
      if (post.workingRevision.revisionNumber !== input.expectedRevision) {
        throw new ApiError(409, "CONFLICT", "Phiên bản bản thảo không khớp — vui lòng tải lại.")
      }
      if (post.workingRevision.sourcesVi.filter((s) => s.trim().length > 0).length === 0) {
        throw new ApiError(
          400,
          "SOURCES_REQUIRED",
          "Bắt buộc khai báo ít nhất 1 nguồn tham chiếu học thuật trước khi gửi phản biện.",
        )
      }
      if (input.proposedAudience === "PUBLIC" && !input.publicRightsConfirmed) {
        throw new ApiError(400, "PUBLIC_CONFIRM_REQUIRED", "Bắt buộc xác nhận quyền công khai và không chứa PII.")
      }
      if (input.proposedAudience === "CLASS") {
        const cid = post.workingRevision.classId
        if (!cid || !this.hasClassReadAccess(principal, cid)) {
          throw new ApiError(
            403,
            "CLASS_ACCESS_REQUIRED",
            "Bản thảo phạm vi lớp học phải gắn với một lớp hợp lệ mà bạn đang tham gia hoặc phụ trách.",
          )
        }
      }
      post.workingRevision.proposedAudience = input.proposedAudience
      post.workingRevision.status = "IN_REVIEW"
      post.workingRevision.updatedAt = this.getServerNowIso()
      this.saveDb()
      return this.hydratePostForCaller(post, principal)
    },

    withdrawBlogReview: async (postId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === postId)
      if (!post || post.authorId !== principal.userId || !post.workingRevision) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ tác giả được rút bản thảo đang chờ duyệt của mình.")
      }
      if (post.workingRevision.status !== "IN_REVIEW") {
        throw new ApiError(400, "NOT_IN_REVIEW", "Bản thảo hiện không ở trạng thái chờ duyệt.")
      }
      post.workingRevision.status = "DRAFT"
      post.workingRevision.updatedAt = this.getServerNowIso()
      this.saveDb()
      return this.hydratePostForCaller(post, principal)
    },

    retirePost: async (postId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === postId)
      if (!post) {
        throw new ApiError(404, "POST_NOT_FOUND", "Không tìm thấy bài viết.")
      }
      if (post.authorId !== principal.userId && !hasScopedPermission(principal, "blog.moderate")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ tác giả hoặc người kiểm duyệt được ngừng hiển thị bài viết.")
      }
      post.postStatus = "RETIRED"
      this.appendAudit(principal, "BLOG_RETIRED", "BlogPost", post.postId, "Ngừng hiển thị bài viết.")
      this.saveDb()
      return this.hydratePostForCaller(post, principal)
    },

    reviewBlogPost: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === input.postId)
      if (!post) {
        throw new ApiError(404, "POST_NOT_FOUND", "Không tìm thấy bài viết.")
      }
      const trimmedReason = input.reasonVi.trim()

      if (input.decision === "SUSPEND") {
        if (!hasScopedPermission(principal, "blog.moderate")) {
          throw new ApiError(
            403,
            "FORBIDDEN",
            "Chỉ người có quyền kiểm duyệt Blog toàn hệ thống mới được đình chỉ bài viết.",
          )
        }
        if (!trimmedReason) {
          throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do khi đình chỉ bài viết.")
        }
        post.postStatus = "SUSPENDED"
        post.suspendedReasonVi = trimmedReason
        this.appendAudit(principal, "BLOG_SUSPENDED", "BlogPost", post.postId, trimmedReason)
        this.saveDb()
        return this.hydratePostForCaller(post, principal)
      }

      if (post.postStatus === "SUSPENDED") {
        throw new ApiError(
          400,
          "POST_SUSPENDED",
          "Bài đang tạm đình chỉ nên không thể xuất bản lại qua bản chỉnh sửa mới.",
        )
      }

      const rev = post.workingRevision
      if (!rev || rev.status !== "IN_REVIEW") {
        throw new ApiError(400, "NO_WORKING_REVISION", "Không có bản thảo đang ở hàng đợi phản biện.")
      }

      // Pass classId ONLY for CLASS-scoped revisions so CLASS-only reviewers CANNOT approve PUBLIC posts (AT19)
      const reviewClassId = rev.proposedAudience === "CLASS" ? rev.classId : undefined
      if (!canIndependentlyReview(principal, post.authorId, "blog.review", reviewClassId)) {
        throw new ApiError(
          403,
          "SELF_REVIEW_FORBIDDEN",
          "Vi phạm nguyên tắc phản biện độc lập hoặc thiếu quyền duyệt cho phạm vi hiển thị của bài viết.",
        )
      }

      if (input.decision === "APPROVE_PUBLISH") {
        const wasClass = post.publishedRevision?.proposedAudience === "CLASS"
        const isNowPublic = rev.proposedAudience === "PUBLIC"
        const prevRevNum = post.publishedRevision?.revisionNumber

        rev.status = "APPROVED"
        rev.reviewerNotesVi = trimmedReason || "Đã thẩm định độc lập và phê duyệt xuất bản."
        if (rev.proposedCategoryId) {
          post.categoryId = rev.proposedCategoryId
        }
        if (rev.proposedCategoryNameVi) {
          post.categoryNameVi = rev.proposedCategoryNameVi
        }
        if (rev.proposedTags) {
          post.tags = [...rev.proposedTags]
        }
        post.publishedRevision = structuredClone(rev)
        post.workingRevision = undefined
        post.postStatus = "ACTIVE"
        post.publishedAt = this.getServerNowIso()
        // New publication revision resets helpful count; CLASS->PUBLIC never migrates class comments (BR44/BR47)
        post.helpfulCount = 0
        post.userMarkedHelpful = false
        if (prevRevNum) {
          const oldKey = `${post.postId}:rev${prevRevNum}`
          for (const uid of Object.keys(this.db.helpfulByUserRev)) {
            this.db.helpfulByUserRev[uid] = (this.db.helpfulByUserRev[uid] ?? []).filter(
              (k) => k !== oldKey,
            )
          }
        }
        if (wasClass && isNowPublic) {
          this.db.blogComments = this.db.blogComments.filter((c) => c.postId !== post.postId)
        }
      } else {
        if (!trimmedReason) {
          throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do yêu cầu tác giả chỉnh sửa.")
        }
        rev.status = "NEEDS_REVISION"
        rev.reviewerNotesVi = trimmedReason
      }

      this.appendAudit(
        principal,
        `BLOG_${input.decision}`,
        "BlogPost",
        post.postId,
        trimmedReason || rev.reviewerNotesVi || "",
      )
      this.saveDb()
      return this.hydratePostForCaller(post, principal)
    },

    restoreBlogPost: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.moderate")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên có quyền kiểm duyệt Blog mới được khôi phục bài viết.")
      }
      if (!input.reasonVi.trim()) {
        throw new ApiError(400, "REASON_REQUIRED", "Bắt buộc nhập lý do khôi phục bài viết.")
      }
      const post = this.db.blogPosts.find((p) => p.postId === input.postId)
      if (!post) {
        throw new ApiError(404, "POST_NOT_FOUND", "Không tìm thấy bài viết.")
      }
      if (post.postStatus !== "SUSPENDED") {
        throw new ApiError(400, "NOT_SUSPENDED", "Bài viết hiện không ở trạng thái đình chỉ.")
      }
      post.postStatus = post.publishedRevision ? "ACTIVE" : "UNPUBLISHED"
      post.suspendedReasonVi = undefined
      this.appendAudit(principal, "BLOG_RESTORED", "BlogPost", post.postId, input.reasonVi.trim())
      this.saveDb()
      return this.hydratePostForCaller(post, principal)
    },

    listComments: async (postId, includePendingForMod = false) => {
      await this.delay()
      const principal = this.getPrincipal()
      const post = this.db.blogPosts.find((p) => p.postId === postId)
      if (!post || !post.publishedRevision) return []
      const postClassId =
        post.publishedRevision.proposedAudience === "CLASS"
          ? post.publishedRevision.classId
          : undefined
      if (postClassId && !this.hasClassReadAccess(principal, postClassId)) {
        throw new ApiError(
          403,
          "CLASS_ACCESS_REVOKED",
          "Bạn không có quyền xem bình luận của bài viết nội bộ lớp này.",
        )
      }
      const canMod =
        includePendingForMod &&
        (hasScopedPermission(principal, "blog.comment.review", postClassId) ||
          hasScopedPermission(principal, "blog.moderate"))
      return structuredClone(
        this.db.blogComments.filter((c) => {
          if (c.postId !== postId) return false
          if (c.status === "WITHDRAWN") return false
          if (c.status === "APPROVED") return true
          if (canMod) return true
          return c.authorId === principal.userId && c.status === "PENDING"
        }),
      )
    },

    submitComment: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const idemKey = `comment:${principal.userId}:${input.idempotencyKey}`
      const existingCommentId = this.db.processedIdempotencyKeys[idemKey]
      if (existingCommentId) {
        const existing = this.db.blogComments.find((c) => c.commentId === existingCommentId)
        if (existing) return structuredClone(existing)
      }
      const post = this.db.blogPosts.find((p) => p.postId === input.postId)
      if (!post || post.postStatus !== "ACTIVE" || !post.publishedRevision) {
        throw new ApiError(400, "POST_NOT_COMMENTABLE", "Bài viết hiện không nhận bình luận.")
      }
      if (
        post.publishedRevision.proposedAudience === "CLASS" &&
        post.publishedRevision.classId &&
        !this.hasClassReadAccess(principal, post.publishedRevision.classId)
      ) {
        throw new ApiError(403, "CLASS_ACCESS_REVOKED", "Bạn không có quyền bình luận trong lớp này.")
      }
      if (input.parentCommentId) {
        const parent = this.db.blogComments.find((c) => c.commentId === input.parentCommentId)
        if (!parent || parent.postId !== post.postId || parent.status !== "APPROVED" || parent.parentCommentId) {
          throw new ApiError(
            400,
            "INVALID_PARENT_COMMENT",
            "Chỉ cho phép phản hồi 1 cấp vào bình luận gốc đã được duyệt trong cùng bài viết.",
          )
        }
      }
      const cleanText = sanitizePlainComment(input.bodyText)
      if (!cleanText) {
        throw new ApiError(400, "EMPTY_COMMENT", "Nội dung bình luận không hợp lệ.")
      }
      const comment: BlogCommentRecord = {
        commentId: `CMT-${Date.now().toString(36).toUpperCase()}`,
        postId: post.postId,
        publicationRevision: post.publishedRevision.revisionNumber,
        parentCommentId: input.parentCommentId,
        authorId: principal.userId,
        authorName: principal.displayName,
        bodyText: cleanText,
        status: "PENDING",
        createdAt: this.getServerNowIso(),
      }
      this.db.blogComments.unshift(comment)
      this.db.processedIdempotencyKeys[idemKey] = comment.commentId
      this.saveDb()
      return structuredClone(comment)
    },

    editOwnComment: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const cmt = this.db.blogComments.find((c) => c.commentId === input.commentId)
      if (!cmt) {
        throw new ApiError(404, "COMMENT_NOT_FOUND", "Không tìm thấy bình luận.")
      }
      if (cmt.authorId !== principal.userId) {
        throw new ApiError(403, "FORBIDDEN", "Bạn chỉ có thể chỉnh sửa bình luận của chính mình.")
      }
      if (cmt.status === "WITHDRAWN" || cmt.status === "HIDDEN") {
        throw new ApiError(400, "COMMENT_NOT_EDITABLE", "Bình luận đã thu hồi hoặc bị ẩn không thể sửa.")
      }
      const cleanText = sanitizePlainComment(input.bodyText)
      if (!cleanText) {
        throw new ApiError(400, "EMPTY_COMMENT", "Nội dung bình luận sau chỉnh sửa không hợp lệ.")
      }
      cmt.bodyText = cleanText
      // AT23 / BR42: Editing an APPROVED comment MUST re-enter pre-moderation (PENDING)
      if (cmt.status === "APPROVED" || cmt.status === "REJECTED") {
        cmt.status = "PENDING"
        cmt.reviewerNotesVi = undefined
      }
      this.saveDb()
      return structuredClone(cmt)
    },

    withdrawOwnComment: async (commentId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const cmt = this.db.blogComments.find((c) => c.commentId === commentId)
      if (!cmt) {
        throw new ApiError(404, "COMMENT_NOT_FOUND", "Không tìm thấy bình luận.")
      }
      if (cmt.authorId !== principal.userId) {
        throw new ApiError(403, "FORBIDDEN", "Bạn chỉ có thể thu hồi bình luận của chính mình.")
      }
      cmt.status = "WITHDRAWN"
      this.saveDb()
      return structuredClone(cmt)
    },

    moderateComment: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const cmt = this.db.blogComments.find((c) => c.commentId === input.commentId)
      if (!cmt) {
        throw new ApiError(404, "COMMENT_NOT_FOUND", "Không tìm thấy bình luận.")
      }
      const post = this.db.blogPosts.find((p) => p.postId === cmt.postId)
      const postClassId =
        post?.publishedRevision?.proposedAudience === "CLASS"
          ? post.publishedRevision.classId
          : undefined
      if (!canIndependentlyReview(principal, cmt.authorId, "blog.comment.review", postClassId)) {
        throw new ApiError(
          403,
          "SELF_REVIEW_FORBIDDEN",
          "Người duyệt bình luận phải khác tác giả bình luận và có quyền kiểm duyệt trong phạm vi bài viết.",
        )
      }
      cmt.status = input.decision
      cmt.reviewerNotesVi = input.reasonVi.trim()
      this.appendAudit(
        principal,
        `BLOG_COMMENT_${input.decision}`,
        "BlogComment",
        cmt.commentId,
        input.reasonVi.trim() || "Kiểm duyệt bình luận.",
      )
      this.saveDb()
      return structuredClone(cmt)
    },

    toggleBookmark: async (postId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === postId)
      if (!post || post.postStatus !== "ACTIVE" || !post.publishedRevision) {
        throw new ApiError(404, "POST_NOT_FOUND", "Không tìm thấy bài viết đang hiển thị.")
      }
      if (
        post.publishedRevision.proposedAudience === "CLASS" &&
        post.publishedRevision.classId &&
        !this.hasClassReadAccess(principal, post.publishedRevision.classId)
      ) {
        throw new ApiError(403, "CLASS_ACCESS_REVOKED", "Không có quyền lưu bài viết ngoài lớp của bạn.")
      }
      const list = (this.db.bookmarkedByUser[principal.userId] ??= [])
      const idx = list.indexOf(postId)
      let bookmarked: boolean
      if (idx >= 0) {
        list.splice(idx, 1)
        bookmarked = false
      } else {
        list.push(postId)
        bookmarked = true
      }
      this.saveDb()
      return { bookmarked }
    },

    toggleHelpful: async (postId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const post = this.db.blogPosts.find((p) => p.postId === postId)
      if (!post || post.postStatus !== "ACTIVE" || !post.publishedRevision) {
        throw new ApiError(404, "POST_NOT_FOUND", "Bài viết chưa xuất bản hoặc không khả dụng.")
      }
      if (
        post.publishedRevision.proposedAudience === "CLASS" &&
        post.publishedRevision.classId &&
        !this.hasClassReadAccess(principal, post.publishedRevision.classId)
      ) {
        throw new ApiError(403, "CLASS_ACCESS_REVOKED", "Không có quyền đánh giá bài viết ngoài lớp của bạn.")
      }
      const revKey = `${post.postId}:rev${post.publishedRevision.revisionNumber}`
      const list = (this.db.helpfulByUserRev[principal.userId] ??= [])
      const idx = list.indexOf(revKey)
      let helpful: boolean
      if (idx >= 0) {
        list.splice(idx, 1)
        helpful = false
        post.helpfulCount = Math.max(0, post.helpfulCount - 1)
      } else {
        list.push(revKey)
        helpful = true
        post.helpfulCount += 1
      }
      this.saveDb()
      return { helpful, helpfulCount: post.helpfulCount }
    },

    listBookmarks: async () => {
      await this.delay()
      const principal = this.requireAuthenticated()
      const userBookmarks = new Set(this.db.bookmarkedByUser[principal.userId] ?? [])
      // Strictly re-check CLASS & ACTIVE access on render (AT21 / BR39)
      return this.db.blogPosts
        .filter((p) => {
          if (!userBookmarks.has(p.postId) || p.postStatus !== "ACTIVE" || !p.publishedRevision) {
            return false
          }
          if (p.publishedRevision.proposedAudience === "CLASS" && p.publishedRevision.classId) {
            return this.hasClassReadAccess(principal, p.publishedRevision.classId)
          }
          return true
        })
        .map((p) => this.hydratePostForCaller(p, principal))
    },

    listTaxonomy: async () => {
      await this.delay()
      const principal = this.getPrincipal()
      const visibleActivePosts = this.db.blogPosts.filter((p) => {
        if (p.postStatus !== "ACTIVE" || !p.publishedRevision) return false
        if (p.publishedRevision.proposedAudience === "CLASS" && p.publishedRevision.classId) {
          return this.hasClassReadAccess(principal, p.publishedRevision.classId)
        }
        return true
      })
      const categories = this.db.blogCategories.map((c) => ({
        ...structuredClone(c),
        visiblePostCount: visibleActivePosts.filter((p) => p.categoryId === c.categoryId).length,
      }))
      const tags = this.db.blogTags.map((t) => ({
        ...structuredClone(t),
        visiblePostCount: visibleActivePosts.filter((p) => p.tags.includes(t.nameVi)).length,
      }))
      return { categories, tags }
    },

    createCategory: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.taxonomy.manage")) {
        throw new ApiError(403, "FORBIDDEN", "Cần quyền quản lý chuyên mục và thẻ Blog.")
      }
      const slug = input.slug.trim().toLowerCase()
      const nameVi = input.nameVi.trim()
      if (!nameVi || !slug) {
        throw new ApiError(400, "INVALID_TAXONOMY", "Tên và đường dẫn slug chuyên mục không được để trống.")
      }
      if (this.db.blogCategories.some((c) => c.slug === slug)) {
        throw new ApiError(409, "DUPLICATE_SLUG", "Đường dẫn slug chuyên mục đã tồn tại.")
      }
      const created: BlogCategoryRecord = {
        categoryId: `cat-${Date.now().toString(36)}`,
        slug,
        nameVi,
        active: true,
        visiblePostCount: 0,
        revision: 1,
      }
      this.db.blogCategories.push(created)
      this.appendAudit(principal, "BLOG_CATEGORY_CREATED", "BlogCategory", created.categoryId, nameVi)
      this.saveDb()
      return structuredClone(created)
    },

    renameCategory: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.taxonomy.manage")) {
        throw new ApiError(403, "FORBIDDEN", "Cần quyền quản lý chuyên mục và thẻ Blog.")
      }
      const cat = this.db.blogCategories.find((c) => c.categoryId === input.categoryId)
      if (!cat) throw new ApiError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy chuyên mục.")
      if (cat.revision !== input.expectedRevision) {
        throw new ApiError(409, "CONFLICT", "Chuyên mục đã bị cập nhật đồng thời — vui lòng tải lại.")
      }
      const nextName = input.nameVi.trim()
      if (!nextName) {
        throw new ApiError(400, "INVALID_TAXONOMY", "Tên chuyên mục mới không được để trống.")
      }
      cat.nameVi = nextName
      cat.revision += 1
      for (const post of this.db.blogPosts) {
        if (post.categoryId === cat.categoryId) {
          post.categoryNameVi = nextName
        }
      }
      this.appendAudit(principal, "BLOG_CATEGORY_RENAMED", "BlogCategory", cat.categoryId, nextName)
      this.saveDb()
      return structuredClone(cat)
    },

    retireCategory: async (categoryId, expectedRevision) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.taxonomy.manage")) {
        throw new ApiError(403, "FORBIDDEN", "Cần quyền quản lý chuyên mục và thẻ Blog.")
      }
      const cat = this.db.blogCategories.find((c) => c.categoryId === categoryId)
      if (!cat) throw new ApiError(404, "CATEGORY_NOT_FOUND", "Không tìm thấy chuyên mục.")
      if (cat.revision !== expectedRevision) {
        throw new ApiError(409, "CONFLICT", "Chuyên mục đã bị cập nhật đồng thời — vui lòng tải lại.")
      }
      // Soft-retire only — never hard-delete in-use taxonomy (BR45 / AT23)
      cat.active = false
      cat.revision += 1
      this.appendAudit(principal, "BLOG_CATEGORY_RETIRED", "BlogCategory", cat.categoryId, cat.nameVi)
      this.saveDb()
      return structuredClone(cat)
    },

    createTag: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.taxonomy.manage")) {
        throw new ApiError(403, "FORBIDDEN", "Cần quyền quản lý chuyên mục và thẻ Blog.")
      }
      const slug = input.slug.trim().toLowerCase()
      const nameVi = input.nameVi.trim()
      if (!nameVi || !slug) {
        throw new ApiError(400, "INVALID_TAXONOMY", "Tên và đường dẫn slug thẻ không được để trống.")
      }
      if (this.db.blogTags.some((t) => t.slug === slug)) {
        throw new ApiError(409, "DUPLICATE_SLUG", "Thẻ với slug này đã tồn tại.")
      }
      const created: BlogTagRecord = {
        tagId: `tag-${Date.now().toString(36)}`,
        slug,
        nameVi,
        active: true,
        visiblePostCount: 0,
      }
      this.db.blogTags.push(created)
      this.appendAudit(principal, "BLOG_TAG_CREATED", "BlogTag", created.tagId, nameVi)
      this.saveDb()
      return structuredClone(created)
    },

    retireTag: async (tagId) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasScopedPermission(principal, "blog.taxonomy.manage")) {
        throw new ApiError(403, "FORBIDDEN", "Cần quyền quản lý chuyên mục và thẻ Blog.")
      }
      const tag = this.db.blogTags.find((t) => t.tagId === tagId)
      if (!tag) throw new ApiError(404, "TAG_NOT_FOUND", "Không tìm thấy thẻ.")
      tag.active = false
      this.appendAudit(principal, "BLOG_TAG_RETIRED", "BlogTag", tag.tagId, tag.nameVi)
      this.saveDb()
      return structuredClone(tag)
    },
  }

  // ==========================================================================
  // M08 — ISSUE REPORTING & TRIAGE
  // ==========================================================================
  administration: VirtualLabApiClient["administration"] = {
    reportIssue: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!input.categoryVi.trim() || input.descriptionVi.trim().length < 10) {
        throw new ApiError(
          400,
          "INVALID_ISSUE_INPUT",
          "Vui lòng chọn nhóm lỗi và mô tả tối thiểu 10 ký tự.",
        )
      }
      if (input.objectType === "BLOG_POST") {
        const post = this.db.blogPosts.find((p) => p.postId === input.objectId)
        if (
          post?.publishedRevision?.proposedAudience === "CLASS" &&
          post.publishedRevision.classId &&
          !this.hasClassReadAccess(principal, post.publishedRevision.classId)
        ) {
          throw new ApiError(
            403,
            "CLASS_ACCESS_REVOKED",
            "Không thể báo lỗi đối tượng thuộc phạm vi lớp bạn không có quyền truy cập.",
          )
        }
      }
      const ticket: IssueTicketRecord = {
        ticketId: `ISS-2026-${String(this.db.issues.length + 16).padStart(3, "0")}`,
        reporterId: principal.userId,
        reporterName: principal.displayName,
        objectType: input.objectType,
        objectId: input.objectId,
        objectVersion: input.objectVersion,
        categoryVi: input.categoryVi.trim(),
        descriptionVi: input.descriptionVi.trim(),
        severity: "MEDIUM",
        status: "OPEN",
        createdAt: this.getServerNowIso(),
      }
      this.db.issues.unshift(ticket)
      this.saveDb()
      return structuredClone(ticket)
    },

    listIssues: async (scope) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (scope === "ALL") {
        if (!hasRole(principal, "R05")) {
          throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên (R05) được xem toàn bộ hàng đợi báo lỗi.")
        }
        return structuredClone(this.db.issues)
      }
      return structuredClone(this.db.issues.filter((i) => i.reporterId === principal.userId))
    },

    resolveIssue: async (input) => {
      await this.delay()
      const principal = this.requireAuthenticated()
      if (!hasRole(principal, "R05")) {
        throw new ApiError(403, "FORBIDDEN", "Chỉ Quản trị viên được xử lý phiếu báo lỗi.")
      }
      const ticket = this.db.issues.find((i) => i.ticketId === input.ticketId)
      if (!ticket) throw new ApiError(404, "TICKET_NOT_FOUND", "Không tìm thấy phiếu báo lỗi.")
      ticket.status = input.status
      ticket.publicResolutionVi = input.publicResolutionVi.trim()
      ticket.assigneeName = principal.displayName
      this.saveDb()
      return structuredClone(ticket)
    },
  }
}
