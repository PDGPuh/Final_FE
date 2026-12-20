"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowLeft,
  Atom,
  BarChart3,
  CheckCircle2,
  Lock,
  PlusCircle,
  RotateCcw,
  Table as TableIcon,
} from "lucide-react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  PModelAssumptionsPill,
  PScientificSlider,
  PSegmentedPillTabs,
  PUnitNumberInput,
  type ModelAssumptionBound,
  type SegmentedPillTabOption,
} from "@/components/ui/particles"
import {
  PHY01_ASSUMPTIONS_VI,
  PHY01_BOUNDS,
  PHY01_ENGINE_VERSION,
  computePhy01Ohm,
} from "@/engines/sim/phy01-ohm"
import {
  PHY02_ASSUMPTIONS_VI,
  PHY02_BOUNDS,
  PHY02_ENGINE_VERSION,
  computePhy02Pendulum,
  evaluatePendulumAngleDeg,
} from "@/engines/sim/phy02-pendulum"
import { AiCoachPanel } from "@/features/m07-ai-coach-ops/components/ai-coach-panel"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { useLabWorkbenchStore } from "@/stores/use-lab-workbench-store"
import { usePreferencesStore } from "@/stores/use-preferences-store"
import { cn, formatSI, formatVNDate } from "@/lib/utils"
import { LabProcedureChecklist } from "../shared/lab-procedure-checklist"
import { SessionDrawer } from "../shared/session-drawer"
import { TrialLedgerTable } from "../shared/trial-ledger-table"
import { OhmCircuitCanvas } from "./ohm-circuit-canvas"
import { PendulumCanvas } from "./pendulum-canvas"

export type PhysicsLabCode = "PHY01" | "PHY02"

const PHYSICS_TABS: readonly SegmentedPillTabOption<PhysicsLabCode>[] = [
  { value: "PHY01", label: "PHY01 · Định luật Ohm" },
  { value: "PHY02", label: "PHY02 · Con lắc đơn" },
]

const PHY01_MODEL_BOUNDS: readonly ModelAssumptionBound[] = [
  { parameter: "Hiệu điện thế U", range: "0 – 24", unit: "V" },
  { parameter: "Điện trở R", range: "1 – 1.000 (R > 0)", unit: "Ω" },
]

const PHY02_MODEL_BOUNDS: readonly ModelAssumptionBound[] = [
  { parameter: "Chiều dài dây L", range: "0,1 – 3,0", unit: "m" },
  { parameter: "Gia tốc trọng trường g", range: "1,0 – 20,0", unit: "m/s²" },
  { parameter: "Biên độ góc nhỏ θ₀", range: "1 – 10", unit: "°" },
]

const GRAVITY_PRESETS = [
  { label: "Trái Đất", value: 9.81 },
  { label: "Mặt Trăng", value: 1.62 },
  { label: "Sao Hỏa", value: 3.72 },
] as const

export interface PhysicsWorkbenchViewProps {
  labCode: PhysicsLabCode
}

export function PhysicsWorkbenchView({ labCode }: PhysicsWorkbenchViewProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const reducedMotion = usePreferencesStore((s) => s.reducedMotion)

  const phy01 = useLabWorkbenchStore((s) => s.activeLabParams.PHY01)
  const phy02 = useLabWorkbenchStore((s) => s.activeLabParams.PHY02)
  const setLabParam = useLabWorkbenchStore((s) => s.setLabParam)
  const resetLabParams = useLabWorkbenchStore((s) => s.resetLabParams)

  const [showDataTable, setShowDataTable] = React.useState(false)
  const [pendulumRunning, setPendulumRunning] = React.useState(true)
  const [pendulumCursorT, setPendulumCursorT] = React.useState(0)
  const [lastSavedIso, setLastSavedIso] = React.useState<string | null>(null)

  // Compute deterministic outputs directly from Wave 1 pure engines
  const ohmResult = React.useMemo(
    () => computePhy01Ohm({ voltageV: phy01.voltageV, resistanceOhm: phy01.resistanceOhm }),
    [phy01.resistanceOhm, phy01.voltageV],
  )

  const pendulumResult = React.useMemo(
    () =>
      computePhy02Pendulum({
        lengthM: phy02.lengthM,
        gravityMs2: phy02.gravityMs2,
        initialAngleDeg: phy02.initialAngleDeg,
      }),
    [phy02.gravityMs2, phy02.initialAngleDeg, phy02.lengthM],
  )

  const isPhy01 = labCode === "PHY01"
  const activeValid = isPhy01 ? ohmResult.ok : pendulumResult.ok

  // Fetch lesson metadata, trials, and assignments
  const lessonQuery = useQuery({
    queryKey: ["lesson", labCode],
    queryFn: () => getApiClient().learningContent.getLessonDetail(labCode),
  })

  const trialsQuery = useQuery({
    queryKey: ["simulation", "trials", labCode],
    queryFn: () => getApiClient().simulationRecords.listTrials(labCode),
    enabled: !isGuest,
  })

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all"],
    queryFn: () => getApiClient().classesAssessment.listAssignments(),
    enabled: !isGuest,
  })

  // Restore session from ?session=SES-xxx if provided
  const sessionParam = searchParams.get("session")
  const sessionsQuery = useQuery({
    queryKey: ["simulation", "sessions"],
    queryFn: () => getApiClient().simulationRecords.listSessions(),
    enabled: Boolean(sessionParam) && !isGuest,
  })

  const restoredSession = React.useMemo(
    () =>
      sessionParam
        ? sessionsQuery.data?.find((s) => s.sessionId === sessionParam && s.labCode === labCode)
        : undefined,
    [labCode, sessionParam, sessionsQuery.data],
  )
  const displayedSavedIso = lastSavedIso ?? restoredSession?.savedAt ?? null

  const restoredRef = React.useRef<string | null>(null)
  React.useEffect(() => {
    if (!sessionParam || !restoredSession || restoredRef.current === sessionParam) return
    restoredRef.current = sessionParam
    if (labCode === "PHY01") {
      setLabParam("PHY01", {
        voltageV: Number(restoredSession.params.voltageV ?? 12),
        resistanceOhm: Number(restoredSession.params.resistanceOhm ?? 100),
      })
    } else {
      setLabParam("PHY02", {
        lengthM: Number(restoredSession.params.lengthM ?? 1.0),
        gravityMs2: Number(restoredSession.params.gravityMs2 ?? 9.81),
        initialAngleDeg: Number(restoredSession.params.initialAngleDeg ?? 5),
      })
    }
    toast.success("Đã khôi phục phiên thí nghiệm", { description: restoredSession.titleVi })
  }, [labCode, restoredSession, sessionParam, setLabParam])

  const recordTrialMutation = useMutation({
    mutationFn: () => {
      const inputs: Record<string, number | string> = isPhy01
        ? { voltageV: phy01.voltageV, resistanceOhm: phy01.resistanceOhm }
        : {
            lengthM: phy02.lengthM,
            gravityMs2: phy02.gravityMs2,
            initialAngleDeg: phy02.initialAngleDeg,
          }
      return getApiClient().simulationRecords.recordTrial({
        labCode,
        lessonVersion: lessonQuery.data?.version ?? "v1.0",
        inputs,
      })
    },
    onSuccess: (run) => {
      queryClient.invalidateQueries({ queryKey: ["simulation", "trials", labCode] })
      toast.success("Đã ghi mốc đo xác thực", {
        description: `${run.runId} · Phiên bản ${run.engineVersion}`,
      })
    },
    onError: (err) => {
      toast.error("Không thể ghi mốc đo", {
        description: err instanceof Error ? err.message : "Vui lòng kiểm tra thông số đầu vào.",
      })
    },
  })

  // Field-specific engine errors (BR06)
  const ohmErrors = React.useMemo(() => {
    const map: Record<string, string> = {}
    if (!ohmResult.ok) {
      for (const e of ohmResult.errors) map[e.field] = e.messageVi
    }
    return map
  }, [ohmResult])

  const pendulumErrors = React.useMemo(() => {
    const map: Record<string, string> = {}
    if (!pendulumResult.ok) {
      for (const e of pendulumResult.errors) map[e.field] = e.messageVi
    }
    return map
  }, [pendulumResult])

  // Recharts I-U Plot data (dual-encoded current R vs reference R)
  const refResistanceOhm = phy01.resistanceOhm === 200 ? 100 : 200
  const ohmPlotData = React.useMemo(() => {
    const validR = ohmResult.ok ? phy01.resistanceOhm : 100
    const voltages = [0, 4, 8, 12, 16, 20, 24]
    return voltages.map((u) => ({
      u,
      iPrimary: Number((u / validR).toFixed(4)),
      iRef: Number((u / refResistanceOhm).toFixed(4)),
    }))
  }, [ohmResult.ok, phy01.resistanceOhm, refResistanceOhm])

  // Recharts θ(t) harmonic plot data (0 -> 6s)
  const pendulumPlotData = React.useMemo(() => {
    if (!pendulumResult.ok) return []
    const points: { t: number; theta: number }[] = []
    for (let i = 0; i <= 60; i += 1) {
      const t = Number((i * 0.1).toFixed(2))
      points.push({
        t,
        theta: Number(evaluatePendulumAngleDeg(phy02, t).toFixed(3)),
      })
    }
    return points
  }, [pendulumResult.ok, phy02])

  const matchedAssignment = assignmentsQuery.data?.find((a) => a.labCode === labCode)
  const submitReportHref = matchedAssignment
    ? `/assignments/${matchedAssignment.assignmentId}/submit`
    : null

  const handlePendulumTimeUpdate = React.useCallback((t: number) => {
    setPendulumCursorT(t % 6)
  }, [])

  const currentParamsRecord: Record<string, number | string> = isPhy01
    ? { voltageV: phy01.voltageV, resistanceOhm: phy01.resistanceOhm }
    : {
        lengthM: phy02.lengthM,
        gravityMs2: phy02.gravityMs2,
        initialAngleDeg: phy02.initialAngleDeg,
      }

  // Guest sandbox restriction (BR01 / UC03): Guests may only explore BIO01 & PHY01 freely; PHY02 requires login
  if (isGuest && labCode !== "PHY01") {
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
            <Lock className="mt-1 size-5 shrink-0 text-domain-phy" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-domain-phy-text">
                Phạm vi dùng thử khách · Chỉ mở BIO01 &amp; PHY01
              </span>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Đăng nhập để mở phòng thí nghiệm {labCode}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Chế độ Khách (R01) chỉ hỗ trợ khám phá trực tiếp Tế bào động vật 3D (BIO01) và
                Định luật Ohm (PHY01). Đăng nhập tài khoản học viên để đo chu kỳ Con lắc đơn (PHY02),
                lưu mốc đo và nộp báo cáo thực hành.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button asChild variant="tactile" size="sm">
              <Link href="/auth/login">Đăng nhập ngay</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/labs/PHY01/physics">Dùng thử PHY01 (Khách)</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-background text-foreground">
      {/* Top Workbench Action Bar */}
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
            <Atom className="size-4.5 shrink-0 text-domain-phy sm:size-5" strokeWidth={1.75} aria-hidden="true" />
            <span className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
              Mô phỏng <span className="text-primary-text">Vật lý</span>
            </span>
          </div>

          <div className="max-w-full overflow-x-auto">
            <PSegmentedPillTabs
              options={PHYSICS_TABS}
              value={labCode}
              onValueChange={(next) => {
                if (next !== labCode) router.push(`/labs/${next}/physics`)
              }}
              size="sm"
              ariaLabel="Chọn thí nghiệm Vật lý"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className={cn(
              "hidden items-center gap-1.5 text-xs xl:inline-flex",
              activeValid ? "text-muted-foreground" : "font-medium text-destructive",
            )}
          >
            {activeValid ? (
              <CheckCircle2 className="size-3.5 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <AlertCircle className="size-3.5 text-destructive" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>
              {activeValid
                ? `Miền mô hình xác thực${displayedSavedIso ? ` · Đã lưu ${formatVNDate(displayedSavedIso, { withTime: true })}` : ""}`
                : "Tham số ngoài miền hợp lệ"}
            </span>
          </span>

          <div className="hidden md:block">
            <PModelAssumptionsPill
              modelCode={isPhy01 ? PHY01_ENGINE_VERSION : PHY02_ENGINE_VERSION}
              formula={isPhy01 ? "I = U / R" : "T = 2π√(L / g)"}
              bounds={isPhy01 ? PHY01_MODEL_BOUNDS : PHY02_MODEL_BOUNDS}
              limitations={isPhy01 ? PHY01_ASSUMPTIONS_VI : PHY02_ASSUMPTIONS_VI}
            />
          </div>

          <div data-tour="lab-session-btn">
            <SessionDrawer
              labCode={labCode}
              lessonVersion={lessonQuery.data?.version ?? "v1.0"}
              engineVersion={isPhy01 ? PHY01_ENGINE_VERSION : PHY02_ENGINE_VERSION}
              currentParams={currentParamsRecord}
              onRestoreParams={(params) => {
                if (isPhy01) {
                  setLabParam("PHY01", {
                    voltageV: Number(params.voltageV ?? 12),
                    resistanceOhm: Number(params.resistanceOhm ?? 100),
                  })
                } else {
                  setLabParam("PHY02", {
                    lengthM: Number(params.lengthM ?? 1.0),
                    gravityMs2: Number(params.gravityMs2 ?? 9.81),
                    initialAngleDeg: Number(params.initialAngleDeg ?? 5),
                  })
                }
              }}
              onSaved={(s) => setLastSavedIso(s.savedAt)}
            />
          </div>

          <div className="hidden sm:block">
            <IssueReportTrigger
              objectType="LESSON"
              objectId={labCode}
              objectLabel={isPhy01 ? "Định luật Ohm (PHY01)" : "Con lắc đơn lý tưởng (PHY02)"}
              version={lessonQuery.data?.version ?? "v1.0"}
              variant="ghost"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => resetLabParams(labCode)}
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">Đặt lại</span>
          </Button>

          {isGuest ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          ) : (
            <Button
              type="button"
              data-tour="lab-record-btn"
              variant="tactile"
              size="sm"
              disabled={!activeValid || recordTrialMutation.isPending}
              onClick={() => recordTrialMutation.mutate()}
            >
              <PlusCircle className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>{recordTrialMutation.isPending ? "Đang ghi..." : "Ghi mốc đo"}</span>
            </Button>
          )}
        </div>
      </div>

      {/* Guest Sandbox Inline Notice */}
      {isGuest ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 text-xs sm:px-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="size-1.5 shrink-0 rounded-full bg-domain-phy" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-foreground">Chế độ dùng thử (Khách)</strong> —
              Thử nghiệm kéo thanh trượt trực tiếp trên mô hình. Đăng nhập để lưu phiên, ghi mốc đo và nộp báo cáo.
            </span>
          </div>
          <Link href="/auth/login" className="font-semibold text-primary-text hover:underline">
            Đăng nhập ngay →
          </Link>
        </div>
      ) : null}

      {/* Main Content Workspace */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Left & Center 8 Columns: Apparatus + Controls + Plot + Immutable Trial Ledger */}
        <div className="flex flex-col gap-6 lg:col-span-8">
          {/* Heading Line */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                {isPhy01 ? "PHY01 · Định luật Ohm" : "PHY02 · Con lắc đơn lý tưởng"}
              </h1>
              <span className="metric-value rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
                {isPhy01 ? "I = U / R" : "T = 2π√(L / g)"}
              </span>
            </div>

            {!isGuest && submitReportHref ? (
              <Link
                href={submitReportHref}
                className="text-xs font-semibold text-primary-text hover:underline"
              >
                Nộp báo cáo thực hành →
              </Link>
            ) : null}
          </div>

          {/* ==============================================================
              PHY01 OHM'S LAW BENCH
             ============================================================== */}
          {isPhy01 ? (
            <>
              <div
                data-tour="lab-stage"
                className="grid grid-cols-1 items-center gap-6 rounded-xl border border-border bg-card p-5 sm:p-6 md:grid-cols-12"
              >
                {/* Tactile Copper Circuit Canvas */}
                <div className="md:col-span-6">
                  <OhmCircuitCanvas
                    voltageV={phy01.voltageV}
                    resistanceOhm={phy01.resistanceOhm}
                    currentA={ohmResult.ok ? ohmResult.outputs.currentA : null}
                    isInvalid={!ohmResult.ok}
                    reducedMotion={reducedMotion}
                  />
                </div>

                {/* Live Readout + Calibrated Sliders & Unit Inputs */}
                <div className="flex flex-col gap-5 md:col-span-6">
                  <div className="flex flex-col gap-1 border-b border-border pb-4">
                    <span className="text-xs font-medium text-muted-foreground">
                      Cường độ dòng điện đo được
                    </span>
                    <div className="flex flex-wrap items-baseline gap-3">
                      <span
                        className={cn(
                          "metric-value text-3xl font-bold tracking-tight sm:text-4xl",
                          ohmResult.ok ? "text-foreground" : "text-destructive",
                        )}
                      >
                        {ohmResult.ok
                          ? `I = ${formatSI(ohmResult.outputs.currentA, "A", { decimals: 3 })}`
                          : "I = — A"}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="metric-value">
                        {ohmResult.ok
                          ? formatSI(ohmResult.outputs.currentMa, "mA", { decimals: 1 })
                          : "— mA"}
                      </span>
                      <span className="metric-value">
                        Công suất P ={" "}
                        {ohmResult.ok
                          ? formatSI(ohmResult.outputs.powerW, "W", { decimals: 2 })
                          : "— W"}
                      </span>
                    </div>
                  </div>

                  {/* Voltage U Controls */}
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_126px]">
                      <PScientificSlider
                        id="phy01-u-slider"
                        label="Hiệu điện thế (U)"
                        value={
                          Number.isFinite(phy01.voltageV)
                            ? Math.min(
                                PHY01_BOUNDS.voltageV.max,
                                Math.max(PHY01_BOUNDS.voltageV.min, phy01.voltageV),
                              )
                            : PHY01_BOUNDS.voltageV.min
                        }
                        onValueChange={(v) => setLabParam("PHY01", { voltageV: Number(v.toFixed(1)) })}
                        min={PHY01_BOUNDS.voltageV.min}
                        max={PHY01_BOUNDS.voltageV.max}
                        step={0.5}
                        unit="V"
                        decimals={1}
                        ticks={[0, 6, 12, 18, 24]}
                        accent="phy"
                      />
                      <PUnitNumberInput
                        id="phy01-u-input"
                        value={phy01.voltageV}
                        onValueChange={(v) => setLabParam("PHY01", { voltageV: v })}
                        unit="V"
                        decimals={1}
                        error={ohmErrors.voltageV}
                      />
                    </div>
                  </div>

                  {/* Resistance R Controls (allows typing R = 0 to trigger explicit BR06 division-by-zero block) */}
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_126px]">
                      <PScientificSlider
                        id="phy01-r-slider"
                        label="Điện trở thuần (R)"
                        value={
                          Number.isFinite(phy01.resistanceOhm)
                            ? Math.min(
                                PHY01_BOUNDS.resistanceOhm.max,
                                Math.max(PHY01_BOUNDS.resistanceOhm.min, phy01.resistanceOhm),
                              )
                            : PHY01_BOUNDS.resistanceOhm.min
                        }
                        onValueChange={(r) =>
                          setLabParam("PHY01", { resistanceOhm: Math.round(r) })
                        }
                        min={PHY01_BOUNDS.resistanceOhm.min}
                        max={PHY01_BOUNDS.resistanceOhm.max}
                        step={1}
                        unit="Ω"
                        decimals={0}
                        ticks={[1, 250, 500, 750, 1000]}
                        accent="phy"
                      />
                      <PUnitNumberInput
                        id="phy01-r-input"
                        value={phy01.resistanceOhm}
                        onValueChange={(r) => setLabParam("PHY01", { resistanceOhm: r })}
                        unit="Ω"
                        decimals={0}
                        error={ohmErrors.resistanceOhm}
                      />
                    </div>
                  </div>

                  {!ohmResult.ok ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-background p-3 text-xs font-medium text-destructive"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Đã khóa nút Ghi mốc đo — hãy điều chỉnh tham số bị báo lỗi về đúng miền mô hình xác thực.
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Bottom 2-Column Row: Dual-Encoded I-U Plot + Recorded Trials Table (matching final_03) */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 md:col-span-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="text-sm font-semibold text-foreground">
                        Đồ thị trực tuyến I – U
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        Mã hóa kép: nét liền (tròn) và nét đứt (vuông)
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowDataTable((v) => !v)}
                    >
                      {showDataTable ? (
                        <BarChart3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <TableIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span>{showDataTable ? "Xem đồ thị" : "Xem bảng"}</span>
                    </Button>
                  </div>

                  {showDataTable ? (
                    <div className="overflow-x-auto border-t border-border pt-2">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="px-3 py-2 font-medium">U (V)</th>
                            <th className="px-3 py-2 text-right font-medium">
                              I khi R={ohmResult.ok ? phy01.resistanceOhm : 100} Ω (A)
                            </th>
                            <th className="px-3 py-2 text-right font-medium">
                              I khi R={refResistanceOhm} Ω (A)
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {ohmPlotData.map((pt) => (
                            <tr key={pt.u}>
                              <td className="metric-value whitespace-nowrap px-3 py-1.5">
                                {pt.u}{"\u00A0"}V
                              </td>
                              <td className="metric-value whitespace-nowrap px-3 py-1.5 text-right font-medium text-domain-phy-text">
                                {pt.iPrimary.toFixed(3).replace(".", ",")}
                              </td>
                              <td className="metric-value whitespace-nowrap px-3 py-1.5 text-right text-domain-che-text">
                                {pt.iRef.toFixed(3).replace(".", ",")}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={ohmPlotData}
                          margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D8" />
                          <XAxis
                            dataKey="u"
                            type="number"
                            domain={[0, 24]}
                            tick={{ fontSize: 11, fill: "#4B5563" }}
                            unit="V"
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: "#4B5563" }}
                            tickFormatter={(v: number) => v.toFixed(2).replace(".", ",")}
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              borderColor: "#E6E2D8",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: "11px" }} />
                          <Line
                            type="linear"
                            dataKey="iPrimary"
                            name={`R = ${ohmResult.ok ? phy01.resistanceOhm : 100} Ω`}
                            stroke="#D97706"
                            strokeWidth={2.4}
                            dot={{ r: 3.5, fill: "#D97706", strokeWidth: 1, stroke: "#FFFFFF" }}
                            isAnimationActive={false}
                          />
                          <Line
                            type="linear"
                            dataKey="iRef"
                            name={`So sánh R = ${refResistanceOhm} Ω`}
                            stroke="#0284C7"
                            strokeWidth={2}
                            strokeDasharray="6 4"
                            dot={{ r: 3, fill: "#0284C7" }}
                            isAnimationActive={false}
                          />
                          {ohmResult.ok ? (
                            <ReferenceDot
                              x={phy01.voltageV}
                              y={Number(ohmResult.outputs.currentA.toFixed(4))}
                              r={5.5}
                              fill="#146C43"
                              stroke="#FFFFFF"
                              strokeWidth={2}
                            />
                          ) : null}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="md:col-span-6">
                  <TrialLedgerTable
                    labCode="PHY01"
                    trials={trialsQuery.data ?? []}
                    isGuest={isGuest}
                    isLoading={trialsQuery.isLoading}
                  />
                </div>
              </div>
            </>
          ) : (
            /* ==============================================================
               PHY02 IDEAL PENDULUM BENCH
               ============================================================== */
            <>
              <div
                data-tour="lab-stage"
                className="grid grid-cols-1 items-start gap-6 rounded-xl border border-border bg-card p-5 sm:p-6 md:grid-cols-12"
              >
                <div className="md:col-span-6">
                  <PendulumCanvas
                    lengthM={phy02.lengthM}
                    gravityMs2={phy02.gravityMs2}
                    initialAngleDeg={phy02.initialAngleDeg}
                    theoreticalPeriodS={pendulumResult.ok ? pendulumResult.outputs.periodS : null}
                    isInvalid={!pendulumResult.ok}
                    reducedMotion={reducedMotion}
                    isRunning={pendulumRunning}
                    onToggleRunning={() => setPendulumRunning((r) => !r)}
                    onTimeUpdate={handlePendulumTimeUpdate}
                    onInitialAngleChange={(angle) =>
                      setLabParam("PHY02", { initialAngleDeg: angle })
                    }
                  />
                </div>

                <div className="flex flex-col gap-4 md:col-span-6">
                  <div className="flex flex-col gap-1 border-b border-border pb-4">
                    <span className="text-xs font-medium text-muted-foreground">
                      Chu kỳ dao động giải tích
                    </span>
                    <span
                      className={cn(
                        "metric-value text-3xl font-bold tracking-tight sm:text-4xl",
                        pendulumResult.ok ? "text-foreground" : "text-destructive",
                      )}
                    >
                      {pendulumResult.ok
                        ? `T = ${formatSI(pendulumResult.outputs.periodS, "s", { decimals: 3 })}`
                        : "T = — s"}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="metric-value">
                        f ={" "}
                        {pendulumResult.ok
                          ? formatSI(pendulumResult.outputs.frequencyHz, "Hz", { decimals: 3 })
                          : "— Hz"}
                      </span>
                      <span className="metric-value">
                        ω ={" "}
                        {pendulumResult.ok
                          ? formatSI(pendulumResult.outputs.omegaRadS, "rad/s", { decimals: 2 })
                          : "—"}
                      </span>
                    </div>
                  </div>

                  {/* Length L */}
                  <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_120px]">
                    <PScientificSlider
                      id="phy02-l-slider"
                      label="Chiều dài dây (L)"
                      value={
                        Number.isFinite(phy02.lengthM)
                          ? Math.min(
                              PHY02_BOUNDS.lengthM.max,
                              Math.max(PHY02_BOUNDS.lengthM.min, phy02.lengthM),
                            )
                          : PHY02_BOUNDS.lengthM.min
                      }
                      onValueChange={(l) => setLabParam("PHY02", { lengthM: Number(l.toFixed(2)) })}
                      min={PHY02_BOUNDS.lengthM.min}
                      max={PHY02_BOUNDS.lengthM.max}
                      step={0.05}
                      unit="m"
                      decimals={2}
                      ticks={[0.1, 1.0, 2.0, 3.0]}
                      accent="phy"
                    />
                    <PUnitNumberInput
                      id="phy02-l-input"
                      value={phy02.lengthM}
                      onValueChange={(l) => setLabParam("PHY02", { lengthM: l })}
                      unit="m"
                      decimals={2}
                      error={pendulumErrors.lengthM}
                    />
                  </div>

                  {/* Gravity g + presets */}
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_120px]">
                      <PScientificSlider
                        id="phy02-g-slider"
                        label="Gia tốc trọng trường (g)"
                        value={
                          Number.isFinite(phy02.gravityMs2)
                            ? Math.min(
                                PHY02_BOUNDS.gravityMs2.max,
                                Math.max(PHY02_BOUNDS.gravityMs2.min, phy02.gravityMs2),
                              )
                            : PHY02_BOUNDS.gravityMs2.min
                        }
                        onValueChange={(g) =>
                          setLabParam("PHY02", { gravityMs2: Number(g.toFixed(2)) })
                        }
                        min={PHY02_BOUNDS.gravityMs2.min}
                        max={PHY02_BOUNDS.gravityMs2.max}
                        step={0.05}
                        unit="m/s²"
                        decimals={2}
                        ticks={[1, 5, 9.81, 15, 20]}
                        accent="phy"
                      />
                      <PUnitNumberInput
                        id="phy02-g-input"
                        value={phy02.gravityMs2}
                        onValueChange={(g) => setLabParam("PHY02", { gravityMs2: g })}
                        unit="m/s²"
                        decimals={2}
                        error={pendulumErrors.gravityMs2}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-muted-foreground">Mức mẫu:</span>
                      {GRAVITY_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setLabParam("PHY02", { gravityMs2: preset.value })}
                          className="metric-value rounded-lg border border-border bg-background px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
                        >
                          {preset.label} ({preset.value.toFixed(2).replace(".", ",")})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Initial angle θ₀ */}
                  <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_120px]">
                    <PScientificSlider
                      id="phy02-theta-slider"
                      label="Biên độ góc nhỏ (θ₀)"
                      value={
                        Number.isFinite(phy02.initialAngleDeg)
                          ? Math.min(
                              PHY02_BOUNDS.initialAngleDeg.max,
                              Math.max(PHY02_BOUNDS.initialAngleDeg.min, phy02.initialAngleDeg),
                            )
                          : PHY02_BOUNDS.initialAngleDeg.min
                      }
                      onValueChange={(angle) =>
                        setLabParam("PHY02", { initialAngleDeg: Number(angle.toFixed(1)) })
                      }
                      min={PHY02_BOUNDS.initialAngleDeg.min}
                      max={PHY02_BOUNDS.initialAngleDeg.max}
                      step={0.5}
                      unit="°"
                      decimals={1}
                      ticks={[1, 3, 5, 8, 10]}
                      accent="phy"
                    />
                    <PUnitNumberInput
                      id="phy02-theta-input"
                      value={phy02.initialAngleDeg}
                      onValueChange={(angle) => setLabParam("PHY02", { initialAngleDeg: angle })}
                      unit="°"
                      decimals={1}
                      error={pendulumErrors.initialAngleDeg}
                    />
                  </div>

                  {!pendulumResult.ok ? (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-background p-3 text-xs font-medium text-destructive"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>
                        Đã khóa nút Ghi mốc đo — hãy điều chỉnh tham số bị báo lỗi về đúng miền góc nhỏ hợp lệ.
                      </span>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Bottom Row: θ(t) Sine Plot + Immutable Trial Ledger */}
              <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 md:col-span-6">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <h2 className="text-sm font-semibold text-foreground">
                        Đồ thị dao động θ(t)
                      </h2>
                      <p className="text-[11px] text-muted-foreground">
                        θ(t) = θ₀·cos(√(g/L)·t) · Khung 0 – 6 giây
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowDataTable((v) => !v)}
                    >
                      {showDataTable ? (
                        <BarChart3 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      ) : (
                        <TableIcon className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      )}
                      <span>{showDataTable ? "Xem đồ thị" : "Xem bảng"}</span>
                    </Button>
                  </div>

                  {showDataTable ? (
                    <div className="max-h-56 overflow-y-auto border-t border-border pt-2">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            <th className="px-3 py-2 font-medium">Thời gian t (s)</th>
                            <th className="px-3 py-2 text-right font-medium">Góc lệch θ (°)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {pendulumPlotData
                            .filter((_, idx) => idx % 5 === 0)
                            .map((pt) => (
                              <tr key={pt.t}>
                                <td className="metric-value whitespace-nowrap px-3 py-1.5">
                                  {pt.t.toFixed(1).replace(".", ",")}{"\u00A0"}s
                                </td>
                                <td className="metric-value whitespace-nowrap px-3 py-1.5 text-right font-medium">
                                  {pt.theta.toFixed(2).replace(".", ",")}°
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart
                          data={pendulumPlotData}
                          margin={{ top: 10, right: 14, left: -14, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D8" />
                          <XAxis
                            dataKey="t"
                            type="number"
                            domain={[0, 6]}
                            tick={{ fontSize: 11, fill: "#4B5563" }}
                            unit="s"
                          />
                          <YAxis
                            domain={[-11, 11]}
                            ticks={[-10, -5, 0, 5, 10]}
                            tick={{ fontSize: 11, fill: "#4B5563" }}
                            unit="°"
                          />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#FFFFFF",
                              borderColor: "#E6E2D8",
                              borderRadius: "10px",
                              fontSize: "12px",
                            }}
                          />
                          <ReferenceLine y={0} stroke="#CBD5E1" />
                          <Line
                            type="monotone"
                            dataKey="theta"
                            name="Góc lệch θ (°)"
                            stroke="#D97706"
                            strokeWidth={2.2}
                            dot={false}
                            isAnimationActive={false}
                          />
                          {!reducedMotion && pendulumResult.ok ? (
                            <ReferenceLine x={Number(pendulumCursorT.toFixed(1))} stroke="#146C43" strokeDasharray="3 3" />
                          ) : null}
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                <div className="md:col-span-6">
                  <TrialLedgerTable
                    labCode="PHY02"
                    trials={trialsQuery.data ?? []}
                    isGuest={isGuest}
                    isLoading={trialsQuery.isLoading}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Right 4 Columns: Sticky AI Misconception Coach & RAG Tutor */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            <div data-tour="lab-ai-coach" className="p-5">
              <AiCoachPanel
                labCode={labCode}
                lessonVersion={lessonQuery.data?.version ?? "v1.0"}
                questionId={isPhy01 ? "Q-PHY01-OHM" : "Q-PHY02-PENDULUM"}
                conceptId={isPhy01 ? "PHY_OHM_LAW_RELATION" : undefined}
                promptTitleVi={
                  isPhy01
                    ? "Kiểm tra lập luận Định luật Ohm"
                    : "Trợ lý học tập AI (PHY02)"
                }
                promptHintVi={
                  isPhy01
                    ? "Giải thích mối quan hệ giữa U, R và I dựa trên các mốc đo bạn vừa thu được."
                    : "Đặt câu hỏi về chu kỳ, biên độ góc nhỏ và giả định con lắc đơn kèm trích dẫn học liệu."
                }
                verifiedFacts={
                  isPhy01 && ohmResult.ok
                    ? {
                        voltageV: phy01.voltageV,
                        resistanceOhm: phy01.resistanceOhm,
                        currentA: Number(ohmResult.outputs.currentA.toFixed(4)),
                      }
                    : !isPhy01 && pendulumResult.ok
                      ? {
                          lengthM: phy02.lengthM,
                          gravityMs2: phy02.gravityMs2,
                          periodS: Number(pendulumResult.outputs.periodS.toFixed(3)),
                        }
                      : undefined
                }
                embedded
              />
            </div>

            <div data-tour="lab-checklist">
              <LabProcedureChecklist
                labCode={labCode}
                steps={lessonQuery.data?.procedureStepsVi ?? []}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
