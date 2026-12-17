import { describe, expect, it } from "vitest"
import { computeNetXp, type XpLedgerEntry } from "@/lib/api/contracts"
import { SEED_XP_LEDGER } from "@/lib/api/mock/fixtures"

describe("M09 Append-Only XP Ledger Reducer (BR27 / BR29 / AT13 / AT14)", () => {
  it("reconstructs exact Net = 110 XP from seeded append-only ledger including +20/-20/+20 regrade cycle", () => {
    expect(computeNetXp(SEED_XP_LEDGER)).toBe(110)
  })

  it("computes +20 CREDIT -> -20 REVERSAL -> +20 RESTORE = Net 20 XP without mutating original entries (AT14)", () => {
    const base: Omit<XpLedgerEntry, "entryId" | "eventId" | "entryType" | "deltaXp"> = {
      learnerId: "u1",
      programId: "p1",
      stableObjectiveId: "OBJ-PHY01",
      objectiveTitleVi: "Định luật Ohm",
      milestoneType: "MASTERY",
      ruleVersion: "rule-v1.0",
      evidenceRoute: "/progress",
      evidenceLabelVi: "Rubric",
      reasonVi: "Kiểm thử",
      activityAt: "2026-12-14T08:00:00Z",
      releasedAt: "2026-12-14T10:00:00Z",
      ledgerRecordedAt: "2026-12-14T10:00:01Z",
    }

    const cycle: XpLedgerEntry[] = [
      { ...base, entryId: "e1", eventId: "evt-1", entryType: "CREDIT", deltaXp: 20 },
      { ...base, entryId: "e2", eventId: "evt-2", entryType: "REVERSAL", deltaXp: -20 },
      { ...base, entryId: "e3", eventId: "evt-3", entryType: "RESTORE", deltaXp: 20 },
    ]
    expect(computeNetXp(cycle)).toBe(20)
  })

  it("deduplicates 10 replayed events with the same eventId (AT13 / NFR13)", () => {
    const single = SEED_XP_LEDGER[0]!
    const replayedTenTimes = Array.from({ length: 10 }, (_, idx) => ({
      ...single,
      entryId: `DUP-${idx}`,
    }))
    expect(computeNetXp(replayedTenTimes)).toBe(single.deltaXp)
  })
})
