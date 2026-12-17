import {
  ApiError,
  type VirtualLabApiClient,
} from "@/lib/api/contracts"

/**
 * Contract-first HTTP adapter ready to switch live via NEXT_PUBLIC_API_MODE=live.
 * Propagates X-Idempotency-Key, If-Match concurrency versions, credentials, and server clock offset.
 */
export class LiveApiAdapter implements VirtualLabApiClient {
  readonly mode = "live" as const
  private serverOffsetMs = 0

  constructor(private readonly baseUrl: string) {}

  getServerNowIso(): string {
    return new Date(Date.now() + this.serverOffsetMs).toISOString()
  }

  private async request<T>(
    path: string,
    init: RequestInit & { idempotencyKey?: string } = {},
  ): Promise<T> {
    const headers = new Headers(init.headers)
    if (!headers.has("Content-Type") && init.body) {
      headers.set("Content-Type", "application/json")
    }
    if (init.idempotencyKey) {
      headers.set("X-Idempotency-Key", init.idempotencyKey)
    }

    const res = await fetch(`${this.baseUrl.replace(/\/$/, "")}${path}`, {
      ...init,
      headers,
      credentials: "include",
    })

    const serverDate = res.headers.get("X-Server-Time") ?? res.headers.get("Date")
    if (serverDate) {
      const parsed = Date.parse(serverDate)
      if (!Number.isNaN(parsed)) {
        this.serverOffsetMs = parsed - Date.now()
      }
    }

    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as {
        code?: string
        message?: string
      }
      throw new ApiError(
        res.status,
        payload.code ?? `HTTP_${res.status}`,
        payload.message ?? `Yêu cầu thất bại (${res.status}).`,
      )
    }

    return (await res.json()) as T
  }

  identity: VirtualLabApiClient["identity"] = {
    getCurrentPrincipal: () => this.request("/api/v1/identity/me"),
    updateProfile: (body) =>
      this.request("/api/v1/identity/me", { method: "PATCH", body: JSON.stringify(body) }),
    listManagedUsers: () => this.request("/api/v1/admin/users"),
    updateUserAccess: (body) =>
      this.request(`/api/v1/admin/users/${body.userId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    listAuditLogs: () => this.request("/api/v1/admin/audit-logs"),
  }

  learningContent: VirtualLabApiClient["learningContent"] = {
    listLessons: (filters) => {
      const params = new URLSearchParams()
      if (filters?.query) params.set("q", filters.query)
      if (filters?.discipline && filters.discipline !== "ALL") params.set("discipline", filters.discipline)
      if (filters?.activityType && filters.activityType !== "ALL") params.set("type", filters.activityType)
      if (filters?.aiOnly) params.set("aiOnly", "true")
      const qs = params.toString()
      return this.request(`/api/v1/lessons${qs ? `?${qs}` : ""}`)
    },
    getLessonDetail: (labCode, pinnedVersion) =>
      this.request(
        `/api/v1/lessons/${labCode}${pinnedVersion ? `?version=${encodeURIComponent(pinnedVersion)}` : ""}`,
      ),
    listReviewQueue: () => this.request("/api/v1/studio/reviews"),
    submitLessonForReview: (body) =>
      this.request(`/api/v1/studio/lessons/${body.labCode}/submit-review`, {
        method: "POST",
        idempotencyKey: body.idempotencyKey,
        body: JSON.stringify(body),
      }),
    reviewLesson: (body) =>
      this.request(`/api/v1/studio/reviews/${body.reviewId}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  }

  simulationRecords: VirtualLabApiClient["simulationRecords"] = {
    listTrials: (labCode) =>
      this.request(`/api/v1/simulations/trials${labCode ? `?labCode=${labCode}` : ""}`),
    recordTrial: (body) =>
      this.request("/api/v1/simulations/trials", { method: "POST", body: JSON.stringify(body) }),
    listSessions: () => this.request("/api/v1/simulations/sessions"),
    saveSession: (body) =>
      this.request("/api/v1/simulations/sessions", { method: "POST", body: JSON.stringify(body) }),
    getBlindBioQuiz: (labCode) => this.request(`/api/v1/simulations/bio/${labCode}/quiz`),
    submitBioQuiz: (body) =>
      this.request(`/api/v1/simulations/bio/${body.labCode}/quiz/submit`, {
        method: "POST",
        idempotencyKey: body.idempotencyKey,
        body: JSON.stringify(body),
      }),
  }

  classesAssessment: VirtualLabApiClient["classesAssessment"] = {
    listMyClasses: () => this.request("/api/v1/classes"),
    joinClassByCode: (inviteCode) =>
      this.request("/api/v1/classes/join", {
        method: "POST",
        body: JSON.stringify({ inviteCode }),
      }),
    createClass: (body) =>
      this.request("/api/v1/classes", { method: "POST", body: JSON.stringify(body) }),
    listClassMembers: (classId) => this.request(`/api/v1/classes/${classId}/members`),
    updateMemberStatus: (body) =>
      this.request(`/api/v1/classes/${body.classId}/members/${body.userId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    listAssignments: (classId) =>
      this.request(`/api/v1/assignments${classId ? `?classId=${classId}` : ""}`),
    createAssignment: (body) =>
      this.request(`/api/v1/classes/${body.classId}/assignments`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    submitReport: (body) =>
      this.request(`/api/v1/assignments/${body.assignmentId}/submissions`, {
        method: "POST",
        idempotencyKey: body.idempotencyKey,
        body: JSON.stringify(body),
      }),
    listSubmissions: (classId) =>
      this.request(`/api/v1/submissions${classId ? `?classId=${classId}` : ""}`),
    gradeSubmission: (body) =>
      this.request(`/api/v1/submissions/${body.submissionId}/grade`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  }

  aiIntegration: VirtualLabApiClient["aiIntegration"] = {
    predictMisconception: (body) =>
      this.request("/api/v1/ai/misconception/predict", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    askRagTutor: (body) =>
      this.request("/api/v1/ai/rag/ask", { method: "POST", body: JSON.stringify(body) }),
    listDatasets: () => this.request("/api/v1/ai-ops/datasets"),
    listTrainingRuns: () => this.request("/api/v1/ai-ops/training-runs"),
    listModelVersions: () => this.request("/api/v1/ai-ops/models"),
    activateModelVersion: (body) =>
      this.request(`/api/v1/ai-ops/models/${encodeURIComponent(body.modelVersion)}/activate`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
  }

  gamification: VirtualLabApiClient["gamification"] = {
    getMyProfile: () => this.request("/api/v1/gamification/profile"),
    updateDailyGoal: (dailyGoalActivities) =>
      this.request("/api/v1/gamification/profile/daily-goal", {
        method: "PATCH",
        body: JSON.stringify({ dailyGoalActivities }),
      }),
    listChallenges: () => this.request("/api/v1/gamification/challenges"),
    createChallenge: (body) =>
      this.request(`/api/v1/classes/${body.classId}/challenges`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    enrollChallenge: (challengeId, idempotencyKey) =>
      this.request(`/api/v1/gamification/challenges/${challengeId}/enroll`, {
        method: "POST",
        idempotencyKey,
      }),
    getClassLeaderboard: (classId) =>
      this.request(`/api/v1/classes/${classId}/leaderboard`),
    listLedger: (learnerId) =>
      this.request(
        `/api/v1/admin/gamification/ledger${learnerId ? `?learnerId=${encodeURIComponent(learnerId)}` : ""}`,
      ),
    postReconciliationAdjustment: (body) =>
      this.request("/api/v1/admin/gamification/reconcile", {
        method: "POST",
        idempotencyKey: body.idempotencyKey,
        body: JSON.stringify(body),
      }),
    saveRewardPolicyVersion: (body) =>
      this.request("/api/v1/admin/gamification/rules", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  }

  blogModeration: VirtualLabApiClient["blogModeration"] = {
    listPosts: (filters) => {
      const params = new URLSearchParams()
      if (filters?.query) params.set("q", filters.query)
      if (filters?.audience && filters.audience !== "ALL") params.set("audience", filters.audience)
      if (filters?.categorySlug) params.set("category", filters.categorySlug)
      if (filters?.labCode && filters.labCode !== "ALL") params.set("labCode", filters.labCode)
      if (filters?.includeMine) params.set("mine", "true")
      const qs = params.toString()
      return this.request(`/api/v1/blog/posts${qs ? `?${qs}` : ""}`)
    },
    getPostBySlug: (slug) => this.request(`/api/v1/blog/posts/${encodeURIComponent(slug)}`),
    saveDraft: (body) =>
      this.request("/api/v1/blog/drafts", { method: "POST", body: JSON.stringify(body) }),
    submitForReview: (body) =>
      this.request(`/api/v1/blog/posts/${body.postId}/submit`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    withdrawBlogReview: (postId) =>
      this.request(`/api/v1/blog/posts/${postId}/withdraw`, { method: "POST" }),
    retirePost: (postId) =>
      this.request(`/api/v1/blog/posts/${postId}/retire`, { method: "POST" }),
    reviewBlogPost: (body) =>
      this.request(`/api/v1/blog/posts/${body.postId}/review`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    restoreBlogPost: (body) =>
      this.request(`/api/v1/blog/posts/${body.postId}/restore`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    listComments: (postId, includePendingForMod) =>
      this.request(
        `/api/v1/blog/posts/${postId}/comments${includePendingForMod ? "?includePending=true" : ""}`,
      ),
    submitComment: (body) =>
      this.request(`/api/v1/blog/posts/${body.postId}/comments`, {
        method: "POST",
        idempotencyKey: body.idempotencyKey,
        body: JSON.stringify(body),
      }),
    editOwnComment: (body) =>
      this.request(`/api/v1/blog/comments/${body.commentId}`, {
        method: "PATCH",
        body: JSON.stringify({ bodyText: body.bodyText }),
      }),
    withdrawOwnComment: (commentId) =>
      this.request(`/api/v1/blog/comments/${commentId}/withdraw`, { method: "POST" }),
    moderateComment: (body) =>
      this.request(`/api/v1/blog/comments/${body.commentId}/moderate`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    toggleBookmark: (postId) =>
      this.request(`/api/v1/blog/posts/${postId}/bookmark`, { method: "POST" }),
    toggleHelpful: (postId) =>
      this.request(`/api/v1/blog/posts/${postId}/helpful`, { method: "POST" }),
    listBookmarks: () => this.request("/api/v1/blog/bookmarks"),
    listTaxonomy: () => this.request("/api/v1/blog/taxonomy"),
    createCategory: (body) =>
      this.request("/api/v1/blog/taxonomy/categories", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    renameCategory: (body) =>
      this.request(`/api/v1/blog/taxonomy/categories/${body.categoryId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    retireCategory: (categoryId, expectedRevision) =>
      this.request(`/api/v1/blog/taxonomy/categories/${categoryId}/retire`, {
        method: "POST",
        body: JSON.stringify({ expectedRevision }),
      }),
    createTag: (body) =>
      this.request("/api/v1/blog/taxonomy/tags", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    retireTag: (tagId) =>
      this.request(`/api/v1/blog/taxonomy/tags/${tagId}/retire`, { method: "POST" }),
  }

  administration: VirtualLabApiClient["administration"] = {
    reportIssue: (body) =>
      this.request("/api/v1/issues", { method: "POST", body: JSON.stringify(body) }),
    listIssues: (scope) => this.request(`/api/v1/issues?scope=${scope}`),
    resolveIssue: (body) =>
      this.request(`/api/v1/admin/issues/${body.ticketId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
  }
}
