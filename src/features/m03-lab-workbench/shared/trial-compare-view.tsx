"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useQuery } from "@tanstack/react-query"
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  GitCompareArrows,
  Lock,
  NotebookPen,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import type { SimLabCode } from "@/engines/sim/types"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { SimulationTrialRun } from "@/lib/api/contracts"
import { cn, formatSI, formatVNDate } from "@/lib/utils"

const NOTES_STORAGE_KEY = "virtuallab-trial-compare-notes-v1"

const LAB_FILTER_OPTIONS: readonly SegmentedPillTabOption<SimLabCode>[] = [
  { value: "PHY01", label: "PHY01 · Ohm" },
  { value: "PHY02", label: "PHY02 · Con lắc" },
  { value: "CHE01", label: "CHE01 · pH 25°C" },
  { value: "CHE02", label: "CHE02 · Pha loãng" },
]

interface MetricRowSpec {
  key: string
  section: "input" | "output"
  label: string
  unit: string
  decimals: number
  scientific?: boolean
}

const LAB_METRIC_SPECS: Record<SimLabCode, readonly MetricRowSpec[]> = {
  PHY01: [
    { key: "voltageV", section: "input", label: "Hiệu điện thế U", unit: "V", decimals: 2 },
    { key: "resistanceOhm", section: "input", label: "Điện trở R", unit: "Ω", decimals: 1 },
    { key: "currentA", section: "output", label: "Cường độ dòng điện I", unit: "A", decimals: 4 },
    { key: "currentMa", section: "output", label: "Cường độ dòng điện I", unit: "mA", decimals: 1 },
    { key: "powerW", section: "output", label: "Công suất tỏa nhiệt P", unit: "W", decimals: 3 },
  ],
  PHY02: [
    { key: "lengthM", section: "input", label: "Chiều dài dây L", unit: "m", decimals: 2 },
    { key: "gravityMs2", section: "input", label: "Gia tốc trọng trường g", unit: "m/s²", decimals: 2 },
    { key: "initialAngleDeg", section: "input", label: "Biên độ góc θ₀", unit: "°", decimals: 1 },
    { key: "periodS", section: "output", label: "Chu kỳ T", unit: "s", decimals: 4 },
    { key: "frequencyHz", section: "output", label: "Tần số f", unit: "Hz", decimals: 4 },
  ],
  CHE01: [
    { key: "substance", section: "input", label: "Dung dịch đơn chất", unit: "", decimals: 0 },
    {
      key: "concentrationM",
      section: "input",
      label: "Nồng độ mol C",
      unit: "mol/L",
      decimals: 2,
      scientific: true,
    },
    { key: "pH", section: "output", label: "Giá trị pH (25 °C)", unit: "", decimals: 2 },
    { key: "pOH", section: "output", label: "Giá trị pOH", unit: "", decimals: 2 },
  ],
  CHE02: [
    { key: "initialConcentrationM", section: "input", label: "Nồng độ đầu C₁", unit: "mol/L", decimals: 3 },
    { key: "initialVolumeL", section: "input", label: "Thể tích đầu V₁", unit: "L", decimals: 3 },
    { key: "finalVolumeL", section: "input", label: "Tổng thể tích cuối V₂", unit: "L", decimals: 3 },
    { key: "finalConcentrationM", section: "output", label: "Nồng độ sau pha loãng C₂", unit: "mol/L", decimals: 4 },
    { key: "soluteMoles", section: "output", label: "Số mol chất tan n", unit: "mol", decimals: 4 },
    { key: "addedSolventL", section: "output", label: "Thể tích nước thêm", unit: "L", decimals: 3 },
  ],
}

function escapeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? "")
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function isSimLabCode(val: string | null): val is SimLabCode {
  return val === "PHY01" || val === "PHY02" || val === "CHE01" || val === "CHE02"
}

const EMPTY_NOTES_JSON = "{}"
const subscribeClientOnly = () => () => {}

function readStoredNotesJson(): string {
  if (typeof window === "undefined") return EMPTY_NOTES_JSON
  try {
    return window.localStorage.getItem(NOTES_STORAGE_KEY) ?? EMPTY_NOTES_JSON
  } catch {
    return EMPTY_NOTES_JSON
  }
}

export function TrialCompareView() {
  const { isGuest } = useAuth()
  const searchParams = useSearchParams()
  const initialLabParam = searchParams.get("lab")
  const [activeLab, setActiveLab] = React.useState<SimLabCode>(
    isSimLabCode(initialLabParam) ? initialLabParam : "PHY01",
  )
  const [selectedByLab, setSelectedByLab] = React.useState<
    Partial<Record<SimLabCode, readonly string[]>>
  >({})
  const storedNotesJson = React.useSyncExternalStore(
    subscribeClientOnly,
    readStoredNotesJson,
    () => EMPTY_NOTES_JSON,
  )
  const storedNotes = React.useMemo<Record<string, string>>(() => {
    try {
      return JSON.parse(storedNotesJson) as Record<string, string>
    } catch {
      return {}
    }
  }, [storedNotesJson])
  const [localNotesOverride, setLocalNotesOverride] = React.useState<Record<string, string> | null>(
    null,
  )
  const notesByRunId = localNotesOverride ?? storedNotes

  const trialsQuery = useQuery({
    queryKey: ["simulation", "trials", activeLab],
    queryFn: () => getApiClient().simulationRecords.listTrials(activeLab),
    enabled: !isGuest,
  })

  const trials = React.useMemo(() => trialsQuery.data ?? [], [trialsQuery.data])

  const selectedIds = React.useMemo(() => {
    const explicit = selectedByLab[activeLab]
    if (explicit !== undefined) {
      return explicit.filter((id) => trials.some((t) => t.runId === id))
    }
    return trials.slice(0, 3).map((t) => t.runId)
  }, [activeLab, selectedByLab, trials])

  const selectedTrials = React.useMemo(
    () => trials.filter((t) => selectedIds.includes(t.runId)),
    [selectedIds, trials],
  )

  const distinctEngineVersions = React.useMemo(
    () => Array.from(new Set(selectedTrials.map((t) => t.engineVersion))),
    [selectedTrials],
  )
  const hasEngineMismatch = distinctEngineVersions.length > 1

  const toggleTrialSelection = (runId: string) => {
    setSelectedByLab((prev) => {
      const current = prev[activeLab] ?? trials.slice(0, 3).map((t) => t.runId)
      if (current.includes(runId)) {
        return { ...prev, [activeLab]: current.filter((id) => id !== runId) }
      }
      if (current.length >= 4) {
        toast.info("Chọn tối đa 4 mốc đo để so sánh song song.")
        return prev
      }
      return { ...prev, [activeLab]: [...current, runId] }
    })
  }

  const updateNote = (runId: string, nextNote: string) => {
    setLocalNotesOverride((prev) => {
      const base = prev ?? storedNotes
      const updated = { ...base, [runId]: nextNote }
      try {
        window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated))
      } catch {
        // ignore quota errors
      }
      return updated
    })
  }

  const handleExportCsv = () => {
    const targetRuns = selectedTrials.length > 0 ? selectedTrials : trials
    if (targetRuns.length === 0) return

    const specs = LAB_METRIC_SPECS[activeLab]
    const header = [
      "run_id",
      "lab_code",
      "lesson_version",
      "engine_version",
      "server_verified",
      "recorded_at",
      ...specs.map((s) => `${s.key}${s.unit ? ` (${s.unit})` : ""}`),
      "ghi_chu_hoc_vien",
    ]

    const rows = targetRuns.map((run) => [
      run.runId,
      run.labCode,
      run.lessonVersion,
      run.engineVersion,
      run.serverVerified ? "TRUE" : "FALSE",
      run.recordedAt,
      ...specs.map((s) => {
        const source = s.section === "input" ? run.inputs : run.outputs
        return source[s.key] ?? ""
      }),
      notesByRunId[run.runId] ?? run.studentNote ?? "",
    ])

    const csv =
      "\uFEFF" +
      [header, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n")

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `virtuallab-${activeLab.toLowerCase()}-so-sanh-moc-do.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    toast.success("Đã xuất tệp CSV đối chiếu số liệu", {
      description: `${targetRuns.length} mốc đo xác thực (${activeLab})`,
    })
  }

  const specs = LAB_METRIC_SPECS[activeLab]

  const formatMetricValue = (run: SimulationTrialRun, spec: MetricRowSpec): string => {
    const source = spec.section === "input" ? run.inputs : run.outputs
    const val = source[spec.key]
    if (typeof val === "number") {
      return formatSI(val, spec.unit, {
        decimals: spec.decimals,
        scientific: spec.scientific,
      })
    }
    return String(val ?? "—")
  }

  const computeDeltaText = (spec: MetricRowSpec): string => {
    if (selectedTrials.length < 2) return "—"
    const first = selectedTrials[0]
    const last = selectedTrials[selectedTrials.length - 1]
    if (!first || !last) return "—"
    const srcA = spec.section === "input" ? first.inputs : first.outputs
    const srcB = spec.section === "input" ? last.inputs : last.outputs
    const a = srcA[spec.key]
    const b = srcB[spec.key]
    if (typeof a !== "number" || typeof b !== "number") {
      return a === b ? "Không đổi" : `${String(a)} → ${String(b)}`
    }
    const diff = b - a
    if (Math.abs(diff) < 1e-9) return "Không đổi"
    const sign = diff > 0 ? "+" : ""
    return `${sign}${formatSI(diff, spec.unit, { decimals: spec.decimals, scientific: spec.scientific })}`
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-semibold tracking-tight text-foreground">
            So sánh dữ liệu thí nghiệm
          </h1>
          <p className="text-sm text-muted-foreground">
            Đối chiếu song song các mốc đo đã xác thực và xuất tệp CSV đính kèm báo cáo thực hành.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/sessions">Phiên đã lưu</Link>
          </Button>
          {!isGuest ? (
            <Button
              type="button"
              variant="tactile"
              size="sm"
              onClick={handleExportCsv}
              disabled={trials.length === 0}
            >
              <Download className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Xuất CSV ({selectedTrials.length || trials.length})</span>
            </Button>
          ) : null}
        </div>
      </div>

      {isGuest ? (
        <EmptyState
          icon={Lock}
          title="Đăng nhập để so sánh các lần đo"
          description="Sổ đo đã xác thực và công cụ so sánh bảng số liệu chỉ khả dụng cho tài khoản đã đăng nhập."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập tài khoản học viên</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-full overflow-x-auto">
              <PSegmentedPillTabs
                options={LAB_FILTER_OPTIONS}
                value={activeLab}
                onValueChange={setActiveLab}
                ariaLabel="Chọn bài thí nghiệm cần so sánh"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="size-4 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
              <span>Số liệu đo gốc được bảo toàn nguyên vẹn</span>
            </span>
          </div>

          {trialsQuery.isError ? (
            <ErrorRetryBanner
              title="Không thể tải dữ liệu mốc đo"
              message={
                trialsQuery.error instanceof Error
                  ? trialsQuery.error.message
                  : "Lỗi đồng bộ bảng số liệu thí nghiệm."
              }
              onRetry={() => void trialsQuery.refetch()}
            />
          ) : trialsQuery.isLoading ? (
            <Skeleton className="h-64 w-full rounded-xl" />
          ) : trials.length === 0 ? (
            <EmptyState
              icon={GitCompareArrows}
              title={`Chưa có mốc đo nào cho ${activeLab}`}
              description="Hãy mở phòng mô phỏng, thực hiện đo ở nhiều mức thông số và nhấn Ghi mốc đo để bắt đầu so sánh."
              action={
                <Button asChild variant="tactile">
                  <Link
                    href={
                      activeLab.startsWith("PHY")
                        ? `/labs/${activeLab}/physics`
                        : `/labs/${activeLab}/chemistry`
                    }
                  >
                    Mở mô phỏng {activeLab} →
                  </Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left: Trial Selector */}
              <div className="flex min-w-0 flex-col gap-3 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    Chọn mốc đo ({selectedIds.length}/4)
                  </h2>
                  <span className="metric-value text-xs text-muted-foreground">
                    Tổng {trials.length} mốc
                  </span>
                </div>

                <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
                  {trials.map((trial) => {
                    const checked = selectedIds.includes(trial.runId)
                    return (
                      <label
                        key={trial.runId}
                        className={cn(
                          "flex cursor-pointer items-start gap-3 p-3.5 transition-colors",
                          checked
                            ? "bg-muted/50"
                            : "hover:bg-muted/30",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTrialSelection(trial.runId)}
                          className="mt-1 size-4 rounded border-input accent-primary-lip"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="metric-value text-xs font-semibold text-foreground">
                              {trial.runId}
                            </span>
                            <Badge variant="bio" className="text-[10px]">
                              <CheckCircle2 className="size-3" strokeWidth={1.75} aria-hidden="true" />
                              <span>Xác thực</span>
                            </Badge>
                          </div>
                          <span className="metric-value text-[11px] text-muted-foreground">
                            {formatVNDate(trial.recordedAt, { withTime: true })} · {trial.engineVersion}
                          </span>
                          {trial.studentNote ? (
                            <p className="line-clamp-2 text-xs text-muted-foreground">
                              {trial.studentNote}
                            </p>
                          ) : null}
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Right: Side-by-side comparison matrix + editable learner notes */}
              <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
                {selectedTrials.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Chọn ít nhất 1 mốc đo ở cột bên trái để hiển thị bảng đối chiếu.
                  </div>
                ) : (
                  <>
                    {hasEngineMismatch ? (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-xl border border-domain-phy/40 bg-card p-3.5 text-xs"
                      >
                        <AlertTriangle
                          className="mt-0.5 size-4 shrink-0 text-domain-phy-text"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col gap-0.5">
                          <span className="font-semibold text-foreground">
                            Cảnh báo khác phiên bản bộ tính toán (engine)
                          </span>
                          <span className="text-muted-foreground">
                            Các mốc đang chọn thuộc nhiều phiên bản engine ({distinctEngineVersions.join(", ")}).
                            Hãy cân nhắc sai khác phiên bản mô hình khi đối chiếu chênh lệch.
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card">
                      <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-border bg-background text-muted-foreground">
                            <th className="whitespace-nowrap px-4 py-3 font-semibold text-foreground">
                              Đại lượng đo
                            </th>
                            {selectedTrials.map((run) => (
                              <th
                                key={run.runId}
                                className="metric-value whitespace-nowrap px-4 py-3 text-right font-semibold text-foreground"
                              >
                                {run.runId}
                              </th>
                            ))}
                            {selectedTrials.length >= 2 ? (
                              <th className="whitespace-nowrap px-4 py-3 text-right font-semibold text-primary-text">
                                Chênh lệch (Đầu → Cuối)
                              </th>
                            ) : null}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {specs.map((spec) => (
                            <tr key={`${spec.section}-${spec.key}`} className="hover:bg-muted/30">
                              <td className="whitespace-nowrap px-4 py-2.5">
                                <div className="flex items-center gap-2">
                                  <span
                                    aria-hidden="true"
                                    className={cn(
                                      "size-1.5 shrink-0 rounded-full",
                                      spec.section === "input"
                                        ? "bg-muted-foreground"
                                        : "bg-domain-bio",
                                    )}
                                  />
                                  <span className="font-medium text-foreground">{spec.label}</span>
                                </div>
                              </td>
                              {selectedTrials.map((run) => (
                                <td
                                  key={run.runId}
                                  className={cn(
                                    "metric-value whitespace-nowrap px-4 py-2.5 text-right",
                                    spec.section === "output"
                                      ? "font-semibold text-foreground"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {formatMetricValue(run, spec)}
                                </td>
                              ))}
                              {selectedTrials.length >= 2 ? (
                                <td className="metric-value whitespace-nowrap px-4 py-2.5 text-right font-medium text-primary-text">
                                  {computeDeltaText(spec)}
                                </td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Editable Personal Notes (separate from immutable measurements) */}
                    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <NotebookPen
                            className="size-4 text-primary-text"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-semibold text-foreground">
                            Ghi chú phân tích cá nhân
                          </h3>
                        </div>
                        <span className="text-[11px] text-muted-foreground">
                          Lưu cục bộ · Không làm thay đổi số liệu đo gốc
                        </span>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedTrials.map((run) => (
                          <div key={run.runId} className="flex flex-col gap-1.5">
                            <label
                              htmlFor={`note-${run.runId}`}
                              className="metric-value text-xs font-medium text-foreground"
                            >
                              Nhận xét cho {run.runId}
                            </label>
                            <Textarea
                              id={`note-${run.runId}`}
                              rows={2}
                              value={notesByRunId[run.runId] ?? run.studentNote ?? ""}
                              onChange={(event) => updateNote(run.runId, event.target.value)}
                              placeholder="Ghi nhận quy luật quan sát được từ mốc đo này..."
                              className="resize-none text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
