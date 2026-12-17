import {
  CHE01_BOUNDS,
  CHE02_BOUNDS,
  PHY01_BOUNDS,
  PHY02_BOUNDS,
} from "@/engines/sim"
import type { ModelAssumptionBound } from "@/components/ui/particles"
import type {
  ActivityType,
  Discipline,
  LabCode,
  LessonDetail,
  LessonLifecycleStatus,
} from "@/lib/api/contracts"

export const ALL_LAB_CODES: readonly LabCode[] = [
  "BIO01",
  "BIO02",
  "PHY01",
  "PHY02",
  "CHE01",
  "CHE02",
] as const

export function normalizeLabCode(raw: string): LabCode | null {
  const upper = raw.trim().toUpperCase()
  return (ALL_LAB_CODES as readonly string[]).includes(upper) ? (upper as LabCode) : null
}

export const DISCIPLINE_META: Record<
  Discipline,
  { labelVi: string; dotClass: string; badgeVariant: "bio" | "phy" | "che" }
> = {
  BIOLOGY: {
    labelVi: "Sinh học 3D",
    dotClass: "bg-domain-bio",
    badgeVariant: "bio",
  },
  PHYSICS: {
    labelVi: "Vật lý",
    dotClass: "bg-domain-phy",
    badgeVariant: "phy",
  },
  CHEMISTRY: {
    labelVi: "Hóa học",
    dotClass: "bg-domain-che",
    badgeVariant: "che",
  },
}

export const ACTIVITY_TYPE_LABELS_VI: Record<ActivityType, string> = {
  MODEL_3D: "Mô hình 3D tương tác",
  SIMULATION: "Mô phỏng tham số cố định",
  QUIZ: "Bài kiểm tra nhận diện",
}

export const LESSON_STATUS_META: Record<
  LessonLifecycleStatus,
  { labelVi: string; dotClass: string; textClass: string }
> = {
  DRAFT: {
    labelVi: "Bản nháp",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
  IN_REVIEW: {
    labelVi: "Chờ thẩm định",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
  },
  NEEDS_REVISION: {
    labelVi: "Cần chỉnh sửa",
    dotClass: "bg-domain-ai",
    textClass: "text-domain-ai",
  },
  APPROVED: {
    labelVi: "Đã duyệt",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  PUBLISHED: {
    labelVi: "Đang xuất bản",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  RETIRED: {
    labelVi: "Ngừng lưu hành",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
  SUSPENDED: {
    labelVi: "Đình chỉ khẩn cấp",
    dotClass: "bg-destructive",
    textClass: "text-destructive",
  },
}

export function getLabWorkbenchHref(labCode: LabCode): string {
  if (labCode === "BIO01" || labCode === "BIO02") return `/labs/${labCode}/bio-3d`
  if (labCode === "PHY01" || labCode === "PHY02") return `/labs/${labCode}/physics`
  return `/labs/${labCode}/chemistry`
}

export function getLabBoundsForPill(labCode: LabCode): readonly ModelAssumptionBound[] {
  switch (labCode) {
    case "BIO01":
      return [
        { parameter: "Tệp mô hình GLB", range: "4,2 / 10,0", unit: "MB" },
        { parameter: "Ánh xạ bào quan", range: "6 / 6", unit: "cấu trúc" },
      ]
    case "BIO02":
      return [
        { parameter: "Tệp mô hình GLB", range: "4,8 / 10,0", unit: "MB" },
        { parameter: "Ánh xạ cấu trúc", range: "8 / 8", unit: "cấu trúc" },
      ]
    case "PHY01":
      return [
        {
          parameter: "Hiệu điện thế U",
          range: `[${PHY01_BOUNDS.voltageV.min}; ${PHY01_BOUNDS.voltageV.max}]`,
          unit: PHY01_BOUNDS.voltageV.unit,
        },
        {
          parameter: "Điện trở R",
          range: `[${PHY01_BOUNDS.resistanceOhm.min}; 1.000]`,
          unit: PHY01_BOUNDS.resistanceOhm.unit,
        },
      ]
    case "PHY02":
      return [
        {
          parameter: "Chiều dài dây L",
          range: `[${PHY02_BOUNDS.lengthM.min}; ${PHY02_BOUNDS.lengthM.max}]`,
          unit: PHY02_BOUNDS.lengthM.unit,
        },
        {
          parameter: "Gia tốc g",
          range: `[${PHY02_BOUNDS.gravityMs2.min}; ${PHY02_BOUNDS.gravityMs2.max}]`,
          unit: PHY02_BOUNDS.gravityMs2.unit,
        },
        {
          parameter: "Biên độ góc θ₀",
          range: `[${PHY02_BOUNDS.initialAngleDeg.min}; ${PHY02_BOUNDS.initialAngleDeg.max}]`,
          unit: PHY02_BOUNDS.initialAngleDeg.unit,
        },
      ]
    case "CHE01":
      return [
        { parameter: "Danh mục chất", range: "HCl / NaOH", unit: "đơn chức" },
        { parameter: "Nồng độ C", range: "[10⁻⁵; 10⁻²]", unit: CHE01_BOUNDS.concentrationM.unit },
        { parameter: "Nhiệt độ chuẩn", range: "25", unit: "°C" },
      ]
    case "CHE02":
      return [
        {
          parameter: "Nồng độ đầu C₁",
          range: `(0; ${CHE02_BOUNDS.initialConcentrationM.max}]`,
          unit: CHE02_BOUNDS.initialConcentrationM.unit,
        },
        {
          parameter: "Thể tích đầu V₁",
          range: `(0; ${CHE02_BOUNDS.initialVolumeL.max}]`,
          unit: CHE02_BOUNDS.initialVolumeL.unit,
        },
        {
          parameter: "Thể tích cuối V₂",
          range: `[V₁; ${CHE02_BOUNDS.finalVolumeL.max}]`,
          unit: CHE02_BOUNDS.finalVolumeL.unit,
        },
      ]
  }
}

export function formatDateTimeVi(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(parsed))
}

export interface LessonDraftSnapshot {
  labCode: LabCode
  workingVersion: string
  titleVi: string
  subtitleVi: string
  summaryVi: string
  estimatedMinutes: number
  formulaDisplay: string
  objectivesVi: string[]
  procedureStepsVi: string[]
  assumptionsAndLimitsVi: string[]
  completionCriteriaVi: string
  sourceAttributionVi: string
  licenseVi: string
  rightsConfirmed: boolean
  noOpenStaxAiIngestionConfirmed: boolean
  noPiiConfirmed: boolean
  savedAt: string
}

function getDraftStorageKey(labCode: LabCode): string {
  return `sp27se068-lesson-draft-${labCode}`
}

export function createDraftFromLesson(lesson: LessonDetail): LessonDraftSnapshot {
  const minorBump = lesson.version.startsWith("v1.") ? "v1.1-draft" : `${lesson.version}-draft`
  return {
    labCode: lesson.labCode,
    workingVersion: minorBump,
    titleVi: lesson.titleVi,
    subtitleVi: lesson.subtitleVi,
    summaryVi: lesson.summaryVi,
    estimatedMinutes: lesson.estimatedMinutes,
    formulaDisplay: lesson.formulaDisplay ?? "",
    objectivesVi: [...lesson.objectivesVi],
    procedureStepsVi: [...lesson.procedureStepsVi],
    assumptionsAndLimitsVi: [...lesson.assumptionsAndLimitsVi],
    completionCriteriaVi: lesson.completionCriteriaVi,
    sourceAttributionVi: lesson.sourceAttributionVi,
    licenseVi: lesson.licenseVi,
    rightsConfirmed: true,
    noOpenStaxAiIngestionConfirmed: true,
    noPiiConfirmed: true,
    savedAt: lesson.publishedAt,
  }
}

export function loadLessonDraft(labCode: LabCode): LessonDraftSnapshot | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(getDraftStorageKey(labCode))
    if (!raw) return null
    return JSON.parse(raw) as LessonDraftSnapshot
  } catch {
    return null
  }
}

export function saveLessonDraft(draft: LessonDraftSnapshot): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(getDraftStorageKey(draft.labCode), JSON.stringify(draft))
  } catch {
    // Ignore storage quota errors in sandboxed tabs
  }
}

export function clearLessonDraft(labCode: LabCode): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(getDraftStorageKey(labCode))
  } catch {
    // Ignore storage errors
  }
}
