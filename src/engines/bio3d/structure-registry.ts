import type { BioOrganelleMetadata } from "./cell-data"

export interface StructureMappingIssue {
  code:
    | "DUPLICATE_STRUCTURE_ID"
    | "DUPLICATE_MESH_NODE_ID"
    | "MISSING_MESH_NODE"
    | "EMPTY_STRUCTURE_ID"
  structureId: string
  meshNodeId: string
  messageVi: string
}

export interface BioStructureValidationResult {
  valid: boolean
  issues: readonly StructureMappingIssue[]
  structureToMesh: ReadonlyMap<string, string>
  meshToStructure: ReadonlyMap<string, BioOrganelleMetadata>
}

/**
 * Enforces BR05 & AT02: 1:1 unique bidirectional mapping between stable structure_id and GLB mesh_node_id.
 * Blocks authoring publication if any duplicate or unmapped mesh exists.
 */
export function validateBioStructureMapping(
  sceneMeshNodeIds: readonly string[],
  structures: readonly BioOrganelleMetadata[],
): BioStructureValidationResult {
  const issues: StructureMappingIssue[] = []
  const sceneSet = new Set(sceneMeshNodeIds)
  const structureToMesh = new Map<string, string>()
  const meshToStructure = new Map<string, BioOrganelleMetadata>()

  for (const item of structures) {
    if (!item.structureId.trim()) {
      issues.push({
        code: "EMPTY_STRUCTURE_ID",
        structureId: item.structureId,
        meshNodeId: item.meshNodeId,
        messageVi: `Bào quan "${item.nameVi}" thiếu mã structure_id hợp lệ.`,
      })
      continue
    }

    if (structureToMesh.has(item.structureId)) {
      issues.push({
        code: "DUPLICATE_STRUCTURE_ID",
        structureId: item.structureId,
        meshNodeId: item.meshNodeId,
        messageVi: `Trùng mã định danh "${item.structureId}" (mỗi bào quan phải có mã duy nhất).`,
      })
      continue
    }

    if (meshToStructure.has(item.meshNodeId)) {
      issues.push({
        code: "DUPLICATE_MESH_NODE_ID",
        structureId: item.structureId,
        meshNodeId: item.meshNodeId,
        messageVi: `Nút mesh "${item.meshNodeId}" đã được gán cho một structure_id khác.`,
      })
      continue
    }

    if (!sceneSet.has(item.meshNodeId)) {
      issues.push({
        code: "MISSING_MESH_NODE",
        structureId: item.structureId,
        meshNodeId: item.meshNodeId,
        messageVi: `Không tìm thấy nút 3D "${item.meshNodeId}" trong tệp mô hình — không thể xuất bản.`,
      })
      continue
    }

    structureToMesh.set(item.structureId, item.meshNodeId)
    meshToStructure.set(item.meshNodeId, item)
  }

  return {
    valid: issues.length === 0,
    issues,
    structureToMesh,
    meshToStructure,
  }
}
