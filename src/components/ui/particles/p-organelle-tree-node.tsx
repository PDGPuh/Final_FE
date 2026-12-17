"use client"

import * as React from "react"
import { ChevronRight, Crosshair, Eye, EyeOff, Leaf } from "lucide-react"
import { cn } from "@/lib/utils"

export interface POrganelleTreeNodeProps {
  structureId: string
  name: string
  latinName?: string
  blindLabel?: string
  blindCode?: string
  blindMode?: boolean
  isSelected?: boolean
  isVisible?: boolean
  isIsolated?: boolean
  isPlantUnique?: boolean
  depth?: number
  hasChildren?: boolean
  isExpanded?: boolean
  tabIndex?: number
  onSelect?: (structureId: string) => void
  onToggleVisible?: (structureId: string, nextVisible: boolean) => void
  onToggleIsolate?: (structureId: string, nextIsolated: boolean) => void
  onToggleExpand?: (structureId: string) => void
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>
  className?: string
}

/**
 * Keyboard-accessible role="treeitem" organelle inspector row.
 * Active selection renders on crisp pure white bg-card with subtle foreground ring.
 */
export function POrganelleTreeNode({
  structureId,
  name,
  latinName,
  blindLabel = "Cấu trúc ẩn",
  blindCode = "Ẩn nhãn",
  blindMode = false,
  isSelected = false,
  isVisible = true,
  isIsolated = false,
  isPlantUnique = false,
  depth = 1,
  hasChildren = false,
  isExpanded = false,
  tabIndex = 0,
  onSelect,
  onToggleVisible,
  onToggleIsolate,
  onToggleExpand,
  onKeyDown,
  className,
}: POrganelleTreeNodeProps) {
  const displayName = blindMode ? blindLabel : name
  const displayCode = blindMode ? blindCode : structureId

  const handleKeyDown: React.KeyboardEventHandler<HTMLDivElement> = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      onSelect?.(structureId)
    } else if ((event.key === "v" || event.key === "V") && onToggleVisible) {
      event.preventDefault()
      onToggleVisible(structureId, !isVisible)
    } else if ((event.key === "i" || event.key === "I") && onToggleIsolate) {
      event.preventDefault()
      onToggleIsolate(structureId, !isIsolated)
    } else if (event.key === "ArrowRight" && hasChildren && !isExpanded && onToggleExpand) {
      event.preventDefault()
      onToggleExpand(structureId)
    } else if (event.key === "ArrowLeft" && hasChildren && isExpanded && onToggleExpand) {
      event.preventDefault()
      onToggleExpand(structureId)
    }
    onKeyDown?.(event)
  }

  return (
    <div
      role="treeitem"
      aria-selected={isSelected}
      aria-level={depth}
      aria-expanded={hasChildren ? isExpanded : undefined}
      tabIndex={tabIndex}
      onClick={() => onSelect?.(structureId)}
      onKeyDown={handleKeyDown}
      style={{ paddingLeft: depth > 1 ? `${(depth - 1) * 14 + 12}px` : undefined }}
      className={cn(
        "group flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSelected
          ? "border-transparent bg-card font-semibold text-foreground ring-1 ring-foreground/15 shadow-xs"
          : "border-transparent bg-transparent hover:bg-muted/60",
        !isVisible && "opacity-60",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        {hasChildren ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label={isExpanded ? `Thu gọn ${displayName}` : `Mở rộng ${displayName}`}
            onClick={(event) => {
              event.stopPropagation()
              onToggleExpand?.(structureId)
            }}
            className="inline-flex size-5 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ChevronRight
              className={cn(
                "size-3.5 transition-transform duration-150 motion-reduce:transition-none",
                isExpanded && "rotate-90",
              )}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 shrink-0 rounded-full",
              isSelected
                ? "bg-domain-bio"
                : isIsolated
                  ? "bg-domain-phy"
                  : "bg-muted-foreground/50",
            )}
          />
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "truncate text-sm",
                isSelected ? "font-semibold text-foreground" : "font-medium text-foreground",
                !isVisible && "line-through",
              )}
            >
              {displayName}
            </span>

            {isPlantUnique && !blindMode ? (
              <span
                title="Cấu trúc đặc trưng của tế bào thực vật"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-domain-bio"
              >
                <Leaf className="size-3 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>Thực vật</span>
              </span>
            ) : null}
          </div>

          <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className="metric-value shrink-0 rounded border border-border/70 bg-background px-1 py-px text-[10px] font-medium text-foreground/80">
              {displayCode}
            </span>
            {latinName && !blindMode ? (
              <span
                title={latinName}
                className="min-w-0 truncate italic text-muted-foreground/85"
              >
                {latinName}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {onToggleIsolate ? (
          <button
            type="button"
            aria-label={isIsolated ? `Bỏ cô lập ${displayName}` : `Cô lập ${displayName}`}
            aria-pressed={isIsolated}
            title={isIsolated ? "Bỏ cô lập (I)" : "Cô lập cấu trúc (I)"}
            onClick={(event) => {
              event.stopPropagation()
              onToggleIsolate(structureId, !isIsolated)
            }}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-7",
              isIsolated
                ? "border-domain-bio/40 bg-card text-domain-bio"
                : "border-transparent text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
            )}
          >
            <Crosshair className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}

        {onToggleVisible ? (
          <button
            type="button"
            aria-label={isVisible ? `Ẩn ${displayName}` : `Hiện ${displayName}`}
            aria-pressed={!isVisible}
            title={isVisible ? "Ẩn cấu trúc (V)" : "Hiện cấu trúc (V)"}
            onClick={(event) => {
              event.stopPropagation()
              onToggleVisible(structureId, !isVisible)
            }}
            className={cn(
              "inline-flex size-9 items-center justify-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-7",
              !isVisible
                ? "border-border bg-card text-muted-foreground"
                : "border-transparent text-muted-foreground hover:border-border hover:bg-card hover:text-foreground",
            )}
          >
            {isVisible ? (
              <Eye className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <EyeOff className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  )
}
