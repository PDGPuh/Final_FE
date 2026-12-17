"use client"

import * as React from "react"
import { Atom, Compass, Dna, FlaskConical, Microscope } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  AVATAR_COLOR_SWATCHES,
  usePreferencesStore,
  type AvatarColorId,
  type AvatarEmblemId,
} from "@/stores/use-preferences-store"

const SIZE_CLASSES = {
  sm: { box: "size-7", text: "text-[11px]", icon: "size-3.5" },
  md: { box: "size-9", text: "text-xs", icon: "size-4" },
  lg: { box: "size-12", text: "text-base", icon: "size-5" },
  xl: { box: "size-16", text: "text-xl", icon: "size-7" },
} as const

export interface UserAvatarProps {
  initials?: string
  color?: AvatarColorId
  emblem?: AvatarEmblemId
  size?: keyof typeof SIZE_CLASSES
  className?: string
}

/**
 * Personalized mineral-palette user avatar supporting initials or scientific emblems.
 * Reads live preferences when color/emblem props are omitted.
 */
export function UserAvatar({
  initials = "VL",
  color,
  emblem,
  size = "sm",
  className,
}: UserAvatarProps) {
  const storedColor = usePreferencesStore((s) => s.personalization.avatarColor)
  const storedEmblem = usePreferencesStore((s) => s.personalization.avatarEmblem)

  const resolvedColor = color ?? storedColor
  const resolvedEmblem = emblem ?? storedEmblem
  const swatch =
    AVATAR_COLOR_SWATCHES.find((item) => item.id === resolvedColor) ?? AVATAR_COLOR_SWATCHES[0]!
  const sizing = SIZE_CLASSES[size]

  const renderGlyph = () => {
    const iconProps = {
      className: sizing.icon,
      strokeWidth: 1.9,
      "aria-hidden": true as const,
    }
    switch (resolvedEmblem) {
      case "microscope":
        return <Microscope {...iconProps} />
      case "atom":
        return <Atom {...iconProps} />
      case "flask":
        return <FlaskConical {...iconProps} />
      case "compass":
        return <Compass {...iconProps} />
      case "dna":
        return <Dna {...iconProps} />
      default:
        return <span className={cn("font-semibold tracking-tight", sizing.text)}>{initials}</span>
    }
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full shadow-xs ring-1 ring-inset ring-white/25 transition-colors duration-200",
        sizing.box,
        className,
      )}
      style={{
        backgroundColor: swatch.bgHex,
        color: swatch.textHex,
      }}
    >
      {renderGlyph()}
    </span>
  )
}
