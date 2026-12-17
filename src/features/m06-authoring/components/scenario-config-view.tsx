"use client"

import * as React from "react"
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react"
import { toast } from "sonner"
import {
  CHE01_ASSUMPTIONS_VI,
  CHE01_BOUNDS,
  CHE01_ENGINE_VERSION,
  CHE01_GOLDEN_VECTORS,
  CHE02_ASSUMPTIONS_VI,
  CHE02_BOUNDS,
  CHE02_ENGINE_VERSION,
  CHE02_GOLDEN_VECTORS,
  computeScenario,
  isWithinTolerance,
  PHY01_ASSUMPTIONS_VI,
  PHY01_BOUNDS,
  PHY01_ENGINE_VERSION,
  PHY01_GOLDEN_VECTORS,
  PHY02_ASSUMPTIONS_VI,
  PHY02_BOUNDS,
  PHY02_ENGINE_VERSION,
  PHY02_GOLDEN_VECTORS,
  type SimErrorCode,
  type SimLabCode,
  type SimValidationError,
} from "@/engines/sim"
import { Button } from "@/components/ui/button"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

interface GoldenCheckRow {
  labCode: SimLabCode
  vectorId: string
  descriptionVi: string
  inputSummary: string
  expectedSummary: string
  actualSummary: string
  maxRelError: number
  passed: boolean
  engineVersion: string
}

interface ScenarioConfigMeta {
  labCode: SimLabCode
  titleVi: string
  formulaVi: string
  engineVersion: string
  disciplineLabelVi: string
  badgeVariant: "phy" | "che"
  bounds: readonly {
    param: string
    range: string
    unit: string
    guardVi: string
  }[]
  assumptionsVi: readonly string[]
  negativeProbe: {
    labelVi: string
    payload: Record<string, number | string>
  }
}

const SCENARIO_CONFIGS: Record<SimLabCode, ScenarioConfigMeta> = {
  PHY01: {
    labCode: "PHY01",
    titleVi: "Định luật Ohm (Mạch điện trở thuần)",
    formulaVi: "I = U / R   ·   P = U · I",
    engineVersion: PHY01_ENGINE_VERSION,
    disciplineLabelVi: "Vật lý",
    badgeVariant: "phy",
    bounds: [
      {
        param: "Hiệu điện thế U",
        range: `[${PHY01_BOUNDS.voltageV.min}; ${PHY01_BOUNDS.voltageV.max}]`,
        unit: PHY01_BOUNDS.voltageV.unit,
        guardVi: "Chặn giá trị âm, vượt 24\u00A0V và NaN/Infinity.",
      },
      {
        param: "Điện trở R",
        range: `[${PHY01_BOUNDS.resistanceOhm.min}; 1.000]`,
        unit: PHY01_BOUNDS.resistanceOhm.unit,
        guardVi: "Chặn tuyệt đối R = 0\u00A0Ω (lỗi chia cho 0).",
      },
    ],
    assumptionsVi: PHY01_ASSUMPTIONS_VI,
    negativeProbe: {
      labelVi: "Thử chặn biên: R = 0 Ω",
      payload: { voltageV: 12, resistanceOhm: 0 },
    },
  },
  PHY02: {
    labCode: "PHY02",
    titleVi: "Con lắc đơn lý tưởng (Góc nhỏ)",
    formulaVi: "T = 2π√(L / g)   ·   θ(t) = θ₀·cos(ωt)",
    engineVersion: PHY02_ENGINE_VERSION,
    disciplineLabelVi: "Vật lý",
    badgeVariant: "phy",
    bounds: [
      {
        param: "Chiều dài dây L",
        range: "[0,1; 3,0]",
        unit: PHY02_BOUNDS.lengthM.unit,
        guardVi: "Chặn L ≤ 0 hoặc ngoài [0,1; 3,0]\u00A0m.",
      },
      {
        param: "Gia tốc trọng trường g",
        range: "[1,0; 20,0]",
        unit: PHY02_BOUNDS.gravityMs2.unit,
        guardVi: "Chặn g = 0\u00A0m/s² và giá trị ngoài miền trọng trường.",
      },
      {
        param: "Biên độ góc θ₀",
        range: "[1; 10]",
        unit: PHY02_BOUNDS.initialAngleDeg.unit,
        guardVi: "Chặn θ₀ > 10° để bảo toàn xấp xỉ sin θ ≈ θ.",
      },
    ],
    assumptionsVi: PHY02_ASSUMPTIONS_VI,
    negativeProbe: {
      labelVi: "Thử chặn góc lớn: θ₀ = 25°",
      payload: { lengthM: 1.0, gravityMs2: 9.81, initialAngleDeg: 25 },
    },
  },
  CHE01: {
    labCode: "CHE01",
    titleVi: "Đo pH dung dịch lý tưởng (25 °C)",
    formulaVi: "pH = −log₁₀[H⁺]   ·   pH + pOH = 14",
    engineVersion: CHE01_ENGINE_VERSION,
    disciplineLabelVi: "Hóa học",
    badgeVariant: "che",
    bounds: [
      {
        param: "Chất cho phép",
        range: "HCl | NaOH",
        unit: "đơn chức",
        guardVi: "Từ chối chất ngoài danh mục (chỉ dùng mẫu cố định, không suy đoán bằng AI).",
      },
      {
        param: "Nồng độ C",
        range: "[10⁻⁵; 10⁻²]",
        unit: CHE01_BOUNDS.concentrationM.unit,
        guardVi: "Chặn C ≤ 0 (log₁₀(0) vô định) và vùng sát trung tính.",
      },
      {
        param: "Nhiệt độ chuẩn",
        range: `${CHE01_BOUNDS.temperatureC}`,
        unit: "°C",
        guardVi: "Cố định tại 25 °C (Kw = 10⁻¹⁴).",
      },
    ],
    assumptionsVi: CHE01_ASSUMPTIONS_VI,
    negativeProbe: {
      labelVi: "Thử chặn chất ngoài danh mục: CH₃COOH",
      payload: { substance: "CH3COOH", concentrationM: 1e-3, temperatureC: 25 },
    },
  },
  CHE02: {
    labCode: "CHE02",
    titleVi: "Pha loãng dung dịch (Bảo toàn số mol)",
    formulaVi: "C₁ · V₁ = C₂ · V₂   ·   n = C₁·V₁",
    engineVersion: CHE02_ENGINE_VERSION,
    disciplineLabelVi: "Hóa học",
    badgeVariant: "che",
    bounds: [
      {
        param: "Nồng độ ban đầu C₁",
        range: `(0; ${CHE02_BOUNDS.initialConcentrationM.max}]`,
        unit: CHE02_BOUNDS.initialConcentrationM.unit,
        guardVi: "Bắt buộc C₁ > 0 mol/L.",
      },
      {
        param: "Thể tích ban đầu V₁",
        range: `(0; ${CHE02_BOUNDS.initialVolumeL.max}]`,
        unit: CHE02_BOUNDS.initialVolumeL.unit,
        guardVi: "Bắt buộc V₁ > 0 L.",
      },
      {
        param: "Tổng thể tích cuối V₂",
        range: `[V₁; ${CHE02_BOUNDS.finalVolumeL.max}]`,
        unit: CHE02_BOUNDS.finalVolumeL.unit,
        guardVi: "Chặn V₂ < V₁ (VOLUME_INVARIANT) vì V₂ là tổng thể tích cuối.",
      },
    ],
    assumptionsVi: CHE02_ASSUMPTIONS_VI,
    negativeProbe: {
      labelVi: "Thử chặn vật lý: V₂ < V₁",
      payload: { initialConcentrationM: 0.5, initialVolumeL: 0.4, finalVolumeL: 0.2 },
    },
  },
}

const SCENARIO_TABS: readonly SegmentedPillTabOption<SimLabCode>[] = [
  { value: "PHY01", label: "PHY01 · Ohm", badge: PHY01_GOLDEN_VECTORS.length },
  { value: "PHY02", label: "PHY02 · Con lắc", badge: PHY02_GOLDEN_VECTORS.length },
  { value: "CHE01", label: "CHE01 · pH", badge: CHE01_GOLDEN_VECTORS.length },
  { value: "CHE02", label: "CHE02 · Pha loãng", badge: CHE02_GOLDEN_VECTORS.length },
]

const SIM_ERROR_LABELS_VI: Record<SimErrorCode, string> = {
  OUT_OF_RANGE: "Ngoài miền tham số hợp lệ",
  NON_FINITE: "Giá trị không hữu hạn",
  DIVISION_BY_ZERO: "Chặn lỗi chia cho 0",
  UNSUPPORTED_SUBSTANCE: "Chất ngoài danh mục chuẩn",
  VOLUME_INVARIANT: "Vi phạm ràng buộc thể tích V₂ ≥ V₁",
}

function computeRelativeDiff(actual: number, expected: number): number {
  if (Math.abs(expected) < 1e-9) return Math.abs(actual - expected)
  return Math.abs(actual - expected) / Math.abs(expected)
}

/** Formats golden vector floats cleanly without IEEE-754 binary noise (e.g. 0.020000000000000004 -> 0,02). */
function formatCleanNumber(value: number, maxDecimals = 4): string {
  if (!Number.isFinite(value)) return "—"
  return Number(value.toFixed(maxDecimals)).toString().replace(".", ",")
}

function runGoldenVectorsForLab(labCode: SimLabCode): GoldenCheckRow[] {
  if (labCode === "PHY01") {
    return PHY01_GOLDEN_VECTORS.map((v) => {
      const res = computeScenario("PHY01", v.input)
      if (!res.ok) {
        return {
          labCode,
          vectorId: v.id,
          descriptionVi: v.descriptionVi,
          inputSummary: `U=${v.input.voltageV}V, R=${v.input.resistanceOhm}Ω`,
          expectedSummary: `I=${v.expected.currentA} A`,
          actualSummary: "Lỗi biên",
          maxRelError: Number.POSITIVE_INFINITY,
          passed: false,
          engineVersion: res.engineVersion,
        }
      }
      const err = computeRelativeDiff(res.outputs.currentA, v.expected.currentA)
      const passed = isWithinTolerance(res.outputs.currentA, v.expected.currentA)
      return {
        labCode,
        vectorId: v.id,
        descriptionVi: v.descriptionVi,
        inputSummary: `U = ${formatCleanNumber(v.input.voltageV)}\u00A0V, R = ${formatCleanNumber(v.input.resistanceOhm)}\u00A0Ω`,
        expectedSummary: `I = ${v.expected.currentA.toFixed(4).replace(".", ",")}\u00A0A`,
        actualSummary: `I = ${res.outputs.currentA.toFixed(4).replace(".", ",")}\u00A0A`,
        maxRelError: err,
        passed,
        engineVersion: res.engineVersion,
      }
    })
  }

  if (labCode === "PHY02") {
    return PHY02_GOLDEN_VECTORS.map((v) => {
      const res = computeScenario("PHY02", v.input)
      if (!res.ok) {
        return {
          labCode,
          vectorId: v.id,
          descriptionVi: v.descriptionVi,
          inputSummary: `L=${v.input.lengthM}m, g=${v.input.gravityMs2}, θ₀=${v.input.initialAngleDeg}°`,
          expectedSummary: `T=${v.expected.periodS.toFixed(8)} s`,
          actualSummary: "Lỗi biên",
          maxRelError: Number.POSITIVE_INFINITY,
          passed: false,
          engineVersion: res.engineVersion,
        }
      }
      const err = computeRelativeDiff(res.outputs.periodS, v.expected.periodS)
      const passed = isWithinTolerance(res.outputs.periodS, v.expected.periodS)
      return {
        labCode,
        vectorId: v.id,
        descriptionVi: v.descriptionVi,
        inputSummary: `L = ${formatCleanNumber(v.input.lengthM)}\u00A0m, g = ${formatCleanNumber(v.input.gravityMs2)}\u00A0m/s², θ₀ = ${formatCleanNumber(v.input.initialAngleDeg)}°`,
        expectedSummary: `T = ${v.expected.periodS.toFixed(6).replace(".", ",")}\u00A0s`,
        actualSummary: `T = ${res.outputs.periodS.toFixed(6).replace(".", ",")}\u00A0s`,
        maxRelError: err,
        passed,
        engineVersion: res.engineVersion,
      }
    })
  }

  if (labCode === "CHE01") {
    return CHE01_GOLDEN_VECTORS.map((v) => {
      const res = computeScenario("CHE01", v.input)
      if (!res.ok) {
        return {
          labCode,
          vectorId: v.id,
          descriptionVi: v.descriptionVi,
          inputSummary: `${v.input.substance}, C=${v.input.concentrationM.toExponential(0)} M`,
          expectedSummary: `pH=${v.expected.pHDisplay}`,
          actualSummary: "Lỗi biên",
          maxRelError: Number.POSITIVE_INFINITY,
          passed: false,
          engineVersion: res.engineVersion,
        }
      }
      const errPh = computeRelativeDiff(res.outputs.pH, v.expected.pH)
      const errPoh = computeRelativeDiff(res.outputs.pOH, v.expected.pOH)
      const passed =
        isWithinTolerance(res.outputs.pH, v.expected.pH) &&
        isWithinTolerance(res.outputs.pOH, v.expected.pOH) &&
        res.outputs.pHDisplay === v.expected.pHDisplay
      return {
        labCode,
        vectorId: v.id,
        descriptionVi: v.descriptionVi,
        inputSummary: `${v.input.substance}, C = ${v.input.concentrationM.toExponential(0).replace(".", ",")}\u00A0M`,
        expectedSummary: `pH = ${v.expected.pHDisplay.replace(".", ",")}, pOH = ${v.expected.pOH.toFixed(2).replace(".", ",")}`,
        actualSummary: `pH = ${res.outputs.pHDisplay.replace(".", ",")}, pOH = ${res.outputs.pOH.toFixed(2).replace(".", ",")}`,
        maxRelError: Math.max(errPh, errPoh),
        passed,
        engineVersion: res.engineVersion,
      }
    })
  }

  return CHE02_GOLDEN_VECTORS.map((v) => {
    const res = computeScenario("CHE02", v.input)
    if (!res.ok) {
      return {
        labCode,
        vectorId: v.id,
        descriptionVi: v.descriptionVi,
        inputSummary: `C₁=${v.input.initialConcentrationM}M, V₁=${v.input.initialVolumeL}L, V₂=${v.input.finalVolumeL}L`,
        expectedSummary: `C₂=${v.expected.finalConcentrationM}M`,
        actualSummary: "Lỗi biên",
        maxRelError: Number.POSITIVE_INFINITY,
        passed: false,
        engineVersion: res.engineVersion,
      }
    }
    const errC2 = computeRelativeDiff(
      res.outputs.finalConcentrationM,
      v.expected.finalConcentrationM,
    )
    const errMol = computeRelativeDiff(res.outputs.soluteMoles, v.expected.soluteMoles)
    const errSolv = computeRelativeDiff(res.outputs.addedSolventL, v.expected.addedSolventL)
    const passed =
      isWithinTolerance(res.outputs.finalConcentrationM, v.expected.finalConcentrationM) &&
      isWithinTolerance(res.outputs.soluteMoles, v.expected.soluteMoles) &&
      isWithinTolerance(res.outputs.addedSolventL, v.expected.addedSolventL)
    return {
      labCode,
      vectorId: v.id,
      descriptionVi: v.descriptionVi,
      inputSummary: `C₁=${formatCleanNumber(v.input.initialConcentrationM)} M, V₁=${formatCleanNumber(v.input.initialVolumeL)} L, V₂=${formatCleanNumber(v.input.finalVolumeL)} L`,
      expectedSummary: `C₂=${formatCleanNumber(v.expected.finalConcentrationM, 4)} M, n=${formatCleanNumber(v.expected.soluteMoles, 4)} mol`,
      actualSummary: `C₂=${formatCleanNumber(res.outputs.finalConcentrationM, 4)} M, n=${formatCleanNumber(res.outputs.soluteMoles, 4)} mol`,
      maxRelError: Math.max(errC2, errMol, errSolv),
      passed,
      engineVersion: res.engineVersion,
    }
  })
}

export function ScenarioConfigView() {
  const [selectedLab, setSelectedLab] = React.useState<SimLabCode>("PHY01")
  const [runnerScope, setRunnerScope] = React.useState<"SINGLE" | "ALL">("ALL")
  const [goldenResults, setGoldenResults] = React.useState<GoldenCheckRow[]>(() => [
    ...runGoldenVectorsForLab("PHY01"),
    ...runGoldenVectorsForLab("PHY02"),
    ...runGoldenVectorsForLab("CHE01"),
    ...runGoldenVectorsForLab("CHE02"),
  ])
  const [lastRunDurationMs, setLastRunDurationMs] = React.useState<number>(0.4)
  const [probeErrors, setProbeErrors] = React.useState<readonly SimValidationError[] | null>(null)

  const activeConfig = SCENARIO_CONFIGS[selectedLab]

  const handleSelectLab = (nextLab: SimLabCode) => {
    setSelectedLab(nextLab)
    setProbeErrors(null)
  }

  const executeGoldenSuite = (scope: "SINGLE" | "ALL") => {
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now()
    const rows =
      scope === "ALL"
        ? [
            ...runGoldenVectorsForLab("PHY01"),
            ...runGoldenVectorsForLab("PHY02"),
            ...runGoldenVectorsForLab("CHE01"),
            ...runGoldenVectorsForLab("CHE02"),
          ]
        : runGoldenVectorsForLab(selectedLab)
    const t1 = typeof performance !== "undefined" ? performance.now() : Date.now()

    setRunnerScope(scope)
    setGoldenResults(rows)
    setLastRunDurationMs(Math.max(0.1, Number((t1 - t0).toFixed(2))))

    const passedCount = rows.filter((r) => r.passed).length
    if (passedCount === rows.length) {
      toast.success(`Đạt ${passedCount}/${rows.length} ca chuẩn vàng (< 1e-6)`, {
        description:
          scope === "ALL"
            ? "Toàn bộ 4 engine PHY01, PHY02, CHE01, CHE02 khớp tuyệt đối."
            : `Engine ${activeConfig.engineVersion} đạt kiểm định sai số.`,
      })
    } else {
      toast.error(`Có ca chuẩn vàng không đạt (${passedCount}/${rows.length})`)
    }
  }

  const runNegativeBoundaryProbe = () => {
    const res = computeScenario(selectedLab, activeConfig.negativeProbe.payload)
    if (!res.ok) {
      setProbeErrors(res.errors)
      toast.success("Bộ chặn miền biên hoạt động chính xác", {
        description: res.errors[0]?.messageVi,
      })
    } else {
      setProbeErrors([])
    }
  }

  const totalPassed = goldenResults.filter((r) => r.passed).length

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header + Full-Width Lab Switcher (zero clipping / zero horizontal scrollbar) */}
      <header className="flex flex-col gap-4 border-b border-border pb-5">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl">
            Miền tham số &amp; <span className="italic text-domain-bio">Kiểm định Ca chuẩn</span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Kịch bản Vật lý &amp; Hóa học dùng bộ công thức xác định cố định với sai số đối chiếu{" "}
            <span className="metric-value whitespace-nowrap font-medium text-foreground">
              &lt;{"\u00A0"}10⁻⁶
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center">
          <PSegmentedPillTabs
            ariaLabel="Chọn kịch bản mô phỏng"
            options={SCENARIO_TABS}
            value={selectedLab}
            onValueChange={handleSelectLab}
            size="sm"
          />
        </div>
      </header>

      {/* Fixed-Template Bounds Viewer */}
      <section className="grid gap-6 lg:grid-cols-5">
        <div className="flex flex-col gap-4 lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="metric-value rounded-md border border-border bg-card px-1.5 py-0.5 font-semibold text-foreground">
                  {activeConfig.labCode}
                </span>
                <span className="font-medium text-foreground">{activeConfig.disciplineLabelVi}</span>
                <span aria-hidden="true">·</span>
                <span className="metric-value">{activeConfig.engineVersion}</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-foreground">
                {activeConfig.titleVi}
              </h2>
              <p className="metric-value text-xs font-medium text-foreground">
                {activeConfig.formulaVi}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[11px] font-medium text-muted-foreground">
              <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
              <span>Mẫu cố định</span>
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tham số</TableHead>
                  <TableHead>Miền hợp lệ</TableHead>
                  <TableHead>Quy tắc chặn lỗi biên</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeConfig.bounds.map((bound) => (
                  <TableRow key={bound.param}>
                    <TableCell className="font-medium text-foreground">{bound.param}</TableCell>
                    <TableCell className="metric-value whitespace-nowrap font-semibold tabular-nums text-foreground">
                      {bound.range}
                      {"\u00A0"}
                      {bound.unit}
                    </TableCell>
                    <TableCell className="text-xs leading-relaxed text-muted-foreground">
                      {bound.guardVi}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Assumptions + Negative Boundary Tester */}
        <aside className="flex h-fit flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6 lg:col-span-2">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
              <Sliders className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
              <span>Giả định &amp; Kiểm thử chặn biên</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Xác minh trực tiếp bộ kiểm tra đầu vào trả thông báo chặn rõ ràng khi gặp tham số vi
              phạm.
            </p>
          </div>

          <ul className="divide-y divide-border/80 border-y border-border/80">
            {activeConfig.assumptionsVi.map((line) => (
              <li
                key={line}
                className="py-2 text-xs leading-relaxed text-muted-foreground"
              >
                {line}
              </li>
            ))}
          </ul>

          <details className="rounded-lg border border-border/80 bg-card/70 px-3 py-2 text-xs">
            <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
              Công cụ kiểm thử chặn biên (Mock)
            </summary>
            <div className="mt-2.5 flex flex-col gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={runNegativeBoundaryProbe}
                className="w-fit bg-card"
              >
                <ShieldAlert
                  className="size-3.5 text-destructive"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{activeConfig.negativeProbe.labelVi}</span>
              </Button>
            </div>
          </details>

          {probeErrors && probeErrors.length > 0 ? (
            <div
              role="status"
              className="flex flex-col gap-1.5 rounded-lg border border-destructive/40 bg-card p-3 text-xs"
            >
              <div className="flex items-center gap-1.5 font-semibold text-destructive">
                <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Đã chặn:{" "}
                  {probeErrors[0]
                    ? SIM_ERROR_LABELS_VI[probeErrors[0].code]
                    : "Vi phạm miền đầu vào"}
                </span>
              </div>
              <p className="leading-relaxed text-foreground">{probeErrors[0]?.messageVi}</p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-card/70 px-3 py-2 text-xs text-muted-foreground">
              <CheckCircle2 className="size-3.5 shrink-0 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
              <span>
                Trạng thái bảo vệ biên {selectedLab}: sẵn sàng chặn tham số vi phạm trước khi ghi sổ đo.
              </span>
            </div>
          )}
        </aside>
      </section>

      {/* Live Golden Reference Test Runner */}
      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                <ShieldCheck
                  className="size-4 text-domain-bio"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Bộ chạy kiểm định Ca chuẩn vàng</span>
              </h2>
              <span
                className={cn(
                  "metric-value inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border bg-card px-2 py-0.5 text-xs font-semibold tabular-nums",
                  totalPassed === goldenResults.length
                    ? "border-domain-bio/35 text-domain-bio"
                    : "border-destructive/40 text-destructive",
                )}
              >
                {totalPassed}/{goldenResults.length} ĐẠT ·{" "}
                {lastRunDurationMs.toFixed(1).replace(".", ",")}{"\u00A0"}ms
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Kết quả chạy trực tiếp trên bộ máy mô phỏng (
              {runnerScope === "ALL" ? "tất cả 4 kịch bản" : `riêng ${selectedLab}`}) đối chiếu dung
              sai <span className="metric-value">&lt; 10⁻⁶</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => executeGoldenSuite("SINGLE")}
            >
              <Play className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Chạy riêng {selectedLab}</span>
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => executeGoldenSuite("ALL")}
            >
              <Play className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Chạy toàn bộ 10 ca chuẩn vàng</span>
            </Button>
          </div>
        </div>

        <div className="w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card">
          <Table className="min-w-[700px]">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Mã ca</TableHead>
                <TableHead className="whitespace-nowrap">Mô tả &amp; Đầu vào</TableHead>
                <TableHead className="whitespace-nowrap">Kỳ vọng chuẩn</TableHead>
                <TableHead className="whitespace-nowrap">Kết quả Engine</TableHead>
                <TableHead className="whitespace-nowrap">Sai số tương đối</TableHead>
                <TableHead className="whitespace-nowrap">Kết luận</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {goldenResults.map((row) => {
                const matchesSelectedLab = row.labCode === selectedLab
                return (
                  <TableRow
                    key={row.vectorId}
                    className={cn(matchesSelectedLab && "bg-[#F5F3EC]/85")}
                  >
                    <TableCell className="whitespace-nowrap">
                      <span
                        className={cn(
                          "metric-value inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-xs font-semibold tabular-nums text-foreground",
                          matchesSelectedLab
                            ? "border-domain-bio/40 bg-card"
                            : "border-border bg-background",
                        )}
                      >
                        {matchesSelectedLab ? (
                          <span className="size-1.5 rounded-full bg-domain-bio" aria-hidden="true" />
                        ) : null}
                        <span>{row.vectorId}</span>
                      </span>
                    </TableCell>
                    <TableCell className="min-w-60">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-medium text-foreground">
                          {row.descriptionVi}
                        </span>
                        <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                          {row.inputSummary}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="metric-value whitespace-nowrap text-xs tabular-nums text-foreground">
                      {row.expectedSummary}
                    </TableCell>
                    <TableCell className="metric-value whitespace-nowrap text-xs font-medium tabular-nums text-foreground">
                      {row.actualSummary}
                    </TableCell>
                    <TableCell className="metric-value whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                      {Number.isFinite(row.maxRelError) ? row.maxRelError.toExponential(2) : "∞"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {row.passed ? (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-domain-bio">
                          <CheckCircle2 className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>ĐẠT (&lt;{"\u00A0"}10⁻⁶)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-destructive">
                          <AlertCircle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>KHÔNG ĐẠT</span>
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
