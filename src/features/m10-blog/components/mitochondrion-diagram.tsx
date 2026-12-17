"use client"

import * as React from "react"
import type { Discipline } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

export interface MitochondrionDiagramProps {
  captionVi?: string
  licenseVi?: string
  className?: string
}

/**
 * Bespoke unboxed botanical scientific illustration of mitochondrial cristae structure.
 * Rendered directly on the sunlit #FAF9F5 ivory editorial spread (zero enclosing card box).
 */
export function MitochondrionDiagram({
  captionVi = "Cấu trúc mào ti thể (Cristae) & chuỗi tổng hợp ATP",
  licenseVi = "CC BY 4.0",
  className,
}: MitochondrionDiagramProps) {
  const uid = React.useId().replace(/:/g, "")

  return (
    <figure className={cn("my-8 flex flex-col items-center gap-3", className)}>
      <svg
        viewBox="0 0 760 310"
        role="img"
        aria-label="Minh họa khoa học mặt cắt ti thể gồm Màng ngoài, Nếp gấp mào (Cristae) và Chất nền ATP"
        className="w-full max-w-[680px] select-none"
      >
        <defs>
          <linearGradient id={`mito-outer-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#92BBA0" />
            <stop offset="52%" stopColor="#5D9A76" />
            <stop offset="100%" stopColor="#2F6E4E" />
          </linearGradient>
          <linearGradient id={`mito-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#EFE3C2" />
            <stop offset="100%" stopColor="#DEC590" />
          </linearGradient>
          <linearGradient id={`mito-matrix-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E9C78A" />
            <stop offset="55%" stopColor="#DDB26C" />
            <stop offset="100%" stopColor="#C8964D" />
          </linearGradient>
          <radialGradient id={`mito-shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#14181F" stopOpacity="0.11" />
            <stop offset="70%" stopColor="#14181F" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#14181F" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ground contact shadow directly on warm ivory canvas */}
        <ellipse cx="300" cy="264" rx="205" ry="18" fill={`url(#mito-shadow-${uid})`} />

        {/* Tilted organic mitochondrion cross-section */}
        <g transform="translate(300 152) rotate(-17)">
          {/* Outer membrane 3D body depth */}
          <path
            d="M -184 -10 C -190 -68, -116 -96, 2 -94 C 122 -92, 194 -58, 190 4 C 186 68, 118 100, -4 98 C -122 96, -178 52, -184 -10 Z"
            fill={`url(#mito-outer-${uid})`}
            stroke="#1F4D37"
            strokeWidth="2.2"
          />

          {/* Subtle botanical highlight along upper outer hull */}
          <path
            d="M -148 -48 C -98 -82, 42 -86, 136 -54"
            fill="none"
            stroke="#DAEBE0"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />

          {/* Cutaway intermembrane space lip */}
          <path
            d="M -170 -14 C -174 -62, -108 -84, 2 -82 C 110 -80, 174 -52, 172 -4 C 170 46, 108 74, -4 72 C -114 70, -166 36, -170 -14 Z"
            fill={`url(#mito-rim-${uid})`}
            stroke="#2B5E44"
            strokeWidth="1.8"
          />

          {/* Inner membrane + convoluted cristae folds */}
          <path
            d="
              M -154 -14
              C -154 -52, -104 -68, -74 -66
              C -58 -65, -56 -22, -40 -22
              C -24 -22, -26 -64, -8 -66
              C 10 -68, 8 -14, 26 -14
              C 44 -14, 42 -66, 62 -64
              C 82 -62, 76 -14, 94 -14
              C 112 -14, 112 -58, 134 -50
              C 156 -42, 160 -20, 156 2
              C 152 26, 132 46, 108 48
              C 90 49, 94 12, 76 12
              C 58 12, 62 54, 40 56
              C 18 58, 22 10, 4 10
              C -14 10, -10 56, -34 56
              C -56 56, -50 12, -68 12
              C -86 12, -82 52, -108 46
              C -136 40, -154 18, -154 -14 Z
            "
            fill={`url(#mito-matrix-${uid})`}
            stroke="#7F511A"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />

          {/* Inner cristae shadow contour for depth */}
          <path
            d="
              M -138 -12
              C -136 -38, -104 -50, -86 -48
              C -72 -46, -72 -8, -40 -8
              C -10 -8, -12 -50, 2 -50
              C 18 -50, 18 -2, 34 -2
              C 52 -2, 52 -48, 70 -48
              C 88 -48, 84 -2, 104 -2
              C 122 -2, 124 -36, 138 -32
            "
            fill="none"
            stroke="#FFF4DA"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.65"
          />

          {/* ATP matrix granules / mitochondrial ribosomes & mtDNA rings */}
          <circle cx="-116" cy="-16" r="3.4" fill="#FFF7E2" stroke="#8C591E" strokeWidth="1.1" />
          <circle cx="-102" cy="14" r="2.6" fill="#7F511A" opacity="0.6" />
          <circle cx="-38" cy="24" r="3.2" fill="#FFF7E2" stroke="#8C591E" strokeWidth="1.1" />
          <circle cx="14" cy="-28" r="2.5" fill="#7F511A" opacity="0.65" />
          <circle cx="44" cy="26" r="3.5" fill="#FFF7E2" stroke="#8C591E" strokeWidth="1.1" />
          <circle cx="118" cy="14" r="2.8" fill="#7F511A" opacity="0.6" />
          <circle cx="-2" cy="-2" r="2.4" fill="#FFF7E2" stroke="#8C591E" strokeWidth="1" />
          {/* Delicate circular mtDNA loop */}
          <ellipse
            cx="-118"
            cy="8"
            rx="12"
            ry="7"
            fill="none"
            stroke="#146C43"
            strokeWidth="1.35"
            strokeDasharray="3 2"
            opacity="0.85"
          />
          <ellipse
            cx="120"
            cy="-12"
            rx="11"
            ry="6.5"
            fill="none"
            stroke="#146C43"
            strokeWidth="1.35"
            strokeDasharray="3 2"
            opacity="0.85"
          />

          {/* Botanical stipple texture along lower hull */}
          <path
            d="M -140 62 C -74 88, 52 90, 138 56"
            fill="none"
            stroke="#1E4B35"
            strokeWidth="1.4"
            strokeDasharray="2 6"
            strokeLinecap="round"
            opacity="0.55"
          />
        </g>

        {/* Callout 1: Màng ngoài (Outer Membrane) */}
        <g>
          <line x1="428" y1="74" x2="520" y2="54" stroke="#14181F" strokeWidth="1.25" />
          <circle cx="428" cy="74" r="3" fill="#146C43" stroke="#FAF9F5" strokeWidth="1.5" />
          <text
            x="528"
            y="58"
            fill="#14181F"
            fontSize="14.5"
            fontWeight="600"
            fontFamily="var(--font-sans), sans-serif"
          >
            Màng ngoài
          </text>
          <text
            x="528"
            y="75"
            fill="#4B5563"
            fontSize="11.5"
            fontFamily="var(--font-sans), sans-serif"
          >
            Lớp màng trơn bảo vệ
          </text>
        </g>

        {/* Callout 2: Nếp gấp mào (Cristae) */}
        <g>
          <line x1="418" y1="122" x2="520" y2="132" stroke="#14181F" strokeWidth="1.25" />
          <circle cx="418" cy="122" r="3" fill="#146C43" stroke="#FAF9F5" strokeWidth="1.5" />
          <text
            x="528"
            y="136"
            fill="#14181F"
            fontSize="14.5"
            fontWeight="600"
            fontFamily="var(--font-sans), sans-serif"
          >
            Nếp gấp mào (Cristae)
          </text>
          <text
            x="528"
            y="153"
            fill="#4B5563"
            fontSize="11.5"
            fontFamily="var(--font-sans), sans-serif"
          >
            Tăng diện tích chuỗi chuyền e⁻
          </text>
        </g>

        {/* Callout 3: Chất nền ATP (ATP Matrix) */}
        <g>
          <line x1="364" y1="168" x2="520" y2="218" stroke="#14181F" strokeWidth="1.25" />
          <circle cx="364" cy="168" r="3" fill="#B45309" stroke="#FAF9F5" strokeWidth="1.5" />
          <text
            x="528"
            y="222"
            fill="#14181F"
            fontSize="14.5"
            fontWeight="600"
            fontFamily="var(--font-sans), sans-serif"
          >
            Chất nền ATP
          </text>
          <text
            x="528"
            y="239"
            fill="#4B5563"
            fontSize="11.5"
            fontFamily="var(--font-sans), sans-serif"
          >
            Chu trình Krebs &amp; ATP synthase
          </text>
        </g>
      </svg>

      <figcaption className="metric-value tabular-nums text-center text-xs text-muted-foreground">
        Hình 1 · {captionVi} · {licenseVi}
      </figcaption>
    </figure>
  )
}

/**
 * Compact botanical/scientific specimen emblem for the crisp white Linked 3D Lab bar.
 */
export function LinkedLabSpecimenEmblem({
  discipline,
  className,
}: {
  discipline: Discipline
  className?: string
}) {
  if (discipline === "BIOLOGY") {
    return (
      <svg
        viewBox="0 0 56 56"
        aria-hidden="true"
        className={cn("size-12 shrink-0", className)}
      >
        <circle cx="28" cy="28" r="24" fill="#FAF9F5" stroke="#146C43" strokeWidth="1.6" />
        <path
          d="M 14 29 C 13 18, 22 12, 32 14 C 41 16, 45 24, 42 33 C 39 41, 29 44, 21 41 C 16 39, 14 34, 14 29 Z"
          fill="#E6EFEA"
          stroke="#146C43"
          strokeWidth="1.4"
        />
        <circle cx="25" cy="25" r="5.5" fill="#146C43" opacity="0.88" />
        <ellipse
          cx="35"
          cy="32"
          rx="5.5"
          ry="3"
          transform="rotate(-24 35 32)"
          fill="#DDB26C"
          stroke="#7F511A"
          strokeWidth="1.1"
        />
        <circle cx="20" cy="35" r="2.2" fill="#146C43" opacity="0.55" />
      </svg>
    )
  }

  if (discipline === "PHYSICS") {
    return (
      <svg
        viewBox="0 0 56 56"
        aria-hidden="true"
        className={cn("size-12 shrink-0", className)}
      >
        <circle cx="28" cy="28" r="24" fill="#FAF9F5" stroke="#D97706" strokeWidth="1.6" />
        <path
          d="M 13 28 L 19 28 L 22 21 L 26 35 L 30 21 L 34 35 L 37 28 L 43 28"
          fill="none"
          stroke="#B45309"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="13" cy="28" r="2.4" fill="#146C43" />
        <circle cx="43" cy="28" r="2.4" fill="#146C43" />
      </svg>
    )
  }

  return (
    <svg
      viewBox="0 0 56 56"
      aria-hidden="true"
      className={cn("size-12 shrink-0", className)}
    >
      <circle cx="28" cy="28" r="24" fill="#FAF9F5" stroke="#0284C7" strokeWidth="1.6" />
      <path
        d="M 23 15 L 33 15 M 25 15 L 25 24 L 16 39 C 15 41, 16.5 43, 18.8 43 L 37.2 43 C 39.5 43, 41 41, 40 39 L 31 24 L 31 15"
        fill="none"
        stroke="#0369A1"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M 19.5 34 L 36.5 34" stroke="#146C43" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
