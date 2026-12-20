"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  FlaskConical,
  X,
} from "lucide-react"
import { PikoMascot, type PikoMood } from "@/components/mascot/piko-mascot"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

const OPEN_TUTORIAL_EVENT = "virtuallab:open-student-tutorial"

/**
 * Triggers the interactive Spotlight Coachmark Tour from any button in the app.
 * Automatically discovers live visible UI regions on the current page, highlights each
 * region with a bright spotlight cutout, and anchors a Piko callout card beside it.
 */
export function openStudentTutorial(initialStep = 0): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent<{ step: number }>(OPEN_TUTORIAL_EVENT, {
      detail: { step: Math.max(0, initialStep) },
    }),
  )
}

type PlacementSide = "right" | "left" | "bottom" | "top"

interface TourStepBlueprint {
  id: string
  selector: string
  categoryVi: string
  titleVi: string
  descriptionVi: string
  tipVi?: string
  preferredSide: PlacementSide
  pikoMood: PikoMood
  padding?: number
  /** Skip auto-scrolling when target lives inside the sticky top navigation bar. */
  isHeaderTarget?: boolean
}

interface ResolvedTourStep extends TourStepBlueprint {
  element: HTMLElement
}

interface SpotlightRect {
  left: number
  top: number
  width: number
  height: number
  right: number
  bottom: number
}

interface PopoverGeometry {
  left: number
  top: number
  width: number
  side: PlacementSide | "floating"
  arrowOffset: number
}

/**
 * Ordered spotlight blueprints per page context.
 * Only targets that currently exist and are visibly rendered on screen are included,
 * ensuring desktop (1440px) and mobile (390px) both highlight real live controls.
 */
const WORKBENCH_TOUR_STEPS: readonly TourStepBlueprint[] = [
  {
    id: "lab-stage",
    selector: '[data-tour="lab-stage"]',
    categoryVi: "Khu vực thí nghiệm",
    titleVi: "Tương tác trực tiếp trên mô hình",
    descriptionVi:
      "Xoay, phóng to mô hình 3D hoặc kéo thanh trượt thông số ngay tại đây. Mọi chỉ số đo cập nhật tức thì theo đúng phương trình chuẩn.",
    tipVi: "Bạn có thể thử đổi nhiều giá trị liên tiếp trước khi lưu kết quả.",
    preferredSide: "right",
    pikoMood: "pointing",
    padding: 8,
  },
  {
    id: "lab-controls",
    selector: '[data-tour="lab-controls"]',
    categoryVi: "Bảng thông số",
    titleVi: "Điều chỉnh tham số & quan sát thang đo",
    descriptionVi:
      "Kéo thanh trượt hoặc nhập chính xác con số vào ô đơn vị SI bên cạnh. Hệ thống tự cảnh báo nếu giá trị vượt khỏi miền hợp lệ.",
    preferredSide: "right",
    pikoMood: "curious",
    padding: 8,
  },
  {
    id: "lab-organelle-tree",
    selector: '[data-tour="lab-organelle-tree"]',
    categoryVi: "Cấu trúc bào quan",
    titleVi: "Chọn nhanh, ẩn hoặc cô lập từng bào quan",
    descriptionVi:
      "Dùng chuột hoặc phím mũi tên ↑ ↓ để phóng cận cảnh từng bào quan, bấm biểu tượng mắt để ẩn lớp màng ngoài và quan sát sâu bên trong.",
    preferredSide: "right",
    pikoMood: "pointing",
    padding: 6,
  },
  {
    id: "bio-mode-switcher",
    selector: '[data-tour="bio-mode-switcher"]',
    categoryVi: "Kiểm tra nhận diện",
    titleVi: "Chuyển sang chế độ Kiểm tra ẩn nhãn",
    descriptionVi:
      "Sau khi thuộc vị trí các bào quan, bấm sang chế độ Kiểm tra để tự thử sức nhận diện không có gợi ý nhãn.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
  },
  {
    id: "lab-record-btn",
    selector: '[data-tour="lab-record-btn"]',
    categoryVi: "Ghi nhận số liệu",
    titleVi: "Bấm Ghi mốc đo để lưu kết quả xác thực",
    descriptionVi:
      "Mỗi lần bấm sẽ lưu lại một mốc đo vào bảng dữ liệu bên dưới kèm phiên bản công thức chuẩn — dùng để đính kèm khi nộp báo cáo lớp học.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
  },
  {
    id: "lab-ai-coach",
    selector: '[data-tour="lab-ai-coach"]',
    categoryVi: "Trợ lý học tập Piko AI",
    titleVi: "Hỏi bài hoặc kiểm tra lập luận cùng Piko",
    descriptionVi:
      "Chọn câu hỏi gợi ý nhanh hoặc gõ lời giải thích của bạn vào ô bên dưới. Piko chỉ ra chỗ nhầm khái niệm kèm trích dẫn nguồn bài học đã thẩm định.",
    tipVi: "Piko chỉ gợi ý học tập, không giải bài hộ hay chấm điểm thay giảng viên.",
    preferredSide: "left",
    pikoMood: "wave",
    padding: 8,
  },
  {
    id: "lab-checklist",
    selector: '[data-tour="lab-checklist"]',
    categoryVi: "Quy trình thực hành",
    titleVi: "Đánh dấu hoàn thành từng bước khảo sát",
    descriptionVi:
      "Bấm vào từng bước để tích xanh khi làm xong, giúp bạn không bỏ sót mốc đo quan trọng nào trong bài thực hành.",
    preferredSide: "left",
    pikoMood: "happy",
    padding: 6,
  },
  {
    id: "lab-session-btn",
    selector: '[data-tour="lab-session-btn"]',
    categoryVi: "Lưu trữ phiên làm việc",
    titleVi: "Lưu phiên để hôm sau mở lại đúng trạng thái",
    descriptionVi:
      "Bấm Lưu phiên bất cứ lúc nào để giữ nguyên góc nhìn 3D hoặc thông số mạch điện hiện tại và tiếp tục trên thiết bị khác.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
  },
]

const LIBRARY_TOUR_STEPS: readonly TourStepBlueprint[] = [
  {
    id: "labs-filters",
    selector: '[data-tour="labs-filters"]',
    categoryVi: "Bộ lọc thông minh",
    titleVi: "Lọc nhanh theo phân môn & Trợ lý AI",
    descriptionVi:
      "Chuyển mượt giữa Sinh học 3D, Vật lý, Hóa học hoặc bật lọc \"Có trợ lý AI\" để tìm ngay bài thí nghiệm bạn cần.",
    preferredSide: "bottom",
    pikoMood: "pointing",
    padding: 8,
  },
  {
    id: "labs-first-card",
    selector: '[data-tour="labs-first-card"]',
    categoryVi: "Thẻ phòng thí nghiệm",
    titleVi: "Xem Lý thuyết bài học hoặc Mở Lab ngay",
    descriptionVi:
      "Mỗi thẻ bài đều hiển thị mẫu vật 3D trực quan, thời lượng dự kiến, mục Lý thuyết công thức và nút Vào phòng Lab thực hành ngay.",
    preferredSide: "right",
    pikoMood: "curious",
    padding: 8,
  },
  {
    id: "header-search",
    selector: '[data-tour="header-search"]',
    categoryVi: "Tìm kiếm tức thì",
    titleVi: "Mở tìm nhanh mọi bài Lab bằng ⌘K",
    descriptionVi:
      "Từ bất kỳ trang nào, nhấn vào ô tìm kiếm này (hoặc phím tắt Ctrl/⌘ + K) để nhảy thẳng tới 6 bài thí nghiệm, lớp học hoặc mục thành tích.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-search-mobile",
    selector: '[data-tour="header-search-mobile"]',
    categoryVi: "Tìm kiếm tức thì",
    titleVi: "Tìm nhanh 6 phòng Lab chỉ với một chạm",
    descriptionVi:
      "Bấm biểu tượng kính lúp để mở bảng tìm kiếm nhanh tới tất cả phòng thí nghiệm, lớp học và hồ sơ của bạn.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-nav-classes",
    selector: '[data-tour="header-nav-classes"]',
    categoryVi: "Lớp học & Báo cáo",
    titleVi: "Nhập mã mời vào lớp & nộp báo cáo Rubric",
    descriptionVi:
      "Vào mục Lớp học để nhập mã mời 6 ký tự từ giảng viên, xem hạn nộp bài tập, đính kèm mốc đo xác thực và xem nhận xét Rubric.",
    preferredSide: "bottom",
    pikoMood: "pointing",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-nav-achievements",
    selector: '[data-tour="header-nav-achievements"]',
    categoryVi: "Tiến độ & Thành tích",
    titleVi: "Theo dõi XP sổ cái, chuỗi ngày & huy hiệu",
    descriptionVi:
      "Mỗi bài thí nghiệm hoàn thành và đạt thành thạo được cộng XP minh bạch, duy trì chuỗi học mỗi ngày và mở khóa huy hiệu khoa học.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-account",
    selector: '[data-tour="header-account"]',
    categoryVi: "Tài khoản & Cài đặt",
    titleVi: "Quản lý hồ sơ, phiên đã lưu & mở lại hướng dẫn",
    descriptionVi:
      "Mở menu tài khoản để chỉnh màu giao diện cá nhân, xem lại các phiên thí nghiệm đã lưu hoặc bật lại hướng dẫn bất cứ khi nào cần.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
    isHeaderTarget: true,
  },
]

const LANDING_AND_GENERAL_TOUR_STEPS: readonly TourStepBlueprint[] = [
  {
    id: "landing-hero-cta",
    selector: '[data-tour="landing-hero-cta"]',
    categoryVi: "Khởi đầu nhanh",
    titleVi: "Chọn lộ trình Piko hoặc vào thẳng 6 bài Lab",
    descriptionVi:
      "Bấm \"Bắt đầu cùng Piko\" để chọn môn yêu thích và thiết lập mục tiêu 5 phút/ngày, hoặc mở ngay thư viện 6 bài thí nghiệm chuẩn.",
    preferredSide: "bottom",
    pikoMood: "wave",
    padding: 10,
  },
  {
    id: "landing-piko-demo",
    selector: '[data-tour="landing-piko-demo"]',
    categoryVi: "Tương tác thử ngay",
    titleVi: "Chạm trực tiếp mô hình ngay trên trang chủ",
    descriptionVi:
      "Bạn có thể chạm vào bào quan tế bào, kéo nguồn điện hoặc đổi nồng độ pH ngay tại khung này để xem Piko giải thích tức thì.",
    preferredSide: "left",
    pikoMood: "pointing",
    padding: 8,
  },
  {
    id: "header-search",
    selector: '[data-tour="header-search"]',
    categoryVi: "Tìm kiếm tức thì",
    titleVi: "Tìm nhanh mọi bài thí nghiệm bằng ⌘K",
    descriptionVi:
      "Nhấn vào đây (hoặc tổ hợp Ctrl/⌘ + K) để mở bảng điều hướng nhanh tới 6 bài Lab, lớp học và thành tích.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-search-mobile",
    selector: '[data-tour="header-search-mobile"]',
    categoryVi: "Tìm kiếm tức thì",
    titleVi: "Tìm nhanh 6 phòng Lab chỉ với một chạm",
    descriptionVi:
      "Bấm biểu tượng kính lúp để mở bảng tìm kiếm nhanh tới tất cả bài thí nghiệm và lớp học.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-nav-labs",
    selector: '[data-tour="header-nav-labs"]',
    categoryVi: "Thư viện 6 phòng Lab",
    titleVi: "Khám phá đủ 3 phân môn Sinh · Lý · Hóa",
    descriptionVi:
      "Tất cả mô hình 3D tế bào và phòng mô phỏng xác định đều tập trung tại mục Thư viện. Bạn có thể dùng thử BIO01 và PHY01 ngay cả khi chưa đăng nhập.",
    preferredSide: "bottom",
    pikoMood: "pointing",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-nav-classes",
    selector: '[data-tour="header-nav-classes"]',
    categoryVi: "Lớp học & Nộp bài",
    titleVi: "Tham gia lớp học & nộp báo cáo thực hành",
    descriptionVi:
      "Nhập mã mời 6 ký tự từ giảng viên để nhận bài tập, đính kèm mốc đo xác thực và xem điểm Rubric chi tiết.",
    preferredSide: "bottom",
    pikoMood: "curious",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-nav-achievements",
    selector: '[data-tour="header-nav-achievements"]',
    categoryVi: "XP & Huy hiệu",
    titleVi: "Theo dõi tiến độ thực nghiệm của bạn",
    descriptionVi:
      "Xem tổng XP ghi sổ cái, duy trì chuỗi ngày học và sưu tầm huy hiệu khoa học sau mỗi bài Lab.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
    isHeaderTarget: true,
  },
  {
    id: "header-account",
    selector: '[data-tour="header-account"]',
    categoryVi: "Tài khoản học viên",
    titleVi: "Đăng nhập hoặc quản lý hồ sơ cá nhân",
    descriptionVi:
      "Đăng nhập để mở khóa đủ 6 bài thí nghiệm, lưu phiên thực hành, hỏi đáp Piko AI và đồng bộ kết quả với lớp học.",
    preferredSide: "bottom",
    pikoMood: "happy",
    padding: 8,
    isHeaderTarget: true,
  },
]

const SPOTLIGHT_SPRING = {
  type: "spring" as const,
  stiffness: 340,
  damping: 32,
  mass: 0.8,
}

const subscribeClientHydration = () => () => {}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min
  return Math.min(max, Math.max(min, val))
}

function isElementVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect()
  if (rect.width < 6 || rect.height < 6) return false
  const style = window.getComputedStyle(el)
  if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
    return false
  }
  return true
}

function collectVisibleSteps(pathname: string): ResolvedTourStep[] {
  const isWorkbench =
    pathname.startsWith("/labs/") &&
    (pathname.endsWith("/physics") ||
      pathname.endsWith("/chemistry") ||
      pathname.endsWith("/bio-3d") ||
      pathname.endsWith("/bio-3d/quiz"))

  const isLibrary = pathname === "/labs"

  const blueprints = isWorkbench
    ? WORKBENCH_TOUR_STEPS
    : isLibrary
      ? LIBRARY_TOUR_STEPS
      : LANDING_AND_GENERAL_TOUR_STEPS

  const resolved: ResolvedTourStep[] = []
  for (const bp of blueprints) {
    // Avoid showing both desktop and mobile search steps simultaneously
    if (bp.id === "header-search-mobile" && resolved.some((s) => s.id === "header-search")) {
      continue
    }
    const el = document.querySelector<HTMLElement>(bp.selector)
    if (el && isElementVisible(el)) {
      resolved.push({ ...bp, element: el })
    }
  }
  return resolved
}

function measureSpotlightRect(el: HTMLElement, padding: number): SpotlightRect {
  const raw = el.getBoundingClientRect()
  const vw = window.innerWidth
  const vh = window.innerHeight

  // Clamp very tall elements softly to visible viewport so the callout always stays cleanly beside it
  const minTop = 6
  const maxBottom = vh - 6
  const clampedTop = Math.max(minTop, raw.top - padding)
  const clampedBottom = Math.min(maxBottom, raw.bottom + padding)
  const clampedLeft = Math.max(6, raw.left - padding)
  const clampedRight = Math.min(vw - 6, raw.right + padding)

  const width = Math.max(24, clampedRight - clampedLeft)
  const height = Math.max(24, clampedBottom - clampedTop)

  return {
    left: clampedLeft,
    top: clampedTop,
    width,
    height,
    right: clampedLeft + width,
    bottom: clampedTop + height,
  }
}

function computePopoverGeometry(
  spot: SpotlightRect,
  preferredSide: PlacementSide,
  cardHeight: number,
): PopoverGeometry {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const cardWidth = Math.min(352, vw - 24)
  const gap = 16
  const edge = 12
  const isCompactViewport = vw < 768

  const order: PlacementSide[] = isCompactViewport
    ? ["bottom", "top", "right", "left"]
    : [
        preferredSide,
        ...(["right", "left", "bottom", "top"] as const).filter((s) => s !== preferredSide),
      ]

  const spotCenterX = spot.left + spot.width / 2
  const spotCenterY = spot.top + spot.height / 2

  for (const side of order) {
    if (side === "right" && vw - spot.right - gap - edge >= cardWidth) {
      const left = spot.right + gap
      const top = clamp(spotCenterY - cardHeight / 2, edge, vh - cardHeight - edge)
      const arrowOffset = clamp(spotCenterY - top, 24, cardHeight - 24)
      return { left, top, width: cardWidth, side, arrowOffset }
    }

    if (side === "left" && spot.left - gap - edge >= cardWidth) {
      const left = spot.left - gap - cardWidth
      const top = clamp(spotCenterY - cardHeight / 2, edge, vh - cardHeight - edge)
      const arrowOffset = clamp(spotCenterY - top, 24, cardHeight - 24)
      return { left, top, width: cardWidth, side, arrowOffset }
    }

    if (side === "bottom" && vh - spot.bottom - gap - edge >= cardHeight) {
      const top = spot.bottom + gap
      const left = clamp(spotCenterX - cardWidth / 2, edge, vw - cardWidth - edge)
      const arrowOffset = clamp(spotCenterX - left, 28, cardWidth - 28)
      return { left, top, width: cardWidth, side, arrowOffset }
    }

    if (side === "top" && spot.top - gap - edge >= cardHeight) {
      const top = spot.top - gap - cardHeight
      const left = clamp(spotCenterX - cardWidth / 2, edge, vw - cardWidth - edge)
      const arrowOffset = clamp(spotCenterX - left, 28, cardWidth - 28)
      return { left, top, width: cardWidth, side, arrowOffset }
    }
  }

  // Fallback when target spans most of a small screen: dock neatly at bottom or top with maximum free space
  const placeTop = spot.top > vh - spot.bottom
  return {
    left: Math.round((vw - cardWidth) / 2),
    top: placeTop ? edge : Math.max(edge, vh - cardHeight - edge),
    width: cardWidth,
    side: "floating",
    arrowOffset: cardWidth / 2,
  }
}

/**
 * Interactive Spotlight Coachmark Product Tour hosted by Piko.
 * Dims the page with an SVG spotlight cutout around each live UI component
 * and anchors a directional Piko annotation card directly beside the highlighted area.
 */
export function StudentAppTutorialModal() {
  const pathname = usePathname()
  const reduceMotion = useMotionReduced()
  const setTutorialCompleted = usePreferencesStore((s) => s.setTutorialCompleted)
  const maskId = React.useId().replace(/:/g, "")

  const isHydrated = React.useSyncExternalStore(
    subscribeClientHydration,
    () => true,
    () => false,
  )

  const [openPathname, setOpenPathname] = React.useState<string | null>(null)
  const [steps, setSteps] = React.useState<ResolvedTourStep[]>([])
  const [stepIndex, setStepIndex] = React.useState(0)
  const [spotRect, setSpotRect] = React.useState<SpotlightRect | null>(null)
  const [cardHeight, setCardHeight] = React.useState(248)
  const cardRef = React.useRef<HTMLDivElement | null>(null)
  const autoTourTriggeredRef = React.useRef<string | null>(null)

  const open = openPathname === pathname

  const closeTour = React.useCallback(() => {
    setOpenPathname(null)
    setSpotRect(null)
  }, [])

  const startTour = React.useCallback(
    (requestedIndex = 0) => {
      const discovered = collectVisibleSteps(pathname)
      setSteps(discovered)
      const clampedIdx =
        discovered.length > 0 ? clamp(requestedIndex, 0, discovered.length - 1) : 0
      setStepIndex(clampedIdx)
      const firstStep = discovered[clampedIdx]
      setSpotRect(firstStep ? measureSpotlightRect(firstStep.element, firstStep.padding ?? 8) : null)
      setOpenPathname(pathname)
    },
    [pathname],
  )

  // Listen for openStudentTutorial() triggers anywhere in the app
  React.useEffect(() => {
    const handler = (event: Event) => {
      const custom = event as CustomEvent<{ step?: number }>
      startTour(typeof custom.detail?.step === "number" ? custom.detail.step : 0)
    }
    window.addEventListener(OPEN_TUTORIAL_EVENT, handler)
    return () => window.removeEventListener(OPEN_TUTORIAL_EVENT, handler)
  }, [startTour])

  // Support deep-linking directly into a live Spotlight Tour via `?tour=1` (e.g. from the last Landing/Library step)
  React.useEffect(() => {
    if (!isHydrated || typeof window === "undefined") return
    const tourParam = new URLSearchParams(window.location.search).get("tour")
    if (tourParam !== "1") return
    const key = `${pathname}?tour=1`
    if (autoTourTriggeredRef.current === key) return
    autoTourTriggeredRef.current = key
    const timer = window.setTimeout(() => {
      startTour(0)
    }, 340)
    return () => window.clearTimeout(timer)
  }, [isHydrated, pathname, startTour])

  const activeStep = open ? (steps[stepIndex] ?? null) : null

  // Scroll target smoothly into view + track bounding rect continuously on scroll/resize
  React.useEffect(() => {
    if (!open || !activeStep) return

    const el = activeStep.element
    const padding = activeStep.padding ?? 8

    if (!activeStep.isHeaderTarget) {
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight
      const needsScroll = rect.top < 84 || rect.bottom > vh - 72
      if (needsScroll) {
        el.scrollIntoView({
          behavior: reduceMotion ? "auto" : "smooth",
          block: "center",
          inline: "nearest",
        })
      }
    }

    const updateRect = () => {
      if (!document.body.contains(el)) return
      setSpotRect(measureSpotlightRect(el, padding))
    }

    // Smooth-scroll tracking loop for ~480ms so the spotlight follows the element smoothly as the page settles
    let rafId = 0
    const startTs = performance.now()
    const trackDuringScroll = (now: number) => {
      updateRect()
      if (now - startTs < 480) {
        rafId = window.requestAnimationFrame(trackDuringScroll)
      }
    }
    rafId = window.requestAnimationFrame(trackDuringScroll)

    window.addEventListener("scroll", updateRect, { passive: true, capture: true })
    window.addEventListener("resize", updateRect)

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(updateRect)
      ro.observe(el)
    }

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener("scroll", updateRect, { capture: true })
      window.removeEventListener("resize", updateRect)
      ro?.disconnect()
    }
  }, [activeStep, open, reduceMotion])

  // Keep callout height accurately measured via ResizeObserver whenever step text changes
  React.useEffect(() => {
    if (!open || !cardRef.current || typeof ResizeObserver === "undefined") return
    const node = cardRef.current
    const ro = new ResizeObserver((entries) => {
      const measured = entries[0]?.contentRect.height ?? node.getBoundingClientRect().height
      if (measured > 40) {
        setCardHeight(Math.ceil(measured))
      }
    })
    ro.observe(node)
    return () => ro.disconnect()
  }, [open, stepIndex, steps.length])

  // Keyboard navigation: Left / Right arrows & Escape
  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeTour()
      } else if (event.key === "ArrowRight") {
        event.preventDefault()
        setStepIndex((prev) => Math.min(Math.max(0, steps.length - 1), prev + 1))
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
        setStepIndex((prev) => Math.max(0, prev - 1))
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [closeTour, open, steps.length])

  const handleFinish = React.useCallback(() => {
    setTutorialCompleted(true)
    closeTour()
  }, [closeTour, setTutorialCompleted])

  if (!isHydrated) return null

  const totalSteps = steps.length
  const isFirst = stepIndex === 0
  const isLast = totalSteps === 0 || stepIndex >= totalSteps - 1
  const isInWorkbench =
    pathname.startsWith("/labs/") &&
    (pathname.endsWith("/physics") ||
      pathname.endsWith("/chemistry") ||
      pathname.endsWith("/bio-3d") ||
      pathname.endsWith("/bio-3d/quiz"))

  const popover: PopoverGeometry | null =
    spotRect && activeStep
      ? computePopoverGeometry(spotRect, activeStep.preferredSide, cardHeight)
      : null

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hướng dẫn tương tác theo vùng giao diện VirtualLab"
          className="fixed inset-0 z-[70]"
        >
          {/* Full-screen dimmed backdrop with razor-sharp animated SVG Spotlight cutout */}
          {spotRect ? (
            <motion.svg
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={closeTour}
              aria-hidden="true"
              className="fixed inset-0 size-full cursor-pointer"
            >
              <defs>
                <mask id={`vl-tour-mask-${maskId}`}>
                  <rect x="0" y="0" width="100%" height="100%" fill="white" />
                  <motion.rect
                    initial={false}
                    animate={{
                      x: spotRect.left,
                      y: spotRect.top,
                      width: spotRect.width,
                      height: spotRect.height,
                    }}
                    transition={reduceMotion ? { duration: 0 } : SPOTLIGHT_SPRING}
                    rx={12}
                    ry={12}
                    fill="black"
                  />
                </mask>
              </defs>
              <rect
                x="0"
                y="0"
                width="100%"
                height="100%"
                fill="rgba(20, 24, 31, 0.62)"
                mask={`url(#vl-tour-mask-${maskId})`}
              />
            </motion.svg>
          ) : (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={reduceMotion ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={closeTour}
              aria-hidden="true"
              className="fixed inset-0 bg-[#14181F]/60 backdrop-blur-[1px]"
            />
          )}

          {/* Crisp Animated Highlight Frame + Corner Step Beacon around the Spotlighted Element */}
          {spotRect ? (
            <motion.div
              aria-hidden="true"
              initial={false}
              animate={{
                left: spotRect.left,
                top: spotRect.top,
                width: spotRect.width,
                height: spotRect.height,
              }}
              transition={reduceMotion ? { duration: 0 } : SPOTLIGHT_SPRING}
              className="pointer-events-none fixed z-[71] rounded-xl border-2 border-domain-bio shadow-[0_0_0_4px_rgba(20,108,67,0.22),0_12px_32px_rgba(20,24,31,0.22)]"
            >
              <span className="metric-value absolute -top-3 left-3 inline-flex items-center gap-1 rounded-md bg-domain-bio px-2 py-0.5 text-[10px] font-bold tracking-wide text-white shadow-xs">
                <span>
                  {String(stepIndex + 1).padStart(2, "0")}/{String(totalSteps).padStart(2, "0")}
                </span>
              </span>
            </motion.div>
          ) : null}

          {/* Side-Anchored Piko Coachmark Annotation Card (with Directional Arrow Caret) */}
          {activeStep && popover ? (
            <motion.div
              ref={cardRef}
              initial={
                reduceMotion
                  ? false
                  : { opacity: 0, scale: 0.96, left: popover.left, top: popover.top }
              }
              animate={{
                opacity: 1,
                scale: 1,
                left: popover.left,
                top: popover.top,
              }}
              exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      left: SPOTLIGHT_SPRING,
                      top: SPOTLIGHT_SPRING,
                      opacity: { duration: 0.18, ease: BRILLIANT_EASE },
                      scale: { duration: 0.2, ease: BRILLIANT_EASE },
                    }
              }
              style={{ width: popover.width }}
              className="fixed z-[72] rounded-xl border border-border bg-card text-card-foreground shadow-2xl"
            >
              {/* Directional Caret Arrow Pointing Directly at the Highlighted Element */}
              {popover.side === "right" ? (
                <span
                  aria-hidden="true"
                  style={{ top: popover.arrowOffset - 7 }}
                  className="pointer-events-none absolute -left-[7px] size-3.5 rotate-45 border-b border-l border-border bg-card"
                />
              ) : null}
              {popover.side === "left" ? (
                <span
                  aria-hidden="true"
                  style={{ top: popover.arrowOffset - 7 }}
                  className="pointer-events-none absolute -right-[7px] size-3.5 rotate-45 border-r border-t border-border bg-card"
                />
              ) : null}
              {popover.side === "bottom" ? (
                <span
                  aria-hidden="true"
                  style={{ left: popover.arrowOffset - 7 }}
                  className="pointer-events-none absolute -top-[7px] size-3.5 rotate-45 border-l border-t border-border bg-[#F5F3EC]"
                />
              ) : null}
              {popover.side === "top" ? (
                <span
                  aria-hidden="true"
                  style={{ left: popover.arrowOffset - 7 }}
                  className="pointer-events-none absolute -bottom-[7px] size-3.5 rotate-45 border-b border-r border-border bg-card"
                />
              ) : null}

              {/* Compact Header: Piko + Category + Close */}
              <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-[#F5F3EC] px-4 py-2.5 rounded-t-xl">
                <div className="flex min-w-0 items-center gap-2">
                  <PikoMascot size="xs" mood={activeStep.pikoMood} reactKey={activeStep.id} />
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-[11px] font-bold text-domain-bio">
                      {activeStep.categoryVi}
                    </span>
                    <span className="metric-value text-[10px] text-muted-foreground">
                      Bước {stepIndex + 1} / {totalSteps}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeTour}
                  aria-label="Đóng hướng dẫn"
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>

              {/* Crisp Annotation Body */}
              <div className="flex flex-col gap-2.5 px-4 py-3.5">
                <h2 className="font-display text-lg font-bold leading-snug tracking-tight text-foreground">
                  {activeStep.titleVi}
                </h2>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                  {activeStep.descriptionVi}
                </p>

                {activeStep.tipVi ? (
                  <p className="rounded-lg bg-[#F5F3EC] px-3 py-2 text-[11px] leading-relaxed text-foreground">
                    <strong className="font-semibold text-domain-bio">Mẹo nhỏ: </strong>
                    {activeStep.tipVi}
                  </p>
                ) : null}

                {isLast && !isInWorkbench ? (
                  <Link
                    href="/labs/PHY01/physics?tour=1"
                    onClick={handleFinish}
                    className="inline-flex items-center justify-between gap-2 rounded-lg border border-border bg-[#FAF9F5] px-3 py-2 text-xs font-semibold text-primary-text transition-colors hover:border-domain-bio/40 hover:bg-[#F5F3EC]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FlaskConical className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Mở phòng Lab PHY01 &amp; xem hướng dẫn bên trong</span>
                    </span>
                    <ArrowRight className="size-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  </Link>
                ) : null}
              </div>

              {/* Footer: Interactive Progress Dots + Prev / Next Controls */}
              <div className="flex items-center justify-between gap-2 border-t border-border/80 px-4 py-2.5">
                <div className="flex items-center gap-1" role="tablist" aria-label="Tiến độ các bước hướng dẫn">
                  {steps.map((st, idx) => {
                    const active = idx === stepIndex
                    const done = idx < stepIndex
                    return (
                      <button
                        key={st.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Chuyển tới bước ${idx + 1}: ${st.categoryVi}`}
                        onClick={() => setStepIndex(idx)}
                        className={cn(
                          "h-1.5 rounded-full transition-all",
                          active
                            ? "w-5 bg-domain-bio"
                            : done
                              ? "w-2 bg-domain-bio/45 hover:bg-domain-bio/70"
                              : "w-1.5 bg-border hover:bg-muted-foreground/40",
                        )}
                      />
                    )
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {!isFirst ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-[#F5F3EC]"
                    >
                      <ArrowLeft className="size-3" strokeWidth={2} aria-hidden="true" />
                      <span>Trước</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinish}
                      className="inline-flex h-8 items-center rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Bỏ qua
                    </button>
                  )}

                  {!isLast ? (
                    <button
                      type="button"
                      onClick={() => setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1))}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#14181F] px-3 text-xs font-semibold text-[#FAF9F5] transition-colors hover:bg-[#14181F]/90"
                    >
                      <span>Tiếp</span>
                      <ArrowRight className="size-3" strokeWidth={2} aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleFinish}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-domain-bio px-3 text-xs font-semibold text-white transition-colors hover:bg-domain-bio/90"
                    >
                      <Check className="size-3.5" strokeWidth={2.25} aria-hidden="true" />
                      <span>Đã hiểu</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ) : (
            /* Graceful Centered Fallback when current subpage has no direct spotlight anchors */
            <div className="fixed inset-0 z-[72] flex items-center justify-center p-4">
              <motion.div
                initial={reduceMotion ? false : { opacity: 0, y: 10, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
                className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-2xl"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <PikoMascot size="xs" mood="wave" />
                    <span className="text-sm font-bold text-foreground">
                      Hướng dẫn trực quan cùng Piko
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={closeTour}
                    aria-label="Đóng hướng dẫn"
                    className="inline-flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Mở Thư viện bài Lab hoặc vào trực tiếp một phòng thí nghiệm để Piko chiếu sáng nổi bật từng khu vực công cụ và chú thích ngay bên cạnh.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/labs?tour=1"
                    onClick={closeTour}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14181F] px-3 text-xs font-semibold text-[#FAF9F5] hover:bg-[#14181F]/90"
                  >
                    <Compass className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Hướng dẫn tại Thư viện</span>
                  </Link>
                  <Link
                    href="/labs/PHY01/physics?tour=1"
                    onClick={closeTour}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-foreground hover:bg-[#F5F3EC]"
                  >
                    <FlaskConical className="size-3.5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                    <span>Vào Lab PHY01</span>
                  </Link>
                </div>
              </motion.div>
            </div>
          )}
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  )
}
