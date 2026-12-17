"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowLeft,
  Box,
  CheckCircle2,
  Crosshair,
  Eye,
  Hexagon,
  Image as ImageIcon,
  Keyboard,
  Layers,
  Leaf,
  Lock,
  Moon,
  Pin,
  RotateCcw,
  Search,
  Sun,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"
import {
  AnimatedCheckmark,
  BRILLIANT_EASE,
  GeometricSparkBurst,
} from "@/components/motion/brilliant-motion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  PIdempotentSubmitBtn,
  PModelAssumptionsPill,
  POrganelleTreeNode,
  PSegmentedPillTabs,
  type ModelAssumptionBound,
  type SegmentedPillTabOption,
} from "@/components/ui/particles"
import {
  BIO_CELL_ASSETS,
  type BioLabCode,
  type BioOrganelleMetadata,
} from "@/engines/bio3d/cell-data"
import { detectWebGLSupport } from "@/engines/bio3d/webgl-capability"
import { AiCoachPanel } from "@/features/m07-ai-coach-ops/components/ai-coach-panel"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { useWebglFps } from "@/hooks/use-webgl-fps"
import { getApiClient } from "@/lib/api/client"
import type { BioQuizAttemptResult } from "@/lib/api/contracts"
import { useLabWorkbenchStore } from "@/stores/use-lab-workbench-store"
import { usePreferencesStore } from "@/stores/use-preferences-store"
import { cn } from "@/lib/utils"
import { SessionDrawer } from "../shared/session-drawer"
import { BioFallback2D } from "./bio-fallback-2d"

const BioOpticalCanvas = dynamic(() => import("./bio-optical-canvas"), {
  ssr: false,
  loading: () => (
    <div className="flex size-full min-h-[420px] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <div className="size-10 rounded-full border-2 border-border border-t-domain-bio animate-spin motion-reduce:animate-none" />
      <span>Đang tải mô hình tế bào 3D WebGL...</span>
    </div>
  ),
})

type BioWorkbenchMode = "explore" | "quiz"

const MODE_OPTIONS: readonly SegmentedPillTabOption<BioWorkbenchMode>[] = [
  { value: "explore", label: "Khám phá 3D" },
  { value: "quiz", label: "Kiểm tra ẩn nhãn" },
]

const BIO_BOUNDS: readonly ModelAssumptionBound[] = [
  { parameter: "Tỷ lệ hình học", range: "Giản lược sư phạm", unit: "" },
  { parameter: "Ngân sách tệp 3D", range: "≤ 10", unit: "MB" },
  { parameter: "Mục tiêu khung hình", range: "≥ 30", unit: "FPS" },
]

const emptySubscribe = () => () => {}

export interface BioWorkbenchViewProps {
  labCode: BioLabCode
  initialMode?: BioWorkbenchMode
}

export function BioWorkbenchView({ labCode, initialMode = "explore" }: BioWorkbenchViewProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { isGuest } = useAuth()
  const reducedMotion = usePreferencesStore((state) => state.reducedMotion)

  const selectedStructureId = useLabWorkbenchStore((s) => s.selectedStructureId)
  const hiddenStructureIds = useLabWorkbenchStore((s) => s.hiddenStructureIds)
  const isolatedStructureId = useLabWorkbenchStore((s) => s.isolatedStructureId)
  const darkStage = useLabWorkbenchStore((s) => s.darkStage)
  const showPins = useLabWorkbenchStore((s) => s.showPins)
  const cutaway = useLabWorkbenchStore((s) => s.cutaway)
  const selectStructure = useLabWorkbenchStore((s) => s.selectStructure)
  const toggleHideStructure = useLabWorkbenchStore((s) => s.toggleHideStructure)
  const toggleIsolateStructure = useLabWorkbenchStore((s) => s.toggleIsolateStructure)
  const resetBioVisibility = useLabWorkbenchStore((s) => s.resetBioVisibility)
  const toggleDarkStage = useLabWorkbenchStore((s) => s.toggleDarkStage)
  const togglePins = useLabWorkbenchStore((s) => s.togglePins)
  const toggleCutaway = useLabWorkbenchStore((s) => s.toggleCutaway)

  const asset = BIO_CELL_ASSETS[labCode]
  const [mode, setMode] = React.useState<BioWorkbenchMode>(initialMode)
  const [lgRailTab, setLgRailTab] = React.useState<"inspector" | "tree">("inspector")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [plantUniqueOnly, setPlantUniqueOnly] = React.useState(false)
  const [keyboardFocus, setKeyboardFocus] = React.useState(true)
  const [forceFallback2D, setForceFallback2D] = React.useState(false)
  const [webglContextLost, setWebglContextLost] = React.useState(false)
  const intentional2DRef = React.useRef(false)
  const browserWebglSupported = React.useSyncExternalStore(
    emptySubscribe,
    () => detectWebGLSupport().supported,
    () => true,
  )
  const webglSupported = browserWebglSupported && !webglContextLost
  const [cameraFocusTarget, setCameraFocusTarget] = React.useState<{
    pos: readonly [number, number, number]
    target: readonly [number, number, number]
    nonce: number
  } | null>(null)

  // Quiz state (UC08 blind identification)
  const [activeQuestionIdx, setActiveQuestionIdx] = React.useState(0)
  const [quizAnswers, setQuizAnswers] = React.useState<Record<string, string>>({})
  const [quizResult, setQuizResult] = React.useState<BioQuizAttemptResult | null>(null)

  const isBlindMode = mode === "quiz" && !quizResult

  // Ensure selected structure belongs to current lab
  React.useEffect(() => {
    const exists = asset.structures.some((s) => s.structureId === selectedStructureId)
    if (!exists) {
      const defaultId = labCode === "BIO02" ? "CHL-02" : "MIT-02"
      selectStructure(defaultId)
    }
  }, [asset.structures, labCode, selectStructure, selectedStructureId])

  // Fetch lesson detail & active assignments for Submit Report link
  const lessonQuery = useQuery({
    queryKey: ["lesson", labCode],
    queryFn: () => getApiClient().learningContent.getLessonDetail(labCode),
  })

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all"],
    queryFn: () => getApiClient().classesAssessment.listAssignments(),
    enabled: !isGuest,
  })

  // Fetch UC08 blind quiz (correctStructureId stripped on server/mock)
  const blindQuizQuery = useQuery({
    queryKey: ["bio-quiz", labCode],
    queryFn: () => getApiClient().simulationRecords.getBlindBioQuiz(labCode),
    enabled: mode === "quiz" && !isGuest,
  })

  // Restore session from ?session=SES-xxx if present
  const sessionParam = searchParams.get("session")
  const sessionsQuery = useQuery({
    queryKey: ["simulation", "sessions"],
    queryFn: () => getApiClient().simulationRecords.listSessions(),
    enabled: Boolean(sessionParam) && !isGuest,
  })

  const applyRestoredBioParams = React.useCallback(
    (params: Record<string, number | string>) => {
      if (typeof params.selectedStructureId === "string") {
        selectStructure(params.selectedStructureId)
      }
      if (typeof params.cutaway === "string") {
        const wantCutaway = params.cutaway === "true"
        if (useLabWorkbenchStore.getState().cutaway !== wantCutaway) {
          toggleCutaway()
        }
      }
      if (typeof params.darkStage === "string") {
        const wantDark = params.darkStage === "true"
        if (useLabWorkbenchStore.getState().darkStage !== wantDark) {
          toggleDarkStage()
        }
      }
    },
    [selectStructure, toggleCutaway, toggleDarkStage],
  )

  const restoredRef = React.useRef<string | null>(null)
  React.useEffect(() => {
    if (!sessionParam || restoredRef.current === sessionParam) return
    const found = sessionsQuery.data?.find((s) => s.sessionId === sessionParam && s.labCode === labCode)
    if (found) {
      restoredRef.current = sessionParam
      applyRestoredBioParams(found.params)
      toast.success("Đã mở lại phiên 3D đã lưu", { description: found.titleVi })
    }
  }, [applyRestoredBioParams, labCode, sessionParam, sessionsQuery.data])

  const use2DFallback = !webglSupported || forceFallback2D
  const fps = useWebglFps(!use2DFallback)

  const filteredStructures = React.useMemo(() => {
    return asset.structures.filter((s) => {
      if (!isBlindMode && plantUniqueOnly && !s.isPlantUnique) return false
      if (!isBlindMode && searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        return (
          s.nameVi.toLowerCase().includes(q) ||
          s.scientificName.toLowerCase().includes(q) ||
          s.structureId.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [asset.structures, isBlindMode, plantUniqueOnly, searchQuery])

  const selectedOrganelle: BioOrganelleMetadata =
    asset.structures.find((s) => s.structureId === selectedStructureId) ?? asset.structures[0]!

  const activeQuizQuestion = blindQuizQuery.data?.[activeQuestionIdx] ?? null

  const focusOrganelleCamera = React.useCallback(
    (structureId: string) => {
      const target = asset.structures.find((s) => s.structureId === structureId)
      if (!target) return
      setCameraFocusTarget({
        pos: target.cameraPos,
        target: target.targetPos,
        nonce: Date.now(),
      })
    },
    [asset.structures],
  )

  const handleSelectOrganelle = React.useCallback(
    (structureId: string) => {
      selectStructure(structureId)
      if (keyboardFocus) {
        focusOrganelleCamera(structureId)
      }
      // In UC08 blind mode, clicking an organelle assigns it as the answer for the active question
      if (isBlindMode && activeQuizQuestion) {
        setQuizAnswers((prev) => ({
          ...prev,
          [activeQuizQuestion.questionId]: structureId,
        }))
      }
    },
    [activeQuizQuestion, focusOrganelleCamera, isBlindMode, keyboardFocus, selectStructure],
  )

  const handleResetView = () => {
    resetBioVisibility()
    setCameraFocusTarget({
      pos: [0.38, 2.15, 6.1],
      target: [0, 0.14, 0],
      nonce: Date.now(),
    })
  }

  // Keyboard tree navigation (ArrowUp / ArrowDown — NFR10)
  const treeItemRefs = React.useRef<Array<HTMLDivElement | null>>([])
  const handleTreeKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, index: number) => {
    if (event.key === "ArrowDown") {
      event.preventDefault()
      const nextIdx = (index + 1) % filteredStructures.length
      const nextItem = filteredStructures[nextIdx]
      if (nextItem) {
        handleSelectOrganelle(nextItem.structureId)
        treeItemRefs.current[nextIdx]?.focus()
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault()
      const prevIdx = (index - 1 + filteredStructures.length) % filteredStructures.length
      const prevItem = filteredStructures[prevIdx]
      if (prevItem) {
        handleSelectOrganelle(prevItem.structureId)
        treeItemRefs.current[prevIdx]?.focus()
      }
    }
  }

  const matchedAssignment = assignmentsQuery.data?.find((a) => a.labCode === labCode)
  const isQuizAssignment = Boolean(matchedAssignment?.assignmentId.includes("QUIZ"))
  const submitReportHref = matchedAssignment
    ? isQuizAssignment
      ? `/assignments/${matchedAssignment.assignmentId}/quiz`
      : `/assignments/${matchedAssignment.assignmentId}/submit`
    : null

  const handleModeChange = (nextMode: BioWorkbenchMode) => {
    setMode(nextMode)
    if (nextMode === "quiz") {
      setQuizResult(null)
      setActiveQuestionIdx(0)
      resetBioVisibility()
    }
  }

  const quizQuestions = blindQuizQuery.data ?? []
  const answeredCount = quizQuestions.filter((q) => Boolean(quizAnswers[q.questionId])).length
  const allQuizAnswered = quizQuestions.length > 0 && answeredCount === quizQuestions.length

  const quizIntentSignature = React.useMemo(
    () => `${labCode}:${JSON.stringify(quizAnswers)}`,
    [labCode, quizAnswers],
  )

  // Guest sandbox restriction (BR01 / UC03): Guests may only explore BIO01 freely; BIO02 requires login
  if (isGuest && labCode !== "BIO01") {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-12 sm:px-6">
        <Link
          href="/labs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Quay lại thư viện thí nghiệm</span>
        </Link>
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 size-5 shrink-0 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-domain-bio">
                Phạm vi dùng thử khách · Chỉ mở BIO01 &amp; PHY01
              </span>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Đăng nhập để mở phòng thí nghiệm {labCode}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Chế độ Khách (R01) chỉ hỗ trợ khám phá trực tiếp mô hình Tế bào động vật (BIO01) và
                Định luật Ohm (PHY01). Đăng nhập bằng tài khoản học viên để thực hành Tế bào thực vật
                3D (BIO02), lưu phiên và chấm điểm nhận diện bào quan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button asChild variant="tactile" size="sm">
              <Link href="/auth/login">Đăng nhập ngay</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/labs/BIO01/bio-3d">Dùng thử BIO01 (Khách)</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col bg-background text-foreground">
      {/* Top Workbench Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border bg-background px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link
            href="/labs"
            aria-label="Quay lại Thư viện Lab"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Thư viện Lab</span>
          </Link>

          <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

          <div className="flex items-center gap-2">
            <Hexagon className="size-4.5 shrink-0 text-domain-bio sm:size-5" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
              {labCode} · {labCode === "BIO01" ? "Tế bào động vật" : "Tế bào thực vật"}
            </h1>
            <span className="metric-value hidden rounded-lg border border-border bg-card px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline-block">
              {lessonQuery.data?.version ?? "v1.0"}
            </span>
          </div>

          {/* Quick switch between BIO01 & BIO02 in crisp bordered micro-segmented frame */}
          <div
            role="group"
            aria-label="Chuyển mô hình tế bào"
            className="inline-flex items-center gap-0.5 rounded-lg border border-border bg-card p-0.5"
          >
            {(["BIO01", "BIO02"] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={code === labCode}
                onClick={() => {
                  if (code !== labCode) {
                    router.push(mode === "quiz" ? `/labs/${code}/bio-3d/quiz` : `/labs/${code}/bio-3d`)
                  }
                }}
                className={cn(
                  "metric-value rounded-md px-2 py-0.5 text-[11px] font-semibold transition-colors",
                  code === labCode
                    ? "bg-foreground text-background shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {code}
              </button>
            ))}
          </div>
        </div>

        {/* Center Mode Switcher: Explore 3D vs UC08 Identification Quiz */}
        <div data-tour="bio-mode-switcher">
          <PSegmentedPillTabs
            options={MODE_OPTIONS}
            value={mode}
            onValueChange={handleModeChange}
            size="sm"
            ariaLabel="Chế độ phòng thí nghiệm sinh học 3D"
          />
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="hidden md:block">
            <PModelAssumptionsPill
              modelCode={asset.assetVersion}
              formula={labCode === "BIO01" ? "6 bào quan nhân thực" : "8 cấu trúc (3 đặc trưng thực vật)"}
              bounds={BIO_BOUNDS}
              limitations={lessonQuery.data?.assumptionsAndLimitsVi ?? [asset.disclaimerVi]}
            />
          </div>

          <div data-tour="lab-session-btn">
            <SessionDrawer
              labCode={labCode}
              lessonVersion={lessonQuery.data?.version ?? "v1.0"}
              engineVersion={asset.assetVersion}
              currentParams={{
                selectedStructureId: selectedOrganelle.structureId,
                cutaway: String(cutaway),
                darkStage: String(darkStage),
              }}
              onRestoreParams={(params) => {
                applyRestoredBioParams(params)
                if (typeof params.selectedStructureId === "string") {
                  focusOrganelleCamera(params.selectedStructureId)
                }
              }}
            />
          </div>

          <div className="hidden sm:block">
            <IssueReportTrigger
              objectType="LESSON"
              objectId={labCode}
              objectLabel={asset.titleVi}
              version={lessonQuery.data?.version ?? "v1.0"}
              variant="ghost"
            />
          </div>

          <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden="true" />

          {isGuest ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          ) : submitReportHref ? (
            <Button asChild variant="tactile" size="sm">
              <Link href={submitReportHref}>
                {isQuizAssignment ? "Làm kiểm tra" : "Nộp báo cáo"}
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline" size="sm">
              <Link href="/classes">Lớp học của tôi</Link>
            </Button>
          )}
        </div>
      </div>

      {/* Calm Inline Guest Sandbox Notice (R01) */}
      {isGuest ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 text-xs sm:px-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="size-1.5 shrink-0 rounded-full bg-domain-bio" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-foreground">Chế độ dùng thử (Khách)</strong> —
              Xoay, phóng to và cô lập bào quan 3D tự do. Đăng nhập để lưu phiên và nộp báo cáo.
            </span>
          </div>
          <Link href="/auth/login" className="font-semibold text-primary-text hover:underline">
            Đăng nhập ngay →
          </Link>
        </div>
      ) : null}

      {/* Main Studio Workbench: 1-col (<lg), 2-col (lg: 1024-1279px), 3-col (xl: >=1280px) */}
      <div className="grid grid-cols-1 lg:h-[calc(100vh-8.25rem)] lg:min-h-[560px] lg:max-h-[780px] lg:grid-cols-[minmax(0,1fr)_348px] xl:grid-cols-[292px_minmax(0,1fr)_348px]">
        {/* ================================================================
            LEFT RAIL: Organelle Tree (visible <lg stacked & xl: left column; tabbed at lg:)
           ================================================================ */}
        <aside
          data-tour="lab-organelle-tree"
          aria-label="Cây cấu trúc bào quan"
          className="order-2 flex flex-col justify-between overflow-hidden border-b border-border bg-background lg:hidden xl:order-1 xl:flex xl:border-b-0 xl:border-r"
        >
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4 pb-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-foreground">
                Cấu trúc bào quan
              </h2>
              <span className="metric-value rounded-lg border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground">
                ↑↓ Enter
              </span>
            </div>

            {!isBlindMode ? (
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Lọc bào quan..."
                  aria-label="Lọc danh sách bào quan"
                  className="h-9 bg-muted/60 pl-8 text-xs"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
                Chế độ kiểm tra ẩn nhãn đang bật — tên và mã bào quan được ẩn để đảm bảo tính khách quan.
              </div>
            )}

            {labCode === "BIO02" && !isBlindMode ? (
              <button
                type="button"
                aria-pressed={plantUniqueOnly}
                onClick={() => setPlantUniqueOnly((v) => !v)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  plantUniqueOnly
                    ? "border-domain-bio bg-card text-domain-bio shadow-2xs"
                    : "border-border bg-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Leaf className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Chỉ hiện đặc trưng thực vật</span>
                </span>
                <span className="metric-value shrink-0 whitespace-nowrap text-[11px]">
                  {plantUniqueOnly ? "3/8 · Đang lọc" : "3/8"}
                </span>
              </button>
            ) : null}

            <div role="tree" aria-label="Danh sách bào quan tế bào" className="flex flex-col gap-1">
              {filteredStructures.map((structure, idx) => {
                const isHidden = hiddenStructureIds.includes(structure.structureId)
                const isIsolated = isolatedStructureId === structure.structureId
                return (
                  <div
                    key={structure.structureId}
                    ref={(el) => {
                      treeItemRefs.current[idx] = el
                    }}
                  >
                    <POrganelleTreeNode
                      structureId={structure.structureId}
                      name={structure.nameVi}
                      latinName={structure.scientificName}
                      blindMode={isBlindMode}
                      blindLabel={`Cấu trúc #${idx + 1}`}
                      isSelected={selectedStructureId === structure.structureId}
                      isVisible={!isHidden}
                      isIsolated={isIsolated}
                      isPlantUnique={structure.isPlantUnique}
                      onSelect={handleSelectOrganelle}
                      onToggleVisible={() => toggleHideStructure(structure.structureId)}
                      onToggleIsolate={() => toggleIsolateStructure(structure.structureId)}
                      onKeyDown={(e) => handleTreeKeyDown(e, idx)}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 py-3">
            <label
              htmlFor="keyboard-3d-focus"
              className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
            >
              <Keyboard className="size-3.5 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
              <span>Tiêu điểm bàn phím 3D</span>
            </label>
            <Switch
              id="keyboard-3d-focus"
              checked={keyboardFocus}
              onCheckedChange={setKeyboardFocus}
            />
          </div>
        </aside>

        {/* ================================================================
            CENTER STAGE: Default Sunlit Studio (#F2F6F4) / Dark Optical (#0C1418)
           ================================================================ */}
        <section
          data-tour="lab-stage"
          aria-label="Sân khấu quan sát mô hình tế bào 3D"
          className={cn(
            "order-1 relative flex min-h-[390px] flex-col overflow-hidden border-b border-border transition-colors duration-200 sm:min-h-[440px] lg:order-1 lg:min-h-0 lg:border-b-0 xl:order-2",
            darkStage ? "optical-chamber bg-background" : "studio-stage",
          )}
        >
          {use2DFallback ? (
            <div className="relative flex flex-1 flex-col overflow-hidden">
              <div className="flex items-center justify-end border-b border-border/60 px-4 py-2">
                <button
                  type="button"
                  onClick={toggleDarkStage}
                  aria-pressed={darkStage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                  {darkStage ? (
                    <Sun className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Moon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{darkStage ? "Nền sáng" : "Nền tối"}</span>
                </button>
              </div>
              <BioFallback2D
                labCode={labCode}
                selectedStructureId={selectedStructureId}
                onSelectStructure={handleSelectOrganelle}
                webglSupported={webglSupported}
                onReturnTo3D={() => {
                  intentional2DRef.current = false
                  setWebglContextLost(false)
                  setForceFallback2D(false)
                }}
                blindMode={isBlindMode}
                className="flex-1"
              />
            </div>
          ) : (
            <>
              <div className="relative flex-1">
                <BioOpticalCanvas
                  labCode={labCode}
                  selectedStructureId={selectedStructureId}
                  hiddenStructureIds={hiddenStructureIds}
                  isolatedStructureId={isolatedStructureId}
                  darkStage={darkStage}
                  showPins={showPins}
                  cutaway={cutaway}
                  blindMode={isBlindMode}
                  reducedMotion={reducedMotion}
                  cameraFocusTarget={cameraFocusTarget}
                  onSelectStructure={handleSelectOrganelle}
                  onContextLost={() => {
                    if (intentional2DRef.current) return
                    setWebglContextLost(true)
                    setForceFallback2D(true)
                    toast.error("Ngữ cảnh WebGL bị gián đoạn — đã chuyển sang sơ đồ 2D.")
                  }}
                />
              </div>

              {/* Crisp Single-Line Bottom Floating White Toolbar */}
              <div className="pointer-events-none absolute inset-x-1.5 bottom-3 z-20 flex justify-center sm:inset-x-4 sm:bottom-4">
                <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-0.5 overflow-x-auto rounded-xl border border-border bg-card/95 px-1 py-1 text-card-foreground shadow-sm backdrop-blur-xs sm:gap-1 sm:px-2 sm:py-1.5">
                  <button
                    type="button"
                    onClick={handleResetView}
                    title="Đặt lại góc nhìn"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:bg-muted sm:gap-1.5 sm:px-2 sm:text-xs"
                  >
                    <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span className="hidden sm:inline">Đặt lại</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleCutaway}
                    aria-pressed={cutaway}
                    title="Bật/tắt mặt cắt tế bào"
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-2 sm:text-xs",
                      cutaway
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Layers className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Mặt cắt</span>
                  </button>

                  <button
                    type="button"
                    onClick={togglePins}
                    disabled={isBlindMode}
                    aria-pressed={showPins && !isBlindMode}
                    title={isBlindMode ? "Nhãn bị khóa trong chế độ kiểm tra ẩn nhãn" : "Bật/tắt nhãn ghim"}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-45 sm:gap-1.5 sm:px-2 sm:text-xs",
                      showPins && !isBlindMode
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Pin className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Nhãn</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleIsolateStructure(selectedOrganelle.structureId)}
                    aria-pressed={isolatedStructureId === selectedOrganelle.structureId}
                    title="Cô lập bào quan đang chọn"
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-2 sm:text-xs",
                      isolatedStructureId === selectedOrganelle.structureId
                        ? "bg-muted text-domain-bio"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <Crosshair className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span>Cô lập</span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleDarkStage}
                    aria-pressed={darkStage}
                    title={darkStage ? "Chuyển nền sáng" : "Chuyển nền tối"}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium transition-colors sm:gap-1.5 sm:px-2 sm:text-xs",
                      darkStage
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {darkStage ? (
                      <Sun className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Moon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">{darkStage ? "Nền sáng" : "Nền tối"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      intentional2DRef.current = true
                      setForceFallback2D(true)
                    }}
                    title="Chuyển sang sơ đồ 2D minh họa"
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:gap-1.5 sm:px-2 sm:text-xs"
                  >
                    <ImageIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    <span className="sm:hidden">2D</span>
                    <span className="hidden sm:inline">Xem 2D</span>
                  </button>

                  <span className="mx-0.5 hidden h-4 w-px shrink-0 bg-border xl:inline-block" aria-hidden="true" />

                  <span className="metric-value hidden shrink-0 whitespace-nowrap px-1.5 text-[11px] font-medium text-muted-foreground xl:inline-block">
                    {fps} FPS · {asset.fileSizeMb.toFixed(1)} MB
                  </span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ================================================================
            RIGHT RAIL: Organelle Inspector + AI Coach OR Blind UC08 Quiz
            (At lg: 1024-1279px also provides tab switcher for Organelle Tree)
           ================================================================ */}
        <aside
          aria-label="Bảng chi tiết bào quan và trợ lý AI"
          className="order-3 flex flex-col gap-5 overflow-y-auto border-t border-border bg-background p-5 pb-20 lg:order-2 lg:border-l lg:border-t-0 xl:order-3"
        >
          {/* Tablet/Laptop (1024–1279px) compact rail switcher so canvas preserves >= 640px */}
          <div className="hidden lg:flex xl:hidden">
            <PSegmentedPillTabs
              options={[
                { value: "inspector" as const, label: mode === "quiz" ? "Kiểm tra 3D" : "Chi tiết & AI" },
                { value: "tree" as const, label: `Cây bào quan (${asset.structures.length})` },
              ]}
              value={lgRailTab}
              onValueChange={setLgRailTab}
              size="sm"
              ariaLabel="Chuyển đổi bảng bên phải"
            />
          </div>

          {/* Inline Organelle Tree on lg (1024–1279px) when tree tab selected */}
          {lgRailTab === "tree" ? (
            <div className="hidden flex-col gap-2.5 lg:flex xl:hidden">
              {filteredStructures.map((structure, idx) => {
                const isHidden = hiddenStructureIds.includes(structure.structureId)
                const isIsolated = isolatedStructureId === structure.structureId
                return (
                  <POrganelleTreeNode
                    key={`lg-${structure.structureId}`}
                    structureId={structure.structureId}
                    name={structure.nameVi}
                    latinName={structure.scientificName}
                    blindMode={isBlindMode}
                    blindLabel={`Cấu trúc #${idx + 1}`}
                    isSelected={selectedStructureId === structure.structureId}
                    isVisible={!isHidden}
                    isIsolated={isIsolated}
                    isPlantUnique={structure.isPlantUnique}
                    onSelect={handleSelectOrganelle}
                    onToggleVisible={() => toggleHideStructure(structure.structureId)}
                    onToggleIsolate={() => toggleIsolateStructure(structure.structureId)}
                  />
                )
              })}
            </div>
          ) : null}

          <div className={cn("flex flex-col gap-5", lgRailTab === "tree" && "lg:hidden xl:flex")}>
          {mode === "explore" ? (
            <>
              {/* Selected Organelle Inspector */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedOrganelle.structureId}
                  initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
                  className="flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="metric-value text-xs font-medium text-domain-bio">
                      {selectedOrganelle.structureId} · Bào quan đang chọn
                    </span>
                    {selectedOrganelle.isPlantUnique ? (
                      <Badge variant="bio">
                        <Leaf className="size-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>Đặc trưng thực vật</span>
                      </Badge>
                    ) : null}
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                      {selectedOrganelle.nameVi}
                    </h2>
                    <p className="text-xs italic text-muted-foreground">
                      {selectedOrganelle.scientificName} · {selectedOrganelle.layerGroup}
                    </p>
                  </div>

                  <p className="text-sm leading-relaxed text-foreground">
                    {selectedOrganelle.functionVi}
                  </p>

                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {selectedOrganelle.summaryVi}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => toggleIsolateStructure(selectedOrganelle.structureId)}
                    >
                      <Crosshair className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {isolatedStructureId === selectedOrganelle.structureId
                          ? "Bỏ cô lập"
                          : "Cô lập bào quan"}
                      </span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => toggleHideStructure(selectedOrganelle.structureId)}
                    >
                      <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        {hiddenStructureIds.includes(selectedOrganelle.structureId)
                          ? "Hiện lại lớp"
                          : "Ẩn lớp này"}
                      </span>
                    </Button>
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="h-px w-full bg-border" />

              {/* Interactive PhoBERT UC18 Coach + UC19 RAG Q&A */}
              <div data-tour="lab-ai-coach">
                <AiCoachPanel
                  labCode={labCode}
                  lessonVersion={lessonQuery.data?.version ?? "v1.0"}
                  questionId={`Q-${labCode}-${selectedOrganelle.structureId}`}
                  conceptId={
                    selectedOrganelle.structureId === "MIT-02"
                      ? "BIO_MITOCHONDRIA_ATP"
                      : selectedOrganelle.structureId === "CHL-02"
                        ? "BIO_PLANT_CHLOROPLAST"
                        : undefined
                  }
                  promptTitleVi={`Kiểm tra giải thích · ${selectedOrganelle.nameVi}`}
                  promptHintVi={`Hãy giải thích ngắn gọn cấu tạo và vai trò của ${selectedOrganelle.nameVi} trong tế bào.`}
                  verifiedFacts={{
                    structureId: selectedOrganelle.structureId,
                    organelleName: selectedOrganelle.nameVi,
                  }}
                  compact
                />
              </div>
            </>
          ) : (
            /* UC08 Blind-Label Identification Quiz */
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-domain-bio">
                  Kiểm tra ẩn nhãn
                </span>
                <Badge variant="outline">Chấm trên máy chủ</Badge>
              </div>

              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                Kiểm tra nhận diện cấu trúc 3D
              </h2>

              {isGuest ? (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-semibold text-foreground">
                        Đăng nhập để làm bài kiểm tra ẩn nhãn
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Kết quả chấm điểm tự động và biên nhận hoàn thành bài thực hành 3D chỉ lưu cho tài khoản học viên.
                      </p>
                    </div>
                  </div>
                  <Button asChild variant="tactile" size="sm" className="self-start">
                    <Link href="/auth/login">Đăng nhập ngay</Link>
                  </Button>
                </div>
              ) : use2DFallback ? (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">
                    Bài kiểm tra ẩn nhãn yêu cầu tương tác trực tiếp trên mô hình 3D WebGL
                  </p>
                  <p className="leading-relaxed">
                    Chế độ sơ đồ 2D thay thế chỉ phục vụ quan sát tham khảo và không cấp biên nhận hoàn thành 3D.
                  </p>
                  {webglSupported ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setForceFallback2D(false)}
                      className="self-start"
                    >
                      <Box className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Mở lại 3D WebGL</span>
                    </Button>
                  ) : null}
                </div>
              ) : blindQuizQuery.isLoading ? (
                <div className="flex flex-col gap-3">
                  <Skeleton className="h-24 w-full rounded-xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              ) : quizResult ? (
                /* Graded Server Receipt View */
                <div className="flex flex-col gap-4">
                  <div className="relative flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
                        {quizResult.scorePercent >= 80 ? (
                          <span className="relative inline-flex items-center justify-center">
                            {!reducedMotion ? (
                              <GeometricSparkBurst triggerKey={quizResult.receiptId} scale={0.65} />
                            ) : null}
                            <AnimatedCheckmark className="size-4.5 text-domain-bio" />
                          </span>
                        ) : null}
                        <span>Kết quả chấm máy chủ</span>
                      </span>
                      <span className="metric-value text-xs text-muted-foreground">
                        {quizResult.receiptId}
                      </span>
                    </div>
                    <p className="metric-value text-3xl font-bold text-foreground">
                      {quizResult.correctCount} / {quizResult.totalQuestions}{" "}
                      <span className="text-base font-medium text-domain-bio">
                        ({quizResult.scorePercent}%)
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Đã đối chiếu trực tiếp trên hệ thống theo danh mục bào quan đã kiểm duyệt.
                    </p>
                  </div>

                  <div className="divide-y divide-border rounded-xl border border-border bg-card">
                    {quizResult.itemResults.map((item, idx) => {
                      const picked = asset.structures.find(
                        (s) => s.structureId === item.selectedStructureId,
                      )
                      return (
                        <div
                          key={item.questionId}
                          className="flex items-start justify-between gap-2 p-3 text-xs"
                        >
                          <div className="flex items-start gap-2">
                            {item.isCorrect ? (
                              <CheckCircle2
                                className="mt-0.5 size-4 shrink-0 text-domain-bio"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            ) : (
                              <XCircle
                                className="mt-0.5 size-4 shrink-0 text-destructive"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )}
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-foreground">
                                Câu {idx + 1} · {item.isCorrect ? "Chính xác" : "Chưa đúng"}
                              </span>
                              <span className="text-muted-foreground">
                                Bạn đã chọn:{" "}
                                {picked
                                  ? `${picked.nameVi} (${picked.structureId})`
                                  : item.selectedStructureId}
                              </span>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuizResult(null)
                        setQuizAnswers({})
                        setActiveQuestionIdx(0)
                      }}
                    >
                      Làm lại lượt mới
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setMode("explore")}
                    >
                      Về chế độ Khám phá 3D
                    </Button>
                  </div>
                </div>
              ) : activeQuizQuestion ? (
                /* Active Blind Question Card */
                <div className="flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="metric-value font-semibold text-foreground">
                      Câu {activeQuestionIdx + 1} / {quizQuestions.length}
                    </span>
                    <span className="metric-value">
                      Đã chọn {answeredCount}/{quizQuestions.length}
                    </span>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeQuizQuestion.questionId}
                      initial={reducedMotion ? false : { opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={reducedMotion ? undefined : { opacity: 0, x: -10 }}
                      transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
                      className="flex flex-col gap-2.5 rounded-xl border border-border bg-card p-4"
                    >
                      <span className="text-[11px] font-medium text-domain-bio">
                        Nhóm gợi ý: {activeQuizQuestion.hintCategoryVi}
                      </span>
                      <p className="text-sm font-medium leading-relaxed text-foreground">
                        {activeQuizQuestion.promptVi}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Nhấn trực tiếp vào bào quan trên mô hình 3D hoặc chọn trong danh sách cấu trúc.
                      </p>

                      <div className="flex items-center justify-between border-t border-border pt-2.5 text-xs">
                        <span className="text-muted-foreground">Lựa chọn hiện tại:</span>
                        <span className="metric-value font-semibold text-foreground">
                          {quizAnswers[activeQuizQuestion.questionId]
                            ? `Đã ghim cấu trúc #${asset.structures.findIndex((s) => s.structureId === quizAnswers[activeQuizQuestion.questionId]) + 1}`
                            : "Chưa chọn"}
                        </span>
                      </div>
                    </motion.div>
                  </AnimatePresence>

                  {/* Question Step Dots */}
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={activeQuestionIdx === 0}
                      onClick={() => setActiveQuestionIdx((i) => Math.max(0, i - 1))}
                    >
                      Câu trước
                    </Button>
                    <div className="flex items-center gap-1.5">
                      {quizQuestions.map((q, idx) => {
                        const answered = Boolean(quizAnswers[q.questionId])
                        return (
                          <button
                            key={q.questionId}
                            type="button"
                            onClick={() => setActiveQuestionIdx(idx)}
                            aria-label={`Chuyển đến câu ${idx + 1}`}
                            className={cn(
                              "size-2.5 rounded-full transition-colors",
                              idx === activeQuestionIdx
                                ? "bg-foreground"
                                : answered
                                  ? "bg-domain-bio"
                                  : "bg-border",
                            )}
                          />
                        )
                      })}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={activeQuestionIdx >= quizQuestions.length - 1}
                      onClick={() =>
                        setActiveQuestionIdx((i) => Math.min(quizQuestions.length - 1, i + 1))
                      }
                    >
                      Câu tiếp
                    </Button>
                  </div>

                  <PIdempotentSubmitBtn
                    label="Nộp bài nhận diện 3D"
                    submittingLabel="Đang chấm trên máy chủ..."
                    confirmedLabel="Đã chấm bài"
                    disabled={!allQuizAnswered}
                    intentSignature={quizIntentSignature}
                    onSubmit={async (idempotencyKey) => {
                      const answers = quizQuestions.map((q) => ({
                        questionId: q.questionId,
                        selectedStructureId: quizAnswers[q.questionId] ?? "",
                      }))
                      const res = await getApiClient().simulationRecords.submitBioQuiz({
                        labCode,
                        idempotencyKey,
                        answers,
                      })
                      setQuizResult(res)
                      toast.success("Đã chấm bài nhận diện 3D", {
                        description: `Đạt ${res.correctCount}/${res.totalQuestions} (${res.scorePercent}%) · Biên nhận ${res.receiptId}`,
                      })
                      return { receiptId: res.receiptId, confirmed: true }
                    }}
                    className="w-full"
                    buttonClassName="w-full"
                  />

                  {activeQuizQuestion.requiresExplanation ? (
                    <>
                      <div className="h-px w-full bg-border" />
                      <AiCoachPanel
                        labCode={labCode}
                        lessonVersion={lessonQuery.data?.version ?? "v1.0"}
                        questionId={activeQuizQuestion.questionId}
                        assignmentAiPolicy={
                          isBlindMode ? "DISABLED_FOR_ASSESSMENT" : matchedAssignment?.aiPolicy
                        }
                        promptTitleVi="Giải thích tự học kèm câu hỏi (Không chấm điểm)"
                        showRagTab={false}
                        compact
                      />
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
          </div>
        </aside>
      </div>
    </div>
  )
}
