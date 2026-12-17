import { z } from "zod"
import { isFiniteNumber, type SimComputeResult, type SimValidationError } from "./types"

export const PHY01_ENGINE_VERSION = "phy01-ohm-v1.0.0"

export const PHY01_BOUNDS = {
  voltageV: { min: 0, max: 24, unit: "V" },
  resistanceOhm: { min: 1, max: 1000, unit: "Ω" },
} as const

export const PHY01_ASSUMPTIONS_VI = [
  "Công thức xác định: I = U / R (điện trở thuần, R > 0).",
  "Miền cho phép: U ∈ [0; 24] V, R ∈ [1; 1.000] Ω.",
  "Mô hình lý tưởng: bỏ qua điện trở dây dẫn, nội trở nguồn và ảnh hưởng nhiệt độ lên điện trở.",
] as const

export const phy01InputSchema = z.object({
  voltageV: z.number().finite().min(PHY01_BOUNDS.voltageV.min).max(PHY01_BOUNDS.voltageV.max),
  resistanceOhm: z
    .number()
    .finite()
    .min(PHY01_BOUNDS.resistanceOhm.min)
    .max(PHY01_BOUNDS.resistanceOhm.max),
})

export interface Phy01Input {
  voltageV: number
  resistanceOhm: number
}

export interface Phy01Output {
  currentA: number
  currentMa: number
  powerW: number
}

export function computePhy01Ohm(raw: Partial<Phy01Input>): SimComputeResult<Phy01Output> {
  const errors: SimValidationError[] = []
  const u = raw.voltageV
  const r = raw.resistanceOhm

  if (!isFiniteNumber(u)) {
    errors.push({
      field: "voltageV",
      code: "NON_FINITE",
      messageVi: "Hiệu điện thế U phải là số hữu hạn hợp lệ.",
    })
  } else if (u < PHY01_BOUNDS.voltageV.min || u > PHY01_BOUNDS.voltageV.max) {
    errors.push({
      field: "voltageV",
      code: "OUT_OF_RANGE",
      messageVi: `Hiệu điện thế U phải nằm trong [${PHY01_BOUNDS.voltageV.min}; ${PHY01_BOUNDS.voltageV.max}] V.`,
    })
  }

  if (!isFiniteNumber(r)) {
    errors.push({
      field: "resistanceOhm",
      code: "NON_FINITE",
      messageVi: "Điện trở R phải là số hữu hạn hợp lệ.",
    })
  } else if (r === 0) {
    errors.push({
      field: "resistanceOhm",
      code: "DIVISION_BY_ZERO",
      messageVi: "Không cho phép điện trở R = 0 Ω (gây chia cho 0 / ngắn mạch).",
    })
  } else if (r < PHY01_BOUNDS.resistanceOhm.min || r > PHY01_BOUNDS.resistanceOhm.max) {
    errors.push({
      field: "resistanceOhm",
      code: "OUT_OF_RANGE",
      messageVi: `Điện trở R phải nằm trong [${PHY01_BOUNDS.resistanceOhm.min}; 1.000] Ω.`,
    })
  }

  if (errors.length > 0) {
    return { ok: false, engineVersion: PHY01_ENGINE_VERSION, errors }
  }

  const parsed = phy01InputSchema.parse({ voltageV: u, resistanceOhm: r })
  const currentA = parsed.voltageV / parsed.resistanceOhm
  const currentMa = currentA * 1000
  const powerW = parsed.voltageV * currentA

  return {
    ok: true,
    engineVersion: PHY01_ENGINE_VERSION,
    outputs: { currentA, currentMa, powerW },
    assumptionsVi: PHY01_ASSUMPTIONS_VI,
  }
}
