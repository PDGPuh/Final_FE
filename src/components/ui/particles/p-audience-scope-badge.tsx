import * as React from "react"
import { cn } from "@/lib/utils"

export type AudienceScope = "PUBLIC" | "CLASS" | "PRIVATE" | "PROVISIONAL" | "REV"

interface ScopeConfig {
  label: string
  dotClassName: string
  textClassName: string
}

const SCOPE_CONFIG: Record<AudienceScope, ScopeConfig> = {
  PUBLIC: {
    label: "Công khai",
    dotClassName: "bg-domain-bio",
    textClassName: "text-foreground",
  },
  CLASS: {
    label: "Nội bộ lớp",
    dotClassName: "bg-domain-che",
    textClassName: "text-foreground",
  },
  PRIVATE: {
    label: "Nháp riêng tư",
    dotClassName: "bg-muted-foreground",
    textClassName: "text-muted-foreground",
  },
  PROVISIONAL: {
    label: "Tạm tính",
    dotClassName: "bg-domain-gam",
    textClassName: "text-domain-phy-text",
  },
  REV: {
    label: "Phiên bản",
    dotClassName: "bg-foreground/75",
    textClassName: "text-foreground",
  },
}

export interface PAudienceScopeBadgeProps {
  scope: AudienceScope
  revisionNumber?: number
  showBorder?: boolean
  className?: string
}

/**
 * Minimalist editorial semantic dot + crisp label for publication visibility,
 * provisional state, and immutable revision numbers (zero pastel pill fills).
 */
export function PAudienceScopeBadge({
  scope,
  revisionNumber,
  showBorder = false,
  className,
}: PAudienceScopeBadgeProps) {
  const config = SCOPE_CONFIG[scope]

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        config.textClassName,
        showBorder && "rounded-md border border-border bg-card px-2 py-0.5",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-1.5 shrink-0 rounded-full", config.dotClassName)}
      />
      {scope === "REV" ? (
        <span>
          {config.label}{" "}
          <span className="metric-value tabular-nums">
            #{typeof revisionNumber === "number" && Number.isFinite(revisionNumber) ? revisionNumber : ""}
          </span>
        </span>
      ) : (
        <span>{config.label}</span>
      )}
    </span>
  )
}
