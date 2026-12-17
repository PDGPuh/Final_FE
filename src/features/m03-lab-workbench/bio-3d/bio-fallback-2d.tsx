"use client"

import * as React from "react"
import { AlertTriangle, Box, Leaf } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { BIO_CELL_ASSETS, type BioLabCode } from "@/engines/bio3d/cell-data"
import { cn } from "@/lib/utils"

export interface BioFallback2DProps {
  labCode: BioLabCode
  selectedStructureId: string | null
  onSelectStructure: (structureId: string) => void
  webglSupported?: boolean
  onReturnTo3D?: () => void
  blindMode?: boolean
  className?: string
}

export function BioFallback2D({
  labCode,
  selectedStructureId,
  onSelectStructure,
  webglSupported = false,
  onReturnTo3D,
  blindMode = false,
  className,
}: BioFallback2DProps) {
  const asset = BIO_CELL_ASSETS[labCode]
  const isPlant = labCode === "BIO02"

  const isSelected = (id: string) => selectedStructureId === id

  const makeSvgInteractiveProps = (structureId: string, labelVi: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": blindMode ? "Chọn cấu trúc trên sơ đồ 2D" : `Chọn ${labelVi} (${structureId})`,
    "aria-pressed": isSelected(structureId),
    onClick: () => onSelectStructure(structureId),
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault()
        onSelectStructure(structureId)
      }
    },
    className: "cursor-pointer outline-none focus-visible:opacity-80",
  })

  return (
    <div className={cn("flex h-full flex-col gap-4 overflow-y-auto p-5 sm:p-6", className)}>
      {/* MF01 Read-Only Fallback Disclosure (crisp white hairline, zero pastel fill!) */}
      <div
        role="status"
        className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex items-start gap-2.5">
          <AlertTriangle
            className="mt-0.5 size-4 shrink-0 text-domain-ai"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5">
            <p className="text-xs font-semibold text-foreground">
              Sơ đồ 2D minh họa · Chỉ xem
            </p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {webglSupported
                ? "Bạn đang xem sơ đồ giải phẫu 2D chú giải. Chế độ 2D không ghi nhận hoàn thành bài tương tác 3D WebGL."
                : "Trình duyệt hoặc thiết bị hiện chưa bật WebGL. Hệ thống tự động chuyển sang sơ đồ 2D chú giải (chỉ xem, không tính hoàn thành bài tương tác 3D)."}
            </p>
          </div>
        </div>

        {webglSupported && onReturnTo3D ? (
          <Button type="button" variant="outline" size="sm" onClick={onReturnTo3D} className="shrink-0">
            <Box className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại 3D WebGL</span>
          </Button>
        ) : null}
      </div>

      {/* Interactive Annotated 2D SVG Specimen Diagram */}
      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card p-4 sm:p-6">
        <svg
          viewBox="0 0 640 380"
          role="img"
          aria-label={`Sơ đồ mặt cắt 2D ${asset.titleVi}`}
          className="h-auto w-full max-w-xl"
        >
          <defs>
            <radialGradient id="bio2d-cytoplasm" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#EFF9F4" />
              <stop offset="100%" stopColor="#D7EEE3" />
            </radialGradient>
            <radialGradient id="bio2d-nucleus" cx="42%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#FBE19C" />
              <stop offset="100%" stopColor="#DF9E42" />
            </radialGradient>
          </defs>

          {/* Outer shell: Hexagonal Cell Wall (BIO02) or Rounded Plasma Membrane (BIO01) */}
          {isPlant ? (
            <>
              <polygon
                points="170,38 470,38 565,190 470,342 170,342 75,190"
                fill="#E3F4EA"
                stroke={isSelected("CW-01") ? "#146C43" : "#228B54"}
                strokeWidth={isSelected("CW-01") ? 14 : 10}
                strokeLinejoin="round"
                {...makeSvgInteractiveProps("CW-01", "Thành tế bào")}
              />
              <polygon
                points="182,56 458,56 544,190 458,324 182,324 96,190"
                fill="url(#bio2d-cytoplasm)"
                stroke={isSelected("MEM-05") ? "#146C43" : "#68B996"}
                strokeWidth={isSelected("MEM-05") ? 5 : 3}
                strokeLinejoin="round"
                {...makeSvgInteractiveProps("MEM-05", "Màng sinh chất")}
              />
            </>
          ) : (
            <ellipse
              cx="320"
              cy="190"
              rx="230"
              ry="152"
              fill="url(#bio2d-cytoplasm)"
              stroke={isSelected("MEM-05") ? "#146C43" : "#62B392"}
              strokeWidth={isSelected("MEM-05") ? 9 : 6}
              {...makeSvgInteractiveProps("MEM-05", "Màng sinh chất")}
            />
          )}

          {/* Central Vacuole (BIO02 — cleanly positioned lower-left) */}
          {isPlant ? (
            <path
              d="M142,188 C134,252 178,304 252,300 C306,298 312,240 282,204 C252,172 154,154 142,188 Z"
              fill="#8CCCE8"
              fillOpacity={0.78}
              stroke={isSelected("VAC-03") ? "#0369A1" : "#3B95C4"}
              strokeWidth={isSelected("VAC-03") ? 4 : 2.5}
              {...makeSvgInteractiveProps("VAC-03", "Không bào trung tâm")}
            />
          ) : null}

          {/* Nucleus & Nucleolus */}
          <g
            {...makeSvgInteractiveProps("NUC-01", "Nhân tế bào")}
            transform={isPlant ? "translate(62, -26)" : "translate(0, 0)"}
          >
            <circle
              cx="310"
              cy="182"
              r={isPlant ? 50 : 58}
              fill="url(#bio2d-nucleus)"
              stroke={isSelected("NUC-01") ? "#B45309" : "#C58129"}
              strokeWidth={isSelected("NUC-01") ? 5 : 2.5}
            />
            <circle cx="318" cy="176" r={isPlant ? 19 : 22} fill="#C4741D" />
          </g>

          {/* Rough ER (positioned cleanly without overlapping Chloroplast or Nucleus) */}
          <g
            {...makeSvgInteractiveProps("ER-04", "Lưới nội chất hạt")}
            transform={isPlant ? "translate(-10, -4)" : "translate(0, 0)"}
            stroke={isSelected("ER-04") ? "#0369A1" : "#3D7EA6"}
            strokeWidth={isSelected("ER-04") ? 9 : 7}
            strokeLinecap="round"
            fill="none"
          >
            <path d="M352,226 C384,248 418,238 440,208" />
            <path d="M342,246 C380,272 426,260 452,224" />
            <path d="M332,266 C374,292 430,280 462,242" />
          </g>

          {/* Golgi Apparatus (sits ABOVE Central Vacuole in BIO02 — zero overlap) */}
          <g
            {...makeSvgInteractiveProps("GOL-03", "Bộ máy Golgi")}
            transform={isPlant ? "translate(18, -120)" : "translate(0, 0)"}
            stroke={isSelected("GOL-03") ? "#B91C1C" : "#D96B59"}
            strokeWidth={isSelected("GOL-03") ? 8 : 6}
            strokeLinecap="round"
            fill="none"
          >
            <path d="M175,232 C205,216 235,218 258,236" />
            <path d="M168,248 C202,232 238,234 264,252" />
            <path d="M178,264 C208,250 236,252 256,268" />
          </g>

          {/* Mitochondria (warm copper-amber terracotta, distinct from emerald Chloroplasts) */}
          <g {...makeSvgInteractiveProps("MIT-02", "Ti thể")}>
            <g transform={isPlant ? "translate(454, 272) rotate(-20)" : "translate(455, 138) rotate(-25)"}>
              <rect
                x="-36"
                y="-18"
                width="72"
                height="36"
                rx="18"
                fill="#EA580C"
                stroke={isSelected("MIT-02") ? "#9A3412" : "#C2410C"}
                strokeWidth={isSelected("MIT-02") ? 4 : 2}
              />
              <path
                d="M-22,0 L-12,-8 L-3,8 L6,-8 L15,8 L22,0"
                fill="none"
                stroke="#FEF3C7"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g transform={isPlant ? "translate(160, 138) rotate(-28)" : "translate(215, 118) rotate(22)"}>
              <rect
                x="-32"
                y="-16"
                width="64"
                height="32"
                rx="16"
                fill="#EA580C"
                stroke={isSelected("MIT-02") ? "#9A3412" : "#C2410C"}
                strokeWidth={isSelected("MIT-02") ? 4 : 2}
              />
              <path
                d="M-18,0 L-9,-7 L0,7 L9,-7 L18,0"
                fill="none"
                stroke="#FEF3C7"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>

          {/* Plant Chloroplasts OR Animal Lysosomes */}
          {isPlant ? (
            <g {...makeSvgInteractiveProps("CHL-02", "Lục lạp")}>
              {[
                { cx: 474, cy: 146 },
                { cx: 368, cy: 84 },
                { cx: 354, cy: 304 },
              ].map((pt, idx) => (
                <g key={idx} transform={`translate(${pt.cx}, ${pt.cy})`}>
                  <ellipse
                    rx="32"
                    ry="17"
                    fill="#16A34A"
                    stroke={isSelected("CHL-02") ? "#0F5132" : "#15803D"}
                    strokeWidth={isSelected("CHL-02") ? 4 : 2}
                  />
                  <line x1="-16" y1="-4" x2="-5" y2="-4" stroke="#BBF7D0" strokeWidth="3" />
                  <line x1="-16" y1="2" x2="-5" y2="2" stroke="#BBF7D0" strokeWidth="3" />
                  <line x1="5" y1="-3" x2="16" y2="-3" stroke="#BBF7D0" strokeWidth="3" />
                  <line x1="5" y1="3" x2="16" y2="3" stroke="#BBF7D0" strokeWidth="3" />
                </g>
              ))}
            </g>
          ) : (
            <g {...makeSvgInteractiveProps("LYS-06", "Lysosome")}>
              {[
                { cx: 425, cy: 282 },
                { cx: 285, cy: 294 },
              ].map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.cx}
                  cy={pt.cy}
                  r="17"
                  fill="#DE8744"
                  stroke={isSelected("LYS-06") ? "#9A3412" : "#B86428"}
                  strokeWidth={isSelected("LYS-06") ? 4 : 2}
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Annotated Organelle Reference Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-3.5 py-2.5 font-medium">Mã</th>
              <th className="px-3.5 py-2.5 font-medium">Bào quan</th>
              <th className="px-3.5 py-2.5 font-medium">Chức năng chính</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {asset.structures.map((item, idx) => {
              const active = isSelected(item.structureId)
              return (
                <tr
                  key={item.structureId}
                  onClick={() => onSelectStructure(item.structureId)}
                  className={cn(
                    "cursor-pointer transition-colors hover:bg-muted/50",
                    active && "bg-muted/40",
                  )}
                >
                  <td className="metric-value whitespace-nowrap px-3.5 py-2.5 font-medium text-muted-foreground">
                    {blindMode ? `Ghim #${idx + 1}` : item.structureId}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: item.colorHex }}
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-foreground">
                        {blindMode ? `Cấu trúc #${idx + 1}` : item.nameVi}
                      </span>
                      {item.isPlantUnique && !blindMode ? (
                        <Badge variant="bio" className="text-[10px]">
                          <Leaf className="size-3" strokeWidth={1.75} aria-hidden="true" />
                          <span>Thực vật</span>
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 leading-relaxed text-muted-foreground">
                    {blindMode ? "Đang ẩn mô tả trong chế độ kiểm tra ẩn nhãn." : item.summaryVi}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
