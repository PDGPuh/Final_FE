import { z } from "zod"
import { isFiniteNumber, type SimComputeResult, type SimValidationError } from "./types"

export const CHE02_ENGINE_VERSION = "che02-dilution-v1.0.0"

export const CHE02_BOUNDS = {
  initialConcentrationM: { minExclusive: 0, max: 5.0, unit: "mol/L" },
  initialVolumeL: { minExclusive: 0, max: 2.0, unit: "L" },
  finalVolumeL: { max: 5.0, unit: "L" },
} as const

export const CHE02_ASSUMPTIONS_VI = [
  "Định luật bảo toàn số mol chất tan: C₁·V₁ = C₂·V₂ (không xảy ra phản ứng hóa học khi pha loãng).",
  "Đơn vị thống nhất: nồng độ mol/L (M), thể tích lít (L); bắt buộc 0 < V₁ ≤ V₂.",
  "Lưu ý quan trọng: V₂ là tổng thể tích dung dịch sau pha loãng (không phải thể tích nước cất thêm vào).",
] as const

export const che02InputSchema = z
  .object({
    initialConcentrationM: z.number().finite().gt(0).max(CHE02_BOUNDS.initialConcentrationM.max),
    initialVolumeL: z.number().finite().gt(0).max(CHE02_BOUNDS.initialVolumeL.max),
    finalVolumeL: z.number().finite().gt(0).max(CHE02_BOUNDS.finalVolumeL.max),
  })
  .refine((data) => data.finalVolumeL >= data.initialVolumeL, {
    path: ["finalVolumeL"],
    message: "Thể tích cuối V₂ phải lớn hơn hoặc bằng thể tích ban đầu V₁.",
  })

export interface Che02Input {
  initialConcentrationM: number
  initialVolumeL: number
  finalVolumeL: number
}

export interface Che02Output {
  finalConcentrationM: number
  soluteMoles: number
  addedSolventL: number
  dilutionFactor: number
}

export function computeChe02Dilution(raw: Partial<Che02Input>): SimComputeResult<Che02Output> {
  const errors: SimValidationError[] = []
  const c1 = raw.initialConcentrationM
  const v1 = raw.initialVolumeL
  const v2 = raw.finalVolumeL

  if (!isFiniteNumber(c1)) {
    errors.push({
      field: "initialConcentrationM",
      code: "NON_FINITE",
      messageVi: "Nồng độ ban đầu C₁ phải là số hữu hạn hợp lệ.",
    })
  } else if (c1 <= 0 || c1 > CHE02_BOUNDS.initialConcentrationM.max) {
    errors.push({
      field: "initialConcentrationM",
      code: "OUT_OF_RANGE",
      messageVi: `Nồng độ ban đầu C₁ phải lớn hơn 0 và không vượt quá ${CHE02_BOUNDS.initialConcentrationM.max} M.`,
    })
  }

  if (!isFiniteNumber(v1)) {
    errors.push({
      field: "initialVolumeL",
      code: "NON_FINITE",
      messageVi: "Thể tích ban đầu V₁ phải là số hữu hạn hợp lệ.",
    })
  } else if (v1 <= 0 || v1 > CHE02_BOUNDS.initialVolumeL.max) {
    errors.push({
      field: "initialVolumeL",
      code: "OUT_OF_RANGE",
      messageVi: `Thể tích ban đầu V₁ phải lớn hơn 0 và không vượt quá ${CHE02_BOUNDS.initialVolumeL.max} L.`,
    })
  }

  if (!isFiniteNumber(v2)) {
    errors.push({
      field: "finalVolumeL",
      code: "NON_FINITE",
      messageVi: "Thể tích cuối V₂ phải là số hữu hạn hợp lệ.",
    })
  } else if (v2 === 0) {
    errors.push({
      field: "finalVolumeL",
      code: "DIVISION_BY_ZERO",
      messageVi: "Thể tích dung dịch cuối V₂ không được bằng 0 L.",
    })
  } else if (v2 < 0 || v2 > CHE02_BOUNDS.finalVolumeL.max) {
    errors.push({
      field: "finalVolumeL",
      code: "OUT_OF_RANGE",
      messageVi: `Thể tích cuối V₂ phải nằm trong (0; ${CHE02_BOUNDS.finalVolumeL.max}] L.`,
    })
  } else if (isFiniteNumber(v1) && v2 < v1) {
    errors.push({
      field: "finalVolumeL",
      code: "VOLUME_INVARIANT",
      messageVi:
        "Thể tích dung dịch cuối V₂ không thể nhỏ hơn thể tích ban đầu V₁ (V₂ là tổng thể tích sau pha loãng).",
    })
  }

  if (errors.length > 0) {
    return { ok: false, engineVersion: CHE02_ENGINE_VERSION, errors }
  }

  const parsed = che02InputSchema.parse({
    initialConcentrationM: c1,
    initialVolumeL: v1,
    finalVolumeL: v2,
  })

  const soluteMoles = parsed.initialConcentrationM * parsed.initialVolumeL
  const finalConcentrationM = soluteMoles / parsed.finalVolumeL
  const addedSolventL = parsed.finalVolumeL - parsed.initialVolumeL
  const dilutionFactor = parsed.finalVolumeL / parsed.initialVolumeL

  return {
    ok: true,
    engineVersion: CHE02_ENGINE_VERSION,
    outputs: {
      finalConcentrationM,
      soluteMoles,
      addedSolventL,
      dilutionFactor,
    },
    assumptionsVi: CHE02_ASSUMPTIONS_VI,
  }
}
