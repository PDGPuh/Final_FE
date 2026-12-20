"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Cpu,
  Flame,
  GraduationCap,
  Microscope,
  RotateCcw,
} from "lucide-react"
import { getLabWorkbenchHref } from "@/components/layout/command-palette"
import { PikoMascot } from "@/components/mascot/piko-mascot"
import {
  AnimatedCheckmark,
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  ScrollReveal,
} from "@/components/motion/brilliant-motion"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { VirtualLabMark } from "@/components/ui/virtual-lab-logo"
import {
  AnimalCellSculpture,
  LabSculpture,
  OhmCircuitSculpture,
  OpenAir3DDioramas,
  PhBeakerSculpture,
} from "@/features/m02-library/components/open-air-3d-dioramas"
import { getApiClient } from "@/lib/api/client"
import type { Discipline, LabCode, LessonSummary } from "@/lib/api/contracts"
import { cn, formatSI } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

type DemoSubject = "BIOLOGY" | "PHYSICS" | "CHEMISTRY"

interface BioDemoOrganelle {
  id: "MIT" | "NUC" | "GOL"
  code: string
  label: string
  role: string
  accentHex: string
  pikoTip: string
}

const BIO_DEMO_ORGANELLES: readonly BioDemoOrganelle[] = [
  {
    id: "MIT",
    code: "MIT-02",
    label: "Ti thể",
    role: "Tổng hợp ATP",
    accentHex: "#D97706",
    pikoTip:
      "Màng trong của ti thể gấp nếp tạo mào (cristae) giúp tăng diện tích tổng hợp ATP qua hô hấp tế bào.",
  },
  {
    id: "NUC",
    code: "NUC-01",
    label: "Nhân tế bào",
    role: "Lưu giữ ADN",
    accentHex: "#146C43",
    pikoTip:
      "Nhân tế bào lưu giữ vật chất di truyền ADN bên trong màng nhân kép và điều phối mọi hoạt động sống.",
  },
  {
    id: "GOL",
    code: "GOL-03",
    label: "Bộ máy Golgi",
    role: "Đóng gói protein",
    accentHex: "#0284C7",
    pikoTip:
      "Bộ máy Golgi tiếp nhận protein từ lưới nội chất hạt, hoàn thiện rồi đóng gói vào túi tiết để phân phối.",
  },
]

const CHE_CONCENTRATIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1e-4, label: "10⁻⁴ M" },
  { value: 1e-3, label: "10⁻³ M" },
  { value: 1e-2, label: "10⁻² M" },
]

const SUBJECT_TOGGLE_ITEMS: ReadonlyArray<{ value: DemoSubject; label: string }> = [
  { value: "BIOLOGY", label: "Sinh học 3D" },
  { value: "PHYSICS", label: "Vật lý" },
  { value: "CHEMISTRY", label: "Hóa học" },
]

const CURRICULUM_TAB_OPTIONS: ReadonlyArray<{ value: Discipline; label: string }> = [
  { value: "BIOLOGY", label: "Sinh học 3D" },
  { value: "PHYSICS", label: "Vật lý mô phỏng" },
  { value: "CHEMISTRY", label: "Hóa học dung dịch" },
]

const CURRICULUM_CLEAN_SPECS: Record<
  LabCode,
  {
    defaultTitleVi: string
    caption: string
    outcomes: readonly string[]
  }
> = {
  BIO01: {
    defaultTitleVi: "Tế bào động vật 3D",
    caption: "Mô hình 3D xoay 360° · 6 bào quan nhân thực",
    outcomes: [
      "Quan sát và cô lập 6 bào quan cốt lõi: Nhân, Ti thể, Bộ máy Golgi, Lưới nội chất hạt, Màng sinh chất và Lysosome.",
      "Tự kiểm tra năng lực nhận diện cấu trúc – chức năng ở chế độ ẩn nhãn.",
    ],
  },
  BIO02: {
    defaultTitleVi: "Tế bào thực vật 3D",
    caption: "Mô hình 3D xoay 360° · 8 cấu trúc tế bào thực vật",
    outcomes: [
      "Đối chiếu trực quan 3 cấu trúc đặc trưng của thực vật: Thành cellulose, Lục lạp và Không bào trung tâm.",
      "Phân biệt vai trò quang hợp của Lục lạp và hô hấp tế bào của Ti thể.",
    ],
  },
  PHY01: {
    defaultTitleVi: "Định luật Ohm (I = U / R)",
    caption: "Mạch điện chuẩn · Định luật Ohm I = U / R",
    outcomes: [
      "Thay đổi hiệu điện thế (0–24 V) và điện trở (1–1.000 Ω) để ghi nhận trực tiếp đồ thị I – U.",
      "Kiểm chứng quan hệ tỷ lệ thuận, tỷ lệ nghịch và kiểm tra lập luận cùng trợ lý Piko.",
    ],
  },
  PHY02: {
    defaultTitleVi: "Con lắc đơn lý tưởng",
    caption: "Dao động điều hòa · Chu kỳ T = 2π√(L / g)",
    outcomes: [
      "Điều chỉnh chiều dài dây treo, gia tốc trọng trường và góc lệch nhỏ ≤ 10° để đo chu kỳ thực.",
      "Quan sát trực quan đồ thị góc lệch theo thời gian và đối chiếu nhiều mốc đo.",
    ],
  },
  CHE01: {
    defaultTitleVi: "Đo pH dung dịch (25 °C)",
    caption: "Dung dịch lý tưởng tại 25 °C · pH = −log₁₀[H⁺]",
    outcomes: [
      "Khảo sát thang pH 1–14 của axit mạnh HCl và bazơ mạnh NaOH theo bậc nồng độ logarit.",
      "Đọc đồng thời pH, pOH và nồng độ ion từ điện cực thủy tinh mô phỏng.",
    ],
  },
  CHE02: {
    defaultTitleVi: "Pha loãng dung dịch (C₁V₁ = C₂V₂)",
    caption: "Bảo toàn số mol chất tan · C₁ · V₁ = C₂ · V₂",
    outcomes: [
      "Pha loãng dung dịch gốc và theo dõi sự thay đổi nồng độ khi thêm thể tích dung môi.",
      "Ghi lại bảng số liệu từng lần pha để đối chiếu và lập báo cáo thí nghiệm.",
    ],
  },
}

const STREAK_DAYS = [
  { label: "T2", done: true },
  { label: "T3", done: true },
  { label: "T4", done: true },
  { label: "T5", done: true },
  { label: "T6", done: true },
  { label: "T7", done: false },
  { label: "CN", done: false },
] as const

const XP_LEDGER_PREVIEW = [
  { id: "1", reason: "Hoàn thành BIO01 · Tế bào động vật 3D", amount: "+10 XP", positive: true },
  { id: "2", reason: "Đạt chuẩn báo cáo PHY01 · Định luật Ohm", amount: "+20 XP", positive: true },
  { id: "3", reason: "Đối soát cập nhật điểm thực hành", amount: "-20 XP", positive: false },
] as const

function SculptedMedallionPreview({ reduceMotion }: { reduceMotion: boolean }) {
  const uid = React.useId().replace(/:/g, "")
  return (
    <div className="flex items-center justify-around gap-4 py-1">
      {/* Sculpted Brass Compass */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.84 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={reduceMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: 0.05 }}
        whileHover={reduceMotion ? undefined : { y: -6, scale: 1.08, rotate: -2 }}
        className="flex cursor-default flex-col items-center gap-2 text-center"
      >
        <svg
          viewBox="0 0 80 80"
          className="size-16 drop-shadow-[0_6px_10px_rgba(20,24,31,0.12)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`m-gold-${uid}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#F6DC92" />
              <stop offset="55%" stopColor="#C89328" />
              <stop offset="100%" stopColor="#8A5E10" />
            </radialGradient>
          </defs>
          <ellipse cx={40} cy={70} rx={22} ry={4} fill="#14181F" opacity={0.1} />
          <circle cx={40} cy={38} r={26} fill={`url(#m-gold-${uid})`} />
          <circle cx={40} cy={38} r={20} fill="#FAF9F5" />
          <polygon points="40,22 44,38 40,42 36,38" fill="#146C43" />
          <polygon points="40,54 44,38 40,34 36,38" fill="#C89328" />
          <circle cx={40} cy={38} r={3} fill="#14181F" />
        </svg>
        <span className="text-xs font-semibold text-foreground">Khởi đầu Lab</span>
      </motion.div>

      {/* Sculpted Copper Circuit Disc */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.84 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={reduceMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: 0.16 }}
        whileHover={reduceMotion ? undefined : { y: -6, scale: 1.08, rotate: 2 }}
        className="flex cursor-default flex-col items-center gap-2 text-center"
      >
        <svg
          viewBox="0 0 80 80"
          className="size-16 drop-shadow-[0_6px_10px_rgba(20,24,31,0.14)]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`m-cop-${uid}`} cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#F5B57D" />
              <stop offset="52%" stopColor="#C86A28" />
              <stop offset="100%" stopColor="#7C340B" />
            </radialGradient>
          </defs>
          <ellipse cx={40} cy={70} rx={22} ry={4} fill="#14181F" opacity={0.11} />
          <circle cx={40} cy={38} r={26} fill={`url(#m-cop-${uid})`} />
          <circle cx={40} cy={38} r={20} fill="none" stroke="#FDE68A" strokeOpacity={0.55} strokeWidth={1.4} />
          <path
            d="M24 38H30L33 30L38 46L41 38H56"
            fill="none"
            stroke="#FFF7ED"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className="text-xs font-semibold text-foreground">Chuẩn mạch Ohm</span>
      </motion.div>

      {/* Sculpted Glass Chemistry Flask */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.84 }}
        whileInView={{ opacity: 1, y: 0, scale: 1 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={reduceMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: 0.27 }}
        whileHover={reduceMotion ? undefined : { y: -6, scale: 1.08, rotate: -2 }}
        className="flex cursor-default flex-col items-center gap-2 text-center"
      >
        <svg
          viewBox="0 0 80 80"
          className="size-16 drop-shadow-[0_6px_10px_rgba(20,24,31,0.12)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`m-che-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0369A1" />
            </linearGradient>
          </defs>
          <ellipse cx={40} cy={70} rx={20} ry={4} fill="#14181F" opacity={0.1} />
          <path
            d="M33 14H47V29L60 58C61.5 61.5 59 65 55 65H25C21 65 18.5 61.5 20 58L33 29V14Z"
            fill="#FFFFFF"
            stroke="#0369A1"
            strokeWidth={2.2}
          />
          <path
            d="M26 47H54L58.5 57.5C59.5 60 57.6 62.5 54.8 62.5H25.2C22.4 62.5 20.5 60 21.5 57.5L26 47Z"
            fill={`url(#m-che-${uid})`}
          />
          <rect x={30} y={11} width={20} height={4.5} rx={2} fill="#0284C7" />
        </svg>
        <span className="text-xs font-semibold text-foreground">Cân bằng pH</span>
      </motion.div>
    </div>
  )
}

const TAB_SPRING = {
  type: "spring" as const,
  stiffness: 320,
  damping: 29,
  mass: 0.9,
}

function LabSpecimenArtwork({
  labCode,
  reduceMotion,
}: {
  labCode: LabCode
  reduceMotion: boolean
}) {
  return <LabSculpture labCode={labCode} reduceMotion={reduceMotion} className="size-36 sm:size-40" />
}

/**
 * Approved 2C-3 + Brilliant.org-inspired Rhythmic Landing Page (/).
 * Clean unboxed editorial layout, standalone tabs, single-surface matte stages,
 * sculpted specimens, Piko interactive companion, and deep charcoal editorial footer.
 */
export function LandingView() {
  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const reduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const lessonsQuery = useQuery({
    queryKey: ["landing", "lessons"],
    queryFn: () => getApiClient().learningContent.listLessons(),
    staleTime: 60_000,
  })

  const lessons = React.useMemo(() => lessonsQuery.data ?? [], [lessonsQuery.data])

  // Section 2 interactive Piko sandbox state
  const [demoSubject, setDemoSubject] = React.useState<DemoSubject>("BIOLOGY")
  const [activeOrganelleId, setActiveOrganelleId] = React.useState<"MIT" | "NUC" | "GOL">("MIT")
  const [demoVoltage, setDemoVoltage] = React.useState<number>(12)
  const [demoSubstance, setDemoSubstance] = React.useState<"HCl" | "NaOH">("HCl")
  const [demoConc, setDemoConc] = React.useState<number>(1e-3)
  const [phoReplayKey, setPhoReplayKey] = React.useState<number>(0)

  // Section 3 curriculum explorer state
  const [curriculumDiscipline, setCurriculumDiscipline] = React.useState<Discipline>("BIOLOGY")
  const [selectedLabCode, setSelectedLabCode] = React.useState<LabCode>("BIO01")

  const disciplineLessons = React.useMemo(
    () => lessons.filter((item) => item.discipline === curriculumDiscipline),
    [curriculumDiscipline, lessons],
  )

  const activeCurriculumLesson: LessonSummary | undefined = React.useMemo(() => {
    const match = disciplineLessons.find((item) => item.labCode === selectedLabCode)
    return match ?? disciplineLessons[0]
  }, [disciplineLessons, selectedLabCode])

  const handleCurriculumDisciplineChange = (nextDiscipline: Discipline) => {
    setCurriculumDiscipline(nextDiscipline)
    const first = lessons.find((item) => item.discipline === nextDiscipline)
    if (first) {
      setSelectedLabCode(first.labCode)
    } else {
      setSelectedLabCode(
        nextDiscipline === "PHYSICS" ? "PHY01" : nextDiscipline === "CHEMISTRY" ? "CHE01" : "BIO01",
      )
    }
  }

  // Computed live physics & chemistry mini-sandbox readouts
  const demoCurrent = demoVoltage / 100
  const demoPh =
    demoSubstance === "HCl" ? -Math.log10(demoConc) : 14 + Math.log10(demoConc)
  const demoPoh = 14 - demoPh

  const activeOrganelle =
    BIO_DEMO_ORGANELLES.find((o) => o.id === activeOrganelleId) ?? BIO_DEMO_ORGANELLES[0]

  const pikoLiveBubble = React.useMemo(() => {
    if (demoSubject === "BIOLOGY") {
      return activeOrganelle?.pikoTip ?? ""
    }
    if (demoSubject === "PHYSICS") {
      return `Với R = 100 Ω và U = ${demoVoltage} V, dòng điện đạt ${formatSI(demoCurrent, "A", { decimals: 2 })}. Tăng U làm cường độ I tăng tỷ lệ thuận.`
    }
    return `Dung dịch ${demoSubstance} (${formatSI(demoConc, "mol/L", { decimals: 1, scientific: true })}) tại 25 °C có pH = ${demoPh.toFixed(2).replace(".", ",")} (${demoSubstance === "HCl" ? "môi trường axit mạnh" : "môi trường bazơ mạnh"}).`
  }, [activeOrganelle, demoConc, demoCurrent, demoPh, demoSubject, demoSubstance, demoVoltage])

  const activePreviewCode: LabCode =
    activeCurriculumLesson?.labCode ?? selectedLabCode
  const activePreviewSpec = CURRICULUM_CLEAN_SPECS[activePreviewCode]

  return (
    <div className="flex flex-col">
      {/* ====================================================================
          SECTION 1 — APPROVED 2C-3 SUNLIT OPEN-AIR HERO (#FAF9F5)
         ==================================================================== */}
      <section className="mx-auto flex w-full max-w-7xl flex-col items-center gap-8 px-4 pb-16 pt-10 text-center sm:px-6 sm:pt-14 lg:px-8">
        <div className="flex max-w-4xl flex-col items-center gap-4">
          <motion.h1
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reduceMotion ? { duration: 0 } : { duration: 0.48, ease: BRILLIANT_EASE }}
            className="font-display text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-6xl lg:text-[4.25rem]"
          >
            Chạm, xoay và kiểm chứng
            <br />
            <span className="text-domain-bio">khoa học thật.</span>
          </motion.h1>

          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.08, ease: BRILLIANT_EASE }
            }
            className="max-w-2xl text-balance text-base leading-relaxed text-muted-foreground sm:text-lg"
          >
            Mô hình 3D tế bào sinh học, mô phỏng Vật lý &amp; Hóa học xác định và trợ lý gợi ý AI.
          </motion.p>
        </div>

        {/* Dual 3D Tactile Pill CTAs */}
        <motion.div
          data-tour="landing-hero-cta"
          initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            reduceMotion ? { duration: 0 } : { duration: 0.45, delay: 0.16, ease: BRILLIANT_EASE }
          }
          className="flex flex-wrap items-center justify-center gap-3.5 pt-1"
        >
          <Link
            href="/welcome"
            className="cta-tactile inline-flex h-12 items-center justify-center gap-2 px-7 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>Bắt đầu cùng Piko</span>
            <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
          </Link>

          <Link
            href="/labs"
            className="cta-tactile-light inline-flex h-12 items-center justify-center gap-2 px-7 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <span>Khám phá 6 bài Lab</span>
          </Link>
        </motion.div>

        <p className="text-xs font-medium tracking-wide text-muted-foreground sm:text-sm">
          6 bài thí nghiệm chuẩn · 3D WebGL · Trợ lý AI PhoBERT · Lớp học &amp; Chuỗi học tập
        </p>

        {/* 4 Unboxed Open-Air Floating Sculptural 3D Objects on #FAF9F5 */}
        <OpenAir3DDioramas />
      </section>

      {/* ====================================================================
          SECTION 2 — MEET PIKO + 3 CLEAN ALTERNATING SHOWCASE ROWS (#FFFFFF)
         ==================================================================== */}
      <section className="w-full border-t border-border bg-card py-24 text-card-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-20 px-4 sm:px-6 lg:px-8">
          {/* Centered Piko Intro + Standalone Brilliant-Style Subject Buttons (Zero pill-in-pill!) */}
          <div className="flex flex-col items-center gap-5 text-center">
            <PikoMascot mood="wave" size="md" interactive />

            <div className="flex max-w-2xl flex-col gap-2.5">
              <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                Làm quen với Piko, người bạn phòng thí nghiệm của bạn
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Piko đồng hành cùng bạn từ bước quan sát mô hình 3D, đo biến thiên thông số cho đến gợi ý sửa lỗi khái niệm.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Chọn phân môn thử nghiệm nhanh cùng Piko"
              className="flex flex-wrap items-center justify-center gap-2 pt-1"
            >
              {SUBJECT_TOGGLE_ITEMS.map((tab) => {
                const active = tab.value === demoSubject
                return (
                  <button
                    key={tab.value}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDemoSubject(tab.value)}
                    className={cn(
                      "relative rounded-lg px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                      active
                        ? "text-[#FAF9F5]"
                        : "bg-[#F2EFE8] text-muted-foreground hover:bg-[#E8E4DA] hover:text-foreground",
                    )}
                  >
                    {active ? (
                      reduceMotion ? (
                        <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                      ) : (
                        <motion.span
                          layoutId="landing-demo-subject-pill"
                          layout="position"
                          transition={TAB_SPRING}
                          aria-hidden="true"
                          className="absolute inset-0 rounded-lg bg-[#14181F]"
                        />
                      )
                    ) : null}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Row 1: Single Clean Matte Stage — Zero Nested Boxes, Real Sculpted Artwork */}
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="flex flex-col gap-4 lg:col-span-5">
              <h3 className="font-display text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-3xl">
                Hướng dẫn từng bước bằng tương tác thật, không giải bài hộ
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Thay vì đọc bảng công thức tĩnh, bạn trực tiếp chọn bào quan, kéo nguồn điện hoặc đổi nồng độ dung dịch để quan sát phản hồi tức thì.
              </p>
              <div className="pt-1">
                <Link
                  href="/welcome"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
                >
                  <span>Thử lộ trình khởi động 60 giây cùng Piko</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div
              data-tour="landing-piko-demo"
              className="flex flex-col gap-5 rounded-xl bg-[#F5F3EC] p-6 sm:p-7 lg:col-span-7"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={demoSubject}
                  initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={reduceMotion ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="flex flex-col gap-5"
                >
                  {demoSubject === "BIOLOGY" ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-muted-foreground">
                          Chạm trực tiếp vào bào quan trên mô hình
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                          <span
                            className="size-1.5 rounded-full"
                            style={{ backgroundColor: activeOrganelle?.accentHex ?? "#146C43" }}
                            aria-hidden="true"
                          />
                          <span>{activeOrganelle?.label}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-muted-foreground">{activeOrganelle?.role}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                        <div className="flex flex-col items-center justify-center sm:col-span-6">
                          <AnimalCellSculpture
                            reduceMotion={reduceMotion}
                            highlightOrganelle={activeOrganelleId}
                            onSelectOrganelle={setActiveOrganelleId}
                            className="size-52 sm:size-56"
                          />
                        </div>

                        <div className="flex flex-col gap-2 sm:col-span-6">
                          {BIO_DEMO_ORGANELLES.map((org) => {
                            const selected = org.id === activeOrganelleId
                            return (
                              <button
                                key={org.id}
                                type="button"
                                onClick={() => setActiveOrganelleId(org.id)}
                                className={cn(
                                  "relative flex items-center justify-between gap-3 rounded-lg px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                  selected
                                    ? "text-foreground"
                                    : "text-muted-foreground hover:bg-card/55 hover:text-foreground",
                                )}
                              >
                                {selected ? (
                                  reduceMotion ? (
                                    <span
                                      aria-hidden="true"
                                      className="absolute inset-0 rounded-lg bg-card shadow-xs ring-1 ring-foreground/15"
                                    />
                                  ) : (
                                    <motion.span
                                      layoutId="landing-bio-org-active"
                                      layout="position"
                                      transition={TAB_SPRING}
                                      aria-hidden="true"
                                      className="absolute inset-0 rounded-lg bg-card shadow-xs ring-1 ring-foreground/15"
                                    />
                                  )
                                ) : null}

                                <div className="relative z-10 flex items-center gap-2.5">
                                  <span
                                    className="size-2 shrink-0 rounded-full"
                                    style={{ backgroundColor: org.accentHex }}
                                    aria-hidden="true"
                                  />
                                  <div className="flex flex-col">
                                    <span className="text-sm font-semibold leading-tight">
                                      {org.label}
                                    </span>
                                    <span className="text-[11px] font-normal text-muted-foreground">
                                      {org.role}
                                    </span>
                                  </div>
                                </div>

                                <span className="metric-value relative z-10 text-[11px] font-medium text-muted-foreground">
                                  {selected ? (
                                    <AnimatedCheckmark className="size-4 text-domain-bio" />
                                  ) : (
                                    org.code
                                  )}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    </>
                  ) : demoSubject === "PHYSICS" ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-muted-foreground">
                          Kéo nguồn điện để quan sát dòng hạt &amp; đồ thị I – U
                        </span>
                        <span className="metric-value font-semibold text-foreground">
                          R = 100 Ω · I = {formatSI(demoCurrent, "A", { decimals: 2 })}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                        <div className="flex justify-center sm:col-span-5">
                          <OhmCircuitSculpture
                            reduceMotion={reduceMotion}
                            currentAmp={demoCurrent}
                            className="size-44 sm:size-48"
                          />
                        </div>

                        <div className="flex flex-col gap-4 sm:col-span-7">
                          {/* Mini Live I–U Calibration Graph */}
                          <div className="rounded-lg bg-card px-4 py-3 shadow-xs">
                            <div className="flex items-center justify-between pb-1.5 text-[11px] text-muted-foreground">
                              <span>Đồ thị trực tiếp I – U</span>
                              <span className="metric-value font-semibold text-domain-phy-text">
                                ({demoVoltage} V, {demoCurrent.toFixed(2).replace(".", ",")} A)
                              </span>
                            </div>
                            <svg
                              viewBox="0 0 220 72"
                              className="h-16 w-full overflow-visible"
                              aria-hidden="true"
                            >
                              <line x1={16} y1={60} x2={208} y2={60} stroke="#E6E2D8" strokeWidth={1.2} />
                              <line x1={16} y1={10} x2={16} y2={60} stroke="#E6E2D8" strokeWidth={1.2} />
                              <line
                                x1={16}
                                y1={60}
                                x2={204}
                                y2={12}
                                stroke="#D97706"
                                strokeWidth={2}
                                strokeLinecap="round"
                              />
                              {/* Live coordinate projection drop-lines (Brilliant graph style) */}
                              <line
                                x1={16 + (demoVoltage / 24) * 188}
                                y1={60 - (demoVoltage / 24) * 48}
                                x2={16 + (demoVoltage / 24) * 188}
                                y2={60}
                                stroke="#D97706"
                                strokeOpacity={0.45}
                                strokeWidth={1.2}
                                strokeDasharray="3 3"
                              />
                              <line
                                x1={16}
                                y1={60 - (demoVoltage / 24) * 48}
                                x2={16 + (demoVoltage / 24) * 188}
                                y2={60 - (demoVoltage / 24) * 48}
                                stroke="#D97706"
                                strokeOpacity={0.45}
                                strokeWidth={1.2}
                                strokeDasharray="3 3"
                              />
                              <motion.g
                                animate={{
                                  x: (demoVoltage / 24) * 188,
                                  y: -(demoVoltage / 24) * 48,
                                }}
                                transition={reduceMotion ? { duration: 0 } : TAB_SPRING}
                              >
                                <circle cx={16} cy={60} r={7} fill="#D97706" fillOpacity={0.22} />
                                <circle cx={16} cy={60} r={3.8} fill="#D97706" stroke="#FFFFFF" strokeWidth={1.6} />
                              </motion.g>
                            </svg>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-baseline justify-between gap-2">
                              <label htmlFor="landing-ohm-u" className="text-xs font-medium text-muted-foreground">
                                Hiệu điện thế U
                              </label>
                              <span className="metric-value text-sm font-bold text-foreground">
                                {demoVoltage} V
                              </span>
                            </div>

                            <input
                              id="landing-ohm-u"
                              type="range"
                              min={6}
                              max={24}
                              step={2}
                              value={demoVoltage}
                              onChange={(e) => setDemoVoltage(Number(e.target.value))}
                              className="h-2 w-full cursor-pointer accent-domain-phy"
                            />

                            <div className="metric-value flex justify-between text-[11px] text-muted-foreground">
                              <span>6 V</span>
                              <span>12 V</span>
                              <span>18 V</span>
                              <span>24 V</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-muted-foreground">
                          Chọn chất &amp; bậc nồng độ tại 25 °C
                        </span>
                        <span className="metric-value font-semibold text-foreground">
                          {demoSubstance} · pH {demoPh.toFixed(2).replace(".", ",")}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                        <div className="flex justify-center sm:col-span-5">
                          <PhBeakerSculpture
                            reduceMotion={reduceMotion}
                            phLabel={demoPh.toFixed(2)}
                            isBase={demoSubstance === "NaOH"}
                            phValue={demoPh}
                            className="size-44 sm:size-48"
                          />
                        </div>

                        <div className="flex flex-col gap-4 sm:col-span-7">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {(["HCl", "NaOH"] as const).map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => setDemoSubstance(sub)}
                                className={cn(
                                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                                  demoSubstance === sub
                                    ? "bg-[#14181F] text-[#FAF9F5]"
                                    : "bg-card text-muted-foreground hover:text-foreground",
                                )}
                              >
                                {sub}
                              </button>
                            ))}
                            <span className="mx-0.5 h-4 w-px bg-border" aria-hidden="true" />
                            {CHE_CONCENTRATIONS.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => setDemoConc(preset.value)}
                                className={cn(
                                  "metric-value rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
                                  demoConc === preset.value
                                    ? "bg-card font-semibold text-foreground shadow-xs ring-1 ring-foreground/20"
                                    : "text-muted-foreground hover:bg-card/60 hover:text-foreground",
                                )}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>

                          {/* Calibrated pH 1–14 Spectrum Bar with Gliding Needle */}
                          <div className="flex flex-col gap-2 rounded-lg bg-card px-4 py-3 shadow-xs">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-[11px] font-medium text-muted-foreground">
                                Thang phổ màu pH 1 – 14
                              </span>
                              <span className="metric-value text-xs font-bold text-foreground">
                                pH {demoPh.toFixed(2).replace(".", ",")} · pOH{" "}
                                {demoPoh.toFixed(2).replace(".", ",")}
                              </span>
                            </div>
                            <div className="relative pb-2 pt-5">
                              <div
                                className="h-2.5 w-full rounded-md"
                                style={{
                                  background:
                                    "linear-gradient(90deg, #E11D48 0%, #F97316 20%, #FACC15 38%, #22C55E 50%, #0EA5E9 75%, #1D4ED8 100%)",
                                }}
                              />
                              <motion.div
                                aria-hidden="true"
                                animate={{
                                  left: `${Math.min(95, Math.max(5, ((demoPh - 1) / 13) * 100))}%`,
                                }}
                                transition={reduceMotion ? { duration: 0 } : TAB_SPRING}
                                className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center"
                              >
                                <span className="metric-value whitespace-nowrap rounded bg-[#14181F] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#FAF9F5] shadow-xs">
                                  {demoPh.toFixed(1).replace(".", ",")}
                                </span>
                                <span className="mt-0.5 h-5 w-1.5 rounded-sm bg-[#14181F] ring-2 ring-card" />
                              </motion.div>
                            </div>
                            <div className="metric-value flex justify-between text-[10px] text-muted-foreground">
                              <span>1 · Axit</span>
                              <span>7 · Trung tính</span>
                              <span>14 · Bazơ</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Full Interactive Piko + Directional Speech Bubble with Smooth Crossfade */}
              <div className="flex items-center gap-3.5 border-t border-border/70 pt-4">
                <div className="shrink-0">
                  <PikoMascot
                    size="sm"
                    mood={demoSubject === "BIOLOGY" ? "pointing" : "happy"}
                    reactKey={`${demoSubject}-${activeOrganelleId}-${demoVoltage}-${demoSubstance}-${demoConc}`}
                    interactive
                  />
                </div>
                <div className="relative flex-1 rounded-xl bg-card px-4 py-3 text-sm leading-relaxed text-foreground shadow-xs">
                  <span
                    aria-hidden="true"
                    className="absolute -left-1.5 top-1/2 size-3 -translate-y-1/2 rotate-45 rounded-[2px] bg-card"
                  />
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.p
                      key={`${demoSubject}-${activeOrganelleId}-${demoVoltage}-${demoSubstance}-${demoConc}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -3 }}
                      transition={reduceMotion ? { duration: 0 } : { duration: 0.15 }}
                      className="relative z-10"
                    >
                      <span className="font-semibold text-primary-text">Piko: </span>
                      {pikoLiveBubble}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Brilliant-Style Auto-Drawn Ink Underline + Guided Piko Reply Choreography */}
          <div className="grid grid-cols-1 items-center gap-12 border-t border-border pt-16 lg:grid-cols-12">
            <ScrollReveal
              scale={0.97}
              className="order-2 rounded-xl bg-[#F5F3EC] p-6 sm:p-8 lg:order-1 lg:col-span-7"
            >
              <div className="flex items-center justify-between pb-3 text-xs">
                <span className="font-medium text-muted-foreground">
                  Chẩn đoán lập luận trực tiếp
                </span>
                <button
                  type="button"
                  onClick={() => setPhoReplayKey((k) => k + 1)}
                  className="inline-flex items-center gap-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Xem lại hiệu ứng</span>
                </button>
              </div>

              {/* Crisp Learner Answer Sheet with Sweeping Terracotta Misconception Ink */}
              <div key={phoReplayKey} className="flex flex-col gap-5">
                <div className="rounded-lg bg-card p-5 shadow-xs">
                  <p className="pb-2 text-xs font-medium text-muted-foreground">
                    Lời giải thích của học viên · Định luật Ohm
                  </p>
                  <p className="text-sm leading-relaxed text-foreground sm:text-base">
                    &ldquo;Khi giữ nguyên hiệu điện thế U = 12 V và tăng điện trở R lên gấp đôi, thì{" "}
                    <span className="relative inline-block font-semibold">
                      <span>cường độ dòng điện I cũng tăng gấp đôi</span>
                      <motion.span
                        aria-hidden="true"
                        initial={reduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true, amount: 0.4 }}
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { duration: 0.55, delay: 0.18, ease: BRILLIANT_EASE }
                        }
                        className="absolute inset-x-0 -bottom-0.5 h-[2.5px] origin-left rounded-full bg-[#C2410C]"
                      />
                    </span>
                    .&rdquo;
                  </p>
                </div>

                {/* Piko Pops In & Delivers Guided Coaching Reply */}
                <div className="flex items-start gap-3.5">
                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, scale: 0.72, y: 10 }}
                    whileInView={{ opacity: 1, scale: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={
                      reduceMotion ? { duration: 0 } : { ...BOUNCY_SPRING, delay: 0.55 }
                    }
                    className="mt-1 shrink-0"
                  >
                    <PikoMascot size="sm" mood="pointing" interactive />
                  </motion.div>

                  <motion.div
                    initial={reduceMotion ? false : { opacity: 0, x: -12, y: 4 }}
                    whileInView={{ opacity: 1, x: 0, y: 0 }}
                    viewport={{ once: true, amount: 0.35 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: 0.42, delay: 0.68, ease: BRILLIANT_EASE }
                    }
                    className="flex flex-1 flex-col gap-2"
                  >
                    <div className="relative rounded-xl bg-card px-4 py-3.5 text-sm leading-relaxed text-foreground shadow-xs">
                      <span
                        aria-hidden="true"
                        className="absolute -left-1.5 top-6 size-3 rotate-45 rounded-[2px] bg-card"
                      />
                      <span className="relative z-10">
                        Chưa chính xác ở đoạn gạch chân — theo công thức{" "}
                        <span className="metric-value font-semibold">I = U / R</span>, dòng điện tỷ lệ
                        nghịch với điện trở. Thử giữ <span className="metric-value">U = 12 V</span> và
                        nâng <span className="metric-value">R</span> từ{" "}
                        <span className="metric-value">100 Ω</span> lên{" "}
                        <span className="metric-value">200 Ω</span> để kiểm chứng nhé.
                      </span>
                    </div>
                    <p className="px-1 text-xs text-muted-foreground">
                      Gợi ý sửa lỗi khái niệm · Tự động từ chối khi thiếu dữ kiện · Không chấm điểm thay giảng viên
                    </p>
                  </motion.div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal className="order-1 flex flex-col gap-4 lg:order-2 lg:col-span-5">
              <h3 className="font-display text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-3xl">
                Phát hiện lỗi khái niệm tức thì bằng PhoBERT
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Khi bạn viết lời giải thích bằng tiếng Việt, mô hình AI chỉ ra đúng điểm suy luận nhầm, tự động từ chối khi chưa đủ chắc chắn và luôn tôn trọng quyền chấm điểm của giảng viên.
              </p>
              <div className="pt-1">
                <Link
                  href="/welcome"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
                >
                  <span>Trải nghiệm cùng Piko</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </ScrollReveal>
          </div>

          {/* Row 3: Unboxed Sculpted Medallions + Domino Streak Ignition + XP Cascade */}
          <div className="grid grid-cols-1 items-center gap-12 border-t border-border pt-16 lg:grid-cols-12">
            <ScrollReveal className="flex flex-col gap-4 lg:col-span-5">
              <h3 className="font-display text-2xl font-bold leading-snug tracking-tight text-foreground sm:text-3xl">
                Giữ nhịp tự học với Sổ cái XP minh bạch &amp; Chuỗi ngày thực
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                Mỗi huy hiệu và điểm XP đều gắn với bài thực hành đã hoàn thành, ghi nhận lịch sử công khai và đồng bộ chuỗi học tập theo múi giờ Việt Nam.
              </p>
              <div className="pt-1">
                <Link
                  href="/achievements"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline"
                >
                  <span>Xem không gian Thành tích &amp; Huy hiệu</span>
                  <ArrowRight className="size-4" strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            </ScrollReveal>

            <ScrollReveal
              scale={0.97}
              className="flex flex-col gap-6 rounded-xl bg-[#F5F3EC] p-6 sm:p-8 lg:col-span-7"
            >
              <SculptedMedallionPreview reduceMotion={reduceMotion} />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-5">
                <div className="flex items-center gap-2">
                  <Flame className="size-4 text-domain-phy" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-xs font-semibold text-foreground">
                    Chuỗi 5 ngày liên tiếp
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {STREAK_DAYS.map((day, idx) => (
                    <motion.span
                      key={day.label}
                      initial={reduceMotion ? false : { opacity: 0, scale: 0.65 }}
                      whileInView={{ opacity: 1, scale: 1 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { ...BOUNCY_SPRING, delay: 0.22 + idx * 0.055 }
                      }
                      className={cn(
                        "metric-value inline-flex size-7 items-center justify-center rounded-full text-[11px] font-semibold",
                        day.done
                          ? "bg-[#14181F] text-[#FAF9F5]"
                          : "bg-card text-muted-foreground",
                      )}
                    >
                      {day.label}
                    </motion.span>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-border/70 border-t border-border/70">
                {XP_LEDGER_PREVIEW.map((row, idx) => (
                  <motion.div
                    key={row.id}
                    initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: 0.32, delay: 0.32 + idx * 0.07, ease: BRILLIANT_EASE }
                    }
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <span className="truncate font-medium text-foreground">{row.reason}</span>
                    <span
                      className={cn(
                        "metric-value shrink-0 font-semibold",
                        row.positive ? "text-domain-bio" : "text-muted-foreground",
                      )}
                    >
                      {row.amount}
                    </span>
                  </motion.div>
                ))}
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 3 — BRILLIANT-STYLE OPEN-AIR CURRICULUM EXPLORER (#FAF9F5)
         ==================================================================== */}
      <section className="mx-auto w-full max-w-6xl px-4 py-24 sm:px-6 lg:px-8">
        <ScrollReveal className="flex flex-col items-start justify-between gap-6 pb-10 md:flex-row md:items-end">
          <div className="flex max-w-xl flex-col gap-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              6 bài thí nghiệm chuẩn xác, từ tế bào 3D đến dung dịch chuẩn
            </h2>
          </div>

          {/* Standalone Clean Discipline Buttons with Silky Sliding Indicator */}
          <div
            role="tablist"
            aria-label="Khám phá danh mục theo phân môn"
            className="flex flex-wrap items-center gap-2"
          >
            {CURRICULUM_TAB_OPTIONS.map((tab) => {
              const active = tab.value === curriculumDiscipline
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCurriculumDisciplineChange(tab.value)}
                  className={cn(
                    "relative rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm",
                    active
                      ? "text-[#FAF9F5]"
                      : "bg-[#EFECE4] text-muted-foreground hover:bg-[#E6E2D8] hover:text-foreground",
                  )}
                >
                  {active ? (
                    reduceMotion ? (
                      <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-[#14181F]" />
                    ) : (
                      <motion.span
                        layoutId="landing-curriculum-disc-pill"
                        layout="position"
                        transition={TAB_SPRING}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-lg bg-[#14181F]"
                      />
                    )
                  ) : null}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
          {/* Left: Clean Unboxed Editorial Topic Index (Zero Cards, Zero Stripes!) */}
          <div className="flex flex-col divide-y divide-border border-y border-border lg:col-span-5">
            {lessonsQuery.isLoading ? (
              <div className="flex flex-col gap-4 py-5">
                <Skeleton className="h-24 w-full rounded-xl" />
                <Skeleton className="h-24 w-full rounded-xl" />
              </div>
            ) : lessonsQuery.isError ? (
              <div className="py-4">
                <ErrorRetryBanner
                  title="Không thể tải danh mục bài thí nghiệm"
                  message="Kiểm tra kết nối và thử tải lại danh sách 6 bài thí nghiệm."
                  onRetry={() => void lessonsQuery.refetch()}
                />
              </div>
            ) : (
              disciplineLessons.map((lesson) => {
                const isSelected = lesson.labCode === activePreviewCode
                return (
                  <button
                    key={lesson.labCode}
                    type="button"
                    onClick={() => setSelectedLabCode(lesson.labCode)}
                    className={cn(
                      "group flex items-start justify-between gap-4 py-5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <div className="flex flex-col gap-1">
                      <span className="metric-value text-xs font-semibold text-primary-text">
                        {lesson.labCode}
                      </span>
                      <span
                        className={cn(
                          "font-display text-xl font-bold transition-colors",
                          isSelected ? "text-foreground" : "text-foreground/75 group-hover:text-foreground",
                        )}
                      >
                        {lesson.titleVi}
                      </span>
                      <span className="text-sm leading-relaxed text-muted-foreground">
                        {lesson.subtitleVi}
                      </span>
                    </div>

                    <ArrowRight
                      className={cn(
                        "mt-6 size-4 shrink-0 transition-transform",
                        isSelected
                          ? "translate-x-0.5 text-foreground"
                          : "text-muted-foreground/40 group-hover:translate-x-0.5 group-hover:text-foreground",
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>
                )
              })
            )}
          </div>

          {/* Right: Single Crisp White Specimen Preview Panel with Smooth Crossfade */}
          <div className="rounded-xl border border-border bg-card p-6 sm:p-8 lg:col-span-7">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activePreviewCode}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-6"
              >
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <div className="shrink-0">
                <LabSpecimenArtwork labCode={activePreviewCode} reduceMotion={reduceMotion} />
              </div>

              <div className="flex flex-col gap-2 text-center sm:text-left">
                <span className="text-xs font-medium text-muted-foreground">
                  {activePreviewSpec.caption}
                </span>
                <h3 className="font-display text-2xl font-bold text-foreground">
                  {activeCurriculumLesson?.titleVi ?? activePreviewSpec.defaultTitleVi}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {activeCurriculumLesson?.summaryVi ??
                    "Thực hành trực quan theo mô hình khoa học xác định và kiểm chứng dữ liệu."}
                </p>
              </div>
            </div>

            <ul className="flex flex-col gap-3 border-t border-border pt-5">
              {activePreviewSpec.outcomes.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
                  <AnimatedCheckmark className="mt-1 size-4 shrink-0 text-domain-bio" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <Link
                href={`/labs/${activePreviewCode}`}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <BookOpen className="size-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Xem hướng dẫn bài học</span>
              </Link>

              <Link
                href={getLabWorkbenchHref(activePreviewCode)}
                className="cta-tactile inline-flex h-10 items-center justify-center gap-2 px-5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span>Mở phòng Lab</span>
                <ArrowUpRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 4 — CLEAN 3-ROLE EDITORIAL STRIP (#FFFFFF)
         ==================================================================== */}
      <section className="w-full border-t border-border bg-card py-20 text-card-foreground">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <h2 className="max-w-2xl font-display text-3xl font-bold tracking-tight text-foreground">
              Thiết kế riêng cho từng vai trò trong phòng thí nghiệm số
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <ScrollReveal delay={0} className="flex flex-col gap-3 border-t border-border pt-5">
              <div className="flex items-center gap-2.5">
                <Microscope className="size-5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-base font-bold text-foreground">Học viên</h3>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Thao tác 3D WebGL mượt mà kèm điều khiển bàn phím, lưu lại các mốc đo thực hành, nhận gợi ý lập luận cùng Piko và theo dõi tiến bộ mỗi ngày.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.08} className="flex flex-col gap-3 border-t border-border pt-5">
              <div className="flex items-center gap-2.5">
                <GraduationCap className="size-5 text-domain-phy-text" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-base font-bold text-foreground">Giảng viên</h3>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tạo lớp học bằng mã mời, giao nhiệm vụ gắn phiên bản học liệu cố định, chấm điểm theo tiêu chí Rubric rõ ràng và nắm bắt nhanh các lỗi khái niệm của lớp.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.16} className="flex flex-col gap-3 border-t border-border pt-5">
              <div className="flex items-center gap-2.5">
                <Cpu className="size-5 text-domain-che-text" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-base font-bold text-foreground">Biên tập học liệu &amp; AI</h3>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Kiểm định chính xác mô hình 3D, chạy kiểm thử công thức chuẩn, phê duyệt độc lập trước khi phát hành và theo dõi chất lượng phản hồi PhoBERT.
              </p>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ====================================================================
          SECTION 5 — FULL-BLEED DEEP CHARCOAL CTA BANNER + 4-COLUMN FOOTER
         ==================================================================== */}
      <footer className="w-full bg-[#14181F] text-[#FAF9F5]">
        <ScrollReveal className="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-4 py-20 text-center sm:px-6 lg:px-8">
          <PikoMascot mood="celebrate" size="md" interactive />

          <h2 className="max-w-3xl font-display text-3xl font-bold leading-tight tracking-tight text-[#FAF9F5] sm:text-4xl lg:text-5xl">
            Phòng thí nghiệm khoa học sống động nhất đã sẵn sàng ngay trên trình duyệt.
          </h2>

          <p className="max-w-xl text-sm leading-relaxed text-[#A3B1BD] sm:text-base">
            Chọn phân môn yêu thích cùng Piko trong 60 giây hoặc mở thẳng 6 bài thí nghiệm hoàn toàn miễn phí.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <Link
              href="/welcome"
              className="cta-tactile-light inline-flex h-12 items-center justify-center gap-2 px-8 text-base font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>Bắt đầu cùng Piko</span>
              <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        {/* 4-Column Vietnamese Footer */}
        <div className="border-t border-white/10">
          <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            <div className="flex flex-col gap-3">
              <div className="inline-flex items-center gap-2.5 text-[#FAF9F5]">
                <VirtualLabMark sizeClassName="size-8" />
                <span className="font-sans text-lg font-bold tracking-tight">
                  Virtual<span className="text-[#34D399]">Lab</span>
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#A3B1BD]">
                Hệ thống phòng thí nghiệm ảo 3D Sinh học, mô phỏng xác định Vật lý / Hóa học và trợ lý nhận diện lỗi khái niệm PhoBERT.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-[#FAF9F5]">
                6 Bài thí nghiệm
              </p>
              <Link href="/labs/BIO01/bio-3d" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                BIO01 · Tế bào động vật 3D
              </Link>
              <Link href="/labs/BIO02/bio-3d" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                BIO02 · Tế bào thực vật 3D
              </Link>
              <Link href="/labs/PHY01/physics" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                PHY01 · Định luật Ohm
              </Link>
              <Link href="/labs/PHY02/physics" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                PHY02 · Con lắc đơn lý tưởng
              </Link>
              <Link href="/labs/CHE01/chemistry" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                CHE01 · pH dung dịch (25 °C)
              </Link>
              <Link href="/labs/CHE02/chemistry" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                CHE02 · Pha loãng dung dịch
              </Link>
            </div>

            <div className="flex flex-col gap-2.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-[#FAF9F5]">
                Học tập &amp; Cộng đồng
              </p>
              <Link href="/welcome" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Lộ trình khởi động Piko
              </Link>
              <Link href="/labs" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Thư viện thí nghiệm
              </Link>
              <Link href="/classes" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Lớp học &amp; Bài tập
              </Link>
              <Link href="/achievements" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Thành tích &amp; Sổ cái XP
              </Link>
              <Link href="/blog" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Blog Khoa học
              </Link>
            </div>

            <div className="flex flex-col gap-2.5 text-xs">
              <p className="font-semibold uppercase tracking-wider text-[#FAF9F5]">
                Tài khoản &amp; Hỗ trợ
              </p>
              <Link href="/auth/login" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Đăng nhập
              </Link>
              <Link href="/auth/register" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Đăng ký tài khoản Học viên
              </Link>
              <Link href="/classes/join" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Tham gia lớp bằng mã mời
              </Link>
              <Link href="/profile" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Hồ sơ &amp; Quyền riêng tư
              </Link>
              <Link href="/reports/mine" className="text-[#A3B1BD] transition-colors hover:text-[#FAF9F5]">
                Báo cáo sự cố của tôi
              </Link>
            </div>
          </div>

          <div className="border-t border-white/10">
            <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-[11px] text-[#8FA6AF] sm:flex-row sm:px-6 lg:px-8">
              <span>© 2026 VirtualLab · Phòng Thí Nghiệm Ảo 3D &amp; AI Giáo dục</span>
              <span className="metric-value">Asia/Ho_Chi_Minh · WCAG 2.1 AA</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
