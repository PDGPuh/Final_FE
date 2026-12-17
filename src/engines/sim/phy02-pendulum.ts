import { z } from "zod"
import { isFiniteNumber, type SimComputeResult, type SimValidationError } from "./types"

export const PHY02_ENGINE_VERSION = "phy02-pendulum-v1.0.0"

export const PHY02_BOUNDS = {
  lengthM: { min: 0.1, max: 3.0, unit: "m" },
  gravityMs2: { min: 1.0, max: 20.0, unit: "m/s²" },
  initialAngleDeg: { min: 1, max: 10, unit: "°" },
} as const

export const PHY02_ASSUMPTIONS_VI = [
  "Công thức xấp xỉ góc nhỏ: T = 2π√(L/g), θ(t) = θ₀·cos(√(g/L)·t).",
  "Miền cho phép: L ∈ [0,1; 3,0] m, g ∈ [1,0; 20,0] m/s², biên độ góc θ₀ ∈ [1°; 10°].",
  "Dây mảnh không giãn, vật nặng chất điểm, bỏ qua ma sát và lực cản không khí; không áp dụng cho góc lớn.",
] as const

export const phy02InputSchema = z.object({
  lengthM: z.number().finite().min(PHY02_BOUNDS.lengthM.min).max(PHY02_BOUNDS.lengthM.max),
  gravityMs2: z
    .number()
    .finite()
    .min(PHY02_BOUNDS.gravityMs2.min)
    .max(PHY02_BOUNDS.gravityMs2.max),
  initialAngleDeg: z
    .number()
    .finite()
    .min(PHY02_BOUNDS.initialAngleDeg.min)
    .max(PHY02_BOUNDS.initialAngleDeg.max),
})

export interface Phy02Input {
  lengthM: number
  gravityMs2: number
  initialAngleDeg: number
}

export interface Phy02Output {
  periodS: number
  frequencyHz: number
  omegaRadS: number
  maxSpeedMs: number
}

export function computePhy02Pendulum(raw: Partial<Phy02Input>): SimComputeResult<Phy02Output> {
  const errors: SimValidationError[] = []
  const l = raw.lengthM
  const g = raw.gravityMs2
  const theta0 = raw.initialAngleDeg

  if (!isFiniteNumber(l)) {
    errors.push({
      field: "lengthM",
      code: "NON_FINITE",
      messageVi: "Chiều dài dây L phải là số hữu hạn hợp lệ.",
    })
  } else if (l < PHY02_BOUNDS.lengthM.min || l > PHY02_BOUNDS.lengthM.max) {
    errors.push({
      field: "lengthM",
      code: "OUT_OF_RANGE",
      messageVi: `Chiều dài dây L phải nằm trong [0,1; 3,0] m.`,
    })
  }

  if (!isFiniteNumber(g)) {
    errors.push({
      field: "gravityMs2",
      code: "NON_FINITE",
      messageVi: "Gia tốc trọng trường g phải là số hữu hạn hợp lệ.",
    })
  } else if (g === 0) {
    errors.push({
      field: "gravityMs2",
      code: "DIVISION_BY_ZERO",
      messageVi: "Gia tốc trọng trường g không được bằng 0 m/s².",
    })
  } else if (g < PHY02_BOUNDS.gravityMs2.min || g > PHY02_BOUNDS.gravityMs2.max) {
    errors.push({
      field: "gravityMs2",
      code: "OUT_OF_RANGE",
      messageVi: `Gia tốc trọng trường g phải nằm trong [1,0; 20,0] m/s².`,
    })
  }

  if (!isFiniteNumber(theta0)) {
    errors.push({
      field: "initialAngleDeg",
      code: "NON_FINITE",
      messageVi: "Biên độ góc θ₀ phải là số hữu hạn hợp lệ.",
    })
  } else if (
    theta0 < PHY02_BOUNDS.initialAngleDeg.min ||
    theta0 > PHY02_BOUNDS.initialAngleDeg.max
  ) {
    errors.push({
      field: "initialAngleDeg",
      code: "OUT_OF_RANGE",
      messageVi: "Biên độ góc θ₀ phải nằm trong [1°; 10°] để đảm bảo điều kiện xấp xỉ góc nhỏ.",
    })
  }

  if (errors.length > 0) {
    return { ok: false, engineVersion: PHY02_ENGINE_VERSION, errors }
  }

  const parsed = phy02InputSchema.parse({
    lengthM: l,
    gravityMs2: g,
    initialAngleDeg: theta0,
  })
  const omegaRadS = Math.sqrt(parsed.gravityMs2 / parsed.lengthM)
  const periodS = (2 * Math.PI) / omegaRadS
  const frequencyHz = 1 / periodS
  const theta0Rad = (parsed.initialAngleDeg * Math.PI) / 180
  const maxSpeedMs = omegaRadS * parsed.lengthM * theta0Rad

  return {
    ok: true,
    engineVersion: PHY02_ENGINE_VERSION,
    outputs: { periodS, frequencyHz, omegaRadS, maxSpeedMs },
    assumptionsVi: PHY02_ASSUMPTIONS_VI,
  }
}

/**
 * Analytical small-angle displacement θ(t) in degrees so FPS fluctuations never drift physical period.
 */
export function evaluatePendulumAngleDeg(
  input: Phy02Input,
  timeSec: number,
): number {
  const safeInitial = Number.isFinite(input.initialAngleDeg) ? input.initialAngleDeg : 0
  if (
    safeInitial === 0 ||
    !Number.isFinite(timeSec) ||
    !Number.isFinite(input.lengthM) ||
    !Number.isFinite(input.gravityMs2) ||
    input.lengthM <= 0 ||
    input.gravityMs2 < 0
  ) {
    return safeInitial
  }
  const omega = Math.sqrt(input.gravityMs2 / input.lengthM)
  const angle = safeInitial * Math.cos(omega * timeSec)
  return Object.is(angle, -0) ? 0 : angle
}
