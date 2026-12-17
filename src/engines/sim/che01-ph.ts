import { z } from "zod"
import { isFiniteNumber, type SimComputeResult, type SimValidationError } from "./types"

export const CHE01_ENGINE_VERSION = "che01-ph25-v1.0.0"

export const CHE01_SUPPORTED_SUBSTANCES = ["HCl", "NaOH"] as const
export type Che01Substance = (typeof CHE01_SUPPORTED_SUBSTANCES)[number]

export const CHE01_BOUNDS = {
  concentrationM: { min: 1e-5, max: 1e-2, unit: "mol/L" },
  temperatureC: 25,
} as const

export const CHE01_ASSUMPTIONS_VI = [
  "Mô hình dung dịch lý tưởng tại 25 °C: pH = −log₁₀[H⁺], pH + pOH = 14.",
  "Chỉ hỗ trợ dung dịch đơn chất HCl (axit mạnh đơn chức) hoặc NaOH (bazơ mạnh đơn chức) với C ∈ [10⁻⁵; 10⁻²] mol/L.",
  "Không hỗ trợ C = 0, axit/bazơ yếu, vùng quá loãng sát trung tính hoặc trộn hỗn hợp nhiều chất.",
] as const

export const che01InputSchema = z.object({
  substance: z.enum(CHE01_SUPPORTED_SUBSTANCES),
  concentrationM: z
    .number()
    .finite()
    .min(CHE01_BOUNDS.concentrationM.min)
    .max(CHE01_BOUNDS.concentrationM.max),
  temperatureC: z.literal(CHE01_BOUNDS.temperatureC).optional(),
})

export interface Che01Input {
  substance: string
  concentrationM: number
  temperatureC?: number
}

export interface Che01Output {
  substance: Che01Substance
  temperatureC: 25
  pH: number
  pOH: number
  pHDisplay: string
  hPlusM: number
  ohMinusM: number
  classificationVi: "Axit mạnh" | "Bazơ mạnh"
}

export function computeChe01Ph(raw: Partial<Che01Input>): SimComputeResult<Che01Output> {
  const errors: SimValidationError[] = []
  const sub = raw.substance
  const conc = raw.concentrationM
  const temp = raw.temperatureC ?? CHE01_BOUNDS.temperatureC

  if (sub !== "HCl" && sub !== "NaOH") {
    errors.push({
      field: "substance",
      code: "UNSUPPORTED_SUBSTANCE",
      messageVi:
        "Chỉ hỗ trợ dung dịch HCl hoặc NaOH đơn chức. Các chất ngoài danh mục bị từ chối và không suy đoán bằng AI.",
    })
  }

  if (!isFiniteNumber(conc)) {
    errors.push({
      field: "concentrationM",
      code: "NON_FINITE",
      messageVi: "Nồng độ mol C phải là số hữu hạn hợp lệ.",
    })
  } else if (conc <= 0) {
    errors.push({
      field: "concentrationM",
      code: "OUT_OF_RANGE",
      messageVi: "Không chấp nhận nồng độ C ≤ 0 mol/L (log₁₀(0) không xác định).",
    })
  } else if (
    conc < CHE01_BOUNDS.concentrationM.min ||
    conc > CHE01_BOUNDS.concentrationM.max
  ) {
    errors.push({
      field: "concentrationM",
      code: "OUT_OF_RANGE",
      messageVi: "Nồng độ C phải nằm trong [10⁻⁵; 10⁻²] mol/L (tránh vùng sát trung tính và dung dịch đặc).",
    })
  }

  if (!isFiniteNumber(temp) || temp !== CHE01_BOUNDS.temperatureC) {
    errors.push({
      field: "temperatureC",
      code: "OUT_OF_RANGE",
      messageVi: "Kịch bản pH cố định tại nhiệt độ chuẩn 25 °C (Kw = 10⁻¹⁴).",
    })
  }

  if (errors.length > 0) {
    return { ok: false, engineVersion: CHE01_ENGINE_VERSION, errors }
  }

  const parsed = che01InputSchema.parse({
    substance: sub,
    concentrationM: conc,
    temperatureC: CHE01_BOUNDS.temperatureC,
  })

  if (parsed.substance === "HCl") {
    const hPlusM = parsed.concentrationM
    const pH = -Math.log10(hPlusM)
    const pOH = 14 - pH
    const ohMinusM = 10 ** -pOH
    return {
      ok: true,
      engineVersion: CHE01_ENGINE_VERSION,
      outputs: {
        substance: "HCl",
        temperatureC: 25,
        pH,
        pOH,
        pHDisplay: pH.toFixed(2),
        hPlusM,
        ohMinusM,
        classificationVi: "Axit mạnh",
      },
      assumptionsVi: CHE01_ASSUMPTIONS_VI,
    }
  }

  const ohMinusM = parsed.concentrationM
  const pOH = -Math.log10(ohMinusM)
  const pH = 14 - pOH
  const hPlusM = 10 ** -pH
  return {
    ok: true,
    engineVersion: CHE01_ENGINE_VERSION,
    outputs: {
      substance: "NaOH",
      temperatureC: 25,
      pH,
      pOH,
      pHDisplay: pH.toFixed(2),
      hPlusM,
      ohMinusM,
      classificationVi: "Bazơ mạnh",
    },
    assumptionsVi: CHE01_ASSUMPTIONS_VI,
  }
}
