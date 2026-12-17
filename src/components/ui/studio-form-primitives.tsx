"use client"

import * as React from "react"
import { Check, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export interface StudioStepHeaderProps {
  step: string
  title: string
  description?: string
  requirement?: "required" | "optional"
  badgeText?: string
  completed?: boolean
  className?: string
}

/**
 * Numbered section header for Studio forms so instructors immediately recognize
 * progression, live completion state, required vs optional inputs, and visual hierarchy.
 */
export function StudioStepHeader({
  step,
  title,
  description,
  requirement,
  badgeText,
  completed = false,
  className,
}: StudioStepHeaderProps) {
  return (
    <div className={cn("flex items-start justify-between gap-3", className)}>
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "metric-value mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-colors duration-200",
            completed ? "bg-domain-bio text-white" : "bg-[#14181F] text-[#FAF9F5]",
          )}
        >
          {completed ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" /> : step}
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-bold tracking-tight text-foreground">{title}</h2>
          {description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>

      {requirement || badgeText ? (
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold",
            requirement === "required"
              ? "border-border bg-card text-foreground"
              : "border-border/80 bg-[#F5F3EC] text-muted-foreground",
          )}
        >
          {requirement === "required" ? (
            <span className="size-1.5 rounded-full bg-domain-bio" aria-hidden="true" />
          ) : null}
          <span>
            {badgeText ?? (requirement === "required" ? "Bắt buộc" : "Tùy chọn")}
          </span>
        </span>
      ) : null}
    </div>
  )
}

export interface StudioFieldLabelProps {
  htmlFor?: string
  label: string
  icon?: LucideIcon
  required?: boolean
  optional?: boolean
  hint?: string
  className?: string
}

/**
 * High-recognition field label pairing an optional discipline/context icon,
 * explicit Bắt buộc / Tùy chọn indicator, and crisp right-hand format hint.
 */
export function StudioFieldLabel({
  htmlFor,
  label,
  icon: Icon,
  required,
  optional,
  hint,
  className,
}: StudioFieldLabelProps) {
  const Tag = htmlFor ? "label" : "span"
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-2", className)}>
      <Tag
        htmlFor={htmlFor}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground"
      >
        {Icon ? (
          <Icon className="size-3.5 shrink-0 text-muted-foreground" strokeWidth={1.75} aria-hidden="true" />
        ) : null}
        <span>{label}</span>
        {required ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-domain-bio">
            <span className="size-1.5 rounded-full bg-domain-bio" aria-hidden="true" />
            <span>Bắt buộc</span>
          </span>
        ) : optional ? (
          <span className="text-[11px] font-normal text-muted-foreground">(Tùy chọn)</span>
        ) : null}
      </Tag>
      {hint ? (
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      ) : null}
    </div>
  )
}

export interface TactileChoiceCardProps {
  selected: boolean
  onSelect: () => void
  title: string
  description?: string
  meta?: string
  icon?: LucideIcon
  accentDotClass?: string
  compact?: boolean
  type?: "radio" | "checkbox"
  className?: string
}

/**
 * Tactile sunlit choice card replacing bland selects/switches for high-impact Studio settings.
 * Zero pastel background fills: relies on crisp dark focus ring, white elevated face, and emerald check.
 */
export function TactileChoiceCard({
  selected,
  onSelect,
  title,
  description,
  meta,
  icon: Icon,
  accentDotClass,
  compact = false,
  type = "radio",
  className,
}: TactileChoiceCardProps) {
  const isSingleLine = compact && !description
  return (
    <button
      type="button"
      role={type}
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        "group relative flex w-full justify-between gap-2.5 rounded-xl border text-left transition-[border-color,background-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSingleLine ? "items-center px-3 py-2.5" : compact ? "items-start px-3.5 py-2.5" : "items-start p-3.5",
        selected
          ? "border-foreground bg-card shadow-xs ring-1 ring-foreground"
          : "border-border bg-card/75 hover:border-foreground/30 hover:bg-card",
        className,
      )}
    >
      <div className={cn("flex min-w-0 gap-2.5", isSingleLine ? "items-center" : "items-start")}>
        {Icon ? (
          <span
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-lg border transition-colors",
              isSingleLine ? "size-7" : "mt-0.5 size-8",
              selected
                ? "border-foreground/15 bg-[#14181F] text-[#FAF9F5]"
                : "border-border bg-[#F5F3EC] text-muted-foreground group-hover:text-foreground",
            )}
          >
            <Icon className={isSingleLine ? "size-3.5" : "size-4"} strokeWidth={1.75} aria-hidden="true" />
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {accentDotClass ? (
              <span className={cn("size-2 shrink-0 rounded-full", accentDotClass)} aria-hidden="true" />
            ) : null}
            <span className="truncate text-xs font-semibold text-foreground sm:text-[13px]">{title}</span>
            {meta ? (
              <span className="metric-value shrink-0 rounded-md bg-[#F5F3EC] px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {meta}
              </span>
            ) : null}
          </div>
          {description ? (
            <p className="text-[11px] leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>

      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-5 shrink-0 items-center justify-center border transition-colors",
          !isSingleLine && "mt-0.5",
          type === "radio" ? "rounded-full" : "rounded-md",
          selected
            ? "border-domain-bio bg-domain-bio text-white"
            : "border-border bg-background text-transparent group-hover:border-foreground/40",
        )}
      >
        <Check className="size-3" strokeWidth={2.5} />
      </span>
    </button>
  )
}

export type StudioDisciplineKey = "BIO" | "PHY" | "CHE"

export const DISCIPLINE_VISUAL_META: Record<
  StudioDisciplineKey,
  { labelVi: string; shortVi: string; dotClass: string; textClass: string }
> = {
  BIO: {
    labelVi: "Sinh học 3D",
    shortVi: "Sinh học",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  PHY: {
    labelVi: "Vật lý mô phỏng",
    shortVi: "Vật lý",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
  },
  CHE: {
    labelVi: "Hóa học dung dịch",
    shortVi: "Hóa học",
    dotClass: "bg-domain-che",
    textClass: "text-domain-che-text",
  },
}

/**
 * Clean sunlit discipline identifier pill (neutral surface + crisp colored dot + ink, zero pastel fill).
 */
export function StudioDisciplineChip({
  discipline,
  compact = false,
  className,
}: {
  discipline: StudioDisciplineKey
  compact?: boolean
  className?: string
}) {
  const meta = DISCIPLINE_VISUAL_META[discipline]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-border bg-card font-semibold",
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
        meta.textClass,
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", meta.dotClass)} aria-hidden="true" />
      <span>{compact ? meta.shortVi : meta.labelVi}</span>
    </span>
  )
}
