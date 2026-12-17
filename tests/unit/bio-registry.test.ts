import { describe, expect, it } from "vitest"
import {
  BIO_CELL_ASSETS,
  detectWebGLSupport,
  validateBioStructureMapping,
} from "@/engines/bio3d"

describe("src/engines/bio3d — Stable Structure Registry (BR05 / AT02)", () => {
  it("validates canonical BIO01 and BIO02 1:1 structure_id <-> mesh_node_id mappings", () => {
    for (const labCode of ["BIO01", "BIO02"] as const) {
      const asset = BIO_CELL_ASSETS[labCode]
      const meshNodes = asset.structures.map((s) => s.meshNodeId)
      const res = validateBioStructureMapping(meshNodes, asset.structures)
      expect(res.valid).toBe(true)
      expect(res.issues).toHaveLength(0)
      expect(res.structureToMesh.size).toBe(asset.structures.length)
    }
  })

  it("detects missing mesh nodes and duplicate structure/mesh IDs (AT02)", () => {
    const structures = BIO_CELL_ASSETS.BIO01.structures
    const incompleteMeshNodes = structures.slice(1).map((s) => s.meshNodeId)
    const missingRes = validateBioStructureMapping(incompleteMeshNodes, structures)
    expect(missingRes.valid).toBe(false)
    expect(missingRes.issues.some((i) => i.code === "MISSING_MESH_NODE")).toBe(true)

    const dupStructures = [structures[0]!, structures[0]!]
    const dupRes = validateBioStructureMapping(
      structures.map((s) => s.meshNodeId),
      dupStructures,
    )
    expect(dupRes.valid).toBe(false)
    expect(dupRes.issues.some((i) => i.code === "DUPLICATE_STRUCTURE_ID")).toBe(true)
  })

  it("keeps finite camera/target vectors and distinct BIO01/BIO02 ER-04 focus targets", () => {
    for (const labCode of ["BIO01", "BIO02"] as const) {
      const asset = BIO_CELL_ASSETS[labCode]
      for (const item of asset.structures) {
        expect(item.cameraPos.every((v) => Number.isFinite(v))).toBe(true)
        expect(item.targetPos.every((v) => Number.isFinite(v))).toBe(true)
        expect(item.colorHex).toMatch(/^#[0-9A-Fa-f]{6}$/)
      }
    }
    const bio01Er = BIO_CELL_ASSETS.BIO01.structures.find((s) => s.structureId === "ER-04")
    const bio02Er = BIO_CELL_ASSETS.BIO02.structures.find((s) => s.structureId === "ER-04")
    expect(bio01Er?.targetPos[0]).toBeGreaterThan(0)
    expect(bio02Er?.targetPos[0]).toBeGreaterThan(0)
    expect(bio01Er?.targetPos[2]).not.toBe(bio02Er?.targetPos[2])

    // Mitochondria color must be visually distinct from Chloroplast emerald (#82)
    const mito = BIO_CELL_ASSETS.BIO02.structures.find((s) => s.structureId === "MIT-02")
    const chloro = BIO_CELL_ASSETS.BIO02.structures.find((s) => s.structureId === "CHL-02")
    expect(mito?.colorHex).toBe("#EA580C")
    expect(mito?.colorHex).not.toBe(chloro?.colorHex)
  })

  it("checks WebGL capability safely without throwing in JSDOM", () => {
    const report = detectWebGLSupport()
    expect(typeof report.supported).toBe("boolean")
    expect(["webgl2", "webgl1", "none"]).toContain(report.version)
  })
})
