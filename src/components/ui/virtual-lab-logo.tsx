import * as React from "react"
import { cn } from "@/lib/utils"

export type VirtualLabLogoSize = "sm" | "md" | "lg"

const SIZE_MAP: Record<
  VirtualLabLogoSize,
  { mark: string; wordmark: string; subtitle: string; gap: string }
> = {
  sm: {
    mark: "size-7",
    wordmark: "text-base",
    subtitle: "text-[10px]",
    gap: "gap-2",
  },
  md: {
    mark: "size-9",
    wordmark: "text-lg",
    subtitle: "text-[11px]",
    gap: "gap-2.5",
  },
  lg: {
    mark: "size-11",
    wordmark: "text-2xl",
    subtitle: "text-xs",
    gap: "gap-3",
  },
}

export interface VirtualLabMarkProps extends React.SVGProps<SVGSVGElement> {
  sizeClassName?: string
  decorative?: boolean
}

/**
 * Bespoke hexagonal molecular cell emblem for VirtualLab (Approved 2C-3).
 * Uses botanical emerald (#146C43) membrane, bright (#16A34A) molecular nucleus accents,
 * and deep charcoal ink (#14181F / currentColor) structural bond vectors.
 */
export function VirtualLabMark({
  className,
  sizeClassName = "size-9",
  decorative = true,
  ...props
}: VirtualLabMarkProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "VirtualLab"}
      className={cn("shrink-0", sizeClassName, className)}
      {...props}
    >
      {/* Outer hexagonal plant/molecular cell membrane */}
      <path
        d="M18 2.5L31.42 10.25V25.75L18 33.5L4.58 25.75V10.25L18 2.5Z"
        stroke="var(--primary-text, #146C43)"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Subtle inner cell wall contour */}
      <path
        d="M18 6.4L28.04 12.2V23.8L18 29.6L7.96 23.8V12.2L18 6.4Z"
        stroke="var(--primary, #16A34A)"
        strokeOpacity="0.34"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Molecular covalent bond arms */}
      <path
        d="M18 18L18 9.8M18 18L25.1 22.1M18 18L10.9 22.1"
        stroke="currentColor"
        strokeOpacity="0.82"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Orbital specimen arc */}
      <path
        d="M11.8 14.3C13.2 11.9 15.5 10.6 18 10.6C21.9 10.6 25.1 13.8 25.1 17.7"
        stroke="var(--primary, #16A34A)"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeDasharray="2.5 2.5"
      />
      {/* Peripheral molecular bond nodes */}
      <circle cx="18" cy="9.4" r="2.2" fill="var(--primary-text, #146C43)" />
      <circle cx="25.2" cy="22.2" r="2.2" fill="var(--primary, #16A34A)" />
      <circle cx="10.8" cy="22.2" r="2.2" fill="var(--primary-text, #146C43)" />
      {/* Central botanical nucleus */}
      <circle
        cx="18"
        cy="18"
        r="3.8"
        fill="var(--primary, #16A34A)"
        stroke="var(--card, #FFFFFF)"
        strokeWidth="1.4"
      />
    </svg>
  )
}

export interface VirtualLabLogoProps {
  size?: VirtualLabLogoSize
  showWordmark?: boolean
  subtitle?: string
  className?: string
}

/**
 * Primary brand lockup combining the bespoke hexagonal cell emblem with the bold VirtualLab wordmark.
 */
export function VirtualLabLogo({
  size = "md",
  showWordmark = true,
  subtitle,
  className,
}: VirtualLabLogoProps) {
  const styles = SIZE_MAP[size]

  return (
    <span className={cn("inline-flex items-center select-none text-foreground", styles.gap, className)}>
      <VirtualLabMark sizeClassName={styles.mark} decorative={showWordmark} />
      {showWordmark ? (
        <span className="flex flex-col leading-none">
          <span className={cn("font-sans font-bold tracking-tight text-foreground", styles.wordmark)}>
            Virtual<span className="text-primary-text">Lab</span>
          </span>
          {subtitle ? (
            <span
              className={cn(
                "mt-0.5 font-medium tracking-wide text-muted-foreground",
                styles.subtitle,
              )}
            >
              {subtitle}
            </span>
          ) : null}
        </span>
      ) : null}
    </span>
  )
}
