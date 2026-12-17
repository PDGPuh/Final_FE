import * as React from "react"
import { cn } from "@/lib/utils"

export interface MedallionIconProps {
  badgeId: string
  unlocked: boolean
  className?: string
}

/**
 * Bespoke sculpted 3D-styled scientific enamel medallions floating directly on sunlit #FAF9F5
 * (ZERO enclosing card boxes — faithful to approved final_04_gamification_hub.jpg).
 */
export function ScientificMedallionArtwork({ badgeId, unlocked, className }: MedallionIconProps) {
  if (badgeId === "BDG-FIRST-LAB") {
    return (
      <svg
        viewBox="0 0 96 96"
        className={cn(
          "size-24 drop-shadow-[0_10px_14px_rgba(20,24,31,0.14)] transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none",
          !unlocked && "opacity-45 grayscale",
          className,
        )}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="compass-rim" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F6DC92" />
            <stop offset="55%" stopColor="#C89328" />
            <stop offset="100%" stopColor="#8A5E10" />
          </radialGradient>
          <radialGradient id="compass-face" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="70%" stopColor="#F4F1EA" />
            <stop offset="100%" stopColor="#E6E2D8" />
          </radialGradient>
        </defs>
        {/* Sculpted botanical brass explorer compass medallion */}
        <ellipse cx="48" cy="84" rx="26" ry="5" fill="#14181F" opacity="0.10" />
        <rect x="43" y="10" width="10" height="7" rx="3" fill="url(#compass-rim)" />
        <circle cx="48" cy="48" r="32" fill="url(#compass-rim)" stroke="#7A520C" strokeWidth="2" />
        <circle cx="48" cy="48" r="25" fill="url(#compass-face)" stroke="#C89328" strokeWidth="1.4" />
        <path d="M48 27 V31 M48 65 V69 M27 48 H31 M65 48 H69" stroke="#6B7280" strokeWidth="2" strokeLinecap="round" />
        <polygon points="48,30 53,48 48,52 43,48" fill="#146C43" />
        <polygon points="48,66 53,48 48,44 43,48" fill="#C89328" opacity="0.85" />
        <circle cx="48" cy="48" r="3.5" fill="#14181F" />
        <circle cx="48" cy="48" r="1.4" fill="#FAF9F5" />
      </svg>
    )
  }

  if (badgeId === "BDG-CELL-ARCHITECT") {
    return (
      <svg
        viewBox="0 0 96 96"
        className={cn(
          "size-24 drop-shadow-[0_10px_14px_rgba(20,24,31,0.14)] transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none",
          !unlocked && "opacity-45 grayscale",
          className,
        )}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`gold-${badgeId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F4D37E" />
            <stop offset="50%" stopColor="#C89328" />
            <stop offset="100%" stopColor="#8A5E10" />
          </linearGradient>
          <linearGradient id={`emr-${badgeId}`} x1="0" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="55%" stopColor="#146C43" />
            <stop offset="100%" stopColor="#0C4A2E" />
          </linearGradient>
        </defs>
        {/* Sculpted botanical brass microscope */}
        <ellipse cx="48" cy="84" rx="26" ry="5" fill="#14181F" opacity="0.10" />
        <rect x="26" y="72" width="44" height="9" rx="4.5" fill={`url(#gold-${badgeId})`} />
        <rect x="30" y="74" width="36" height="4" rx="2" fill={`url(#emr-${badgeId})`} />
        <path
          d="M54 36 C68 38 72 56 60 72 L52 72 C61 58 58 46 50 44 Z"
          fill={`url(#gold-${badgeId})`}
        />
        <rect
          x="36"
          y="20"
          width="14"
          height="32"
          rx="5"
          transform="rotate(24 43 36)"
          fill={`url(#emr-${badgeId})`}
          stroke={`url(#gold-${badgeId})`}
          strokeWidth="2.5"
        />
        <rect
          x="44"
          y="14"
          width="10"
          height="8"
          rx="2.5"
          transform="rotate(24 49 18)"
          fill={`url(#gold-${badgeId})`}
        />
        <rect x="30" y="57" width="24" height="5" rx="2.5" fill={`url(#gold-${badgeId})`} />
        <circle cx="56" cy="43" r="6" fill={`url(#gold-${badgeId})`} />
        <circle cx="56" cy="43" r="3" fill="#FAF9F5" />
      </svg>
    )
  }

  if (badgeId === "BDG-CIRCUIT-CALIBRATOR") {
    return (
      <svg
        viewBox="0 0 96 96"
        className={cn(
          "size-24 drop-shadow-[0_10px_14px_rgba(20,24,31,0.16)] transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none",
          !unlocked && "opacity-45 grayscale",
          className,
        )}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="copper-disc" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#F5B57D" />
            <stop offset="48%" stopColor="#C86A28" />
            <stop offset="100%" stopColor="#7C340B" />
          </radialGradient>
        </defs>
        <ellipse cx="48" cy="84" rx="28" ry="5" fill="#14181F" opacity="0.11" />
        <circle cx="48" cy="46" r="34" fill="url(#copper-disc)" stroke="#8F4112" strokeWidth="2.5" />
        <circle cx="48" cy="46" r="27" fill="none" stroke="#F8D2AE" strokeWidth="1.5" opacity="0.65" />
        <path
          d="M27 46 H34 C34 38 40 38 40 46 C40 38 46 38 46 46 C46 38 52 38 52 46 C52 38 58 38 58 46 H69"
          fill="none"
          stroke="#FFF7ED"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="27" cy="46" r="3" fill="#FFF7ED" />
        <circle cx="69" cy="46" r="3" fill="#FFF7ED" />
        <path d="M35 58 H61" stroke="#F8D2AE" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
      </svg>
    )
  }

  // Locked or Chemistry / Optics Prism & Flask
  if (unlocked) {
    return (
      <svg
        viewBox="0 0 96 96"
        className={cn(
          "size-24 drop-shadow-[0_10px_14px_rgba(20,24,31,0.14)] transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none",
          className,
        )}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="cobalt-liq" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#0369A1" />
          </linearGradient>
        </defs>
        <ellipse cx="48" cy="84" rx="24" ry="5" fill="#14181F" opacity="0.10" />
        <path
          d="M39 16 H57 V34 L73 68 C75 73 72 78 66 78 H30 C24 78 21 73 23 68 L39 34 Z"
          fill="#FFFFFF"
          fillOpacity="0.88"
          stroke="#0369A1"
          strokeWidth="2.5"
        />
        <path
          d="M30 56 H66 L71 67 C73 71 70 75 65 75 H31 C26 75 23 71 25 67 Z"
          fill="url(#cobalt-liq)"
        />
        <circle cx="42" cy="64" r="3" fill="#E0F2FE" opacity="0.9" />
        <circle cx="53" cy="68" r="2.2" fill="#E0F2FE" opacity="0.8" />
        <rect x="36" y="13" width="24" height="5" rx="2.5" fill="#0284C7" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 96 96"
      className={cn("size-24 opacity-60", className)}
      aria-hidden="true"
    >
      <ellipse cx="48" cy="83" rx="24" ry="4.5" fill="#14181F" opacity="0.07" />
      <polygon
        points="48,16 78,74 18,74"
        fill="#FFFFFF"
        fillOpacity="0.7"
        stroke="#C7C2B6"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <line x1="16" y1="45" x2="40" y2="51" stroke="#B5AFA2" strokeWidth="2" strokeLinecap="round" />
      <line x1="56" y1="51" x2="82" y2="43" stroke="#B5AFA2" strokeWidth="2" strokeLinecap="round" />
      <line x1="56" y1="53" x2="80" y2="55" stroke="#C7C2B6" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
