"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FlaskConical,
  Lock,
  PlusCircle,
  RotateCcw,
  Thermometer,
} from "lucide-react"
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
  CHE01_ASSUMPTIONS_VI,
  CHE01_BOUNDS,
  CHE01_ENGINE_VERSION,
  computeChe01Ph,
  type Che01Substance,
} from "@/engines/sim/che01-ph"
import {
  CHE02_ASSUMPTIONS_VI,
  CHE02_BOUNDS,
  CHE02_ENGINE_VERSION,
  computeChe02Dilution,
} from "@/engines/sim/che02-dilution"
import { AiCoachPanel } from "@/features/m07-ai-coach-ops/components/ai-coach-panel"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { useLabWorkbenchStore } from "@/stores/use-lab-workbench-store"
import { usePreferencesStore } from "@/stores/use-preferences-store"
import { cn, formatVNDate } from "@/lib/utils"
import { LabProcedureChecklist } from "../shared/lab-procedure-checklist"
import { SessionDrawer } from "../shared/session-drawer"
import { TrialLedgerTable } from "../shared/trial-ledger-table"
import { DilutionCanvas } from "./dilution-canvas"
import { PhBeakerCanvas } from "./ph-beaker-canvas"

export type ChemistryLabCode = "CHE01" | "CHE02"

const CHEMISTRY_TABS: readonly SegmentedPillTabOption<ChemistryLabCode>[] = [
  { value: "CHE01", label: "CHE01 · pH dung dịch" },
  { value: "CHE02", label: "CHE02 · Pha loãng" },
]

const SUBSTANCE_TABS: readonly SegmentedPillTabOption<Che01Substance>[] = [
  { value: "HCl", label: "HCl · Axit mạnh" },
  { value: "NaOH", label: "NaOH · Bazơ mạnh" },
]

const CHE01_MODEL_BOUNDS: readonly ModelAssumptionBound[] = [
  { parameter: "Danh mục chất đơn chức", range: "HCl / NaOH", unit: "" },
  { parameter: "Nồng độ mol C", range: "10⁻⁵ – 10⁻²", unit: "mol/L" },
  { parameter: "Nhiệt độ chuẩn", range: "25 (cố định)", unit: "°C" },
]

const CHE02_MODEL_BOUNDS: readonly ModelAssumptionBound[] = [
  { parameter: "Nồng độ đầu C₁", range: "(0; 5,0]", unit: "mol/L" },
  { parameter: "Thể tích đầu V₁", range: "(0; 2,0]", unit: "L" },
  { parameter: "Tổng thể tích cuối V₂", range: "V₁ ≤ V₂ ≤ 5,0", unit: "L" },
]

export interface ChemistryWorkbenchViewProps {
  labCode: ChemistryLabCode
}

export function ChemistryWorkbenchView({ labCode }: ChemistryWorkbenchViewProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const reducedMotion = usePreferencesStore((s) => s.reducedMotion)

  const che01 = useLabWorkbenchStore((s) => s.activeLabParams.CHE01)
  const che02 = useLabWorkbenchStore((s) => s.activeLabParams.CHE02)
  const setLabParam = useLabWorkbenchStore((s) => s.setLabParam)
  const resetLabParams = useLabWorkbenchStore((s) => s.resetLabParams)

  const [lastSavedIso, setLastSavedIso] = React.useState<string | null>(null)
  const isChe01 = labCode === "CHE01"

  const phResult = React.useMemo(
    () =>
      computeChe01Ph({
        substance: che01.substance,
        concentrationM: che01.concentrationM,
        temperatureC: 25,
      }),
    [che01.concentrationM, che01.substance],
  )

  const dilutionResult = React.useMemo(
    () =>
      computeChe02Dilution({
        initialConcentrationM: che02.initialConcentrationM,
        initialVolumeL: che02.initialVolumeL,
        finalVolumeL: che02.finalVolumeL,
      }),
    [che02.finalVolumeL, che02.initialConcentrationM, che02.initialVolumeL],
  )

  const activeValid = isChe01 ? phResult.ok : dilutionResult.ok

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

  // Restore session from ?session=SES-xxx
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
    if (isChe01) {
      const sub = restoredSession.params.substance === "NaOH" ? "NaOH" : "HCl"
      setLabParam("CHE01", {
        substance: sub,
        concentrationM: Number(restoredSession.params.concentrationM ?? 1e-3),
      })
    } else {
      setLabParam("CHE02", {
        initialConcentrationM: Number(restoredSession.params.initialConcentrationM ?? 0.1),
        initialVolumeL: Number(restoredSession.params.initialVolumeL ?? 0.1),
        finalVolumeL: Number(restoredSession.params.finalVolumeL ?? 0.5),
      })
    }
    toast.success("Đã khôi phục phiên thí nghiệm", { description: restoredSession.titleVi })
  }, [isChe01, restoredSession, sessionParam, setLabParam])

  const recordTrialMutation = useMutation({
    mutationFn: () => {
      const inputs: Record<string, number | string> = isChe01
        ? {
            substance: che01.substance,
            concentrationM: che01.concentrationM,
            temperatureC: 25,
          }
        : {
            initialConcentrationM: che02.initialConcentrationM,
            initialVolumeL: che02.initialVolumeL,
            finalVolumeL: che02.finalVolumeL,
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

  const phErrors = React.useMemo(() => {
    const map: Record<string, string> = {}
    if (!phResult.ok) {
      for (const e of phResult.errors) map[e.field] = e.messageVi
    }
    return map
  }, [phResult])

  const dilutionErrors = React.useMemo(() => {
    const map: Record<string, string> = {}
    if (!dilutionResult.ok) {
      for (const e of dilutionResult.errors) map[e.field] = e.messageVi
    }
    return map
  }, [dilutionResult])

  const phNeedlePct = React.useMemo(() => {
    if (!phResult.ok) return 50
    return Math.min(100, Math.max(0, ((phResult.outputs.pH - 1) / 13) * 100))
  }, [phResult])

  const matchedAssignment = assignmentsQuery.data?.find((a) => a.labCode === labCode)
  const submitReportHref = matchedAssignment
    ? `/assignments/${matchedAssignment.assignmentId}/submit`
    : null

  const currentParamsRecord: Record<string, number | string> = isChe01
    ? {
        substance: che01.substance,
        concentrationM: che01.concentrationM,
        temperatureC: 25,
      }
    : {
        initialConcentrationM: che02.initialConcentrationM,
        initialVolumeL: che02.initialVolumeL,
        finalVolumeL: che02.finalVolumeL,
      }

  // Guest sandbox restriction (BR01 / UC03): Guests may only explore BIO01 & PHY01 freely; CHE01/CHE02 require login
  if (isGuest) {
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
            <Lock className="mt-1 size-5 shrink-0 text-domain-che" strokeWidth={1.75} aria-hidden="true" />
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-domain-che-text">
                Phạm vi dùng thử khách · Chỉ mở BIO01 &amp; PHY01
              </span>
              <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Đăng nhập để mở phòng thí nghiệm {labCode}
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Chế độ Khách (R01) chỉ hỗ trợ dùng thử Tế bào động vật 3D (BIO01) và Định luật Ohm
                (PHY01). Đăng nhập bằng tài khoản học viên để thực hành đo pH dung dịch (CHE01),
                pha loãng dung dịch (CHE02), ghi mốc đo và nộp báo cáo.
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
            <Button asChild variant="ghost" size="sm">
              <Link href="/labs/BIO01/bio-3d">Dùng thử BIO01 (Khách)</Link>
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-background text-foreground">
      {/* Top Action Bar */}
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
            <FlaskConical
              className="size-4.5 shrink-0 text-domain-che sm:size-5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="font-display text-base font-semibold tracking-tight text-foreground sm:text-lg">
              Mô phỏng <span className="text-primary-text">Hóa học</span>
            </span>
          </div>

          <div className="max-w-full overflow-x-auto">
            <PSegmentedPillTabs
              options={CHEMISTRY_TABS}
              value={labCode}
              onValueChange={(next) => {
                if (next !== labCode) router.push(`/labs/${next}/chemistry`)
              }}
              size="sm"
              ariaLabel="Chọn thí nghiệm Hóa học"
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
              modelCode={isChe01 ? CHE01_ENGINE_VERSION : CHE02_ENGINE_VERSION}
              formula={isChe01 ? "pH = −log₁₀[H⁺] (25 °C)" : "C₁ · V₁ = C₂ · V₂"}
              bounds={isChe01 ? CHE01_MODEL_BOUNDS : CHE02_MODEL_BOUNDS}
              limitations={isChe01 ? CHE01_ASSUMPTIONS_VI : CHE02_ASSUMPTIONS_VI}
            />
          </div>

          <div data-tour="lab-session-btn">
            <SessionDrawer
              labCode={labCode}
              lessonVersion={lessonQuery.data?.version ?? "v1.0"}
              engineVersion={isChe01 ? CHE01_ENGINE_VERSION : CHE02_ENGINE_VERSION}
              currentParams={currentParamsRecord}
              onRestoreParams={(params) => {
                if (isChe01) {
                  setLabParam("CHE01", {
                    substance: params.substance === "NaOH" ? "NaOH" : "HCl",
                    concentrationM: Number(params.concentrationM ?? 1e-3),
                  })
                } else {
                  setLabParam("CHE02", {
                    initialConcentrationM: Number(params.initialConcentrationM ?? 0.1),
                    initialVolumeL: Number(params.initialVolumeL ?? 0.1),
                    finalVolumeL: Number(params.finalVolumeL ?? 0.5),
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
              objectLabel={
                isChe01 ? "pH dung dịch lý tưởng (CHE01)" : "Pha loãng dung dịch (CHE02)"
              }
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
        </div>
      </div>

      {/* Guest Sandbox Inline Notice */}
      {isGuest ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 text-xs sm:px-6">
          <div className="flex items-center gap-2 text-muted-foreground">
            <span className="size-1.5 shrink-0 rounded-full bg-domain-che" aria-hidden="true" />
            <span>
              <strong className="font-semibold text-foreground">Chế độ dùng thử (Khách)</strong> —
              Khảo sát trực tiếp thang pH và định luật pha loãng. Đăng nhập để lưu sổ đo và nộp báo cáo.
            </span>
          </div>
          <Link href="/auth/login" className="font-semibold text-primary-text hover:underline">
            Đăng nhập ngay →
          </Link>
        </div>
      ) : null}

      {/* Main Content Workspace */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-8">
          {/* ==============================================================
              CHE01 IDEAL SOLUTION pH (25 °C)
             ============================================================== */}
          {isChe01 ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    CHE01 · pH dung dịch lý tưởng
                  </h1>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    <Thermometer className="size-3.5 text-domain-che-text" strokeWidth={1.75} aria-hidden="true" />
                    <Lock className="size-3 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
                    <span className="metric-value">25 °C Cố định</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {submitReportHref ? (
                    <Link
                      href={submitReportHref}
                      className="whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
                    >
                      Nộp báo cáo thực hành →
                    </Link>
                  ) : null}
                  <div className="max-w-full overflow-x-auto">
                    <PSegmentedPillTabs
                      options={SUBSTANCE_TABS}
                      value={che01.substance}
                      onValueChange={(substance) => setLabParam("CHE01", { substance })}
                      size="sm"
                      ariaLabel="Chọn chất đơn chức HCl hoặc NaOH"
                    />
                  </div>
                </div>
              </div>

              <div data-tour="lab-stage">
                <PhBeakerCanvas
                  pH={phResult.ok ? phResult.outputs.pH : null}
                  pOH={phResult.ok ? phResult.outputs.pOH : null}
                  hPlusM={phResult.ok ? phResult.outputs.hPlusM : null}
                  ohMinusM={phResult.ok ? phResult.outputs.ohMinusM : null}
                  substance={che01.substance}
                  classificationVi={phResult.ok ? phResult.outputs.classificationVi : null}
                  isInvalid={!phResult.ok}
                />
              </div>

              {/* Logarithmic Molarity Control + Calibrated pH 1–14 Spectrum Scale */}
              <div
                data-tour="lab-controls"
                className="flex flex-col gap-6 rounded-xl border border-border bg-card p-5 sm:p-6"
              >
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_160px]">
                  <PScientificSlider
                    id="che01-conc-slider"
                    label="Nồng độ mol dung dịch (C — thang logarit)"
                    scale="logarithmic"
                    value={
                      Number.isFinite(che01.concentrationM)
                        ? Math.min(
                            CHE01_BOUNDS.concentrationM.max,
                            Math.max(CHE01_BOUNDS.concentrationM.min, che01.concentrationM),
                          )
                        : CHE01_BOUNDS.concentrationM.min
                    }
                    onValueChange={(val) =>
                      setLabParam("CHE01", { concentrationM: Number(val.toPrecision(3)) })
                    }
                    min={CHE01_BOUNDS.concentrationM.min}
                    max={CHE01_BOUNDS.concentrationM.max}
                    unit="mol/L"
                    decimals={1}
                    scientificNotation
                    ticks={[1e-5, 1e-4, 1e-3, 1e-2]}
                    accent="che"
                  />

                  <PUnitNumberInput
                    id="che01-conc-input"
                    value={che01.concentrationM}
                    onValueChange={(val) => setLabParam("CHE01", { concentrationM: val })}
                    unit="mol/L"
                    decimals={5}
                    allowScientific
                    error={phErrors.concentrationM}
                  />
                </div>

                {/* Calibrated pH 1–14 Spectrum Scale Bar (matching final_03!) */}
                <div className="flex flex-col gap-3 border-t border-border pt-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Thang chỉ thị màu pH 1 – 14 (25 °C)
                    </span>
                    <span className="metric-value text-[11px] text-muted-foreground">
                      Kw = 10⁻¹⁴ · pH + pOH = 14
                    </span>
                  </div>

                  <div className="relative overflow-hidden pt-3 pb-9">
                    <div
                      className="h-3.5 w-full rounded-md border border-border/60"
                      style={{
                        background:
                          "linear-gradient(90deg, #E25B58 0%, #EE8959 18%, #F2C14E 34%, #65C479 50%, #37B5B8 68%, #2C8AD6 84%, #1C5DB2 100%)",
                      }}
                    />

                    {/* Calibrated Marker Tick + Clamped Pill Label (never overflows 375px edges) */}
                    {phResult.ok ? (
                      <>
                        <div
                          className="absolute top-1.5 h-6 w-1 rounded-sm bg-foreground shadow-xs transition-[left] duration-150 motion-reduce:transition-none"
                          style={{
                            left: `${phNeedlePct}%`,
                            transform: "translateX(-50%)",
                          }}
                        />
                        <div
                          className="absolute top-8 whitespace-nowrap rounded-lg border border-border bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground shadow-xs transition-[left,transform] duration-150 motion-reduce:transition-none"
                          style={{
                            left: `${phNeedlePct}%`,
                            transform:
                              phNeedlePct < 24
                                ? "translateX(0%)"
                                : phNeedlePct > 76
                                  ? "translateX(-100%)"
                                  : "translateX(-50%)",
                          }}
                        >
                          {phResult.outputs.classificationVi} ·{" "}
                          <span className="metric-value">
                            pH {phResult.outputs.pHDisplay.replace(".", ",")}
                          </span>
                        </div>
                      </>
                    ) : null}
                  </div>

                  <div className="flex justify-between text-[10px] text-muted-foreground metric-value">
                    <span>1 (Axit mạnh)</span>
                    <span>7 (Trung tính)</span>
                    <span>14 (Bazơ mạnh)</span>
                  </div>
                </div>

                {!phResult.ok ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-background p-3 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      Đã khóa nút Ghi mốc đo — hãy điều chỉnh nồng độ C về miền [10⁻⁵; 10⁻²] mol/L tại 25 °C.
                    </span>
                  </div>
                ) : null}
              </div>

              <TrialLedgerTable
                labCode="CHE01"
                trials={trialsQuery.data ?? []}
                isGuest={isGuest}
                isLoading={trialsQuery.isLoading}
              />
            </>
          ) : (
            /* ==============================================================
               CHE02 SOLUTION DILUTION (C1 * V1 = C2 * V2)
               ============================================================== */
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex flex-col gap-1.5">
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    CHE02 · Pha loãng dung dịch
                  </h1>
                  <div className="inline-flex w-fit max-w-full flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
                    <span className="metric-value whitespace-nowrap font-semibold text-foreground">
                      C₁ · V₁ = C₂ · V₂
                    </span>
                    <span className="hidden sm:inline" aria-hidden="true">·</span>
                    <span className="metric-value whitespace-nowrap">
                      Ràng buộc: 0 &lt; V₁ ≤ V₂ ≤ 5,0{"\u00A0"}L
                    </span>
                  </div>
                </div>
                {submitReportHref ? (
                  <Link
                    href={submitReportHref}
                    className="whitespace-nowrap text-xs font-semibold text-primary-text hover:underline"
                  >
                    Nộp báo cáo thực hành →
                  </Link>
                ) : null}
              </div>

              <div data-tour="lab-stage">
                <DilutionCanvas
                  initialConcentrationM={che02.initialConcentrationM}
                  initialVolumeL={che02.initialVolumeL}
                  finalVolumeL={che02.finalVolumeL}
                  finalConcentrationM={
                    dilutionResult.ok ? dilutionResult.outputs.finalConcentrationM : null
                  }
                  soluteMoles={dilutionResult.ok ? dilutionResult.outputs.soluteMoles : null}
                  addedSolventL={dilutionResult.ok ? dilutionResult.outputs.addedSolventL : null}
                  dilutionFactor={dilutionResult.ok ? dilutionResult.outputs.dilutionFactor : null}
                  isInvalid={!dilutionResult.ok}
                  reducedMotion={reducedMotion}
                />
              </div>

              {/* Dilution Controls enforcing 0 < V1 <= V2 */}
              <div
                data-tour="lab-controls"
                className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-6"
              >
                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_140px]">
                  <PScientificSlider
                    id="che02-c1-slider"
                    label="Nồng độ ban đầu (C₁)"
                    value={
                      Number.isFinite(che02.initialConcentrationM)
                        ? Math.min(
                            CHE02_BOUNDS.initialConcentrationM.max,
                            Math.max(0.05, che02.initialConcentrationM),
                          )
                        : 0.05
                    }
                    onValueChange={(v) =>
                      setLabParam("CHE02", { initialConcentrationM: Number(v.toFixed(2)) })
                    }
                    min={0.05}
                    max={CHE02_BOUNDS.initialConcentrationM.max}
                    step={0.05}
                    unit="mol/L"
                    decimals={2}
                    ticks={[0.05, 1, 2.5, 4, 5]}
                    accent="che"
                  />
                  <PUnitNumberInput
                    id="che02-c1-input"
                    value={che02.initialConcentrationM}
                    onValueChange={(v) => setLabParam("CHE02", { initialConcentrationM: v })}
                    unit="mol/L"
                    decimals={2}
                    error={dilutionErrors.initialConcentrationM}
                  />
                </div>

                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_140px]">
                  <PScientificSlider
                    id="che02-v1-slider"
                    label="Thể tích ban đầu (V₁)"
                    value={
                      Number.isFinite(che02.initialVolumeL)
                        ? Math.min(
                            CHE02_BOUNDS.initialVolumeL.max,
                            Math.max(0.05, che02.initialVolumeL),
                          )
                        : 0.05
                    }
                    onValueChange={(v) =>
                      setLabParam("CHE02", { initialVolumeL: Number(v.toFixed(2)) })
                    }
                    min={0.05}
                    max={CHE02_BOUNDS.initialVolumeL.max}
                    step={0.05}
                    unit="L"
                    decimals={2}
                    ticks={[0.05, 0.5, 1.0, 1.5, 2.0]}
                    accent="che"
                  />
                  <PUnitNumberInput
                    id="che02-v1-input"
                    value={che02.initialVolumeL}
                    onValueChange={(v) => setLabParam("CHE02", { initialVolumeL: v })}
                    unit="L"
                    decimals={2}
                    error={dilutionErrors.initialVolumeL}
                  />
                </div>

                <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_140px]">
                  <PScientificSlider
                    id="che02-v2-slider"
                    label="Tổng thể tích dung dịch sau pha loãng (V₂)"
                    description="Lưu ý: V₂ là tổng thể tích cuối (bắt buộc V₂ ≥ V₁), không phải thể tích nước thêm vào."
                    value={
                      Number.isFinite(che02.finalVolumeL)
                        ? Math.min(
                            CHE02_BOUNDS.finalVolumeL.max,
                            Math.max(0.05, che02.finalVolumeL),
                          )
                        : 0.05
                    }
                    onValueChange={(v) =>
                      setLabParam("CHE02", { finalVolumeL: Number(v.toFixed(2)) })
                    }
                    min={0.05}
                    max={CHE02_BOUNDS.finalVolumeL.max}
                    step={0.05}
                    unit="L"
                    decimals={2}
                    ticks={[0.05, 1, 2.5, 4, 5]}
                    accent="che"
                  />
                  <PUnitNumberInput
                    id="che02-v2-input"
                    value={che02.finalVolumeL}
                    onValueChange={(v) => setLabParam("CHE02", { finalVolumeL: v })}
                    unit="L"
                    decimals={2}
                    error={dilutionErrors.finalVolumeL}
                  />
                </div>

                {!dilutionResult.ok ? (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-background p-3 text-xs font-medium text-destructive"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>
                      Đã khóa nút Ghi mốc đo — hãy điều chỉnh tham số báo lỗi về đúng miền 0 &lt; V₁ ≤ V₂ ≤ 5,0 L.
                    </span>
                  </div>
                ) : null}
              </div>

              <TrialLedgerTable
                labCode="CHE02"
                trials={trialsQuery.data ?? []}
                isGuest={isGuest}
                isLoading={trialsQuery.isLoading}
              />
            </>
          )}
        </div>

        {/* Right 4 Columns: Sticky AI Coach / RAG Q&A + Scientific Procedure (zero desktop dead void) */}
        <aside className="lg:sticky lg:top-24 lg:col-span-4 lg:self-start">
          <div className="divide-y divide-border rounded-xl border border-border bg-card">
            <div data-tour="lab-ai-coach" className="p-5">
              <AiCoachPanel
                labCode={labCode}
                lessonVersion={lessonQuery.data?.version ?? "v1.0"}
                questionId={isChe01 ? "Q-CHE01-PH" : "Q-CHE02-DILUTION"}
                promptTitleVi={`Trợ lý học tập AI (${labCode})`}
                promptHintVi={
                  isChe01
                    ? "Đặt câu hỏi về thang pH, pOH và dung dịch HCl / NaOH ở 25 °C kèm trích dẫn học liệu."
                    : "Đặt câu hỏi về định luật bảo toàn số mol C₁V₁ = C₂V₂ kèm trích dẫn học liệu."
                }
                verifiedFacts={
                  isChe01 && phResult.ok
                    ? {
                        substance: che01.substance,
                        concentrationM: che01.concentrationM,
                        pH: Number(phResult.outputs.pH.toFixed(2)),
                        pOH: Number(phResult.outputs.pOH.toFixed(2)),
                        temperatureC: 25,
                      }
                    : !isChe01 && dilutionResult.ok
                      ? {
                          initialConcentrationM: che02.initialConcentrationM,
                          initialVolumeL: che02.initialVolumeL,
                          finalVolumeL: che02.finalVolumeL,
                          finalConcentrationM: Number(
                            dilutionResult.outputs.finalConcentrationM.toFixed(4),
                          ),
                          soluteMoles: Number(dilutionResult.outputs.soluteMoles.toFixed(4)),
                          addedSolventL: Number(dilutionResult.outputs.addedSolventL.toFixed(3)),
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
