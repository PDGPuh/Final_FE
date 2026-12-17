"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  FileUp,
  Layers,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import {
  BIO_CELL_ASSETS,
  validateBioStructureMapping,
  type BioLabCode,
  type BioOrganelleMetadata,
  type StructureMappingIssue,
} from "@/engines/bio3d"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

const GLB_MAX_BUDGET_MB = 10

const ASSET_OPTIONS: readonly SegmentedPillTabOption<BioLabCode>[] = [
  { value: "BIO01", label: "BIO01 · Tế bào động vật", badge: "6 nút" },
  { value: "BIO02", label: "BIO02 · Tế bào thực vật", badge: "8 nút" },
]

const MISSING_MESH_SENTINEL = "mesh_unmapped_ghost_node"

const MAPPING_ISSUE_LABELS_VI: Record<StructureMappingIssue["code"], string> = {
  DUPLICATE_STRUCTURE_ID: "Trùng mã định danh cấu trúc",
  DUPLICATE_MESH_NODE_ID: "Trùng nút mô hình 3D",
  MISSING_MESH_NODE: "Thiếu nút mô hình 3D",
  EMPTY_STRUCTURE_ID: "Thiếu mã định danh",
}

export function Asset3dMapperView() {
  const [selectedLab, setSelectedLab] = React.useState<BioLabCode>("BIO01")
  const baseAsset = BIO_CELL_ASSETS[selectedLab]

  const [editableStructures, setEditableStructures] = React.useState<BioOrganelleMetadata[]>(() =>
    baseAsset.structures.map((s) => ({ ...s })),
  )
  const [simulatedSizeMb, setSimulatedSizeMb] = React.useState<number>(baseAsset.fileSizeMb)
  const [uploadedFileMeta, setUploadedFileMeta] = React.useState<{
    name: string
    sizeMb: number
    magicValid: boolean
  } | null>(null)

  const handleSelectLab = (nextLab: BioLabCode) => {
    const asset = BIO_CELL_ASSETS[nextLab]
    setSelectedLab(nextLab)
    setEditableStructures(asset.structures.map((s) => ({ ...s })))
    setSimulatedSizeMb(asset.fileSizeMb)
    setUploadedFileMeta(null)
  }

  const sceneMeshNodeIds = React.useMemo(
    () => baseAsset.structures.map((s) => s.meshNodeId),
    [baseAsset],
  )

  const validation = React.useMemo(
    () => validateBioStructureMapping(sceneMeshNodeIds, editableStructures),
    [sceneMeshNodeIds, editableStructures],
  )

  const isOverBudget = simulatedSizeMb > GLB_MAX_BUDGET_MB
  const budgetPercent = Math.min(100, Math.round((simulatedSizeMb / GLB_MAX_BUDGET_MB) * 100))
  const canPublish = validation.valid && !isOverBudget && (uploadedFileMeta?.magicValid ?? true)

  const issuesByRowIndex = React.useMemo(() => {
    const map = new Map<number, string[]>()
    editableStructures.forEach((row, idx) => {
      const matching = validation.issues
        .filter((i) => i.structureId === row.structureId && i.meshNodeId === row.meshNodeId)
        .map((i) => i.messageVi)
      if (matching.length > 0) map.set(idx, matching)
    })
    return map
  }, [editableStructures, validation.issues])

  const handleReset = () => {
    setEditableStructures(baseAsset.structures.map((s) => ({ ...s })))
    setSimulatedSizeMb(baseAsset.fileSizeMb)
    setUploadedFileMeta(null)
    toast.info("Đã khôi phục ánh xạ 1:1 chuẩn từ gói tài nguyên gốc")
  }

  const injectDuplicateMeshAt02 = () => {
    setEditableStructures((prev) => {
      const firstMesh = prev[0]?.meshNodeId
      if (!firstMesh || prev.length < 2) return prev
      return prev.map((item, idx) => (idx === 1 ? { ...item, meshNodeId: firstMesh } : item))
    })
    toast.warning("Đã mô phỏng lỗi: Trùng nút mô hình 3D", {
      description: "Hai bào quan đang cùng trỏ về một nút mesh — hệ thống chặn xuất bản ngay lập tức.",
    })
  }

  const injectMissingMeshAt02 = () => {
    setEditableStructures((prev) => {
      if (prev.length === 0) return prev
      return prev.map((item, idx) =>
        idx === 0 ? { ...item, meshNodeId: MISSING_MESH_SENTINEL } : item,
      )
    })
    toast.warning("Đã mô phỏng lỗi: Thiếu nút mesh trong tệp GLB", {
      description: `Nút "${MISSING_MESH_SENTINEL}" không tồn tại trong cảnh 3D.`,
    })
  }

  const injectDuplicateStructureId = () => {
    setEditableStructures((prev) => {
      const firstId = prev[0]?.structureId
      if (!firstId || prev.length < 2) return prev
      return prev.map((item, idx) => (idx === 1 ? { ...item, structureId: firstId } : item))
    })
    toast.warning("Đã mô phỏng lỗi: Trùng mã định danh cấu trúc")
  }

  const handleInspectLocalGlb = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const sizeMb = Number((file.size / (1024 * 1024)).toFixed(2))
    let magicValid = false
    try {
      const headerBuffer = await file.slice(0, 4).arrayBuffer()
      const bytes = new Uint8Array(headerBuffer)
      // GLB binary magic header = "glTF" (0x67 0x6C 0x54 0x46)
      magicValid =
        bytes.length >= 4 &&
        bytes[0] === 0x67 &&
        bytes[1] === 0x6c &&
        bytes[2] === 0x54 &&
        bytes[3] === 0x46
    } catch {
      magicValid = false
    }

    setSimulatedSizeMb(sizeMb)
    setUploadedFileMeta({ name: file.name, sizeMb, magicValid })

    if (!magicValid) {
      toast.error("Tệp không có chữ ký nhị phân glTF (.glb) hợp lệ")
    } else if (sizeMb > GLB_MAX_BUDGET_MB) {
      toast.error(`Tệp ${file.name} (${sizeMb} MB) vượt ngân sách dung lượng 10 MB`)
    } else {
      toast.success(`Đã kiểm tra tệp ${file.name} (${sizeMb} MB · chữ ký glTF hợp lệ)`)
    }
    event.target.value = ""
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Kiểm định <span className="italic text-domain-bio">tài sản 3D</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Kiểm tra dung lượng tệp <span className="metric-value whitespace-nowrap">.glb ≤ 10 MB</span> và khớp 1:1 từng bào quan với mô hình 3D.
          </p>
        </div>

        <div className="max-w-full overflow-x-auto">
          <PSegmentedPillTabs
            ariaLabel="Chọn gói tài nguyên Sinh học 3D"
            options={ASSET_OPTIONS}
            value={selectedLab}
            onValueChange={handleSelectLab}
            size="sm"
          />
        </div>
      </header>

      {/* Top Grid: GLB Budget Inspector + Live Validation Gate */}
      <section className="grid gap-6 lg:grid-cols-5">
        {/* GLB Budget Inspector */}
        <div className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6 lg:col-span-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 className="flex items-start gap-2 text-base font-semibold text-foreground">
                <Box className="mt-1 size-4 shrink-0 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                <span>Kiểm định ngân sách tệp GLB ({selectedLab}.glb)</span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Phiên bản gói: <span className="metric-value">{baseAsset.assetVersion}</span> · Dự
                phòng 2D: sơ đồ SVG tương tác
              </p>
            </div>
            <span
              className={cn(
                "metric-value shrink-0 whitespace-nowrap text-xs font-semibold tabular-nums",
                isOverBudget ? "text-destructive" : "text-domain-bio",
              )}
            >
              {simulatedSizeMb.toFixed(1).replace(".", ",")} / {GLB_MAX_BUDGET_MB},0{"\u00A0"}MB
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Mức tiêu thụ ngân sách tải WebGL</span>
              <span
                className={cn(
                  "metric-value whitespace-nowrap font-semibold tabular-nums",
                  isOverBudget ? "text-destructive" : "text-foreground",
                )}
              >
                {budgetPercent}% ({simulatedSizeMb.toFixed(2).replace(".", ",")}{"\u00A0"}MB)
              </span>
            </div>
            <Progress
              value={budgetPercent}
              className={cn(isOverBudget && "[&>div]:bg-destructive")}
            />
            {isOverBudget ? (
              <p role="alert" className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                <AlertTriangle className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Vượt giới hạn tối đa 10,0 MB. Bắt buộc nén lưới Draco hoặc giảm kích thước texture
                  trước khi xuất bản.
                </span>
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Đạt chuẩn tải nhanh trên lớp học web; có sẵn mặt cắt tương tác và sơ đồ SVG dự phòng
                khi thiết bị không có WebGL.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3 border-t border-border/80 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted">
                <FileUp className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Kiểm tra tệp .glb cục bộ</span>
                <input
                  type="file"
                  accept=".glb"
                  className="sr-only"
                  onChange={handleInspectLocalGlb}
                />
              </label>

              <Button type="button" variant="ghost" size="sm" onClick={handleReset}>
                <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Khôi phục chuẩn</span>
              </Button>
            </div>

            <details className="rounded-lg border border-border/80 bg-card/70 px-3 py-2 text-xs">
              <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                Công cụ kiểm thử mô phỏng dung lượng (Mock)
              </summary>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSimulatedSizeMb(baseAsset.fileSizeMb)
                    setUploadedFileMeta(null)
                  }}
                >
                  <span className="metric-value tabular-nums">
                    {baseAsset.fileSizeMb.toFixed(1).replace(".", ",")}{"\u00A0"}MB
                  </span>
                  <span>(Chuẩn)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSimulatedSizeMb(9.4)
                    setUploadedFileMeta(null)
                  }}
                >
                  <span className="metric-value tabular-nums">9,4{"\u00A0"}MB</span>
                  <span>(Cận ngưỡng)</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSimulatedSizeMb(12.6)
                    setUploadedFileMeta(null)
                  }}
                >
                  <span className="metric-value tabular-nums text-destructive">12,6{"\u00A0"}MB</span>
                  <span className="text-destructive">(Vượt 10{"\u00A0"}MB)</span>
                </Button>
              </div>
            </details>
          </div>

          {uploadedFileMeta ? (
            <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs">
              <span className="metric-value truncate text-foreground">
                Tệp đã đọc: {uploadedFileMeta.name} ({uploadedFileMeta.sizeMb} MB)
              </span>
              <span
                className={cn(
                  "font-semibold",
                  uploadedFileMeta.magicValid ? "text-domain-bio" : "text-destructive",
                )}
              >
                {uploadedFileMeta.magicValid ? "Chữ ký glTF hợp lệ" : "Sai chữ ký glTF"}
              </span>
            </div>
          ) : null}
        </div>

        {/* Publish Gate Status Panel */}
        <div
          className={cn(
            "flex flex-col gap-4 rounded-xl border bg-card p-6 lg:col-span-2",
            canPublish ? "border-domain-bio/40" : "border-destructive/45",
          )}
        >
          <div className="flex flex-col gap-1">
            <h2 className="flex items-start gap-2 text-base font-semibold text-foreground">
              {canPublish ? (
                <ShieldCheck
                  className="mt-0.5 size-5 shrink-0 text-domain-bio"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <ShieldAlert
                  className="mt-0.5 size-5 shrink-0 text-destructive"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              )}
              <span>
                {canPublish
                  ? "Gói 3D hợp lệ — Sẵn sàng gắn học liệu"
                  : "Chặn xuất bản tự động — Lỗi ánh xạ hoặc dung lượng"}
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Kết quả đối chiếu tự động từ bộ kiểm định cấu trúc 3D.
            </p>
          </div>

          <div className="grid grid-cols-2 divide-x divide-border border-y border-border py-2.5 text-xs">
            <div className="flex flex-col gap-0.5 pr-3">
              <span className="text-muted-foreground">Ánh xạ hợp lệ</span>
              <span className="metric-value text-base font-semibold tabular-nums text-foreground">
                {validation.structureToMesh.size} / {editableStructures.length}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 pl-3">
              <span className="text-muted-foreground">Lỗi phát hiện</span>
              <span
                className={cn(
                  "metric-value text-base font-semibold tabular-nums",
                  validation.issues.length > 0 ? "text-destructive" : "text-domain-bio",
                )}
              >
                {validation.issues.length}
              </span>
            </div>
          </div>

          {validation.issues.length > 0 ? (
            <ul role="alert" className="divide-y divide-border text-xs">
              {validation.issues.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
                  <span className="font-semibold text-destructive">
                    {MAPPING_ISSUE_LABELS_VI[issue.code]}
                  </span>
                  <span className="leading-relaxed text-foreground">{issue.messageVi}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-start gap-2 text-xs text-muted-foreground">
              <CheckCircle2
                className="mt-0.5 size-4 shrink-0 text-domain-bio"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>
                100% mã cấu trúc khớp duy nhất 1:1 với nút mô hình 3D trong cảnh GLB. Không có xung
                đột hay nút mồ côi.
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button
              type="button"
              variant="default"
              size="sm"
              disabled={!canPublish}
              className="w-full sm:w-auto"
              onClick={() =>
                toast.success("Đã xác nhận bảng ánh xạ 3D đạt chuẩn", {
                  description: `${selectedLab} · ${validation.structureToMesh.size} cấu trúc sẵn sàng cho bước kiểm tra trước khi gửi duyệt.`,
                })
              }
            >
              <span>Xác nhận sẵn sàng xuất bản</span>
            </Button>
            <Button variant="outline" size="sm" asChild className="w-full sm:w-auto">
              <Link href={`/studio/lessons/${selectedLab}/submit-review`}>
                <span>Kiểm tra &amp; Gửi duyệt</span>
                <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Interactive Validation Simulation Controls + Mapping Table */}
      <section className="flex flex-col gap-4 border-t border-border pt-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
              <Layers className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
              <span>Bảng ánh xạ bào quan &amp; nút 3D ({selectedLab})</span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Chỉnh sửa trực tiếp mã cấu trúc hoặc nút mesh để xác minh cơ chế khớp 1:1.
            </p>
          </div>

          <Button type="button" variant="ghost" size="sm" onClick={handleReset} className="w-fit">
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Khôi phục ánh xạ chuẩn</span>
          </Button>
        </div>

        <details className="rounded-xl border border-border bg-[#F5F3EC]/70 px-4 py-2.5 text-xs">
          <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
            Công cụ kiểm thử mô phỏng lỗi ánh xạ (Mock)
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={injectDuplicateMeshAt02}>
              <span>Thử trùng nút mesh</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={injectMissingMeshAt02}>
              <span>Thử thiếu nút mesh</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={injectDuplicateStructureId}>
              <span>Thử trùng mã cấu trúc</span>
            </Button>
          </div>
        </details>

        <div className="flex flex-col gap-3 md:hidden">
          {editableStructures.map((row, idx) => {
            const rowIssues = issuesByRowIndex.get(idx) ?? []
            const hasIssue = rowIssues.length > 0
            return (
              <div
                key={`mobile-${selectedLab}-row-${idx}`}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border bg-card p-4",
                  hasIssue ? "border-destructive/50" : "border-border",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-[3px] border border-border"
                      style={{ backgroundColor: row.colorHex }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-foreground">{row.nameVi}</span>
                      <span className="text-xs italic text-muted-foreground">
                        {row.scientificName} · {row.layerGroup}
                      </span>
                    </div>
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium",
                      hasIssue ? "text-destructive" : "text-domain-bio",
                    )}
                  >
                    <span
                      className={cn(
                        "size-1.5 shrink-0 rounded-full",
                        hasIssue ? "bg-destructive" : "bg-domain-bio",
                      )}
                      aria-hidden="true"
                    />
                    <span>{hasIssue ? "Lỗi ánh xạ" : "Khớp 1:1"}</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Mã cấu trúc ổn định
                    </span>
                    <Input
                      value={row.structureId}
                      aria-label={`Mã cấu trúc của ${row.nameVi}`}
                      className={cn(
                        "metric-value h-9 text-xs font-semibold",
                        hasIssue && "border-destructive/60",
                      )}
                      onChange={(e) => {
                        const nextVal = e.target.value
                        setEditableStructures((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, structureId: nextVal } : item,
                          ),
                        )
                      }}
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Nút trong mô hình 3D (.glb)
                    </span>
                    <Select
                      value={row.meshNodeId}
                      onValueChange={(nextMesh) =>
                        setEditableStructures((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, meshNodeId: nextMesh } : item,
                          ),
                        )
                      }
                    >
                      <SelectTrigger
                        aria-label={`Chọn nút mesh cho ${row.nameVi}`}
                        className={cn(
                          "metric-value h-9 w-full text-xs",
                          hasIssue && "border-destructive/60 text-destructive",
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {sceneMeshNodeIds.map((nodeId) => (
                          <SelectItem key={nodeId} value={nodeId} className="metric-value text-xs">
                            {nodeId}
                          </SelectItem>
                        ))}
                        <SelectItem
                          value={MISSING_MESH_SENTINEL}
                          className="metric-value text-xs text-destructive"
                        >
                          {MISSING_MESH_SENTINEL} (Không tồn tại trong GLB)
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="hidden w-full max-w-full overflow-x-auto rounded-xl border border-border bg-card md:block">
          <Table className="min-w-[700px]">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Mã cấu trúc</TableHead>
                <TableHead className="whitespace-nowrap">Bào quan &amp; Danh pháp</TableHead>
                <TableHead className="whitespace-nowrap">Nhóm lớp</TableHead>
                <TableHead className="whitespace-nowrap">Nút trong mô hình 3D</TableHead>
                <TableHead className="whitespace-nowrap">Trạng thái kiểm định</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {editableStructures.map((row, idx) => {
                const rowIssues = issuesByRowIndex.get(idx) ?? []
                const hasIssue = rowIssues.length > 0
                return (
                  <TableRow key={`${selectedLab}-row-${idx}`}>
                    <TableCell className="w-36 min-w-[116px]">
                      <Input
                        value={row.structureId}
                        aria-label={`Mã cấu trúc của ${row.nameVi}`}
                        className={cn(
                          "metric-value h-8 min-w-[96px] text-xs font-semibold",
                          hasIssue && "border-destructive/60",
                        )}
                        onChange={(e) => {
                          const nextVal = e.target.value
                          setEditableStructures((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, structureId: nextVal } : item,
                            ),
                          )
                        }}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2.5">
                        <span
                          className="size-2.5 shrink-0 rounded-[3px] border border-border"
                          style={{ backgroundColor: row.colorHex }}
                          aria-hidden="true"
                        />
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">{row.nameVi}</span>
                          <span className="text-xs italic text-muted-foreground">
                            {row.scientificName}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-muted-foreground">{row.layerGroup}</span>
                    </TableCell>
                    <TableCell className="min-w-56">
                      <Select
                        value={row.meshNodeId}
                        onValueChange={(nextMesh) =>
                          setEditableStructures((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, meshNodeId: nextMesh } : item,
                            ),
                          )
                        }
                      >
                        <SelectTrigger
                          aria-label={`Chọn nút mesh cho ${row.nameVi}`}
                          className={cn(
                            "metric-value h-8 text-xs",
                            hasIssue && "border-destructive/60 text-destructive",
                          )}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {sceneMeshNodeIds.map((nodeId) => (
                            <SelectItem key={nodeId} value={nodeId} className="metric-value text-xs">
                              {nodeId}
                            </SelectItem>
                          ))}
                          <SelectItem
                            value={MISSING_MESH_SENTINEL}
                            className="metric-value text-xs text-destructive"
                          >
                            {MISSING_MESH_SENTINEL} (Không tồn tại trong GLB)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {hasIssue ? (
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-destructive">
                          <span className="size-1.5 shrink-0 rounded-full bg-destructive" aria-hidden="true" />
                          <span>Lỗi ánh xạ</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-domain-bio">
                          <span className="size-1.5 shrink-0 rounded-full bg-domain-bio" aria-hidden="true" />
                          <span>Khớp 1:1 hợp lệ</span>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  )
}
