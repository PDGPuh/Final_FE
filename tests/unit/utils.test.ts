import { describe, expect, it } from "vitest"
import { cn, formatRelativeTime, formatSI, formatVNDate } from "@/lib/utils"

describe("src/lib/utils", () => {
  it("merges Tailwind classes cleanly via canonical cn()", () => {
    expect(cn("px-4 py-2", "px-6", false && "hidden")).toBe("py-2 px-6")
  })

  it("formats finite SI values and guards NaN/Infinity (BR06/NFR03)", () => {
    expect(formatSI(0.12, "A", { decimals: 2, locale: "en-US" })).toBe("0.12 A")
    expect(formatSI(Number.NaN, "A")).toBe("— A")
    expect(formatSI(Number.POSITIVE_INFINITY, "Ω")).toBe("— Ω")
  })

  it("formats scientific SI notation with Vietnamese comma and Unicode superscripts", () => {
    expect(formatSI(1e-3, "mol/L", { decimals: 1, scientific: true })).toBe("1,0 × 10⁻³ mol/L")
    expect(formatSI(1e-2, "mol/L", { decimals: 1, scientific: true })).toBe("1,0 × 10⁻² mol/L")
    expect(formatSI(1e-11, "M", { decimals: 1, scientific: true })).toBe("1,0 × 10⁻¹¹ M")
    expect(formatSI(2.5e5, "Hz", { decimals: 1, scientific: true })).toBe("2,5 × 10⁵ Hz")
    expect(formatSI(9.999e-4, "mol/L", { decimals: 1, scientific: true })).toBe("1,0 × 10⁻³ mol/L")
    expect(formatSI(0.1, "mol/L", { decimals: 2, scientific: true })).toBe("0,10 mol/L")
    expect(formatSI(0, "mol/L", { decimals: 1, scientific: true })).toBe("0,0 mol/L")
  })

  it("formats Vietnamese dates anchored to Asia/Ho_Chi_Minh (BR34)", () => {
    // 2026-12-16T17:30:00Z is 2026-12-17 00:30 in Asia/Ho_Chi_Minh (UTC+7)
    expect(formatVNDate("2026-12-16T17:30:00Z", { withTime: true })).toBe("00:30 17/12/2026")
  })

  it("formats relative Vietnamese time cleanly", () => {
    const now = Date.parse("2026-12-16T12:00:00Z")
    const fiveMinAgo = Date.parse("2026-12-16T11:55:00Z")
    expect(formatRelativeTime(fiveMinAgo, now)).toContain("5")
  })
})
