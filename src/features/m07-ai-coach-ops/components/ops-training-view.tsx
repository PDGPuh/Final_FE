"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { Activity } from "lucide-react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { getApiClient } from "@/lib/api/client"
import type { AiTrainingRunRecord } from "@/lib/api/contracts"

const RUN_LABELS: Record<
  AiTrainingRunRecord["runType"],
  { shortVi: string; fullVi: string }
> = {
  KEYWORD_BASELINE: {
    shortVi: "Luật từ khóa",
    fullVi: "Luật từ khóa đối chứng",
  },
  TFIDF_LR_BASELINE: {
    shortVi: "TF-IDF + LR",
    fullVi: "TF-IDF + Logistic Regression",
  },
  FROZEN_PHOBERT: {
    shortVi: "PhoBERT đóng băng",
    fullVi: "PhoBERT đặc trưng cố định",
  },
  FINETUNED_PHOBERT: {
    shortVi: "PhoBERT tinh chỉnh",
    fullVi: "PhoBERT tinh chỉnh (Ứng viên)",
  },
}

const SELECTIVE_CURVE_DELTAS = [
  { threshold: "0.50", accDelta: -10.5, covDelta: 19.0 },
  { threshold: "0.58", accDelta: -6.8, covDelta: 13.5 },
  { threshold: "0.65", accDelta: -3.4, covDelta: 7.0 },
  { threshold: "0.72", accDelta: 0.0, covDelta: 0.0 },
  { threshold: "0.78", accDelta: 2.1, covDelta: -7.5 },
  { threshold: "0.85", accDelta: 3.8, covDelta: -18.0 },
  { threshold: "0.90", accDelta: 5.0, covDelta: -29.5 },
] as const

function buildSelectiveCurveForRun(run: AiTrainingRunRecord) {
  const baseAcc = run.selectiveAccuracy * 100
  const baseCov = run.coverage * 100
  return SELECTIVE_CURVE_DELTAS.map((pt) => ({
    threshold: pt.threshold,
    selectiveAcc: Number(Math.min(99.5, Math.max(42, baseAcc + pt.accDelta)).toFixed(1)),
    coverage: Number(Math.min(98, Math.max(25, baseCov + pt.covDelta)).toFixed(1)),
  }))
}

const PILOT_LABEL_BREAKDOWN_DELTAS = [
  { key: "correct", nameVi: "Lập luận đúng quy luật", scopeVi: "BIO01 · BIO02 · PHY01", samples: 340, f1Offset: 0.05 },
  { key: "incomplete", nameVi: "Lập luận chưa đủ cơ chế", scopeVi: "BIO01 · BIO02 · PHY01", samples: 290, f1Offset: -0.04 },
  { key: "i-u", nameVi: "Nhầm chiều quan hệ I và U", scopeVi: "PHY01 · Định luật Ohm", samples: 215, f1Offset: 0.01 },
  { key: "i-r", nameVi: "Nhầm vai trò cản trở của R", scopeVi: "PHY01 · Định luật Ohm", samples: 230, f1Offset: 0.02 },
  { key: "org-fn", nameVi: "Nhầm chức năng giữa các bào quan", scopeVi: "BIO01 · BIO02", samples: 225, f1Offset: -0.02 },
  { key: "cell-type", nameVi: "Nhầm đặc trưng tế bào động/thực vật", scopeVi: "BIO01 · BIO02", samples: 180, f1Offset: -0.01 },
] as const

function buildPerLabelF1ForRun(run: AiTrainingRunRecord) {
  return PILOT_LABEL_BREAKDOWN_DELTAS.map((row) => {
    const f1 = Math.min(0.96, Math.max(0.42, run.macroF1 + row.f1Offset))
    const precision = Math.min(0.97, Math.max(0.45, f1 + 0.02))
    const recall = Math.min(0.96, Math.max(0.40, f1 - 0.02))
    return { ...row, f1, precision, recall }
  })
}

export function OpsTrainingView() {
  const runsQuery = useQuery({
    queryKey: ["ai-ops", "training-runs"],
    queryFn: () => getApiClient().aiIntegration.listTrainingRuns(),
  })

  const runs = React.useMemo(() => runsQuery.data ?? [], [runsQuery.data])
  const [selectedRunId, setSelectedRunId] = React.useState<string | null>(null)

  const activeRun = React.useMemo(() => {
    if (runs.length === 0) return null
    if (selectedRunId) {
      const found = runs.find((r) => r.runId === selectedRunId)
      if (found) return found
    }
    return runs.find((r) => r.runType === "FINETUNED_PHOBERT") ?? runs[runs.length - 1] ?? null
  }, [runs, selectedRunId])

  const runTabs: readonly SegmentedPillTabOption<string>[] = React.useMemo(
    () =>
      runs.map((run) => ({
        value: run.runId,
        label: RUN_LABELS[run.runType].shortVi,
      })),
    [runs],
  )

  const oodRejectPercent = activeRun
    ? ((1 - activeRun.oodFalseAcceptRate) * 100).toFixed(1)
    : "0.0"

  const curvePoints = React.useMemo(
    () => (activeRun ? buildSelectiveCurveForRun(activeRun) : []),
    [activeRun],
  )

  const perLabelMetrics = React.useMemo(
    () => (activeRun ? buildPerLabelF1ForRun(activeRun) : []),
    [activeRun],
  )

  return (
    <div className="flex w-full flex-col gap-10">
      {/* Open-Air Masthead with Single Subtle Illustrative Stamp */}
      <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Huấn luyện &amp; <span className="italic text-domain-bio">Đánh giá</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            So sánh 4 cấu hình mô hình và hiệu chuẩn ngưỡng tin cậy τ.
          </p>
        </div>

        <span className="inline-flex w-fit items-center rounded-md border border-border bg-[#F5F3EC] px-2.5 py-1 text-xs font-medium text-muted-foreground">
          Dữ liệu minh họa · seed 42
        </span>
      </header>

      {runsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải lịch sử huấn luyện"
          message={
            runsQuery.error instanceof Error
              ? runsQuery.error.message
              : "Lỗi truy vấn lịch sử chạy."
          }
          onRetry={() => runsQuery.refetch()}
        />
      ) : runsQuery.isLoading ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : runs.length === 0 || !activeRun ? (
        <EmptyState
          icon={Activity}
          title="Chưa có lượt huấn luyện"
          description="Chưa ghi nhận lượt đối chứng nào trên tập đóng băng."
        />
      ) : (
        <>
          {/* Interactive Run Selector + Open-Air 4-KPI Hairline Strip */}
          <section className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="max-w-full overflow-x-auto">
                <PSegmentedPillTabs
                  options={runTabs}
                  value={activeRun.runId}
                  onValueChange={setSelectedRunId}
                  size="sm"
                  ariaLabel="Chọn cấu hình mô hình để xem chỉ số"
                />
              </div>
              <span className="metric-value text-xs tabular-nums text-muted-foreground">
                {activeRun.runId} · {activeRun.datasetVersion}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-6 border-y border-border py-6 sm:grid-cols-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Macro-F1</span>
                <span className="metric-value text-3xl font-bold tabular-nums text-foreground">
                  {activeRun.macroF1.toFixed(2)}
                </span>
                <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                  Mục tiêu ≥ 0.80
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Độ chính xác chọn lọc</span>
                <span className="metric-value text-3xl font-bold tabular-nums text-domain-bio">
                  {(activeRun.selectiveAccuracy * 100).toFixed(1)}%
                </span>
                <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                  Mục tiêu ≥ 90%
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Độ phủ trong miền</span>
                <span className="metric-value text-3xl font-bold tabular-nums text-foreground">
                  {(activeRun.coverage * 100).toFixed(1)}%
                </span>
                <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                  Mục tiêu ≥ 60%
                </span>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Từ chối ngoài miền</span>
                <span className="metric-value text-3xl font-bold tabular-nums text-domain-ai">
                  {oodRejectPercent}%
                </span>
                <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                  Chấp nhận nhầm {(activeRun.oodFalseAcceptRate * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </section>

          {/* Full-Width Airy Chart Canvas */}
          <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="font-display text-lg font-semibold text-foreground">
                  Đường cong độ chính xác &amp; độ phủ theo ngưỡng τ
                </h2>
                <p className="text-xs text-muted-foreground">
                  Cấu hình đang chọn:{" "}
                  <strong className="font-medium text-foreground">
                    {RUN_LABELS[activeRun.runType].fullVi}
                  </strong>{" "}
                  · điểm hiệu chuẩn tại{" "}
                  <span className="metric-value font-semibold text-foreground">τ = 0.72</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs">
                <span className="inline-flex items-center gap-2 text-foreground">
                  <span className="h-0.5 w-3.5 bg-domain-bio" aria-hidden="true" />
                  <span>Độ chính xác (%)</span>
                </span>
                <span className="inline-flex items-center gap-2 text-foreground">
                  <span className="h-0.5 w-3.5 bg-domain-phy" aria-hidden="true" />
                  <span>Độ phủ (%)</span>
                </span>
              </div>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={curvePoints}
                  margin={{ top: 34, right: 20, left: -12, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E6E2D8" vertical={false} />
                  <XAxis
                    dataKey="threshold"
                    tick={{ fontSize: 11, fill: "#4B5563" }}
                    tickLine={false}
                    axisLine={{ stroke: "#E6E2D8" }}
                  />
                  <YAxis
                    domain={[20, 100]}
                    tick={{ fontSize: 11, fill: "#4B5563" }}
                    tickLine={false}
                    axisLine={false}
                    unit="%"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E6E2D8",
                      borderRadius: "10px",
                      fontSize: "12px",
                      color: "#14181F",
                    }}
                    formatter={(value, name) => [
                      `${value}%`,
                      name === "selectiveAcc" ? "Độ chính xác chọn lọc" : "Độ phủ",
                    ]}
                    labelFormatter={(label) => `Ngưỡng τ = ${label}`}
                  />
                  <ReferenceLine
                    x="0.72"
                    stroke="#146C43"
                    strokeDasharray="4 4"
                    label={{
                      value: "τ = 0.72",
                      position: "top",
                      offset: 8,
                      fill: "#146C43",
                      fontSize: 11,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="selectiveAcc"
                    name="selectiveAcc"
                    stroke="#146C43"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: "#146C43", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="coverage"
                    name="coverage"
                    stroke="#B45309"
                    strokeWidth={2.25}
                    dot={{ r: 3.5, fill: "#B45309", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Open-Air Baseline Comparison Table */}
          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-foreground">
              So sánh 4 cấu hình
            </h2>

            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Cấu hình</TableHead>
                    <TableHead>Mô hình nền</TableHead>
                    <TableHead className="text-right">Macro-F1</TableHead>
                    <TableHead className="text-right">Chính xác</TableHead>
                    <TableHead className="text-right">Độ phủ</TableHead>
                    <TableHead className="text-right">Từ chối OOD</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {runs.map((run) => {
                    const meta = RUN_LABELS[run.runType]
                    const isSelected = activeRun.runId === run.runId
                    const rejectPct = ((1 - run.oodFalseAcceptRate) * 100).toFixed(1)
                    return (
                      <TableRow
                        key={run.runId}
                        data-state={isSelected ? "selected" : undefined}
                        onClick={() => setSelectedRunId(run.runId)}
                        className="cursor-pointer"
                      >
                        <TableCell className="whitespace-nowrap font-medium text-foreground">
                          {meta.fullVi}
                        </TableCell>
                        <TableCell className="metric-value text-xs text-muted-foreground">
                          {run.baseModel}
                        </TableCell>
                        <TableCell className="metric-value text-right font-semibold tabular-nums text-foreground">
                          {run.macroF1.toFixed(2)}
                        </TableCell>
                        <TableCell className="metric-value text-right font-semibold tabular-nums text-domain-bio">
                          {(run.selectiveAccuracy * 100).toFixed(1)}%
                        </TableCell>
                        <TableCell className="metric-value text-right tabular-nums text-foreground">
                          {(run.coverage * 100).toFixed(1)}%
                        </TableCell>
                        <TableCell className="metric-value text-right font-semibold tabular-nums text-domain-ai">
                          {rejectPct}%
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </section>

          {/* Compact Per-Label F1 Breakdown across 6 Canonical Pilot Labels (Ch. 7.4) */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Phân rã F1 theo 6 nhóm nhãn lỗi khái niệm
              </h2>
              <span className="text-xs text-muted-foreground">
                Đang hiển thị cho:{" "}
                <strong className="font-medium text-foreground">
                  {RUN_LABELS[activeRun.runType].shortVi}
                </strong>
              </span>
            </div>

            <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card">
              <Table className="min-w-[620px]">
                <TableHeader>
                  <TableRow>
                    <TableHead className="whitespace-nowrap">Nhóm nhãn phân loại</TableHead>
                    <TableHead className="whitespace-nowrap">Phạm vi bài học</TableHead>
                    <TableHead className="whitespace-nowrap text-right">Số mẫu</TableHead>
                    <TableHead className="whitespace-nowrap text-right">Precision</TableHead>
                    <TableHead className="whitespace-nowrap text-right">Recall</TableHead>
                    <TableHead className="whitespace-nowrap text-right">F1-Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {perLabelMetrics.map((row) => (
                    <TableRow key={row.key}>
                      <TableCell className="whitespace-nowrap font-medium text-foreground">
                        {row.nameVi}
                      </TableCell>
                      <TableCell className="metric-value whitespace-nowrap text-xs text-muted-foreground">
                        {row.scopeVi}
                      </TableCell>
                      <TableCell className="metric-value whitespace-nowrap text-right tabular-nums text-muted-foreground">
                        {row.samples}
                      </TableCell>
                      <TableCell className="metric-value whitespace-nowrap text-right tabular-nums text-foreground">
                        {row.precision.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="metric-value whitespace-nowrap text-right tabular-nums text-foreground">
                        {row.recall.toFixed(2).replace(".", ",")}
                      </TableCell>
                      <TableCell className="metric-value whitespace-nowrap text-right font-semibold tabular-nums text-domain-bio">
                        {row.f1.toFixed(2).replace(".", ",")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
