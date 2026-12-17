export type SimErrorCode =
  | "OUT_OF_RANGE"
  | "NON_FINITE"
  | "DIVISION_BY_ZERO"
  | "UNSUPPORTED_SUBSTANCE"
  | "VOLUME_INVARIANT"

export interface SimValidationError {
  field: string
  code: SimErrorCode
  messageVi: string
}

export type SimComputeResult<TOut> =
  | {
      ok: true
      engineVersion: string
      outputs: TOut
      assumptionsVi: readonly string[]
    }
  | {
      ok: false
      engineVersion: string
      errors: readonly SimValidationError[]
    }

export type SimLabCode = "PHY01" | "PHY02" | "CHE01" | "CHE02"

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}
