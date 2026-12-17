import type { Che01Input } from "./che01-ph"
import type { Che02Input } from "./che02-dilution"
import type { Phy01Input } from "./phy01-ohm"
import type { Phy02Input } from "./phy02-pendulum"

export const RELATIVE_TOLERANCE = 1e-6
export const ABSOLUTE_TOLERANCE_NEAR_ZERO = 1e-9

export interface GoldenVector<TIn, TExp> {
  id: string
  descriptionVi: string
  input: TIn
  expected: TExp
}

export const PHY01_GOLDEN_VECTORS: readonly GoldenVector<Phy01Input, { currentA: number }>[] = [
  {
    id: "PHY01-G1",
    descriptionVi: "Ca chuẩn Ch. 2.3: U = 12 V, R = 100 Ω → I = 0,12 A",
    input: { voltageV: 12, resistanceOhm: 100 },
    expected: { currentA: 0.12 },
  },
  {
    id: "PHY01-G2",
    descriptionVi: "Ca biên U = 0 V, R = 1 Ω → I = 0 A",
    input: { voltageV: 0, resistanceOhm: 1 },
    expected: { currentA: 0 },
  },
  {
    id: "PHY01-G3",
    descriptionVi: "Ca biên cực đại U = 24 V, R = 1000 Ω → I = 0,024 A",
    input: { voltageV: 24, resistanceOhm: 1000 },
    expected: { currentA: 0.024 },
  },
]

export const PHY02_GOLDEN_VECTORS: readonly GoldenVector<Phy02Input, { periodS: number }>[] = [
  {
    id: "PHY02-G1",
    descriptionVi: "Ca chuẩn Ch. 2.3: L = 1,0 m, g = 9,81 m/s², θ₀ = 5° → T ≈ 2,00606668 s",
    input: { lengthM: 1.0, gravityMs2: 9.81, initialAngleDeg: 5 },
    expected: { periodS: 2 * Math.PI * Math.sqrt(1.0 / 9.81) },
  },
  {
    id: "PHY02-G2",
    descriptionVi: "Ca biên: L = 0,1 m, g = 10,0 m/s², θ₀ = 10° → T = 0,2π ≈ 0,62831853 s",
    input: { lengthM: 0.1, gravityMs2: 10.0, initialAngleDeg: 10 },
    expected: { periodS: 2 * Math.PI * 0.1 },
  },
]

export const CHE01_GOLDEN_VECTORS: readonly GoldenVector<
  Che01Input,
  { pH: number; pOH: number; pHDisplay: string }
>[] = [
  {
    id: "CHE01-G1",
    descriptionVi: "Ca chuẩn Ch. 2.3: HCl 10⁻³ M tại 25 °C → pH = 3,00",
    input: { substance: "HCl", concentrationM: 1e-3, temperatureC: 25 },
    expected: { pH: 3, pOH: 11, pHDisplay: "3.00" },
  },
  {
    id: "CHE01-G2",
    descriptionVi: "Ca chuẩn Ch. 2.3: NaOH 10⁻³ M tại 25 °C → pH = 11,00",
    input: { substance: "NaOH", concentrationM: 1e-3, temperatureC: 25 },
    expected: { pH: 11, pOH: 3, pHDisplay: "11.00" },
  },
  {
    id: "CHE01-G3",
    descriptionVi: "Ca biên HCl 10⁻⁵ M → pH = 5,00",
    input: { substance: "HCl", concentrationM: 1e-5, temperatureC: 25 },
    expected: { pH: 5, pOH: 9, pHDisplay: "5.00" },
  },
]

export const CHE02_GOLDEN_VECTORS: readonly GoldenVector<
  Che02Input,
  { finalConcentrationM: number; soluteMoles: number; addedSolventL: number }
>[] = [
  {
    id: "CHE02-G1",
    descriptionVi: "Ca chuẩn Ch. 2.3: C₁ = 0,1 M, V₁ = 0,1 L, V₂ = 0,5 L → C₂ = 0,02 M",
    input: { initialConcentrationM: 0.1, initialVolumeL: 0.1, finalVolumeL: 0.5 },
    expected: { finalConcentrationM: 0.02, soluteMoles: 0.01, addedSolventL: 0.4 },
  },
  {
    id: "CHE02-G2",
    descriptionVi: "Ca biên không pha thêm nước: V₁ = V₂ = 0,25 L → C₂ = C₁",
    input: { initialConcentrationM: 1.0, initialVolumeL: 0.25, finalVolumeL: 0.25 },
    expected: { finalConcentrationM: 1.0, soluteMoles: 0.25, addedSolventL: 0 },
  },
]

export function isWithinTolerance(actual: number, expected: number): boolean {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false
  if (Math.abs(expected) < ABSOLUTE_TOLERANCE_NEAR_ZERO) {
    return Math.abs(actual - expected) <= ABSOLUTE_TOLERANCE_NEAR_ZERO
  }
  return Math.abs(actual - expected) / Math.abs(expected) < RELATIVE_TOLERANCE
}
