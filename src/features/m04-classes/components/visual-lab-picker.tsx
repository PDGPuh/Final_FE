"use client"

import * as React from "react"
import { Check } from "lucide-react"
import type { StudioDisciplineKey } from "@/components/ui/studio-form-primitives"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import type { LabCode } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

export interface StudioLabCatalogEntry {
  labCode: LabCode
  titleVi: string
  shortTitleVi: string
  discipline: StudioDisciplineKey
  disciplineLabelVi: string
  dotClass: string
  textClass: string
  version: string
  defaultAnswerKey: string
  sampleDistractors: readonly [string, string]
  samplePromptVi: string
  rubricPreview: readonly { titleVi: string; maxPoints: number }[]
}

export const STUDIO_LAB_CATALOG: Record<LabCode, StudioLabCatalogEntry> = {
  BIO01: {
    labCode: "BIO01",
    titleVi: "Tế bào động vật 3D",
    shortTitleVi: "Tế bào động vật",
    discipline: "BIO",
    disciplineLabelVi: "Sinh học 3D",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
    version: "v1.0",
    defaultAnswerKey: "MIT-02 (Ti thể)",
    sampleDistractors: ["Nhân tế bào (NUC-01)", "Bộ máy Golgi (GOL-03)"],
    samplePromptVi: "Chọn bào quan có màng trong gấp nếp tạo mào cristae để tổng hợp ATP.",
    rubricPreview: [
      { titleVi: "Nhận diện bào quan 3D", maxPoints: 4 },
      { titleVi: "Liên hệ cấu trúc – chức năng", maxPoints: 4 },
      { titleVi: "Trình bày khoa học", maxPoints: 2 },
    ],
  },
  BIO02: {
    labCode: "BIO02",
    titleVi: "Tế bào thực vật 3D",
    shortTitleVi: "Tế bào thực vật",
    discipline: "BIO",
    disciplineLabelVi: "Sinh học 3D",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
    version: "v1.0",
    defaultAnswerKey: "CHL-02 (Lục lạp)",
    sampleDistractors: ["Không bào trung tâm (VAC-03)", "Thành tế bào cellulose (CW-01)"],
    samplePromptVi: "Bào quan nào chỉ có ở tế bào thực vật và đảm nhận quá trình quang hợp?",
    rubricPreview: [
      { titleVi: "Phân biệt cấu trúc đặc trưng thực vật", maxPoints: 4 },
      { titleVi: "Giải thích quang hợp & áp suất trương", maxPoints: 4 },
      { titleVi: "Trình bày khoa học", maxPoints: 2 },
    ],
  },
  PHY01: {
    labCode: "PHY01",
    titleVi: "Định luật Ohm",
    shortTitleVi: "Định luật Ohm",
    discipline: "PHY",
    disciplineLabelVi: "Vật lý",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
    version: "v1.0",
    defaultAnswerKey: "I giảm một nửa (0,06 A)",
    sampleDistractors: ["I tăng gấp đôi (0,24 A)", "I không đổi khi U giữ nguyên"],
    samplePromptVi: "Khi giữ U = 12 V không đổi và tăng R từ 100 Ω lên 200 Ω, cường độ dòng điện I thay đổi thế nào?",
    rubricPreview: [
      { titleVi: "Đính kèm mốc đo xác thực I–U–R", maxPoints: 4 },
      { titleVi: "Phân tích quan hệ tuyến tính & nghịch biến", maxPoints: 4 },
      { titleVi: "Kiểm soát đơn vị SI", maxPoints: 2 },
    ],
  },
  PHY02: {
    labCode: "PHY02",
    titleVi: "Con lắc đơn lý tưởng",
    shortTitleVi: "Con lắc đơn",
    discipline: "PHY",
    disciplineLabelVi: "Vật lý",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
    version: "v1.0",
    defaultAnswerKey: "T tăng √2 lần",
    sampleDistractors: ["T tăng 2 lần", "T không phụ thuộc chiều dài dây L"],
    samplePromptVi: "Khi tăng chiều dài dây L của con lắc đơn lên gấp đôi (góc nhỏ θ₀ ≤ 10°), chu kỳ T thay đổi thế nào?",
    rubricPreview: [
      { titleVi: "Khảo sát chu kỳ T theo chiều dài L", maxPoints: 4 },
      { titleVi: "Tuân thủ giả định góc nhỏ θ₀ ≤ 10°", maxPoints: 4 },
      { titleVi: "Phân tích sai số & đơn vị", maxPoints: 2 },
    ],
  },
  CHE01: {
    labCode: "CHE01",
    titleVi: "pH dung dịch 25 °C",
    shortTitleVi: "Đo pH dung dịch",
    discipline: "CHE",
    disciplineLabelVi: "Hóa học",
    dotClass: "bg-domain-che",
    textClass: "text-domain-che-text",
    version: "v1.0",
    defaultAnswerKey: "pH tăng thêm 1,00 đơn vị",
    sampleDistractors: ["pH tăng gấp 10 lần", "pH giảm 1,00 đơn vị"],
    samplePromptVi: "Ở 25 °C, khi pha loãng dung dịch HCl để nồng độ [H⁺] giảm 10 lần thì pH thay đổi thế nào?",
    rubricPreview: [
      { titleVi: "Ghi số liệu đo pH HCl & NaOH", maxPoints: 4 },
      { titleVi: "Giải thích bước nhảy logarit theo nồng độ", maxPoints: 4 },
      { titleVi: "Kiểm tra điều kiện 25 °C", maxPoints: 2 },
    ],
  },
  CHE02: {
    labCode: "CHE02",
    titleVi: "Pha loãng dung dịch",
    shortTitleVi: "Pha loãng C₁V₁",
    discipline: "CHE",
    disciplineLabelVi: "Hóa học",
    dotClass: "bg-domain-che",
    textClass: "text-domain-che-text",
    version: "v1.0",
    defaultAnswerKey: "C₂ = 0,25 mol/L",
    sampleDistractors: ["C₂ = 0,50 mol/L", "C₂ = 1,00 mol/L"],
    samplePromptVi: "Pha loãng 0,25 L dung dịch 1,0 mol/L đến thể tích cuối 1,0 L thì nồng độ C₂ bằng bao nhiêu?",
    rubricPreview: [
      { titleVi: "Xác thực bảo toàn số mol C₁V₁ = C₂V₂", maxPoints: 4 },
      { titleVi: "Tính thể tích nước cần thêm chính xác", maxPoints: 4 },
      { titleVi: "Trình bày quy trình pha chế", maxPoints: 2 },
    ],
  },
}

export const ALL_STUDIO_LAB_CODES: readonly LabCode[] = [
  "BIO01",
  "BIO02",
  "PHY01",
  "PHY02",
  "CHE01",
  "CHE02",
]

export function detectClassDisciplines(subjectVi: string): StudioDisciplineKey[] {
  const normalized = subjectVi.toLowerCase()
  const found: StudioDisciplineKey[] = []
  if (normalized.includes("sinh") || normalized.includes("bio") || normalized.includes("tế bào")) {
    found.push("BIO")
  }
  if (normalized.includes("vật lý") || normalized.includes("lý") || normalized.includes("phy")) {
    found.push("PHY")
  }
  if (normalized.includes("hóa") || normalized.includes("che") || normalized.includes("dung dịch")) {
    found.push("CHE")
  }
  return found.length > 0 ? found : ["BIO", "PHY", "CHE"]
}

export function getSampleLabsForDisciplines(disciplines: readonly StudioDisciplineKey[]): LabCode[] {
  const result: LabCode[] = []
  if (disciplines.includes("BIO")) result.push("BIO01")
  if (disciplines.includes("PHY")) result.push("PHY01")
  if (disciplines.includes("CHE")) result.push("CHE01")
  return result.length > 0 ? result : ["BIO01", "PHY01", "CHE01"]
}

type VisualLabPickerGridProps =
  | {
      mode: "single"
      value: LabCode
      onChange: (code: LabCode) => void
      reduceMotion: boolean
      compact?: boolean
      className?: string
    }
  | {
      mode: "multi"
      value: readonly LabCode[]
      onChange: (codes: LabCode[]) => void
      reduceMotion: boolean
      compact?: boolean
      className?: string
    }

/**
 * Tactile 6-lab specimen selector with live miniature <LabSculpture /> graphics so
 * instructors recognize Biology 3D, Physics, and Chemistry labs immediately without reading plain dropdowns.
 */
export function VisualLabPickerGrid(props: VisualLabPickerGridProps) {
  const { mode, reduceMotion, compact = false, className } = props

  const isSelected = (code: LabCode): boolean =>
    mode === "single" ? props.value === code : props.value.includes(code)

  const handleSelect = (code: LabCode) => {
    if (mode === "single") {
      props.onChange(code)
      return
    }
    const exists = props.value.includes(code)
    const next = exists
      ? props.value.filter((item) => item !== code)
      : [...props.value, code]
    props.onChange(next)
  }

  return (
    <div
      role={mode === "single" ? "radiogroup" : "group"}
      aria-label="Chọn bài thí nghiệm"
      className={cn(
        "grid grid-cols-1 gap-2.5 sm:grid-cols-2",
        className,
      )}
    >
      {ALL_STUDIO_LAB_CODES.map((code) => {
        const entry = STUDIO_LAB_CATALOG[code]
        const selected = isSelected(code)
        return (
          <button
            key={code}
            type="button"
            role={mode === "single" ? "radio" : "checkbox"}
            aria-checked={selected}
            onClick={() => handleSelect(code)}
            className={cn(
              "group relative flex items-center gap-3 rounded-xl border text-left transition-[border-color,background-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              compact ? "p-2.5" : "p-3",
              selected
                ? "border-foreground bg-card shadow-xs ring-1 ring-foreground"
                : "border-border bg-card/75 hover:border-foreground/30 hover:bg-card",
            )}
          >
            <div
              className={cn(
                "flex shrink-0 items-center justify-center rounded-lg bg-[#F5F3EC] transition-transform duration-150 group-hover:scale-[1.03]",
                compact ? "size-11 p-1" : "size-12 p-1",
              )}
            >
              <LabSculpture
                labCode={code}
                reduceMotion={reduceMotion}
                className={compact ? "size-9" : "size-10"}
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-0.5 pr-5">
              <div className="flex items-center gap-1.5">
                <span className={cn("size-1.5 shrink-0 rounded-full", entry.dotClass)} aria-hidden="true" />
                <span className="metric-value shrink-0 text-[11px] font-bold text-foreground">
                  {code}
                </span>
                <span className={cn("truncate text-[11px] font-semibold", entry.textClass)}>
                  {entry.disciplineLabelVi}
                </span>
              </div>
              <span className="truncate text-xs font-semibold text-foreground sm:text-[13px]">
                {entry.titleVi}
              </span>
            </div>

            <span
              aria-hidden="true"
              className={cn(
                "absolute right-2.5 top-2.5 inline-flex size-4 items-center justify-center border transition-colors",
                mode === "single" ? "rounded-full" : "rounded-sm",
                selected
                  ? "border-domain-bio bg-domain-bio text-white"
                  : "border-border bg-background text-transparent group-hover:border-foreground/35",
              )}
            >
              <Check className="size-2.5" strokeWidth={2.75} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
