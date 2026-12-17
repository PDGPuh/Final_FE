import type { BioLabCode } from "@/engines/bio3d/cell-data"
import type { SimLabCode } from "@/engines/sim/types"
import type { ScopedPermission, SessionPrincipal, SystemRole } from "@/lib/rbac/permissions"

// ============================================================================
// SHARED DOMAIN ENUMS & ERROR MODEL
// ============================================================================

export type LabCode = BioLabCode | SimLabCode
export type Discipline = "BIOLOGY" | "PHYSICS" | "CHEMISTRY"
export type ActivityType = "MODEL_3D" | "SIMULATION" | "QUIZ"

export type LessonLifecycleStatus =
  | "DRAFT"
  | "IN_REVIEW"
  | "NEEDS_REVISION"
  | "APPROVED"
  | "PUBLISHED"
  | "RETIRED"
  | "SUSPENDED"

export type BlogPostStatus = "UNPUBLISHED" | "ACTIVE" | "RETIRED" | "SUSPENDED"
export type BlogRevisionStatus = "DRAFT" | "IN_REVIEW" | "APPROVED" | "NEEDS_REVISION"
export type BlogAudience = "PRIVATE" | "CLASS" | "PUBLIC"
export type BlogCommentStatus = "PENDING" | "APPROVED" | "REJECTED" | "HIDDEN" | "WITHDRAWN"

export type AiReasonCode =
  | "OK"
  | "UNSUPPORTED_LESSON"
  | "INPUT_TOO_LONG"
  | "INSUFFICIENT_INPUT"
  | "LOW_CONFIDENCE"
  | "MODEL_UNAVAILABLE"
  | "POLICY_BLOCKED"

export type AiMisconceptionLabel =
  | "CORRECT_EXPLANATION"
  | "INCOMPLETE_REASONING"
  | "CURRENT_VOLTAGE_CONFUSION"
  | "CURRENT_RESISTANCE_CONFUSION"
  | "ORGANELLE_FUNCTION_CONFUSION"
  | "CELL_TYPE_CONFUSION"

export type AiModelLifecycleStatus =
  | "CANDIDATE"
  | "VALIDATED"
  | "ACTIVE"
  | "INACTIVE"
  | "RETIRED"
  | "REVOKED"

export type XpEntryType = "CREDIT" | "REVERSAL" | "RESTORE"
export type XpMilestoneType = "COMPLETION" | "MASTERY"

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

// ============================================================================
// M01 — IDENTITY, PROFILE & RBAC ADMINISTRATION
// ============================================================================

export interface ManagedUserRecord {
  userId: string
  displayName: string
  email: string
  roles: readonly SystemRole[]
  permissions: readonly { flag: ScopedPermission; scopeType: "GLOBAL" | "CLASS"; scopeId?: string }[]
  status: "ACTIVE" | "LOCKED"
  createdAt: string
}

export interface AuditLogEntry {
  auditId: string
  actorId: string
  actorName: string
  action: string
  targetType: string
  targetId: string
  reason: string
  createdAt: string
}

// ============================================================================
// M02 & M06 — LEARNING CONTENT, LESSONS, 3D ASSETS & SCENARIOS
// ============================================================================

export interface LessonSummary {
  labCode: LabCode
  stableObjectiveId: string
  version: string
  titleVi: string
  subtitleVi: string
  discipline: Discipline
  activityType: ActivityType
  status: LessonLifecycleStatus
  aiPilotSupported: boolean
  estimatedMinutes: number
  telemetryPreview: string
  summaryVi: string
  authorId: string
  authorName: string
  publishedAt: string
  learnerStatus?: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "MASTERED"
}

export interface LessonDetail extends LessonSummary {
  objectivesVi: readonly string[]
  theoryVi: readonly string[]
  procedureStepsVi: readonly string[]
  assumptionsAndLimitsVi: readonly string[]
  completionCriteriaVi: string
  formulaDisplay?: string
  sourceAttributionVi: string
  licenseVi: string
}

export interface ContentReviewItem {
  reviewId: string
  lessonCode: LabCode
  version: string
  titleVi: string
  authorId: string
  authorName: string
  submittedAt: string
  status: LessonLifecycleStatus
  preflightPassed: boolean
  preflightNotesVi: readonly string[]
  reviewerNotesVi?: string
}

// ============================================================================
// M03 — SIMULATION RUNS, SESSIONS & 3D IDENTIFICATION QUIZ
// ============================================================================

export interface SimulationTrialRun {
  runId: string
  labCode: SimLabCode
  lessonVersion: string
  engineVersion: string
  seed: string
  inputs: Record<string, number | string>
  outputs: Record<string, number | string>
  serverVerified: boolean
  recordedAt: string
  studentNote?: string
}

export interface SavedLabSession {
  sessionId: string
  labCode: LabCode
  lessonVersion: string
  engineVersion: string
  seed?: string
  titleVi: string
  params: Record<string, number | string>
  savedAt: string
  compatible: boolean
  status: "ACTIVE" | "LOCKED" | "REVOKED"
}

export interface BlindBioQuizItem {
  questionId: string
  promptVi: string
  hintCategoryVi: string
  requiresExplanation?: boolean
}

export interface BioQuizAttemptResult {
  attemptId: string
  receiptId: string
  labCode: BioLabCode
  submittedAt: string
  totalQuestions: number
  correctCount: number
  scorePercent: number
  released: boolean
  itemResults: readonly {
    questionId: string
    selectedStructureId: string
    isCorrect: boolean
  }[]
}

// ============================================================================
// M04 & M05 — CLASSES, ASSIGNMENTS, SUBMISSIONS, QUIZZES & RUBRIC GRADING
// ============================================================================

export interface ClassroomSummary {
  classId: string
  code: string
  nameVi: string
  subjectVi: string
  instructorId: string
  instructorName: string
  status: "OPEN" | "CLOSED" | "ARCHIVED"
  memberCount: number
  joinPolicy: "AUTO" | "APPROVAL_REQUIRED"
  inviteCode?: string
  myMembershipStatus?: "ACTIVE" | "PENDING" | "REMOVED" | "NONE"
}

export interface ClassMemberRecord {
  userId: string
  displayName: string
  email: string
  roleInClass: "INSTRUCTOR" | "LEARNER"
  status: "ACTIVE" | "PENDING" | "REMOVED"
  groupName?: string
  joinedAt: string
}

export interface RubricCriterion {
  criterionId: string
  titleVi: string
  descriptionVi: string
  maxPoints: number
}

export interface AssignmentRecord {
  assignmentId: string
  classId: string
  classNameVi: string
  titleVi: string
  labCode: LabCode
  pinnedLessonVersion: string
  stableObjectiveId: string
  status: "DRAFT" | "OPEN" | "CLOSED" | "ARCHIVED"
  openAt: string
  dueAt: string
  closeAt: string
  allowLate: boolean
  maxAttempts: number
  usedAttempts: number
  aiPolicy: "ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT"
  rubric: readonly RubricCriterion[]
  mySubmissionStatus?: "NOT_SUBMITTED" | "SUBMITTED" | "LATE" | "GRADED_DRAFT" | "RELEASED"
}

export interface SubmissionRecord {
  submissionId: string
  receiptId: string
  idempotencyKey: string
  revision: number
  assignmentId: string
  assignmentTitleVi: string
  classId: string
  learnerId: string
  learnerName: string
  labCode: LabCode
  pinnedLessonVersion: string
  attachedRunIds: readonly string[]
  commentaryVi: string
  submittedAt: string
  isLate: boolean
  status: "SUBMITTED" | "GRADED" | "RELEASED"
  aiReferenceSummaryVi?: string
  grade?: {
    gradeRevision: number
    status: "DRAFT" | "READY" | "RELEASED"
    criteriaScores: Record<string, number>
    totalScore: number
    maxScore: number
    feedbackVi: string
    gradedByName: string
    releasedAt?: string
    revisionReasonVi?: string
  }
}

// ============================================================================
// M07 — AI MISCONCEPTION COACH (UC18), RAG TUTOR (UC19) & AI OPS (UC34–36)
// ============================================================================

export interface AiPredictionRequest {
  labCode: LabCode
  lessonVersion: string
  questionId: string
  conceptId?: string
  explanationVi: string
  assignmentAiPolicy?: "ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT"
  verifiedFacts?: Record<string, number | string>
}

export interface AiPredictionResponse {
  predictionId: string
  requestId: string
  labCode: LabCode
  questionId: string
  reasonCode: AiReasonCode
  label: AiMisconceptionLabel | null
  confidence: number | null
  abstained: boolean
  feedbackTemplateId: string | null
  templateVersion: string | null
  feedbackVi: string
  recommendedSectionVi?: string
  modelVersion: string
  datasetVersion: string
  labelSchemaVersion: string
  estimatedTokens: number
}

export interface AiRagResponse {
  requestId: string
  status: "OK" | "INSUFFICIENT_CONTEXT" | "POLICY_BLOCKED" | "MODEL_UNAVAILABLE"
  answerVi: string
  citations: readonly {
    chunkId: string
    lessonCode: LabCode
    lessonVersion: string
    sectionTitleVi: string
    excerptVi: string
  }[]
  llmVersion: string
  retrieverVersion: string
  corpusIndexVersion: string
}

export interface AiDatasetRecord {
  datasetVersion: string
  topicVi: string
  status: "DRAFT" | "LABEL_REVIEW" | "FROZEN"
  totalSamples: number
  dualLabeledPercent: number
  agreementScore: number
  paraphraseLeakageDetected: boolean
  rightsBasisVi: string
  updatedAt: string
}

export interface AiTrainingRunRecord {
  runId: string
  datasetVersion: string
  baseModel: string
  runType: "KEYWORD_BASELINE" | "TFIDF_LR_BASELINE" | "FROZEN_PHOBERT" | "FINETUNED_PHOBERT"
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED"
  seed: number
  macroF1: number
  selectiveAccuracy: number
  coverage: number
  oodFalseAcceptRate: number
  isIllustrativeSample: true
  completedAt: string
}

export interface AiModelVersionRecord {
  modelVersion: string
  baseModel: string
  datasetVersion: string
  labelSchemaVersion: string
  thresholdConfigVersion: string
  status: AiModelLifecycleStatus
  p95LatencyMs: number
  macroF1: number
  selectiveAccuracy: number
  coverage: number
  validatedByInstructor?: string
  isIllustrativeSample: true
  updatedAt: string
}

// ============================================================================
// M08 — ISSUE REPORTING & TRIAGE (UC20, UC33)
// ============================================================================

export type IssueObjectType =
  | "LESSON"
  | "AI_PREDICTION"
  | "GAMIFICATION"
  | "BLOG_POST"
  | "BLOG_COMMENT"

export interface IssueTicketRecord {
  ticketId: string
  reporterId: string
  reporterName: string
  objectType: IssueObjectType
  objectId: string
  objectVersion: string
  categoryVi: string
  descriptionVi: string
  severity: "LOW" | "MEDIUM" | "HIGH"
  status: "OPEN" | "TRIAGED" | "NEEDS_INFO" | "IN_PROGRESS" | "RESOLVED" | "CLOSED"
  assigneeName?: string
  publicResolutionVi?: string
  linkedActionRoute?: string
  createdAt: string
}

// ============================================================================
// M09 — GAMIFICATION (UC37–UC43)
// ============================================================================

export interface XpLedgerEntry {
  entryId: string
  eventId: string
  learnerId: string
  programId: string
  stableObjectiveId: string
  objectiveTitleVi: string
  milestoneType: XpMilestoneType
  entryType: XpEntryType
  deltaXp: number
  ruleVersion: string
  evidenceRoute: string
  evidenceLabelVi: string
  reasonVi: string
  activityAt: string
  releasedAt: string
  ledgerRecordedAt: string
}

export interface LevelThreshold {
  level: number
  nameVi: string
  minXp: number
}

export interface BadgeRecord {
  badgeId: string
  titleVi: string
  descriptionVi: string
  criteriaVi: string
  scope: "PROGRAM" | "CHALLENGE"
  unlocked: boolean
  unlockedAt?: string
  evidenceLabelVi?: string
}

export interface ChallengeRecord {
  challengeId: string
  classId: string
  classNameVi: string
  titleVi: string
  descriptionVi: string
  status: "DRAFT" | "OPEN" | "CLOSED" | "CANCELLED"
  openAt: string
  endsAt: string
  rewardBadgeTitleVi: string
  objectives: readonly {
    stableObjectiveId: string
    labCode: LabCode
    titleVi: string
    status: "NOT_STARTED" | "PENDING_VALIDATION" | "COMPLETED"
  }[]
  enrolled: boolean
  joinedAt?: string
  progressStatus: "NOT_ENROLLED" | "ENROLLED" | "IN_PROGRESS" | "PENDING_VALIDATION" | "COMPLETED"
}

export interface StreakDayRecord {
  dateIso: string // YYYY-MM-DD in Asia/Ho_Chi_Minh
  qualified: boolean
  activityCount: number
  adjustedAfterRegrade?: boolean
}

export interface LeaderboardEntryRecord {
  rank: number
  learnerId: string
  displayName: string
  campaignScore: number
  completedMilestones: number
  isCurrentUser: boolean
}

export interface LeaderboardSnapshot {
  classId: string
  classNameVi: string
  campaignTitleVi: string
  projectionVersion: string
  updatedAt: string
  provisional: boolean
  provisionalReasonVi?: string
  currentUserOptedIn: boolean
  entries: readonly LeaderboardEntryRecord[]
}

export interface RewardPolicyVersionRecord {
  ruleVersion: string
  completionXp: number
  masteryXp: number
  updatedByName: string
  updatedAt: string
  reasonVi: string
}

export interface GamificationProfile {
  learnerId: string
  netXp: number
  currentLevel: LevelThreshold
  nextLevel: LevelThreshold | null
  levels: readonly LevelThreshold[]
  projectionVersion: string
  syncStatus: "SYNCED" | "PENDING_RECONCILE"
  updatedAt: string
  badges: readonly BadgeRecord[]
  ledger: readonly XpLedgerEntry[]
  currentStreakDays: number
  bestStreakDays: number
  dailyGoalActivities: number
  timezone: "Asia/Ho_Chi_Minh"
  streakCalendar: readonly StreakDayRecord[]
}

/**
 * Pure append-only XP ledger reducer (BR29, NFR13, AT13–AT14).
 * Deduplicates by eventId so replayed worker events never inflate XP,
 * and sums CREDIT / REVERSAL / RESTORE strictly without mutating original entries.
 */
export function computeNetXp(entries: readonly XpLedgerEntry[]): number {
  const seenEvents = new Set<string>()
  let total = 0
  for (const entry of entries) {
    if (seenEvents.has(entry.eventId)) continue
    seenEvents.add(entry.eventId)
    total += entry.deltaXp
  }
  return total
}

// ============================================================================
// M10 — SCIENTIFIC BLOG & MODERATION (UC44–UC50)
// ============================================================================

export interface BlogCategoryRecord {
  categoryId: string
  slug: string
  nameVi: string
  active: boolean
  visiblePostCount: number
  revision: number
}

export interface BlogTagRecord {
  tagId: string
  slug: string
  nameVi: string
  active: boolean
  visiblePostCount: number
}

export interface BlogRevisionRecord {
  revisionNumber: number
  status: BlogRevisionStatus
  proposedAudience: BlogAudience
  classId?: string
  classNameVi?: string
  titleVi: string
  excerptVi: string
  contentHtml: string
  sourcesVi: readonly string[]
  linkedLabCode?: LabCode
  proposedCategoryId?: string
  proposedCategoryNameVi?: string
  proposedTags?: readonly string[]
  coverImageUrl?: string
  coverImageAlt?: string
  coverImageLicenseVi?: string
  reviewerNotesVi?: string
  updatedAt: string
}

export interface BlogPostRecord {
  postId: string
  slug: string
  authorId: string
  authorName: string
  postStatus: BlogPostStatus
  categoryId: string
  categoryNameVi: string
  tags: readonly string[]
  publishedRevision?: BlogRevisionRecord
  workingRevision?: BlogRevisionRecord
  helpfulCount: number
  userMarkedHelpful: boolean
  userBookmarked: boolean
  publishedAt?: string
  suspendedReasonVi?: string
}

export interface BlogCommentRecord {
  commentId: string
  postId: string
  publicationRevision: number
  parentCommentId?: string
  authorId: string
  authorName: string
  bodyText: string
  status: BlogCommentStatus
  createdAt: string
  reviewerNotesVi?: string
}

// ============================================================================
// UNIFIED CONTRACT-FIRST API CLIENT INTERFACE
// ============================================================================

export interface FaultSimulatorConfig {
  aiModelUnavailable: boolean
  aiLowConfidence: boolean
  aiPolicyBlocked: boolean
  xpWorkerPending: boolean
  networkSubmitDrop: boolean
  classRevoked: boolean
}

export interface VirtualLabApiClient {
  readonly mode: "mock" | "live"
  getServerNowIso(): string
  identity: {
    getCurrentPrincipal(): Promise<SessionPrincipal>
    updateProfile(input: {
      displayName: string
      aiDataConsent: boolean
      leaderboardOptIn: boolean
      expectedVersion: number
    }): Promise<SessionPrincipal>
    listManagedUsers(): Promise<readonly ManagedUserRecord[]>
    updateUserAccess(input: {
      userId: string
      roles: readonly SystemRole[]
      permissions: readonly { flag: ScopedPermission; scopeType: "GLOBAL" | "CLASS"; scopeId?: string }[]
      status: "ACTIVE" | "LOCKED"
      reason: string
    }): Promise<ManagedUserRecord>
    listAuditLogs(): Promise<readonly AuditLogEntry[]>
  }
  learningContent: {
    listLessons(filters?: {
      query?: string
      discipline?: Discipline | "ALL"
      activityType?: ActivityType | "ALL"
      aiOnly?: boolean
    }): Promise<readonly LessonSummary[]>
    getLessonDetail(labCode: LabCode, pinnedVersion?: string): Promise<LessonDetail>
    listReviewQueue(): Promise<readonly ContentReviewItem[]>
    submitLessonForReview(input: {
      labCode: LabCode
      version: string
      titleVi: string
      changeNoteVi: string
      preflightPassed: boolean
      preflightNotesVi: readonly string[]
      idempotencyKey: string
    }): Promise<ContentReviewItem>
    reviewLesson(input: {
      reviewId: string
      decision: "APPROVE_PUBLISH" | "NEEDS_REVISION" | "SUSPEND"
      reasonVi: string
    }): Promise<ContentReviewItem>
  }
  simulationRecords: {
    listTrials(labCode?: SimLabCode): Promise<readonly SimulationTrialRun[]>
    recordTrial(input: {
      labCode: SimLabCode
      lessonVersion: string
      inputs: Record<string, number | string>
      studentNote?: string
    }): Promise<SimulationTrialRun>
    listSessions(): Promise<readonly SavedLabSession[]>
    saveSession(input: {
      labCode: LabCode
      lessonVersion: string
      engineVersion: string
      seed?: string
      titleVi: string
      params: Record<string, number | string>
    }): Promise<SavedLabSession>
    getBlindBioQuiz(labCode: BioLabCode): Promise<readonly BlindBioQuizItem[]>
    submitBioQuiz(input: {
      labCode: BioLabCode
      idempotencyKey: string
      answers: readonly { questionId: string; selectedStructureId: string }[]
    }): Promise<BioQuizAttemptResult>
  }
  classesAssessment: {
    listMyClasses(): Promise<readonly ClassroomSummary[]>
    joinClassByCode(inviteCode: string): Promise<ClassroomSummary>
    createClass(input: {
      nameVi: string
      subjectVi: string
      joinPolicy: "AUTO" | "APPROVAL_REQUIRED"
    }): Promise<ClassroomSummary>
    listClassMembers(classId: string): Promise<readonly ClassMemberRecord[]>
    updateMemberStatus(input: {
      classId: string
      userId: string
      status: "ACTIVE" | "REMOVED"
    }): Promise<ClassMemberRecord>
    listAssignments(classId?: string): Promise<readonly AssignmentRecord[]>
    createAssignment(input: {
      classId: string
      titleVi: string
      labCode: LabCode
      openAt: string
      dueAt: string
      closeAt: string
      allowLate: boolean
      maxAttempts?: number
      aiPolicy: "ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT"
    }): Promise<AssignmentRecord>
    submitReport(input: {
      assignmentId: string
      idempotencyKey: string
      attachedRunIds: readonly string[]
      commentaryVi: string
    }): Promise<SubmissionRecord>
    listSubmissions(classId?: string): Promise<readonly SubmissionRecord[]>
    gradeSubmission(input: {
      submissionId: string
      criteriaScores: Record<string, number>
      feedbackVi: string
      releaseNow: boolean
      revisionReasonVi?: string
    }): Promise<SubmissionRecord>
  }
  aiIntegration: {
    predictMisconception(input: AiPredictionRequest): Promise<AiPredictionResponse>
    askRagTutor(input: {
      labCode: LabCode
      questionVi: string
      assignmentAiPolicy?: "ALLOWED_HINTS" | "DISABLED_FOR_ASSESSMENT"
    }): Promise<AiRagResponse>
    listDatasets(): Promise<readonly AiDatasetRecord[]>
    listTrainingRuns(): Promise<readonly AiTrainingRunRecord[]>
    listModelVersions(): Promise<readonly AiModelVersionRecord[]>
    activateModelVersion(input: {
      modelVersion: string
      reasonVi: string
    }): Promise<AiModelVersionRecord>
  }
  gamification: {
    getMyProfile(): Promise<GamificationProfile>
    updateDailyGoal(dailyGoalActivities: number): Promise<GamificationProfile>
    listChallenges(): Promise<readonly ChallengeRecord[]>
    createChallenge(input: {
      classId: string
      titleVi: string
      descriptionVi: string
      openAt: string
      endsAt: string
      rewardBadgeTitleVi: string
      labCodes: readonly LabCode[]
    }): Promise<ChallengeRecord>
    enrollChallenge(challengeId: string, idempotencyKey: string): Promise<ChallengeRecord>
    getClassLeaderboard(classId: string): Promise<LeaderboardSnapshot>
    listLedger(learnerId?: string): Promise<readonly XpLedgerEntry[]>
    postReconciliationAdjustment(input: {
      learnerId: string
      stableObjectiveId: string
      milestoneType: XpMilestoneType
      entryType: XpEntryType
      deltaXp: number
      reasonVi: string
      idempotencyKey: string
    }): Promise<XpLedgerEntry>
    saveRewardPolicyVersion(input: {
      completionXp: number
      masteryXp: number
      reasonVi: string
    }): Promise<RewardPolicyVersionRecord>
  }
  blogModeration: {
    listPosts(filters?: {
      query?: string
      audience?: "ALL" | "PUBLIC" | "CLASS"
      categorySlug?: string
      labCode?: LabCode | "ALL"
      includeMine?: boolean
    }): Promise<readonly BlogPostRecord[]>
    getPostBySlug(slug: string): Promise<BlogPostRecord>
    saveDraft(input: {
      postId?: string
      expectedRevision?: number
      titleVi: string
      excerptVi: string
      contentHtml: string
      categoryId: string
      tags: readonly string[]
      proposedAudience: BlogAudience
      classId?: string
      linkedLabCode?: LabCode
      sourcesVi: readonly string[]
      coverImageAlt?: string
      coverImageLicenseVi?: string
    }): Promise<BlogPostRecord>
    submitForReview(input: {
      postId: string
      expectedRevision: number
      proposedAudience: "CLASS" | "PUBLIC"
      publicRightsConfirmed: boolean
    }): Promise<BlogPostRecord>
    withdrawBlogReview(postId: string): Promise<BlogPostRecord>
    retirePost(postId: string): Promise<BlogPostRecord>
    reviewBlogPost(input: {
      postId: string
      decision: "APPROVE_PUBLISH" | "NEEDS_REVISION" | "SUSPEND"
      reasonVi: string
    }): Promise<BlogPostRecord>
    restoreBlogPost(input: {
      postId: string
      reasonVi: string
    }): Promise<BlogPostRecord>
    listComments(postId: string, includePendingForMod?: boolean): Promise<readonly BlogCommentRecord[]>
    submitComment(input: {
      postId: string
      bodyText: string
      parentCommentId?: string
      idempotencyKey: string
    }): Promise<BlogCommentRecord>
    editOwnComment(input: {
      commentId: string
      bodyText: string
    }): Promise<BlogCommentRecord>
    withdrawOwnComment(commentId: string): Promise<BlogCommentRecord>
    moderateComment(input: {
      commentId: string
      decision: "APPROVED" | "REJECTED" | "HIDDEN"
      reasonVi: string
    }): Promise<BlogCommentRecord>
    toggleBookmark(postId: string): Promise<{ bookmarked: boolean }>
    toggleHelpful(postId: string): Promise<{ helpful: boolean; helpfulCount: number }>
    listBookmarks(): Promise<readonly BlogPostRecord[]>
    listTaxonomy(): Promise<{
      categories: readonly BlogCategoryRecord[]
      tags: readonly BlogTagRecord[]
    }>
    createCategory(input: { nameVi: string; slug: string }): Promise<BlogCategoryRecord>
    renameCategory(input: {
      categoryId: string
      nameVi: string
      expectedRevision: number
    }): Promise<BlogCategoryRecord>
    retireCategory(categoryId: string, expectedRevision: number): Promise<BlogCategoryRecord>
    createTag(input: { nameVi: string; slug: string }): Promise<BlogTagRecord>
    retireTag(tagId: string): Promise<BlogTagRecord>
  }
  administration: {
    reportIssue(input: {
      objectType: IssueObjectType
      objectId: string
      objectVersion: string
      categoryVi: string
      descriptionVi: string
    }): Promise<IssueTicketRecord>
    listIssues(scope: "MINE" | "ALL"): Promise<readonly IssueTicketRecord[]>
    resolveIssue(input: {
      ticketId: string
      status: IssueTicketRecord["status"]
      publicResolutionVi: string
    }): Promise<IssueTicketRecord>
  }
}
