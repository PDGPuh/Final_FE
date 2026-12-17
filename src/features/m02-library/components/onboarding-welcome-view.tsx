"use client"

import * as React from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowRight,
  Award,
  Box,
  ChevronLeft,
  ClipboardCheck,
  Clock,
  Cpu,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react"
import { PikoMascot } from "@/components/mascot/piko-mascot"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  BRILLIANT_SPRING,
  GeometricSparkBurst,
  useMotionReduced,
} from "@/components/motion/brilliant-motion"
import { Slider } from "@/components/ui/slider"
import { BIO_CELL_ASSETS } from "@/engines/bio3d/cell-data"
import { computeChe01Ph, computePhy01Ohm, type Che01Substance } from "@/engines/sim"
import type { LabCode } from "@/lib/api/contracts"
import { cn, formatSI } from "@/lib/utils"
import {
  rehydratePreferencesStore,
  usePreferencesStore,
  type DiagnosticConfidence,
  type OnboardingDailyMinutes,
  type OnboardingLevel,
  type OnboardingSubject,
} from "@/stores/use-preferences-store"

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10

interface SubjectOption {
  id: OnboardingSubject
  titleVi: string
  subtitleVi: string
  dotClass: string
  previewLabs: readonly { code: LabCode; labelVi: string }[]
}

const SUBJECT_OPTIONS: readonly SubjectOption[] = [
  {
    id: "BIO",
    titleVi: "Sinh học 3D",
    subtitleVi: "Xoay, cắt lớp và nhận diện bào quan tế bào tương tác.",
    dotClass: "bg-domain-bio",
    previewLabs: [
      { code: "BIO01", labelVi: "BIO01 · Tế bào động vật" },
      { code: "BIO02", labelVi: "BIO02 · Tế bào thực vật" },
    ],
  },
  {
    id: "PHY",
    titleVi: "Vật lý mô phỏng",
    subtitleVi: "Đo dòng điện định luật Ohm và khảo sát chu kỳ con lắc.",
    dotClass: "bg-domain-phy",
    previewLabs: [
      { code: "PHY01", labelVi: "PHY01 · Định luật Ohm" },
      { code: "PHY02", labelVi: "PHY02 · Con lắc đơn" },
    ],
  },
  {
    id: "CHE",
    titleVi: "Hóa học dung dịch",
    subtitleVi: "Thang pH dung dịch 25 °C và pha loãng bảo toàn số mol.",
    dotClass: "bg-domain-che",
    previewLabs: [
      { code: "CHE01", labelVi: "CHE01 · Đo pH dung dịch" },
      { code: "CHE02", labelVi: "CHE02 · Pha loãng C₁V₁" },
    ],
  },
]

interface MotivationOption {
  id: string
  titleVi: string
  captionVi: string
  icon: "classroom" | "bio3d" | "ai_coach" | "self_study"
}

const MOTIVATION_OPTIONS: readonly MotivationOption[] = [
  {
    id: "classroom",
    titleVi: "Thực hành & nộp bài trên lớp",
    captionVi: "Đính kèm mốc đo xác thực và nộp báo cáo theo rubric.",
    icon: "classroom",
  },
  {
    id: "bio3d",
    titleVi: "Hiểu sâu qua mô hình 3D",
    captionVi: "Chủ động xoay, cắt lớp và cô lập từng bào quan.",
    icon: "bio3d",
  },
  {
    id: "ai_coach",
    titleVi: "Luyện giải thích cùng AI PhoBERT",
    captionVi: "Phát hiện lỗi khái niệm sớm, an toàn, không chấm điểm hộ.",
    icon: "ai_coach",
  },
  {
    id: "self_study",
    titleVi: "Tự ôn thi & chinh phục thử thách",
    captionVi: "Duy trì chuỗi ngày học và tích lũy sổ cái XP minh bạch.",
    icon: "self_study",
  },
]

interface LevelOption {
  id: OnboardingLevel
  titleVi: string
  captionVi: string
  bars: 1 | 2 | 3
}

const LEVEL_OPTIONS: readonly LevelOption[] = [
  {
    id: "beginner",
    titleVi: "Mới bắt đầu",
    captionVi: "Cần hướng dẫn từng bước và minh họa trực quan ngay trên mô hình.",
    bars: 1,
  },
  {
    id: "classroom",
    titleVi: "Đang học trên lớp",
    captionVi: "Muốn thực hành song song chương trình và hoàn thành bài tập lớp.",
    bars: 2,
  },
  {
    id: "advanced",
    titleVi: "Ôn luyện nâng cao",
    captionVi: "Tập trung giải thích bản chất sâu và thử thách tổng hợp.",
    bars: 3,
  },
]

interface DailyGoalOption {
  minutes: OnboardingDailyMinutes
  headlineVi: string
  tagVi: string
  captionVi: string
  recommended?: boolean
}

const DAILY_GOAL_OPTIONS: readonly DailyGoalOption[] = [
  {
    minutes: 5,
    headlineVi: "5 phút / ngày",
    tagVi: "Nhẹ nhàng",
    captionVi: "1 phiên quan sát nhanh hoặc 1 câu kiểm tra khái niệm.",
  },
  {
    minutes: 10,
    headlineVi: "10 phút / ngày",
    tagVi: "Đều đặn",
    captionVi: "1 bài mô phỏng ngắn kèm phân tích giải thích cùng Piko.",
    recommended: true,
  },
  {
    minutes: 15,
    headlineVi: "15 phút / ngày",
    tagVi: "Chuyên sâu",
    captionVi: "Ghi trọn chuỗi mốc đo, so sánh đồ thị và hoàn thiện báo cáo.",
  },
]

interface LabRecommendationMeta {
  code: LabCode
  titleVi: string
  disciplineVi: string
  dotClass: string
  href: string
  aiPilotSupported: boolean
  reasonVi: string
}

const LAB_META: Record<LabCode, LabRecommendationMeta> = {
  BIO01: {
    code: "BIO01",
    titleVi: "Tế bào động vật (3D)",
    disciplineVi: "Sinh học 3D",
    dotClass: "bg-domain-bio",
    href: "/labs/BIO01/bio-3d",
    aiPilotSupported: true,
    reasonVi:
      "Bắt đầu với 6 bào quan nhân thực cốt lõi (Nhân tế bào, Ti thể, Bộ máy Golgi) và bài thực hành nhận diện không hiện nhãn.",
  },
  BIO02: {
    code: "BIO02",
    titleVi: "Tế bào thực vật (3D)",
    disciplineVi: "Sinh học 3D",
    dotClass: "bg-domain-bio",
    href: "/labs/BIO02/bio-3d",
    aiPilotSupported: true,
    reasonVi:
      "Mở rộng so sánh 3 cấu trúc đặc trưng thực vật: Thành cellulose, Lục lạp quang hợp và Không bào trung tâm.",
  },
  PHY01: {
    code: "PHY01",
    titleVi: "Định luật Ohm (I = U / R)",
    disciplineVi: "Vật lý mô phỏng",
    dotClass: "bg-domain-phy",
    href: "/labs/PHY01/physics",
    aiPilotSupported: true,
    reasonVi:
      "Khảo sát trực tiếp mối quan hệ tuyến tính U – I và nghịch biến R – I kèm trợ lý phát hiện lỗi khái niệm PhoBERT.",
  },
  PHY02: {
    code: "PHY02",
    titleVi: "Con lắc đơn (T = 2π√(L/g))",
    disciplineVi: "Vật lý mô phỏng",
    dotClass: "bg-domain-phy",
    href: "/labs/PHY02/physics",
    aiPilotSupported: false,
    reasonVi:
      "Kiểm chứng dao động góc nhỏ (θ ≤ 10°) với mô phỏng chuyển động thời gian thực và bảng ghi mốc đo xác thực.",
  },
  CHE01: {
    code: "CHE01",
    titleVi: "Đo pH dung dịch ở 25 °C",
    disciplineVi: "Hóa học dung dịch",
    dotClass: "bg-domain-che",
    href: "/labs/CHE01/chemistry",
    aiPilotSupported: false,
    reasonVi:
      "Thực hành đo pH axit mạnh HCl và bazơ mạnh NaOH trong miền chuẩn 10⁻⁵ đến 10⁻² mol/L kèm đồ thị logarit.",
  },
  CHE02: {
    code: "CHE02",
    titleVi: "Pha loãng dung dịch (C₁V₁ = C₂V₂)",
    disciplineVi: "Hóa học dung dịch",
    dotClass: "bg-domain-che",
    href: "/labs/CHE02/chemistry",
    aiPilotSupported: false,
    reasonVi:
      "Tính thể tích dung dịch gốc và nước cần thêm theo định luật bảo toàn số mol với kiểm tra cận biên tức thì.",
  },
}

const LEVEL_LABELS_VI: Record<OnboardingLevel, string> = {
  beginner: "Mới bắt đầu",
  classroom: "Đang học trên lớp",
  advanced: "Ôn luyện nâng cao",
}

function computeRecommendedLab(
  subject: OnboardingSubject | null,
  level: OnboardingLevel | null,
  confidence: Record<string, DiagnosticConfidence>,
): LabCode {
  if (subject === "PHY") {
    if (level === "advanced" && confidence.phy_ohm_ri === "yes") {
      return "PHY02"
    }
    return "PHY01"
  }
  if (subject === "CHE") {
    return level === "advanced" ? "CHE02" : "CHE01"
  }
  if (level === "advanced" && confidence.bio_mit_chl === "yes") {
    return "BIO02"
  }
  if (confidence.bio_mit_chl === "no") {
    return "BIO01"
  }
  return level === "classroom" && confidence.bio_mit_chl === "yes" ? "BIO02" : "BIO01"
}

function getSegmentProgress(step: WizardStep): readonly [number, number, number] {
  if (step === 1) return [0, 0, 0]
  const seg1 = step <= 5 ? ((step - 1) / 4) * 100 : 100
  const seg2 = step <= 5 ? 0 : step <= 7 ? ((step - 5) / 2) * 100 : 100
  const seg3 = step <= 7 ? 0 : ((step - 7) / 3) * 100
  return [seg1, seg2, seg3]
}

/* ============================================================================
 * Crisp Custom Scientific SVG Icons (Zero cx/cy Framer Motion animations!)
 * ========================================================================== */

function SubjectIllustration({ subject }: { subject: OnboardingSubject }) {
  if (subject === "BIO") {
    return (
      <svg viewBox="0 0 88 88" className="size-16" fill="none" aria-hidden="true">
        <circle cx="44" cy="44" r="34" fill="#FFFFFF" stroke="#146C43" strokeWidth="2.2" />
        <circle
          cx="44"
          cy="44"
          r="27"
          stroke="#146C43"
          strokeWidth="1.2"
          strokeDasharray="3 3"
          opacity="0.45"
        />
        <circle cx="40" cy="40" r="12" fill="#146C43" fillOpacity="0.14" stroke="#146C43" strokeWidth="2" />
        <circle cx="40" cy="40" r="4.5" fill="#146C43" />
        <ellipse
          cx="60"
          cy="54"
          rx="9"
          ry="5.5"
          transform="rotate(-24 60 54)"
          fill="#FFFFFF"
          stroke="#D97706"
          strokeWidth="1.8"
        />
        <path d="M55 56c2-2 4-1 5-3s3-1 5-3" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round" />
        <path
          d="M25 56c4 3 10 3 14 0M27 61c3 2 8 2 11 0"
          stroke="#0284C7"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    )
  }

  if (subject === "PHY") {
    return (
      <svg viewBox="0 0 88 88" className="size-16" fill="none" aria-hidden="true">
        <rect x="14" y="20" width="60" height="48" rx="14" fill="#FFFFFF" stroke="#0F5288" strokeWidth="2" />
        <path
          d="M22 36h10l3-6 5 12 5-12 5 12 3-6h13"
          stroke="#0F5288"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="44" cy="56" r="11" fill="#FFFFFF" stroke="#146C43" strokeWidth="2" />
        <path d="M44 56l5-6" stroke="#146C43" strokeWidth="2" strokeLinecap="round" />
        <circle cx="44" cy="56" r="2" fill="#146C43" />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 88 88" className="size-16" fill="none" aria-hidden="true">
      <path
        d="M36 16h16v14l16 32a10 10 0 0 1-9 14H29a10 10 0 0 1-9-14l16-32V16Z"
        fill="#FFFFFF"
        stroke="#B45309"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M25 54h38l5 10a6 6 0 0 1-5.4 8.6H25.4A6 6 0 0 1 20 64l5-10Z"
        fill="#B45309"
        fillOpacity="0.16"
      />
      <path d="M33 16h22" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="39" cy="62" r="2.2" fill="#B45309" />
      <circle cx="48" cy="59" r="1.8" fill="#0F5288" />
      <circle cx="45" cy="66" r="1.5" fill="#146C43" />
    </svg>
  )
}

function LevelMeterIllustration({
  bars,
  reducedMotion,
}: {
  bars: 1 | 2 | 3
  reducedMotion: boolean
}) {
  return (
    <svg viewBox="0 0 64 44" className="h-11 w-16" fill="none" aria-hidden="true">
      {[
        { x: 8, y: 26, h: 14, active: bars >= 1, delay: 0 },
        { x: 26, y: 17, h: 23, active: bars >= 2, delay: 0.06 },
        { x: 44, y: 7, h: 33, active: bars >= 3, delay: 0.12 },
      ].map((bar) => (
        <motion.rect
          key={bar.x}
          x={bar.x}
          y={bar.y}
          width="12"
          height={bar.h}
          rx="4"
          fill={bar.active ? "#146C43" : "#E6E2D8"}
          style={{ transformOrigin: `${bar.x + 6}px 40px` }}
          initial={reducedMotion ? false : { scaleY: 0.25, opacity: 0.4 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={
            reducedMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: bar.delay }
          }
        />
      ))}
    </svg>
  )
}

function MotivationIcon({ type }: { type: MotivationOption["icon"] }) {
  const props = { className: "size-6 text-primary", strokeWidth: 1.75, "aria-hidden": true as const }
  switch (type) {
    case "classroom":
      return <ClipboardCheck {...props} />
    case "bio3d":
      return <Box {...props} />
    case "ai_coach":
      return <MessageSquareText {...props} />
    case "self_study":
      return <Award {...props} />
  }
}

/* ============================================================================
 * Step 4 Interactive Mini-Try Widget (Uses Real Deterministic Lab Engines!)
 * ========================================================================== */

const MINI_BIO_IDS = ["NUC-01", "MIT-02", "GOL-03"] as const
const MINI_CHE_CONCS = [1e-4, 1e-3, 1e-2] as const

interface Step4MiniTryProps {
  subject: OnboardingSubject
  hasInteracted: boolean
  reducedMotion: boolean
  onInteract: () => void
}

function Step4InteractiveMiniTry({
  subject,
  hasInteracted,
  reducedMotion,
  onInteract,
}: Step4MiniTryProps) {
  const [voltage, setVoltage] = React.useState(12)
  const [selectedBioId, setSelectedBioId] = React.useState<(typeof MINI_BIO_IDS)[number]>("MIT-02")
  const [substance, setSubstance] = React.useState<Che01Substance>("HCl")
  const [concM, setConcM] = React.useState<number>(1e-3)

  const phyResult = React.useMemo(
    () => computePhy01Ohm({ voltageV: voltage, resistanceOhm: 100 }),
    [voltage],
  )
  const cheResult = React.useMemo(
    () => computeChe01Ph({ substance, concentrationM: concM }),
    [substance, concM],
  )
  const bioOrganelle = React.useMemo(
    () =>
      BIO_CELL_ASSETS.BIO01.structures.find((s) => s.structureId === selectedBioId) ??
      BIO_CELL_ASSETS.BIO01.structures[1]!,
    [selectedBioId],
  )

  const speechText = React.useMemo(() => {
    if (!hasInteracted) {
      return "Thử chạm hoặc kéo để quan sát nhé!"
    }
    if (subject === "PHY") {
      return "Tuyệt! Khi giữ R = 100 Ω cố định, tăng U làm cường độ dòng điện I tăng tỷ lệ thuận."
    }
    if (subject === "CHE") {
      return "Chính xác! Mỗi khi nồng độ đổi 10 lần, giá trị pH ở 25 °C dịch đúng 1,00 đơn vị."
    }
    return `Bạn đang xem ${bioOrganelle.nameVi} (${bioOrganelle.structureId}) — cấu trúc luôn gắn chặt với chức năng!`
  }, [hasInteracted, subject, bioOrganelle.nameVi, bioOrganelle.structureId])

  return (
    <div className="relative mx-auto w-full max-w-2xl pt-8">
      {/* Peeking Piko + Speech Bubble on top-right corner */}
      <div className="mb-3 flex items-end justify-end gap-3 sm:absolute sm:-top-2 sm:right-4 sm:z-10 sm:mb-0">
        <div className="max-w-[260px] rounded-xl border border-border bg-card px-3.5 py-2 text-xs leading-relaxed text-foreground shadow-sm">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={speechText}
              initial={reducedMotion ? false : { opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -3 }}
              transition={reducedMotion ? { duration: 0 } : { duration: 0.16, ease: BRILLIANT_EASE }}
              className="block"
            >
              {speechText}
            </motion.span>
          </AnimatePresence>
        </div>
        <div className="shrink-0 overflow-hidden">
          <PikoMascot
            size="sm"
            peek
            mood={hasInteracted ? "happy" : "pointing"}
            reactKey={`${subject}-${voltage}-${selectedBioId}-${substance}-${concM}`}
            interactive
          />
        </div>
      </div>

      {/* Crisp Neutral White Interactive Card (Ban #5 Compliant) */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-7">
        {subject === "PHY" ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="metric-value text-xs font-semibold text-muted-foreground">
                PHY01 · Thử nghiệm nhanh Định luật Ohm
              </span>
              <span className="metric-value rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                R = 100 Ω (cố định)
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-foreground">Hiệu điện thế nguồn (U)</span>
                <span className="metric-value text-base font-bold text-foreground">
                  {formatSI(voltage, "V", { decimals: 0 })}
                </span>
              </div>
              <Slider
                min={6}
                max={24}
                step={2}
                value={[voltage]}
                aria-label="Điều chỉnh hiệu điện thế U từ 6 đến 24 V"
                onValueChange={(vals) => {
                  const next = vals[0]
                  if (typeof next === "number") {
                    setVoltage(next)
                    onInteract()
                  }
                }}
              />
              <div className="metric-value flex justify-between text-[11px] text-muted-foreground">
                <span>6 V</span>
                <span>12 V</span>
                <span>18 V</span>
                <span>24 V</span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
                <span className="text-[11px] text-muted-foreground">Cường độ dòng điện (I)</span>
                <p className="metric-value mt-0.5 text-lg font-bold text-foreground">
                  {phyResult.ok ? formatSI(phyResult.outputs.currentA, "A", { decimals: 2 }) : "—"}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
                <span className="text-[11px] text-muted-foreground">Đổi đơn vị mA</span>
                <p className="metric-value mt-0.5 text-lg font-bold text-domain-phy">
                  {phyResult.ok ? formatSI(phyResult.outputs.currentMa, "mA", { decimals: 0 }) : "—"}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
                <span className="text-[11px] text-muted-foreground">Công suất tỏa nhiệt (P)</span>
                <p className="metric-value mt-0.5 text-lg font-bold text-foreground">
                  {phyResult.ok ? formatSI(phyResult.outputs.powerW, "W", { decimals: 2 }) : "—"}
                </p>
              </div>
            </div>
          </div>
        ) : subject === "CHE" ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="metric-value text-xs font-semibold text-muted-foreground">
                CHE01 · Đo pH dung dịch chuẩn 25 °C
              </span>
              <span className="metric-value rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground">
                pH + pOH = 14
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">Chọn chất tan</span>
                <div className="flex gap-2">
                  {(["HCl", "NaOH"] as const).map((sub) => {
                    const active = substance === sub
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => {
                          setSubstance(sub)
                          onInteract()
                        }}
                        className={cn(
                          "flex-1 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-muted",
                        )}
                      >
                        {sub === "HCl" ? "HCl · Axit mạnh" : "NaOH · Bazơ mạnh"}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-muted-foreground">Chọn nồng độ (C)</span>
                <div className="flex gap-1.5">
                  {MINI_CHE_CONCS.map((c) => {
                    const active = concM === c
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setConcM(c)
                          onInteract()
                        }}
                        className={cn(
                          "metric-value flex-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors",
                          active
                            ? "border-primary bg-card text-primary ring-1 ring-primary"
                            : "border-border bg-background text-foreground hover:bg-muted",
                        )}
                      >
                        {formatSI(c, "", { decimals: 0, scientific: true })}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Clean pH Scale Track */}
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Kết quả đo xác định tại 25 °C
                </span>
                <span className="metric-value text-2xl font-bold text-foreground">
                  pH = {cheResult.ok ? cheResult.outputs.pHDisplay : "—"}
                </span>
              </div>
              <div className="relative h-2.5 w-full rounded-full border border-border bg-background">
                <motion.div
                  className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-primary shadow-sm"
                  animate={{
                    left: `${cheResult.ok ? Math.min(96, Math.max(4, (cheResult.outputs.pH / 14) * 100)) : 50}%`,
                  }}
                  transition={reducedMotion ? { duration: 0 } : BRILLIANT_SPRING}
                />
              </div>
              <div className="metric-value flex justify-between text-[11px] text-muted-foreground">
                <span>0 (Axit mạnh)</span>
                <span>7 (Trung tính)</span>
                <span>14 (Bazơ mạnh)</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <span className="metric-value text-xs font-semibold text-muted-foreground">
              BIO01 · Chạm bào quan tế bào động vật
            </span>

            <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-[190px_minmax(0,1fr)]">
              {/* Interactive Cell Cross-Section Diagram */}
              <div className="mx-auto flex size-44 items-center justify-center rounded-lg border border-border bg-background p-3">
                <svg viewBox="0 0 180 180" className="size-full" fill="none" aria-label="Sơ đồ tương tác tế bào động vật">
                  <circle cx="90" cy="90" r="78" fill="#FFFFFF" stroke="#146C43" strokeWidth="2.2" />
                  <circle
                    cx="90"
                    cy="90"
                    r="68"
                    stroke="#146C43"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                    opacity="0.35"
                  />

                  {/* Nucleus hotspot */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Chọn Nhân tế bào NUC-01"
                    className="cursor-pointer outline-none"
                    onClick={() => {
                      setSelectedBioId("NUC-01")
                      onInteract()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setSelectedBioId("NUC-01")
                        onInteract()
                      }
                    }}
                  >
                    <circle
                      cx="78"
                      cy="78"
                      r="26"
                      fill="#146C43"
                      fillOpacity={selectedBioId === "NUC-01" ? "0.24" : "0.1"}
                      stroke="#146C43"
                      strokeWidth={selectedBioId === "NUC-01" ? "3" : "1.8"}
                    />
                    <circle cx="78" cy="78" r="9" fill="#146C43" />
                  </g>

                  {/* Mitochondrion hotspot */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Chọn Ti thể MIT-02"
                    className="cursor-pointer outline-none"
                    onClick={() => {
                      setSelectedBioId("MIT-02")
                      onInteract()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setSelectedBioId("MIT-02")
                        onInteract()
                      }
                    }}
                  >
                    <ellipse
                      cx="128"
                      cy="108"
                      rx="21"
                      ry="12"
                      transform="rotate(-24 128 108)"
                      fill="#D97706"
                      fillOpacity={selectedBioId === "MIT-02" ? "0.24" : "0.1"}
                      stroke="#D97706"
                      strokeWidth={selectedBioId === "MIT-02" ? "3" : "1.8"}
                    />
                    <path
                      d="M116 113c4-4 8-2 11-6s7-2 11-6"
                      stroke="#D97706"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Golgi hotspot */}
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label="Chọn Bộ máy Golgi GOL-03"
                    className="cursor-pointer outline-none"
                    onClick={() => {
                      setSelectedBioId("GOL-03")
                      onInteract()
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault()
                        setSelectedBioId("GOL-03")
                        onInteract()
                      }
                    }}
                  >
                    <rect
                      x="38"
                      y="112"
                      width="48"
                      height="32"
                      rx="12"
                      fill="#0284C7"
                      fillOpacity={selectedBioId === "GOL-03" ? "0.2" : "0.08"}
                      stroke="#0284C7"
                      strokeWidth={selectedBioId === "GOL-03" ? "2.6" : "1.6"}
                    />
                    <path
                      d="M47 123c9 4 21 4 30 0M49 131c7 3 19 3 26 0"
                      stroke="#0284C7"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </g>
                </svg>
              </div>

              {/* Organelle Selector + Verified Readout */}
              <div className="flex flex-col gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {MINI_BIO_IDS.map((id) => {
                    const org = BIO_CELL_ASSETS.BIO01.structures.find((s) => s.structureId === id)
                    if (!org) return null
                    const active = selectedBioId === id
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedBioId(id)
                          onInteract()
                        }}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-muted",
                        )}
                      >
                        {org.nameVi}
                      </button>
                    )
                  })}
                </div>

                <div className="rounded-lg border border-border bg-background p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {bioOrganelle.nameVi}
                    </span>
                    <span className="metric-value rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {bioOrganelle.structureId}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {bioOrganelle.functionVi}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ============================================================================
 * Main 10-Screen Brilliant-Inspired Onboarding Funnel
 * ========================================================================== */

export function OnboardingWelcomeView() {
  const reducedMotion = useMotionReduced()
  const saveOnboardingProfile = usePreferencesStore((state) => state.saveOnboardingProfile)
  const resetOnboarding = usePreferencesStore((state) => state.resetOnboarding)

  React.useEffect(() => {
    rehydratePreferencesStore()
  }, [])

  const [step, setStep] = React.useState<WizardStep>(1)
  const [direction, setDirection] = React.useState<1 | -1>(1)
  const [subject, setSubject] = React.useState<OnboardingSubject | null>(null)
  const [motivation, setMotivation] = React.useState<string | null>(null)
  const [hasInteractedMini, setHasInteractedMini] = React.useState(false)
  const [level, setLevel] = React.useState<OnboardingLevel | null>(null)
  const [dailyMinutes, setDailyMinutes] = React.useState<OnboardingDailyMinutes | null>(null)
  const [diagnosticConfidence, setDiagnosticConfidence] = React.useState<
    Record<string, DiagnosticConfidence>
  >({})

  const resolvedMinutes: OnboardingDailyMinutes = dailyMinutes ?? 10
  const recommendedLab = computeRecommendedLab(subject, level, diagnosticConfidence)
  const recommendedMeta = LAB_META[recommendedLab]
  const [seg1, seg2, seg3] = getSegmentProgress(step)

  const canContinue = React.useMemo(() => {
    switch (step) {
      case 1:
      case 4:
      case 5:
        return true
      case 2:
        return subject !== null
      case 3:
        return motivation !== null
      case 6:
        return level !== null
      case 7:
        return dailyMinutes !== null
      default:
        return false
    }
  }, [step, subject, motivation, level, dailyMinutes])

  const goNext = React.useCallback(() => {
    if (step >= 10) return
    setDirection(1)
    setStep((prev) => Math.min(10, prev + 1) as WizardStep)
  }, [step])

  const goBack = React.useCallback(() => {
    if (step <= 1) return
    setDirection(-1)
    setStep((prev) => Math.max(1, prev - 1) as WizardStep)
  }, [step])

  const handleDiagnosticAnswer = (key: string, value: DiagnosticConfidence) => {
    const nextConfidence = { ...diagnosticConfidence, [key]: value }
    setDiagnosticConfidence(nextConfidence)
    if (step === 9) {
      const nextRecommended = computeRecommendedLab(subject, level, nextConfidence)
      saveOnboardingProfile({
        completed: true,
        subject: subject ?? "BIO",
        motivation,
        level: level ?? "classroom",
        dailyMinutes: resolvedMinutes,
        diagnosticConfidence: nextConfidence,
        recommendedLab: nextRecommended,
      })
    }
    setDirection(1)
    setStep((prev) => Math.min(10, prev + 1) as WizardStep)
  }

  const handleRestart = () => {
    resetOnboarding()
    setSubject(null)
    setMotivation(null)
    setHasInteractedMini(false)
    setLevel(null)
    setDailyMinutes(null)
    setDiagnosticConfidence({})
    setDirection(-1)
    setStep(1)
  }

  const slideVariants = {
    enter: (dir: 1 | -1) => ({
      opacity: 0,
      x: reducedMotion ? 0 : dir * 40,
      scale: reducedMotion ? 1 : 0.985,
    }),
    center: {
      opacity: 1,
      x: 0,
      scale: 1,
    },
    exit: (dir: 1 | -1) => ({
      opacity: 0,
      x: reducedMotion ? 0 : dir * -40,
      scale: reducedMotion ? 1 : 0.985,
    }),
  }

  const isDiagnosticStep = step === 8 || step === 9
  const showStandardContinue = step !== 8 && step !== 9 && step !== 10

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Sticky Top Progress Chrome */}
      <header className="sticky top-0 z-20 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex size-9 shrink-0 items-center justify-center">
            {step > 1 ? (
              <button
                type="button"
                onClick={goBack}
                aria-label="Quay lại bước trước"
                className="inline-flex size-9 items-center justify-center rounded-full border border-transparent text-muted-foreground transition-colors hover:border-border hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            ) : null}
          </div>

          {/* 3-Segment Tactile Green Progress Bar */}
          <div
            role="progressbar"
            aria-label="Tiến độ thiết lập lộ trình phòng thí nghiệm"
            aria-valuemin={1}
            aria-valuemax={10}
            aria-valuenow={step}
            className={cn(
              "flex max-w-md flex-1 items-center gap-2 transition-opacity duration-200",
              step === 1 ? "opacity-0" : "opacity-100",
            )}
          >
            {[seg1, seg2, seg3].map((pct, index) => (
              <div
                key={index}
                className="h-2 flex-1 overflow-hidden rounded-full bg-border/80"
              >
                <motion.div
                  className="h-full rounded-full bg-primary"
                  initial={false}
                  animate={{ width: `${pct}%` }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.35,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                />
              </div>
            ))}
          </div>

          <Link
            href="/labs"
            className="shrink-0 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Bỏ qua →
          </Link>
        </div>
      </header>

      {/* Main Centered Onboarding Canvas */}
      <div className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-28 pt-4 sm:px-6">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.section
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{
              duration: reducedMotion ? 0 : 0.26,
              ease: BRILLIANT_EASE,
            }}
            className="flex w-full flex-col items-center"
          >
            {/* ============================================================
                STEP 1: INTRO
               ============================================================ */}
            {step === 1 ? (
              <div className="flex max-w-xl flex-col items-center text-center">
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.78, y: 14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={reducedMotion ? { duration: 0 } : BOUNCY_SPRING}
                >
                  <PikoMascot mood="wave" size="lg" interactive />
                </motion.div>
                <motion.h1
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reducedMotion ? { duration: 0 } : { duration: 0.4, delay: 0.08, ease: BRILLIANT_EASE }
                  }
                  className="mt-6 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-5xl"
                >
                  Xin chào, mình là Piko!
                </motion.h1>
                <motion.p
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reducedMotion ? { duration: 0 } : { duration: 0.36, delay: 0.14, ease: BRILLIANT_EASE }
                  }
                  className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg"
                >
                  Mình sẽ đồng hành cùng bạn trong phòng thí nghiệm ảo.
                </motion.p>
                <motion.p
                  initial={reducedMotion ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={
                    reducedMotion ? { duration: 0 } : { duration: 0.36, delay: 0.22, ease: BRILLIANT_EASE }
                  }
                  className="mt-3 text-xs text-muted-foreground"
                >
                  Thiết lập lộ trình 6 bài thí nghiệm 3D Sinh học, Vật lý &amp; Hóa học chỉ trong vài chạm.
                </motion.p>
              </div>
            ) : null}

            {/* ============================================================
                STEP 2: SUBJECT (Seg 1: 1/4)
               ============================================================ */}
            {step === 2 ? (
              <div className="flex w-full max-w-3xl flex-col gap-8">
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <PikoMascot
                    size="md"
                    mood={subject ? "happy" : "curious"}
                    reactKey={subject ?? "none"}
                    interactive
                    className="shrink-0"
                  />
                  <div className="flex flex-col gap-1.5">
                    <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      Bạn muốn khám phá phân môn nào trước?
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Bạn vẫn có thể thực hành cả 3 phân môn bất cứ lúc nào.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {SUBJECT_OPTIONS.map((opt, cardIdx) => {
                    const selected = subject === opt.id
                    return (
                      <div key={opt.id} className="relative flex flex-col">
                        <motion.button
                          type="button"
                          data-selected={selected ? "true" : "false"}
                          aria-pressed={selected}
                          onClick={() => setSubject(opt.id)}
                          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          whileHover={reducedMotion ? undefined : { y: -4 }}
                          whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                          transition={
                            reducedMotion
                              ? { duration: 0 }
                              : { ...BRILLIANT_SPRING, delay: cardIdx * 0.05 }
                          }
                          className="onboarding-choice-surface group relative z-10 flex h-full flex-col items-center gap-4 rounded-xl p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {selected ? (
                            <span className="absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-full bg-primary/10">
                              <AnimatedCheckmark className="size-4 text-domain-bio" />
                            </span>
                          ) : null}
                          <SubjectIllustration subject={opt.id} />
                          <div className="flex flex-col gap-1.5">
                            <span className="inline-flex items-center justify-center gap-2 text-base font-semibold text-foreground">
                              <span className={cn("size-2 rounded-full", opt.dotClass)} aria-hidden="true" />
                              {opt.titleVi}
                            </span>
                            <span className="text-xs leading-relaxed text-muted-foreground">
                              {opt.subtitleVi}
                            </span>
                          </div>
                        </motion.button>

                        {/* Elastic Spring Fan-out 2 tilted mini lab preview chips when selected */}
                        <AnimatePresence>
                          {selected ? (
                            <motion.div
                              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: -16 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.9 }}
                              transition={reducedMotion ? { duration: 0 } : BOUNCY_SPRING}
                              className="mt-3 flex flex-col items-center gap-2"
                            >
                              {opt.previewLabs.map((chip, idx) => (
                                <motion.div
                                  key={chip.code}
                                  initial={
                                    reducedMotion
                                      ? { opacity: 1 }
                                      : { opacity: 0, y: -18, scale: 0.72, rotate: 0 }
                                  }
                                  animate={{
                                    opacity: 1,
                                    y: 0,
                                    scale: 1,
                                    rotate: reducedMotion ? 0 : idx === 0 ? -2.4 : 2.4,
                                  }}
                                  transition={
                                    reducedMotion
                                      ? { duration: 0 }
                                      : { ...BOUNCY_SPRING, delay: idx * 0.065 }
                                  }
                                  className="metric-value inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-[11px] font-medium text-foreground shadow-sm"
                                >
                                  <span className={cn("size-1.5 rounded-full", opt.dotClass)} aria-hidden="true" />
                                  <span>{chip.labelVi}</span>
                                </motion.div>
                              ))}
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 3: MOTIVATION (Seg 1: 2/4)
               ============================================================ */}
            {step === 3 ? (
              <div className="flex w-full max-w-4xl flex-col gap-8">
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <PikoMascot
                    size="md"
                    mood={motivation ? "happy" : "curious"}
                    reactKey={motivation ?? "none"}
                    interactive
                    className="shrink-0"
                  />
                  <div className="flex flex-col gap-1.5">
                    <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      Điều gì thúc đẩy bạn đến với VirtualLab hôm nay?
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Piko sẽ ưu tiên gợi ý chế độ học và công cụ phù hợp nhất cho mục tiêu của bạn.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  {MOTIVATION_OPTIONS.map((opt, idx) => {
                    const selected = motivation === opt.id
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        data-selected={selected ? "true" : "false"}
                        aria-pressed={selected}
                        onClick={() => setMotivation(opt.id)}
                        initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={reducedMotion ? undefined : { y: -4 }}
                        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { ...BRILLIANT_SPRING, delay: idx * 0.045 }
                        }
                        className="onboarding-choice-surface relative flex flex-col items-center gap-4 rounded-xl p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {selected ? (
                          <span className="absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-full bg-primary/10">
                            <AnimatedCheckmark className="size-4 text-domain-bio" />
                          </span>
                        ) : null}
                        <span className="flex size-12 items-center justify-center rounded-lg border border-border bg-card shadow-xs">
                          <MotivationIcon type={opt.icon} />
                        </span>
                        <div className="flex flex-col gap-1.5">
                          <span className="text-sm font-semibold leading-snug text-foreground">
                            {opt.titleVi}
                          </span>
                          <span className="text-xs leading-relaxed text-muted-foreground">
                            {opt.captionVi}
                          </span>
                        </div>
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 4: VALUE PROP INTERSTITIAL 1 — INTERACTIVE MINI TRY!
               ============================================================ */}
            {step === 4 ? (
              <div className="flex w-full max-w-2xl flex-col items-center gap-6">
                <h1 className="max-w-xl text-center font-display text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Mình sẽ hướng dẫn bạn từng bước bằng tương tác thật, để bạn luôn hiểu bản chất.
                </h1>
                <Step4InteractiveMiniTry
                  subject={subject ?? "BIO"}
                  hasInteracted={hasInteractedMini}
                  reducedMotion={reducedMotion}
                  onInteract={() => setHasInteractedMini(true)}
                />
              </div>
            ) : null}

            {/* ============================================================
                STEP 5: VALUE PROP INTERSTITIAL 2 — ADAPTIVE PLAN & STREAK
               ============================================================ */}
            {step === 5 ? (
              <div className="flex w-full max-w-2xl flex-col items-center gap-8">
                <h1 className="max-w-xl text-center font-display text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  Mình ghi nhớ các khái niệm dễ nhầm và giúp bạn giữ nhịp học tập mỗi ngày.
                </h1>

                {/* Vertical Stepping-Disc Lab Roadmap Graphic */}
                <div className="relative mx-auto flex w-full max-w-md flex-col gap-5 py-2">
                  {/* Animated vertical hairline spine */}
                  <motion.div
                    aria-hidden="true"
                    initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={
                      reducedMotion ? { duration: 0 } : { duration: 0.55, delay: 0.1, ease: BRILLIANT_EASE }
                    }
                    className="absolute bottom-8 left-9 top-8 w-px origin-top bg-border"
                  />

                  {[
                    {
                      stepLabel: "01",
                      titleVi: "Khám phá 3D",
                      descVi: "Xoay, cắt lớp và đối chiếu tên, vai trò từng bào quan theo chuẩn sinh học.",
                      state: "done" as const,
                    },
                    {
                      stepLabel: "02",
                      titleVi: "Ghi mốc đo xác thực",
                      descVi: "Kiểm chứng công thức Ohm, con lắc, pH và pha loãng khớp máy chủ.",
                      state: "done" as const,
                    },
                    {
                      stepLabel: "03",
                      titleVi: "Lộ trình riêng cho bạn",
                      descVi: "Trợ lý AI gợi ý khái niệm dễ nhầm và duy trì chuỗi ngày học đều đặn.",
                      state: "active" as const,
                    },
                    {
                      stepLabel: "04",
                      titleVi: "Huy hiệu & Sổ cái XP",
                      descVi: "Ghi nhận bút toán bất biến, công khai tiến độ và thử thách lớp.",
                      state: "upcoming" as const,
                    },
                  ].map((node, idx) => {
                    const isActive = node.state === "active"
                    const isDone = node.state === "done"
                    return (
                      <motion.div
                        key={node.stepLabel}
                        initial={reducedMotion ? false : { opacity: 0.45, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { duration: 0.22, delay: idx * 0.03, ease: BRILLIANT_EASE }
                        }
                        className={cn(
                          "relative z-10 flex items-center gap-4 rounded-xl border px-4 py-3.5 transition-all",
                          isActive
                            ? "border-primary bg-card shadow-md ring-2 ring-primary/20"
                            : "border-border bg-card/90",
                        )}
                      >
                        <div className="relative flex size-10 shrink-0 items-center justify-center">
                          {isActive ? (
                            <div className="relative flex size-10 items-center justify-center rounded-full border-2 border-primary bg-primary text-primary-foreground shadow-sm">
                              {!reducedMotion ? (
                                <motion.span
                                  aria-hidden="true"
                                  animate={{ scale: [1, 1.38], opacity: [0.45, 0] }}
                                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary"
                                />
                              ) : null}
                              <span className="metric-value text-xs font-bold">{node.stepLabel}</span>
                            </div>
                          ) : isDone ? (
                            <div className="flex size-10 items-center justify-center rounded-full border border-primary/40 bg-background text-primary">
                              <AnimatedCheckmark className="size-4 text-primary" />
                            </div>
                          ) : (
                            <div className="flex size-10 items-center justify-center rounded-full border border-border bg-background text-muted-foreground">
                              <span className="metric-value text-xs font-semibold">{node.stepLabel}</span>
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span
                            className={cn(
                              "text-sm font-semibold",
                              isActive ? "text-primary" : "text-foreground",
                            )}
                          >
                            {node.titleVi}
                          </span>
                          <span className="text-xs leading-relaxed text-muted-foreground">
                            {node.descVi}
                          </span>
                        </div>

                        {isActive ? (
                          <div className="shrink-0">
                            <PikoMascot size="sm" mood="happy" interactive />
                          </div>
                        ) : null}
                      </motion.div>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 6: LEVEL (Seg 2: 1/2)
               ============================================================ */}
            {step === 6 ? (
              <div className="flex w-full max-w-3xl flex-col gap-8">
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <PikoMascot
                    size="md"
                    mood={level ? "happy" : "curious"}
                    reactKey={level ?? "none"}
                    interactive
                    className="shrink-0"
                  />
                  <div className="flex flex-col gap-1.5">
                    <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      Bạn đang ở mức nền tảng nào?
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Piko sẽ chọn bài mở đầu vừa sức để bạn có nhịp khởi động tốt nhất.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {LEVEL_OPTIONS.map((opt, idx) => {
                    const selected = level === opt.id
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        data-selected={selected ? "true" : "false"}
                        aria-pressed={selected}
                        onClick={() => setLevel(opt.id)}
                        initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={reducedMotion ? undefined : { y: -4 }}
                        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { ...BRILLIANT_SPRING, delay: idx * 0.05 }
                        }
                        className="onboarding-choice-surface relative flex flex-col items-center gap-4 rounded-xl p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {selected ? (
                          <span className="absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-full bg-primary/10">
                            <AnimatedCheckmark className="size-4 text-domain-bio" />
                          </span>
                        ) : null}
                        <LevelMeterIllustration bars={opt.bars} reducedMotion={reducedMotion} />
                        <div className="flex flex-col gap-1.5">
                          <span className="text-base font-semibold text-foreground">
                            {opt.titleVi}
                          </span>
                          <span className="text-xs leading-relaxed text-muted-foreground">
                            {opt.captionVi}
                          </span>
                        </div>
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 7: DAILY GOAL (Seg 2: 2/2)
               ============================================================ */}
            {step === 7 ? (
              <div className="flex w-full max-w-3xl flex-col gap-8">
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <PikoMascot
                    size="md"
                    mood="happy"
                    reactKey={dailyMinutes ?? "none"}
                    interactive
                    className="shrink-0"
                  />
                  <div className="flex flex-col gap-1.5">
                    <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      Mục tiêu phòng thí nghiệm mỗi ngày của bạn?
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Tính chuỗi ngày học theo giờ Việt Nam (GMT+7)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {DAILY_GOAL_OPTIONS.map((opt, idx) => {
                    const selected = dailyMinutes === opt.minutes
                    return (
                      <motion.button
                        key={opt.minutes}
                        type="button"
                        data-selected={selected ? "true" : "false"}
                        aria-pressed={selected}
                        onClick={() => setDailyMinutes(opt.minutes)}
                        initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        whileHover={reducedMotion ? undefined : { y: -4 }}
                        whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { ...BRILLIANT_SPRING, delay: idx * 0.05 }
                        }
                        className="onboarding-choice-surface relative flex flex-col items-center gap-3 rounded-xl p-6 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {selected ? (
                          <span className="absolute right-3 top-3 inline-flex size-6 items-center justify-center rounded-full bg-primary/10">
                            <AnimatedCheckmark className="size-4 text-domain-bio" />
                          </span>
                        ) : null}
                        <span className="flex size-11 items-center justify-center rounded-full border border-border bg-card text-primary">
                          <Clock className="size-5" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="flex flex-col items-center gap-1">
                          <span className="metric-value text-lg font-bold text-foreground">
                            {opt.headlineVi}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {opt.tagVi}
                            {opt.recommended ? " · Phổ biến" : ""}
                          </span>
                        </div>
                        <span className="text-xs leading-relaxed text-muted-foreground">
                          {opt.captionVi}
                        </span>
                      </motion.button>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 8: VISUAL DIAGNOSTIC 1 — BIO (Seg 3: 1/3)
               ============================================================ */}
            {step === 8 ? (
              <div className="flex w-full max-w-2xl flex-col items-center gap-6">
                <div className="flex flex-col items-center gap-3 text-center">
                  <PikoMascot size="sm" mood="curious" interactive />
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    Bạn có tự tin phân biệt vai trò của Ti thể và Lục lạp không?
                  </h1>
                </div>

                {/* Elevated Crisp White Visual Comparison Card */}
                <div className="grid w-full grid-cols-1 gap-4 rounded-xl border border-border bg-card p-6 shadow-sm sm:grid-cols-2">
                  <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-background p-5 text-center">
                    <svg viewBox="0 0 120 72" className="h-16 w-28" fill="none" aria-hidden="true">
                      <ellipse cx="60" cy="36" rx="46" ry="24" fill="#FFFFFF" stroke="#D97706" strokeWidth="2.4" />
                      <path
                        d="M24 36c6-12 12-12 18 0s12 12 18 0 12-12 18 0 12 12 18 0"
                        stroke="#D97706"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-foreground">Ti thể</span>
                      <span className="metric-value text-[11px] text-muted-foreground">
                        MIT-02 · Màng kép có mào cristae
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-background p-5 text-center">
                    <svg viewBox="0 0 120 72" className="h-16 w-28" fill="none" aria-hidden="true">
                      <ellipse cx="60" cy="36" rx="46" ry="24" fill="#FFFFFF" stroke="#146C43" strokeWidth="2.4" />
                      <rect x="30" y="25" width="16" height="5" rx="2.5" fill="#146C43" />
                      <rect x="30" y="33" width="16" height="5" rx="2.5" fill="#146C43" />
                      <rect x="30" y="41" width="16" height="5" rx="2.5" fill="#146C43" />
                      <rect x="74" y="25" width="16" height="5" rx="2.5" fill="#146C43" />
                      <rect x="74" y="33" width="16" height="5" rx="2.5" fill="#146C43" />
                      <rect x="74" y="41" width="16" height="5" rx="2.5" fill="#146C43" />
                      <path d="M46 35.5h28" stroke="#146C43" strokeWidth="1.8" />
                    </svg>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm font-semibold text-foreground">Lục lạp</span>
                      <span className="metric-value text-[11px] text-muted-foreground">
                        CHL-02 · Các chồng hạt grana diệp lục
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 9: VISUAL DIAGNOSTIC 2 — PHY (Seg 3: 2/3)
               ============================================================ */}
            {step === 9 ? (
              <div className="flex w-full max-w-2xl flex-col items-center gap-6">
                <div className="flex flex-col items-center gap-3 text-center">
                  <PikoMascot size="sm" mood="thinking" interactive />
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    Khi giữ nguyên U = 12 V và tăng R từ 100 Ω lên 200 Ω, dòng điện I thay đổi ra sao?
                  </h1>
                </div>

                {/* Elevated Crisp White Circuit Formula Card */}
                <div className="flex w-full flex-col items-center gap-5 rounded-xl border border-border bg-card p-6 shadow-sm">
                  <svg viewBox="0 0 320 112" className="h-28 w-full max-w-sm" fill="none" aria-label="Sơ đồ mạch điện định luật Ohm">
                    <rect x="28" y="18" width="264" height="76" rx="16" stroke="#0F5288" strokeWidth="2.2" />
                    {!reducedMotion ? (
                      <motion.rect
                        x="28"
                        y="18"
                        width="264"
                        height="76"
                        rx="16"
                        stroke="#38BDF8"
                        strokeWidth="2.4"
                        strokeDasharray="10 38"
                        strokeLinecap="round"
                        animate={{ strokeDashoffset: [0, -96] }}
                        transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                      />
                    ) : null}
                    {/* Voltage source on left */}
                    <rect x="14" y="38" width="28" height="36" rx="6" fill="#FAF9F5" />
                    <path d="M22 48h12M25 60h6" stroke="#0F5288" strokeWidth="2.6" strokeLinecap="round" />
                    {/* Resistor zigzag on top */}
                    <rect x="112" y="6" width="96" height="24" rx="6" fill="#FFFFFF" />
                    <path
                      d="M118 18h10l6-9 10 18 10-18 10 18 10-18 6 9h10"
                      stroke="#146C43"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Ammeter dial on bottom */}
                    <circle cx="160" cy="94" r="15" fill="#FFFFFF" stroke="#0F5288" strokeWidth="2.2" />
                    <text
                      x="160"
                      y="99"
                      textAnchor="middle"
                      fill="#0F5288"
                      fontSize="13"
                      fontWeight="700"
                    >
                      A
                    </text>
                  </svg>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <span className="metric-value rounded-lg border border-border bg-background px-3.5 py-1.5 text-sm font-bold text-foreground">
                      I = U / R
                    </span>
                    <span className="metric-value rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-medium text-muted-foreground">
                      U = 12 V (cố định)
                    </span>
                    <span className="metric-value rounded-lg border border-border bg-background px-3.5 py-1.5 text-xs font-semibold text-domain-phy">
                      R: 100 Ω → 200 Ω
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {/* ============================================================
                STEP 10: COMPLETION & PERSONALIZED LAUNCHPAD (Seg 3: 3/3)
               ============================================================ */}
            {step === 10 ? (
              <div className="flex w-full max-w-xl flex-col items-center gap-6 text-center">
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, scale: 0.72, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={reducedMotion ? { duration: 0 } : BOUNCY_SPRING}
                  className="relative flex items-center justify-center"
                >
                  <GeometricSparkBurst triggerKey="step10-celebrate" scale={1.35} />
                  <PikoMascot mood="celebrate" size="lg" interactive />
                </motion.div>

                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    reducedMotion ? { duration: 0 } : { duration: 0.4, delay: 0.1, ease: BRILLIANT_EASE }
                  }
                  className="flex flex-col gap-2"
                >
                  <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                    Mọi thứ đã sẵn sàng cho phòng thí nghiệm của bạn.
                  </h1>
                  <p className="text-sm text-muted-foreground">
                    Lộ trình cá nhân hóa đã được lưu cho phiên học trên trình duyệt này.
                  </p>
                </motion.div>

                {/* Crisp White Personalized Lab Recommendation Card */}
                <motion.div
                  initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={
                    reducedMotion ? { duration: 0 } : { duration: 0.44, delay: 0.16, ease: BRILLIANT_EASE }
                  }
                  className="flex w-full flex-col gap-4 rounded-xl border border-border bg-card p-6 text-left shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-muted-foreground">
                      Bài thí nghiệm đề xuất đầu tiên
                    </span>
                    <span className="metric-value rounded-lg border border-border bg-background px-2.5 py-0.5 text-xs font-semibold text-foreground">
                      {recommendedMeta.code}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <h2 className="font-display text-2xl font-semibold text-foreground">
                      {recommendedMeta.titleVi}
                    </h2>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {recommendedMeta.reasonVi}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 border-t border-border pt-4 sm:grid-cols-3">
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                      <Clock className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      <span className="metric-value font-medium text-foreground">
                        {resolvedMinutes} phút / ngày
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                      <Cpu className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      <span className="font-medium text-foreground">
                        {recommendedMeta.aiPilotSupported
                          ? "Trợ lý AI gợi ý sẵn sàng"
                          : "Mô phỏng chuẩn xác & hướng dẫn"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs">
                      <ShieldCheck className="size-3.5 shrink-0 text-primary" strokeWidth={1.75} aria-hidden="true" />
                      <span className="font-medium text-foreground">
                        {LEVEL_LABELS_VI[level ?? "classroom"]}
                      </span>
                    </div>
                  </div>
                </motion.div>

                {/* Primary Launch CTA + Quiet Secondary Links */}
                <div className="flex w-full max-w-[460px] flex-col items-center gap-4 pt-1">
                  <Link
                    href={recommendedMeta.href}
                    className="cta-tactile inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold text-white"
                  >
                    <span>Mở bài thí nghiệm ngay</span>
                    <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
                  </Link>

                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted-foreground">
                    <Link href="/labs" className="transition-colors hover:text-foreground">
                      Xem cả 6 bài Lab
                    </Link>
                    <span aria-hidden="true" className="text-border">
                      ·
                    </span>
                    <Link href="/classes/join" className="transition-colors hover:text-foreground">
                      Tham gia lớp học
                    </Link>
                    <span aria-hidden="true" className="text-border">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={handleRestart}
                      className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
                    >
                      <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden="true" />
                      <span>Chọn lại</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </motion.section>
        </AnimatePresence>
      </div>

      {/* Sticky Centered Bottom Action Bar (Steps 1–9) */}
      {showStandardContinue || isDiagnosticStep ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border/60 bg-background/95 px-4 py-4 backdrop-blur-md">
          <div className="mx-auto flex w-full max-w-[460px] items-center justify-center">
            {showStandardContinue ? (
              <button
                type="button"
                disabled={!canContinue}
                onClick={goNext}
                className="cta-tactile-dark inline-flex h-12 w-full items-center justify-center rounded-full px-6 text-sm font-semibold"
              >
                Tiếp tục
              </button>
            ) : (
              <div className="grid w-full grid-cols-3 gap-3">
                {(
                  [
                    { id: "no", labelVi: "Chưa rõ" },
                    { id: "maybe", labelVi: "Phân vân" },
                    { id: "yes", labelVi: "Tự tin" },
                  ] as const
                ).map((choice) => (
                  <motion.button
                    key={choice.id}
                    type="button"
                    whileHover={reducedMotion ? undefined : { y: -2 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                    transition={BRILLIANT_SPRING}
                    onClick={() =>
                      handleDiagnosticAnswer(
                        step === 8 ? "bio_mit_chl" : "phy_ohm_ri",
                        choice.id,
                      )
                    }
                    className={cn(
                      "inline-flex h-12 items-center justify-center rounded-full px-4 text-sm font-semibold",
                      choice.id === "yes" ? "cta-tactile-dark" : "cta-tactile-light",
                    )}
                  >
                    {choice.labelVi}
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
