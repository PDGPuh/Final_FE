export * from "./types"
export * from "./phy01-ohm"
export * from "./phy02-pendulum"
export * from "./che01-ph"
export * from "./che02-dilution"
export * from "./golden-vectors"

import { computeChe01Ph, type Che01Input, type Che01Output } from "./che01-ph"
import { computeChe02Dilution, type Che02Input, type Che02Output } from "./che02-dilution"
import { computePhy01Ohm, type Phy01Input, type Phy01Output } from "./phy01-ohm"
import { computePhy02Pendulum, type Phy02Input, type Phy02Output } from "./phy02-pendulum"
import type { SimComputeResult, SimLabCode } from "./types"

export type ScenarioInputMap = {
  PHY01: Partial<Phy01Input>
  PHY02: Partial<Phy02Input>
  CHE01: Partial<Che01Input>
  CHE02: Partial<Che02Input>
}

export type ScenarioOutputMap = {
  PHY01: Phy01Output
  PHY02: Phy02Output
  CHE01: Che01Output
  CHE02: Che02Output
}

export function computeScenario<K extends SimLabCode>(
  labCode: K,
  inputs: ScenarioInputMap[K],
): SimComputeResult<ScenarioOutputMap[K]> {
  switch (labCode) {
    case "PHY01":
      return computePhy01Ohm(inputs as Partial<Phy01Input>) as SimComputeResult<
        ScenarioOutputMap[K]
      >
    case "PHY02":
      return computePhy02Pendulum(inputs as Partial<Phy02Input>) as SimComputeResult<
        ScenarioOutputMap[K]
      >
    case "CHE01":
      return computeChe01Ph(inputs as Partial<Che01Input>) as SimComputeResult<
        ScenarioOutputMap[K]
      >
    case "CHE02":
      return computeChe02Dilution(inputs as Partial<Che02Input>) as SimComputeResult<
        ScenarioOutputMap[K]
      >
  }
}
