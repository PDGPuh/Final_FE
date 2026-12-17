import { describe, expect, it } from "vitest"
import {
  CHE01_GOLDEN_VECTORS,
  CHE02_GOLDEN_VECTORS,
  PHY01_GOLDEN_VECTORS,
  PHY02_GOLDEN_VECTORS,
  computeChe01Ph,
  computeChe02Dilution,
  computePhy01Ohm,
  computePhy02Pendulum,
  computeScenario,
  evaluatePendulumAngleDeg,
  isWithinTolerance,
} from "@/engines/sim"

describe("PHY01 — Định luật Ohm (I = U / R)", () => {
  it("matches all golden reference vectors within < 1e-6 relative tolerance (NFR03/AT03)", () => {
    for (const vec of PHY01_GOLDEN_VECTORS) {
      const res = computePhy01Ohm(vec.input)
      expect(res.ok).toBe(true)
      if (res.ok) {
        expect(isWithinTolerance(res.outputs.currentA, vec.expected.currentA)).toBe(true)
      }
    }
  })

  it("blocks R = 0, negative values, out-of-range U/R, and NaN/Infinity (BR06/AT03)", () => {
    const rZero = computePhy01Ohm({ voltageV: 12, resistanceOhm: 0 })
    expect(rZero.ok).toBe(false)
    if (!rZero.ok) {
      expect(rZero.errors[0]?.code).toBe("DIVISION_BY_ZERO")
    }

    expect(computePhy01Ohm({ voltageV: -1, resistanceOhm: 100 }).ok).toBe(false)
    expect(computePhy01Ohm({ voltageV: 25, resistanceOhm: 100 }).ok).toBe(false)
    expect(computePhy01Ohm({ voltageV: 12, resistanceOhm: 1001 }).ok).toBe(false)
    expect(computePhy01Ohm({ voltageV: Number.NaN, resistanceOhm: 100 }).ok).toBe(false)
    expect(computePhy01Ohm({ voltageV: 12, resistanceOhm: Number.POSITIVE_INFINITY }).ok).toBe(false)
  })
})

describe("PHY02 — Con lắc đơn lý tưởng (T = 2π√(L/g))", () => {
  it("matches all small-angle golden vectors within < 1e-6 tolerance (AT04)", () => {
    for (const vec of PHY02_GOLDEN_VECTORS) {
      const res = computePhy02Pendulum(vec.input)
      expect(res.ok).toBe(true)
      if (res.ok) {
        expect(isWithinTolerance(res.outputs.periodS, vec.expected.periodS)).toBe(true)
      }
    }
    const base = computePhy02Pendulum({ lengthM: 1, gravityMs2: 9.81, initialAngleDeg: 5 })
    expect(base.ok).toBe(true)
    if (base.ok) {
      expect(base.outputs.periodS).toBeCloseTo(2.006, 3)
    }
  })

  it("evaluates analytical small-angle cosine trajectory θ(t)", () => {
    const input = { lengthM: 1.0, gravityMs2: 9.81, initialAngleDeg: 6 }
    const res = computePhy02Pendulum(input)
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(evaluatePendulumAngleDeg(input, 0)).toBeCloseTo(6, 6)
      expect(evaluatePendulumAngleDeg(input, res.outputs.periodS / 2)).toBeCloseTo(-6, 6)
      expect(evaluatePendulumAngleDeg(input, res.outputs.periodS)).toBeCloseTo(6, 6)
    }
    // Guards invalid/non-finite parameters without returning NaN or Infinity
    expect(evaluatePendulumAngleDeg({ lengthM: 0, gravityMs2: 9.81, initialAngleDeg: 5 }, 1)).toBe(5)
    expect(evaluatePendulumAngleDeg({ lengthM: -1, gravityMs2: 9.81, initialAngleDeg: 5 }, 1)).toBe(5)
    expect(evaluatePendulumAngleDeg({ lengthM: 1, gravityMs2: -9.81, initialAngleDeg: 5 }, 1)).toBe(5)
    expect(evaluatePendulumAngleDeg({ lengthM: 1, gravityMs2: 9.81, initialAngleDeg: Number.NaN }, 1)).toBe(0)
  })

  it("blocks large angles (> 10°), zero angle, and out-of-range L/g (BR06/AT04)", () => {
    expect(computePhy02Pendulum({ lengthM: 1, gravityMs2: 9.81, initialAngleDeg: 11 }).ok).toBe(false)
    expect(computePhy02Pendulum({ lengthM: 1, gravityMs2: 9.81, initialAngleDeg: 0 }).ok).toBe(false)
    expect(computePhy02Pendulum({ lengthM: 0.05, gravityMs2: 9.81, initialAngleDeg: 5 }).ok).toBe(false)
    expect(computePhy02Pendulum({ lengthM: 1, gravityMs2: 0, initialAngleDeg: 5 }).ok).toBe(false)
  })
})

describe("CHE01 — pH dung dịch lý tưởng tại 25 °C (HCl / NaOH)", () => {
  it("matches all golden vectors and formats pH to 2 decimal places (AT05)", () => {
    for (const vec of CHE01_GOLDEN_VECTORS) {
      const res = computeChe01Ph(vec.input)
      expect(res.ok).toBe(true)
      if (res.ok) {
        expect(isWithinTolerance(res.outputs.pH, vec.expected.pH)).toBe(true)
        expect(res.outputs.pHDisplay).toBe(vec.expected.pHDisplay)
      }
    }
  })

  it("blocks C = 0, near-neutral C < 1e-5, unlisted acids/bases, and non-25°C (BR07/AT05)", () => {
    expect(computeChe01Ph({ substance: "HCl", concentrationM: 0 }).ok).toBe(false)
    expect(computeChe01Ph({ substance: "HCl", concentrationM: 1e-6 }).ok).toBe(false)
    expect(computeChe01Ph({ substance: "NaOH", concentrationM: 0.1 }).ok).toBe(false)

    const weakAcid = computeChe01Ph({ substance: "CH3COOH", concentrationM: 1e-3 })
    expect(weakAcid.ok).toBe(false)
    if (!weakAcid.ok) {
      expect(weakAcid.errors[0]?.code).toBe("UNSUPPORTED_SUBSTANCE")
    }
    expect(computeChe01Ph({ substance: "HCl", concentrationM: 1e-3, temperatureC: 50 }).ok).toBe(false)
  })
})

describe("CHE02 — Pha loãng dung dịch (C1·V1 = C2·V2)", () => {
  it("matches golden vectors and preserves solute moles (AT05)", () => {
    for (const vec of CHE02_GOLDEN_VECTORS) {
      const res = computeChe02Dilution(vec.input)
      expect(res.ok).toBe(true)
      if (res.ok) {
        expect(
          isWithinTolerance(res.outputs.finalConcentrationM, vec.expected.finalConcentrationM),
        ).toBe(true)
        expect(isWithinTolerance(res.outputs.soluteMoles, vec.expected.soluteMoles)).toBe(true)
        expect(isWithinTolerance(res.outputs.addedSolventL, vec.expected.addedSolventL)).toBe(true)
      }
    }
  })

  it("blocks V2 < V1, V1 <= 0, and C1 <= 0 (BR06/AT05)", () => {
    const smallerV2 = computeChe02Dilution({
      initialConcentrationM: 0.1,
      initialVolumeL: 0.5,
      finalVolumeL: 0.2,
    })
    expect(smallerV2.ok).toBe(false)
    if (!smallerV2.ok) {
      expect(smallerV2.errors[0]?.code).toBe("VOLUME_INVARIANT")
    }
    expect(computeScenario("CHE02", { initialConcentrationM: 0, initialVolumeL: 0.1, finalVolumeL: 0.5 }).ok).toBe(
      false,
    )
  })
})
