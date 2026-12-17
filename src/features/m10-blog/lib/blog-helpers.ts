import {
  ApiError,
  type BlogAudience,
  type BlogCommentStatus,
  type BlogPostStatus,
  type BlogRevisionStatus,
  type Discipline,
  type LabCode,
} from "@/lib/api/contracts"

export interface LinkedLabMetadata {
  code: LabCode
  version: string
  titleVi: string
  subtitleVi: string
  discipline: Discipline
  disciplineLabelVi: string
  href: string
  workbenchHref: string
  specimenSrc: string
  telemetryPreview: string
  ctaLabelVi: string
}

export const LAB_CATALOG: Record<LabCode, LinkedLabMetadata> = {
  BIO01: {
    code: "BIO01",
    version: "v1.0",
    titleVi: "Tế bào động vật 3D",
    subtitleVi: "Quan sát mặt cắt ti thể, nếp gấp mào cristae và 6 bào quan nhân thực trong không gian 3D.",
    discipline: "BIOLOGY",
    disciplineLabelVi: "Sinh học 3D",
    href: "/labs/BIO01",
    workbenchHref: "/labs/BIO01/bio-3d",
    specimenSrc: "/images/specimens/bio01-animal-cell.webp",
    telemetryPreview: "360° 3D · 6 bào quan",
    ctaLabelVi: "Mở phòng Lab 3D",
  },
  BIO02: {
    code: "BIO02",
    version: "v1.0",
    titleVi: "Tế bào thực vật 3D",
    subtitleVi: "Đối chiếu thành cellulose, lục lạp quang hợp và không bào trung tâm cùng ti thể.",
    discipline: "BIOLOGY",
    disciplineLabelVi: "Sinh học 3D",
    href: "/labs/BIO02",
    workbenchHref: "/labs/BIO02/bio-3d",
    specimenSrc: "/images/specimens/bio02-plant-cell.webp",
    telemetryPreview: "360° 3D · 8 cấu trúc",
    ctaLabelVi: "Mở phòng Lab 3D",
  },
  PHY01: {
    code: "PHY01",
    version: "v1.0",
    titleVi: "Định luật Ohm (U – R – I)",
    subtitleVi: "Khảo sát tuyến tính I = U/R trong miền kiểm định với điện trở thuần 10–1000 Ω.",
    discipline: "PHYSICS",
    disciplineLabelVi: "Vật lý",
    href: "/labs/PHY01",
    workbenchHref: "/labs/PHY01/physics",
    specimenSrc: "/images/specimens/phy01-ohm-circuit.webp",
    telemetryPreview: "I = U / R · 0–24 V",
    ctaLabelVi: "Mở phòng Lab Vật lý",
  },
  PHY02: {
    code: "PHY02",
    version: "v1.0",
    titleVi: "Con lắc đơn lý tưởng",
    subtitleVi: "Đo chu kỳ dao động nhỏ T = 2π√(L/g) theo chiều dài dây và gia tốc trọng trường.",
    discipline: "PHYSICS",
    disciplineLabelVi: "Vật lý",
    href: "/labs/PHY02",
    workbenchHref: "/labs/PHY02/physics",
    specimenSrc: "/images/specimens/phy02-pendulum.webp",
    telemetryPreview: "T = 2π√(L/g) · θ₀ ≤ 10°",
    ctaLabelVi: "Mở phòng Lab Vật lý",
  },
  CHE01: {
    code: "CHE01",
    version: "v1.0",
    titleVi: "Thang đo pH dung dịch (25 °C)",
    subtitleVi: "Khảo sát pH = −log₁₀[H⁺] với dung dịch axit mạnh HCl và bazơ mạnh NaOH lý tưởng.",
    discipline: "CHEMISTRY",
    disciplineLabelVi: "Hóa học",
    href: "/labs/CHE01",
    workbenchHref: "/labs/CHE01/chemistry",
    specimenSrc: "/images/specimens/che01-ph-beaker.webp",
    telemetryPreview: "pH 1–14 · 25 °C",
    ctaLabelVi: "Mở phòng Lab Hóa học",
  },
  CHE02: {
    code: "CHE02",
    version: "v1.0",
    titleVi: "Pha loãng dung dịch (C₁V₁ = C₂V₂)",
    subtitleVi: "Kiểm chứng định luật bảo toàn số mol chất tan khi thêm dung môi nước tinh khiết.",
    discipline: "CHEMISTRY",
    disciplineLabelVi: "Hóa học",
    href: "/labs/CHE02",
    workbenchHref: "/labs/CHE02/chemistry",
    specimenSrc: "/images/specimens/che02-dilution-flasks.webp",
    telemetryPreview: "C₁V₁ = C₂V₂",
    ctaLabelVi: "Mở phòng Lab Hóa học",
  },
}

export const ALL_LAB_CODES: readonly LabCode[] = [
  "BIO01",
  "BIO02",
  "PHY01",
  "PHY02",
  "CHE01",
  "CHE02",
]

export interface StatusMeta {
  labelVi: string
  dotClassName: string
  textClassName: string
}

export const POST_STATUS_META: Record<BlogPostStatus, StatusMeta> = {
  ACTIVE: {
    labelVi: "Đang hiển thị",
    dotClassName: "bg-domain-bio",
    textClassName: "text-domain-bio",
  },
  UNPUBLISHED: {
    labelVi: "Chưa xuất bản",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
  RETIRED: {
    labelVi: "Đã lưu trữ",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
  SUSPENDED: {
    labelVi: "Đã đình chỉ",
    dotClassName: "bg-destructive",
    textClassName: "text-destructive",
  },
}

export const REVISION_STATUS_META: Record<BlogRevisionStatus, StatusMeta> = {
  DRAFT: {
    labelVi: "Bản nháp",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
  IN_REVIEW: {
    labelVi: "Chờ phản biện",
    dotClassName: "bg-domain-phy",
    textClassName: "text-domain-phy-text",
  },
  APPROVED: {
    labelVi: "Đã duyệt",
    dotClassName: "bg-domain-bio",
    textClassName: "text-domain-bio",
  },
  NEEDS_REVISION: {
    labelVi: "Cần chỉnh sửa",
    dotClassName: "bg-destructive",
    textClassName: "text-destructive",
  },
}

export const COMMENT_STATUS_META: Record<BlogCommentStatus, StatusMeta> = {
  PENDING: {
    labelVi: "Chờ duyệt",
    dotClassName: "bg-domain-phy",
    textClassName: "text-domain-phy-text",
  },
  APPROVED: {
    labelVi: "Đã duyệt",
    dotClassName: "bg-domain-bio",
    textClassName: "text-domain-bio",
  },
  REJECTED: {
    labelVi: "Từ chối",
    dotClassName: "bg-destructive",
    textClassName: "text-destructive",
  },
  HIDDEN: {
    labelVi: "Đã ẩn",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
  WITHDRAWN: {
    labelVi: "Đã rút lại",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
}

export const AUDIENCE_DESCRIPTION_VI: Record<BlogAudience, string> = {
  PRIVATE: "Chỉ tác giả nhìn thấy trong Studio cá nhân; không hiển thị công khai hay trong lớp.",
  CLASS: "Chỉ thành viên đang hoạt động của lớp học được chọn mới có quyền đọc.",
  PUBLIC: "Hiển thị công khai cho toàn bộ cộng đồng và khách tham quan sau khi được duyệt độc lập.",
}

export interface EditorialTocItem {
  id: string
  indexLabel: string
  label: string
  level: 2 | 3
}

/**
 * Strips inline tags inside an HTML heading string and decodes basic entities for TOC display.
 */
function stripInnerTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .trim()
}

/**
 * Injects deterministic anchor IDs into sanitized <h2>/<h3> tags and extracts an ordered TOC.
 */
export function buildSanitizedEditorialSections(
  sanitizedHtml: string,
  extras: { hasLinkedLab: boolean; hasSources: boolean; hasComments: boolean },
): { htmlWithIds: string; toc: EditorialTocItem[] } {
  const toc: EditorialTocItem[] = []
  let idx = 0

  const htmlWithIds = sanitizedHtml.replace(
    /<(h2|h3)\b([^>]*)>([\s\S]*?)<\/\1>/gi,
    (_full, tag: string, attrs: string, inner: string) => {
      idx += 1
      const id = `sec-${String(idx).padStart(2, "0")}`
      const cleanLabel = stripInnerTags(inner) || `Mục ${idx}`
      toc.push({
        id,
        indexLabel: String(idx).padStart(2, "0"),
        label: cleanLabel,
        level: tag.toLowerCase() === "h2" ? 2 : 3,
      })
      const cleanedAttrs = attrs.replace(/\s+id="[^"]*"/gi, "")
      return `<${tag} id="${id}"${cleanedAttrs}>${inner}</${tag}>`
    },
  )

  const appendExtra = (id: string, label: string) => {
    idx += 1
    toc.push({
      id,
      indexLabel: String(idx).padStart(2, "0"),
      label,
      level: 2,
    })
  }

  if (extras.hasLinkedLab) {
    appendExtra("phong-thi-nghiem-lien-ket", "Phòng thí nghiệm 3D liên kết")
  }
  if (extras.hasSources) {
    appendExtra("tai-lieu-tham-khao", "Nguồn & Tài liệu tham khảo")
  }
  if (extras.hasComments) {
    appendExtra("thao-luan", "Thảo luận tiền kiểm duyệt")
  }

  return { htmlWithIds, toc }
}

/**
 * Splits a Vietnamese article title into a main clause and a subtle italic botanical emphasis phrase
 * matching the Fraunces editorial spread aesthetic.
 */
export function splitEditorialTitle(title: string): { lead: string; accent: string | null } {
  const trimmed = title.trim()
  const colonIdx = trimmed.indexOf(":")
  if (colonIdx > 4 && colonIdx < trimmed.length - 8) {
    return {
      lead: trimmed.slice(0, colonIdx + 1),
      accent: trimmed.slice(colonIdx + 1).trim(),
    }
  }
  const words = trimmed.split(/\s+/)
  if (words.length >= 6) {
    const splitAt = Math.ceil(words.length * 0.55)
    return {
      lead: words.slice(0, splitAt).join(" "),
      accent: words.slice(splitAt).join(" "),
    }
  }
  return { lead: trimmed, accent: null }
}

/**
 * Estimates Vietnamese editorial reading time (words / 180 wpm, minimum 2 min for science notes).
 */
export function estimateReadingMinutes(html: string, excerpt = ""): number {
  const plain = `${excerpt} ${html}`.replace(/<[^>]+>/g, " ").trim()
  const words = plain ? plain.split(/\s+/).length : 0
  return Math.max(2, Math.round(words / 160) + 1)
}

/**
 * Extracts up to 3 concise reader takeaways (excerpt + blockquote / headings) for Piko's 30s summary card.
 */
export function extractQuickTakeaways(
  html: string,
  excerptVi: string,
  linkedLab?: LinkedLabMetadata | null,
): string[] {
  const points: string[] = []
  const trimmedExcerpt = excerptVi.trim()
  if (trimmedExcerpt) {
    points.push(trimmedExcerpt)
  }

  const quoteMatch = html.match(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/i)
  if (quoteMatch?.[1]) {
    const cleanQuote = stripInnerTags(quoteMatch[1])
    if (cleanQuote && !points.includes(cleanQuote)) {
      points.push(cleanQuote)
    }
  }

  const listMatches = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
  for (const m of listMatches) {
    if (points.length >= 3) break
    const cleanLi = stripInnerTags(m[1] ?? "")
    if (cleanLi.length >= 16) {
      points.push(cleanLi)
    }
  }

  if (points.length < 3 && linkedLab) {
    points.push(
      `Kiểm chứng trực tiếp trong phòng thí nghiệm ${linkedLab.code} (${linkedLab.titleVi} · ${linkedLab.telemetryPreview}).`,
    )
  }

  return points.slice(0, 3)
}

export function getApiErrorMessage(error: unknown, fallback = "Đã có lỗi xảy ra. Vui lòng thử lại."): string {
  if (error instanceof ApiError) {
    return error.message
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

export function getApiErrorCode(error: unknown): string | null {
  if (error instanceof ApiError) {
    return error.code
  }
  return null
}

export const blogKeys = {
  all: ["m10-blog"] as const,
  posts: (scopeKey: string, filters?: Record<string, unknown>) =>
    ["m10-blog", "posts", scopeKey, filters ?? {}] as const,
  postBySlug: (scopeKey: string, slug: string) => ["m10-blog", "post", scopeKey, slug] as const,
  comments: (scopeKey: string, postId: string, includePending: boolean) =>
    ["m10-blog", "comments", scopeKey, postId, includePending] as const,
  allModComments: (scopeKey: string) => ["m10-blog", "mod-comments", scopeKey] as const,
  bookmarks: (scopeKey: string) => ["m10-blog", "bookmarks", scopeKey] as const,
  taxonomy: (scopeKey: string) => ["m10-blog", "taxonomy", scopeKey] as const,
  auditLogs: (scopeKey: string) => ["m10-blog", "audit-logs", scopeKey] as const,
  myClasses: (scopeKey: string) => ["m10-blog", "my-classes", scopeKey] as const,
}
