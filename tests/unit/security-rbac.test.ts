import { describe, expect, it } from "vitest"
import { estimatePhoBertTokens, PHOBERT_MAX_TOKENS } from "@/lib/ai/token-budget"
import { ApiError } from "@/lib/api/contracts"
import { DEMO_PERSONAS } from "@/lib/api/mock/fixtures"
import { MockApiAdapter } from "@/lib/api/mock/mock-adapter"
import {
  canIndependentlyReview,
  hasAnyScopedPermission,
  hasScopedPermission,
} from "@/lib/rbac/permissions"
import { sanitizeBlogHtml, sanitizePlainComment } from "@/lib/security/sanitize-html"
import { validateImageUpload } from "@/lib/security/upload-validator"
import {
  DEFAULT_FAULTS,
  type DemoPersonaId,
  type RegisteredLearnerOverride,
} from "@/stores/use-dev-role-store"

describe("Security Sanitizers & Upload Validator (BR40 / NFR16 / AT22)", () => {
  it("strips <script>, inline event handlers, javascript: URIs, and <svg> from blog HTML", () => {
    const dirty =
      '<h2>Tiêu đề</h2><p>Đoạn văn</p><script>alert(1)</script><img src="x" onerror="alert(2)" /><a href="javascript:alert(3)">Link</a><svg onload="alert(4)"></svg>'
    const clean = sanitizeBlogHtml(dirty)
    expect(clean).toContain("<h2>Tiêu đề</h2>")
    expect(clean).not.toContain("<script")
    expect(clean).not.toContain("onerror")
    expect(clean).not.toContain("javascript:")
    expect(clean).not.toContain("<svg")

    expect(sanitizePlainComment("<b>Bình luận</b><script>xss()</script>")).toBe("Bình luận")

    // External links receive noopener noreferrer without duplicating rel/target or mutating http://
    const external = sanitizeBlogHtml(
      '<p><a href="http://example.org/docs" target="_self" rel="nofollow">Docs</a></p>',
    )
    expect(external).toContain('href="http://example.org/docs"')
    expect(external).toContain('rel="noopener noreferrer"')
    expect(external).toContain('target="_blank"')
    expect(external.match(/\brel=/g)).toHaveLength(1)
    expect(external.match(/\btarget=/g)).toHaveLength(1)

    // Strip class attribute to prevent Tailwind UI overlay/spoofing (BR40 / NFR16)
    const spoofedOverlay = sanitizeBlogHtml(
      '<p class="fixed inset-0 z-50 bg-white">Nội dung giả mạo</p>',
    )
    expect(spoofedOverlay).not.toContain("class=")
    expect(spoofedOverlay).not.toContain("fixed")
    expect(spoofedOverlay).toContain("Nội dung giả mạo")
  })

  it("accepts genuine PNG/JPEG/WebP magic bytes and blocks SVG, HTML, ZIP, and spoofed MIME", () => {
    const validPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 1])
    expect(validateImageUpload("cell.png", "image/png", validPng).valid).toBe(true)

    const validJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1])
    expect(validateImageUpload("ohm.jpg", "image/jpeg", validJpeg).valid).toBe(true)

    const fakeSvgNamedPng = new TextEncoder().encode("<svg><script>alert(1)</script></svg>")
    const spoofed = validateImageUpload("evil.png", "image/png", fakeSvgNamedPng)
    expect(spoofed.valid).toBe(false)
    expect(spoofed.errorCode).toBe("MAGIC_BYTES_MISMATCH")

    const svgRes = validateImageUpload("diagram.svg", "image/svg+xml", fakeSvgNamedPng)
    expect(svgRes.valid).toBe(false)
    expect(svgRes.errorCode).toBe("UNSUPPORTED_EXTENSION")
  })
})

describe("RBAC Separation-of-Duties & MockApiAdapter Contract Enforcement", () => {
  it("blocks self-review even for dual-role R03+R04 accounts (BR16 / BR36 / AT10 / AT19)", async () => {
    const dualUser = DEMO_PERSONAS["user-dual-lan"]
    const editorHa = DEMO_PERSONAS["user-editor-ha"]

    expect(canIndependentlyReview(dualUser, dualUser.userId, "content.review")).toBe(false)
    expect(canIndependentlyReview(dualUser, dualUser.userId, "blog.review")).toBe(false)
    expect(canIndependentlyReview(editorHa, dualUser.userId, "blog.review")).toBe(true)

    const adapter = new MockApiAdapter({
      getPersonaId: () => "user-dual-lan",
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    await expect(
      adapter.learningContent.reviewLesson({
        reviewId: "REV-LES-01",
        decision: "APPROVE_PUBLISH",
        reasonVi: "Tự duyệt thử nghiệm",
      }),
    ).rejects.toThrow(ApiError)

    await expect(
      adapter.blogModeration.reviewBlogPost({
        postId: "post-ph-log-scale-review",
        decision: "APPROVE_PUBLISH",
        reasonVi: "Tự duyệt thử nghiệm",
      }),
    ).rejects.toThrow(ApiError)
  })

  it("enforces idempotent report submission deduplication (BR12 / NFR04 / AT06)", async () => {
    const adapter = new MockApiAdapter({
      getPersonaId: () => "user-learner-anh",
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    const key = "idem-test-at06-fixed-key"
    const first = await adapter.classesAssessment.submitReport({
      assignmentId: "ASN-PHY01-01",
      idempotencyKey: key,
      attachedRunIds: ["RUN-PHY01-01"],
      commentaryVi: "Báo cáo kiểm chứng định luật Ohm.",
    })
    const second = await adapter.classesAssessment.submitReport({
      assignmentId: "ASN-PHY01-01",
      idempotencyKey: key,
      attachedRunIds: ["RUN-PHY01-01"],
      commentaryVi: "Báo cáo kiểm chứng định luật Ohm.",
    })

    expect(second.submissionId).toBe(first.submissionId)
    expect(second.receiptId).toBe(first.receiptId)
  })

  it("enforces AI POLICY_BLOCKED (AT07), UNSUPPORTED_LESSON, INPUT_TOO_LONG, and MODEL_UNAVAILABLE (AT08)", async () => {
    let faults = { ...DEFAULT_FAULTS }
    const adapter = new MockApiAdapter({
      getPersonaId: () => "user-learner-anh",
      getFaults: () => faults,
      persistToStorage: false,
    })

    const blocked = await adapter.aiIntegration.predictMisconception({
      labCode: "PHY01",
      lessonVersion: "v1.0",
      questionId: "Q1",
      explanationVi: "Tăng điện trở thì dòng điện giảm theo I = U/R.",
      assignmentAiPolicy: "DISABLED_FOR_ASSESSMENT",
    })
    expect(blocked.reasonCode).toBe("POLICY_BLOCKED")
    expect(blocked.abstained).toBe(true)

    const unsupported = await adapter.aiIntegration.predictMisconception({
      labCode: "PHY02",
      lessonVersion: "v1.0",
      questionId: "Q1",
      explanationVi: "Tăng chiều dài dây thì chu kỳ con lắc tăng.",
    })
    expect(unsupported.reasonCode).toBe("UNSUPPORTED_LESSON")

    const tooLong = await adapter.aiIntegration.predictMisconception({
      labCode: "PHY01",
      lessonVersion: "v1.0",
      questionId: "Q1",
      explanationVi: "điện trở ".repeat(220),
    })
    expect(tooLong.reasonCode).toBe("INPUT_TOO_LONG")

    faults = { ...DEFAULT_FAULTS, aiModelUnavailable: true }
    const down = await adapter.aiIntegration.predictMisconception({
      labCode: "PHY01",
      lessonVersion: "v1.0",
      questionId: "Q1",
      explanationVi: "Tăng R thì I giảm khi U không đổi.",
    })
    expect(down.reasonCode).toBe("MODEL_UNAVAILABLE")
  })

  it("enforces AT12 (blocks CANDIDATE model activation) and AT21 (revokes CLASS blog access)", async () => {
    let persona: DemoPersonaId = "user-admin-huy"
    let faults = { ...DEFAULT_FAULTS }
    const adapter = new MockApiAdapter({
      getPersonaId: () => persona,
      getFaults: () => faults,
      persistToStorage: false,
    })

    await expect(
      adapter.aiIntegration.activateModelVersion({
        modelVersion: "phobert-misconception-v1.4-cand",
        reasonVi: "Thử kích hoạt bản chưa kiểm định",
      }),
    ).rejects.toThrow(ApiError)

    const activated = await adapter.aiIntegration.activateModelVersion({
      modelVersion: "phobert-misconception-v1.3-rc1",
      reasonVi: "Đã kiểm định đầy đủ",
    })
    expect(activated.status).toBe("ACTIVE")

    persona = "user-learner-anh"
    faults = { ...DEFAULT_FAULTS, classRevoked: true }
    await expect(
      adapter.blogModeration.getPostBySlug("kinh-nghiem-tranh-nham-lan-u-va-r-lop-vl10-a1"),
    ).rejects.toThrow(ApiError)
  })

  it("grades ER-04 Rough ER explanations, persists submitLessonForReview with AT10 guard, and deduplicates comments", async () => {
    let persona: DemoPersonaId = "user-learner-anh"
    const adapter = new MockApiAdapter({
      getPersonaId: () => persona,
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    const erPred = await adapter.aiIntegration.predictMisconception({
      labCode: "BIO01",
      lessonVersion: "v1.0",
      questionId: "Q-BIO01-ER-04",
      explanationVi: "Lưới nội chất hạt gắn ribosome trên bề mặt giúp tổng hợp và vận chuyển protein tiết.",
      verifiedFacts: { structureId: "ER-04", organelleName: "Lưới nội chất hạt" },
    })
    expect(erPred.reasonCode).toBe("OK")
    expect(erPred.label).toBe("CORRECT_EXPLANATION")

    // Comment idempotency deduplication
    const c1 = await adapter.blogModeration.submitComment({
      postId: "post-mitochondria-atp",
      bodyText: "Bài viết giải thích rất dễ hiểu.",
      idempotencyKey: "cmt-idem-01",
    })
    const c2 = await adapter.blogModeration.submitComment({
      postId: "post-mitochondria-atp",
      bodyText: "Bài viết giải thích rất dễ hiểu.",
      idempotencyKey: "cmt-idem-01",
    })
    expect(c2.commentId).toBe(c1.commentId)

    // Submit lesson for review persists to queue & blocks self-review (AT10)
    persona = "user-editor-ha"
    const submitted = await adapter.learningContent.submitLessonForReview({
      labCode: "CHE01",
      version: "v1.1-draft",
      titleVi: "pH dung dịch lý tưởng (25 °C)",
      changeNoteVi: "Cập nhật tuyên bố giới hạn và đối chiếu ca chuẩn vàng.",
      preflightPassed: true,
      preflightNotesVi: ["Đạt 3/3 ca chuẩn vàng."],
      idempotencyKey: "rev-idem-01",
    })
    const queue = await adapter.learningContent.listReviewQueue()
    expect(queue.some((r) => r.reviewId === submitted.reviewId)).toBe(true)

    await expect(
      adapter.learningContent.reviewLesson({
        reviewId: submitted.reviewId,
        decision: "APPROVE_PUBLISH",
        reasonVi: "Tự duyệt thử",
      }),
    ).rejects.toThrow(ApiError)

    // Reviewer listPosts respects category filter even for IN_REVIEW drafts
    const bioOnly = await adapter.blogModeration.listPosts({ categorySlug: "sinh-hoc-te-bao" })
    expect(bioOnly.some((p) => p.postId === "post-ph-log-scale-review")).toBe(false)
  })

  it("blocks CLASS-scoped R03 from approving PUBLIC blog posts & moderating PUBLIC comments (AT19)", async () => {
    const instructorBao = DEMO_PERSONAS["user-instructor-bao"]
    // CLASS grant satisfies own class, NEVER satisfies omitted/PUBLIC scope
    expect(hasScopedPermission(instructorBao, "blog.review", "cls-vl10-a1")).toBe(true)
    expect(hasScopedPermission(instructorBao, "blog.review", "cls-sh11-b2")).toBe(false)
    expect(hasScopedPermission(instructorBao, "blog.review")).toBe(false)
    expect(hasAnyScopedPermission(instructorBao, "blog.review")).toBe(true)

    const adapter = new MockApiAdapter({
      getPersonaId: () => "user-instructor-bao",
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    // post-ph-log-scale-review is IN_REVIEW with proposedAudience === "PUBLIC"
    await expect(
      adapter.blogModeration.reviewBlogPost({
        postId: "post-ph-log-scale-review",
        decision: "APPROVE_PUBLISH",
        reasonVi: "Giảng viên lớp thử duyệt bài PUBLIC",
      }),
    ).rejects.toThrow(ApiError)

    // CMT-02 is on PUBLIC post post-mitochondria-atp
    await expect(
      adapter.blogModeration.moderateComment({
        commentId: "CMT-02",
        decision: "APPROVED",
        reasonVi: "Giảng viên lớp thử duyệt bình luận PUBLIC",
      }),
    ).rejects.toThrow(ApiError)
  })

  it("enforces AT02 (preflight block & SUSPEND sync), AT07 (bio quiz structure validation + non-spoiling AI), and AT14/AT15 (rubric bounds + XP ledger projection)", async () => {
    let persona: DemoPersonaId = "user-instructor-bao"
    const adapter = new MockApiAdapter({
      getPersonaId: () => persona,
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    // AT14/AT15: Rubric score bounds check, unknown key rejection & block RELEASED -> DRAFT downgrade
    await expect(
      adapter.classesAssessment.gradeSubmission({
        submissionId: "SUB-PHY01-001",
        criteriaScores: { "CRIT-DATA": 4, "CRIT-ANALYSIS": 4, "CRIT-LIMITS": 2, "EXTRA-BONUS": 5 },
        feedbackVi: "Thử tiêm tiêu chí lạ",
        releaseNow: true,
        revisionReasonVi: "Kiểm thử khóa tiêu chí lạ",
      }),
    ).rejects.toThrow(ApiError)

    await expect(
      adapter.classesAssessment.gradeSubmission({
        submissionId: "SUB-PHY01-001",
        criteriaScores: { "CRIT-DATA": 99, "CRIT-ANALYSIS": 4, "CRIT-LIMITS": 2 },
        feedbackVi: "Vượt điểm tối đa",
        releaseNow: true,
        revisionReasonVi: "Kiểm thử vượt biên",
      }),
    ).rejects.toThrow(ApiError)

    // UC23 maxAttempts persistence & UC43 live listLedger
    const customAsg = await adapter.classesAssessment.createAssignment({
      classId: "cls-vl10-a1",
      titleVi: "Bài kiểm tra Định luật Ohm (3 lượt)",
      labCode: "PHY01",
      openAt: "2026-12-01T00:00:00Z",
      dueAt: "2026-12-25T00:00:00Z",
      closeAt: "2026-12-26T00:00:00Z",
      allowLate: true,
      maxAttempts: 3,
      aiPolicy: "ALLOWED_HINTS",
    })
    expect(customAsg.maxAttempts).toBe(3)

    persona = "user-admin-huy"
    const liveLedger = await adapter.gamification.listLedger("user-learner-anh")
    expect(liveLedger.length).toBeGreaterThanOrEqual(10)
    persona = "user-instructor-bao"

    await expect(
      adapter.classesAssessment.gradeSubmission({
        submissionId: "SUB-PHY01-001",
        criteriaScores: { "CRIT-DATA": 4, "CRIT-ANALYSIS": 4, "CRIT-LIMITS": 2 },
        feedbackVi: "Hạ về nháp",
        releaseNow: false,
        revisionReasonVi: "Kiểm thử hạ nháp",
      }),
    ).rejects.toThrow(ApiError)

    // Release CHE01 submission >= 80% -> appends +20 MASTERY XP dynamically to learner ledger!
    persona = "user-learner-anh"
    const xpBefore = (await adapter.gamification.getMyProfile()).netXp
    persona = "user-instructor-bao"
    await adapter.classesAssessment.gradeSubmission({
      submissionId: "SUB-CHE01-002",
      criteriaScores: { "CRIT-PH-DATA": 4.5, "CRIT-PH-LOG": 4.5 },
      feedbackVi: "Đạt xuất sắc tiêu chí logarit pH.",
      releaseNow: true,
    })
    persona = "user-learner-anh"
    const xpAfterRelease = (await adapter.gamification.getMyProfile()).netXp
    expect(xpAfterRelease).toBe(xpBefore + 20)

    // Regrade below 80% -> appends -20 REVERSAL, keeping ledger append-only!
    persona = "user-instructor-bao"
    await adapter.classesAssessment.gradeSubmission({
      submissionId: "SUB-CHE01-002",
      criteriaScores: { "CRIT-PH-DATA": 2, "CRIT-PH-LOG": 2 },
      feedbackVi: "Phúc khảo hạ xuống dưới ngưỡng thành thạo.",
      releaseNow: true,
      revisionReasonVi: "Phát hiện sai sót số liệu đính kèm.",
    })
    persona = "user-learner-anh"
    const xpAfterReversal = (await adapter.gamification.getMyProfile()).netXp
    expect(xpAfterReversal).toBe(xpBefore)

    // AT07: Bio quiz rejects unknown structureId and generic bio hint never leaks answers
    await expect(
      adapter.simulationRecords.submitBioQuiz({
        labCode: "BIO01",
        idempotencyKey: "bio-bad-struct-01",
        answers: [{ questionId: "Q-BIO01-01", selectedStructureId: "FAKE-99" }],
      }),
    ).rejects.toThrow(ApiError)

    const blindHint = await adapter.aiIntegration.predictMisconception({
      labCode: "BIO01",
      lessonVersion: "v1.0",
      questionId: "Q-BIO01-01",
      explanationVi: "Bào quan này có màng khá đặc biệt trong tế bào sống.",
    })
    expect(blindHint.feedbackVi).not.toContain("ATP")
    expect(blindHint.feedbackVi).not.toContain("ADN")

    // AT02: SUSPEND syncs lesson status and hides it from getLessonDetail
    persona = "user-admin-huy"
    await adapter.learningContent.reviewLesson({
      reviewId: "REV-LES-02",
      decision: "SUSPEND",
      reasonVi: "Đình chỉ khẩn cấp kiểm chứng đồng bộ danh mục.",
    })
    await expect(adapter.learningContent.getLessonDetail("BIO02")).rejects.toThrow(ApiError)
  })

  it("enforces AT21 (member removal revokes CLASS access), AT23 (edited comment re-enters PENDING), and token budget parity", async () => {
    let persona: DemoPersonaId = "user-learner-anh"
    const adapter = new MockApiAdapter({
      getPersonaId: () => persona,
      getFaults: () => DEFAULT_FAULTS,
      persistToStorage: false,
    })

    // AT23: Editing an APPROVED comment resets status to PENDING
    const edited = await adapter.blogModeration.editOwnComment({
      commentId: "CMT-01",
      bodyText: "Cập nhật nhận xét sau khi quan sát lại mặt cắt ti thể.",
    })
    expect(edited.status).toBe("PENDING")

    // AT21: Removing learner from cls-vl10-a1 revokes CLASS blog & leaderboard access
    persona = "user-instructor-bao"
    await adapter.classesAssessment.updateMemberStatus({
      classId: "cls-vl10-a1",
      userId: "user-learner-anh",
      status: "REMOVED",
    })
    persona = "user-learner-anh"
    await expect(
      adapter.blogModeration.getPostBySlug("kinh-nghiem-tranh-nham-lan-u-va-r-lop-vl10-a1"),
    ).rejects.toThrow(ApiError)
    await expect(adapter.gamification.getClassLeaderboard("cls-vl10-a1")).rejects.toThrow(ApiError)

    // Token budget parity between canonical estimator and server guard
    const overLimitText = "điện trở thuần cường độ dòng điện ".repeat(40)
    expect(estimatePhoBertTokens(overLimitText)).toBeGreaterThan(PHOBERT_MAX_TOKENS)
    const pred = await adapter.aiIntegration.predictMisconception({
      labCode: "PHY01",
      lessonVersion: "v1.0",
      questionId: "Q-TOKEN",
      explanationVi: overLimitText,
    })
    expect(pred.reasonCode).toBe("INPUT_TOO_LONG")
    expect(pred.estimatedTokens).toBe(estimatePhoBertTokens(overLimitText))
  })

  it("isolates newly registered learners from seeded user-learner-anh without mutating Minh Anh", async () => {
    const persona: DemoPersonaId = "user-learner-anh"
    let registeredOverride: RegisteredLearnerOverride | null = {
      displayName: "Lê Minh Khoa",
      email: "minhkhoa@student.edu.vn",
      aiDataConsent: true,
    }
    const adapter = new MockApiAdapter({
      getPersonaId: () => persona,
      getFaults: () => DEFAULT_FAULTS,
      getRegisteredLearnerOverride: () => registeredOverride,
      persistToStorage: false,
    })

    const regPrincipal = await adapter.identity.getCurrentPrincipal()
    expect(regPrincipal.userId).toBe("user-registered-minhkhoa@student.edu.vn")
    expect(regPrincipal.enrolledClassIds).toEqual([])
    expect(regPrincipal.leaderboardOptIn).toBe(false)

    // Fresh learner has zero classes, zero assignments, and zero seeded XP
    expect(await adapter.classesAssessment.listMyClasses()).toEqual([])
    expect(await adapter.classesAssessment.listAssignments()).toEqual([])
    const regGam = await adapter.gamification.getMyProfile()
    expect(regGam.netXp).toBe(0)
    expect(regGam.ledger).toEqual([])

    // Profile update & class join apply strictly to the isolated registered learner
    const updatedReg = await adapter.identity.updateProfile({
      displayName: "Lê Minh Khoa (K27)",
      aiDataConsent: false,
      leaderboardOptIn: true,
      expectedVersion: regPrincipal.profileVersion,
    })
    expect(updatedReg.displayName).toBe("Lê Minh Khoa (K27)")
    await adapter.classesAssessment.joinClassByCode("VL10A1")
    const afterJoin = await adapter.classesAssessment.listMyClasses()
    expect(afterJoin.map((c) => c.classId)).toEqual(["cls-vl10-a1"])

    // Clearing override returns untouched Minh Anh with original name & seeded enrollment
    registeredOverride = null
    const anh = await adapter.identity.getCurrentPrincipal()
    expect(anh.userId).toBe("user-learner-anh")
    expect(anh.displayName).toBe("Nguyễn Minh Anh")
    expect(anh.enrolledClassIds).toEqual(["cls-vl10-a1"])
  })
})
