"use client"

import * as React from "react"
import { cn, formatSI } from "@/lib/utils"

export interface PhBeakerCanvasProps {
  pH: number | null
  pOH: number | null
  hPlusM: number | null
  ohMinusM: number | null
  substance: "HCl" | "NaOH"
  classificationVi: string | null
  isInvalid: boolean
  className?: string
}

interface RgbTriple {
  r: number
  g: number
  b: number
}

const PH_COLOR_STOPS: readonly { pH: number; body: RgbTriple }[] = [
  { pH: 1.0, body: { r: 232, g: 82, b: 78 } },   // Strong crimson acid
  { pH: 3.0, body: { r: 238, g: 132, b: 92 } },  // Coral-orange acid
  { pH: 5.0, body: { r: 238, g: 186, b: 84 } },  // Warm amber weak acid
  { pH: 7.0, body: { r: 98, g: 194, b: 145 } },  // Neutral botanical emerald
  { pH: 9.0, body: { r: 64, g: 184, b: 196 } },  // Teal alkaline
  { pH: 11.0, body: { r: 58, g: 158, b: 220 } }, // Cerulean base
  { pH: 14.0, body: { r: 34, g: 102, b: 188 } }, // Deep cobalt strong base
]

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)))
  return `#${[clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, "0")).join("")}`
}

function mixRgb(a: RgbTriple, b: RgbTriple, t: number): RgbTriple {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  }
}

/** Continuously interpolates pH ∈ [1, 14] into realistic translucent universal-indicator colors. */
export function getPhLiquidPalette(pH: number | null): {
  top: string
  body: string
  deep: string
} {
  if (pH === null || !Number.isFinite(pH)) {
    return { top: "#E5E7EB", body: "#D1D5DB", deep: "#9CA3AF" }
  }
  const clamped = Math.min(14, Math.max(1, pH))
  let bodyRgb = PH_COLOR_STOPS[PH_COLOR_STOPS.length - 1]!.body
  for (let i = 0; i < PH_COLOR_STOPS.length - 1; i += 1) {
    const low = PH_COLOR_STOPS[i]!
    const high = PH_COLOR_STOPS[i + 1]!
    if (clamped >= low.pH && clamped <= high.pH) {
      const ratio = (clamped - low.pH) / (high.pH - low.pH)
      bodyRgb = mixRgb(low.body, high.body, ratio)
      break
    }
  }
  const topRgb = mixRgb(bodyRgb, { r: 255, g: 255, b: 255 }, 0.34)
  const deepRgb = mixRgb(bodyRgb, { r: 20, g: 28, b: 36 }, 0.22)
  return {
    top: rgbToHex(topRgb.r, topRgb.g, topRgb.b),
    body: rgbToHex(bodyRgb.r, bodyRgb.g, bodyRgb.b),
    deep: rgbToHex(deepRgb.r, deepRgb.g, deepRgb.b),
  }
}

export function PhBeakerCanvas({
  pH,
  pOH,
  hPlusM,
  ohMinusM,
  substance,
  classificationVi,
  isInvalid,
  className,
}: PhBeakerCanvasProps) {
  const palette = getPhLiquidPalette(isInvalid ? null : pH)

  return (
    <div
      className={cn(
        "grid grid-cols-1 items-center gap-6 rounded-xl border border-border bg-card p-6 sm:grid-cols-12",
        className,
      )}
    >
      {/* Sunlit Crystal Borosilicate Glass Beaker + Dipped Glass Electrode */}
      <div className="flex justify-center sm:col-span-6">
        <svg
          viewBox="0 0 280 260"
          role="img"
          aria-label={`Cốc thủy tinh chứa dung dịch ${substance} tại 25 °C${pH !== null ? `, pH ${pH.toFixed(2)}` : ""}`}
          className="h-auto w-full max-w-[260px] select-none"
        >
          <defs>
            <linearGradient id="che-liquid-grad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={palette.top} stopOpacity="0.82" />
              <stop offset="55%" stopColor={palette.body} stopOpacity="0.86" />
              <stop offset="100%" stopColor={palette.deep} stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id="che-glass-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.14" />
              <stop offset="78%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.48" />
            </linearGradient>
            <linearGradient id="che-probe-body" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#E2E8F0" />
              <stop offset="50%" stopColor="#F8FAFC" />
              <stop offset="100%" stopColor="#CBD5E1" />
            </linearGradient>
          </defs>

          {/* Soft Studio Tabletop Contact Shadow */}
          <ellipse cx="136" cy="236" rx="76" ry="11" fill="#1E293B" fillOpacity="0.1" />

          {/* Back Rim of Beaker */}
          <ellipse
            cx="136"
            cy="64"
            rx="68"
            ry="13"
            fill="#F8FAFC"
            fillOpacity="0.6"
            stroke="#94A3B8"
            strokeWidth="1.5"
          />

          {/* Liquid Volume Inside Beaker */}
          <path
            d="M 74 128 L 77 218 Q 78 232 136 232 Q 194 232 195 218 L 198 128 Z"
            fill="url(#che-liquid-grad)"
          />

          {/* Liquid Top Meniscus Ellipse */}
          <ellipse
            cx="136"
            cy="128"
            rx="62"
            ry="11"
            fill={palette.top}
            fillOpacity="0.92"
            stroke={palette.deep}
            strokeOpacity="0.3"
            strokeWidth="1"
          />

          {/* Subtle Dominant Ion Density Cue inside Solution (H⁺ vs OH⁻) */}
          {!isInvalid && pH !== null ? (
            <g opacity="0.52">
              {Array.from({
                length: Math.min(12, Math.max(3, Math.round(Math.abs(pH - 7) * 2.1))),
              }).map((_, idx) => {
                const cx = 88 + ((idx * 37) % 94)
                const cy = 148 + ((idx * 29) % 68)
                const isAcid = pH < 7
                return (
                  <g key={idx}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="5.5"
                      fill="#FFFFFF"
                      fillOpacity="0.55"
                    />
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      fontSize="7.5"
                      fontWeight="700"
                      fill={isAcid ? "#991B1B" : "#0C4A6E"}
                      fontFamily="var(--font-mono)"
                    >
                      {isAcid ? "H⁺" : "OH⁻"}
                    </text>
                  </g>
                )
              })}
            </g>
          ) : null}

          {/* Dipped Glass pH Electrode Probe */}
          <g transform="translate(178, 126) rotate(22)">
            {/* Probe Cable */}
            <path
              d="M 0 -108 Q 18 -134 52 -136"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            {/* Upper Cap */}
            <rect
              x="-8"
              y="-108"
              width="16"
              height="36"
              rx="5"
              fill="url(#che-probe-body)"
              stroke="#94A3B8"
              strokeWidth="1.2"
            />
            {/* Glass Shaft */}
            <rect
              x="-6"
              y="-72"
              width="12"
              height="130"
              rx="4"
              fill="#F1F5F9"
              fillOpacity="0.72"
              stroke="#94A3B8"
              strokeWidth="1.1"
            />
            {/* Internal Silver/AgCl Core Wire */}
            <line x1="0" y1="-64" x2="0" y2="48" stroke="#64748B" strokeWidth="2" />
            {/* Sensing Bulb Tip */}
            <circle
              cx="0"
              cy="56"
              r="7.5"
              fill={palette.body}
              fillOpacity="0.55"
              stroke="#64748B"
              strokeWidth="1.2"
            />
          </g>

          {/* Front Crystal Glass Wall + Pouring Spout */}
          <path
            d="M 60 62 Q 67 64 68 74 L 74 218 Q 76 235 136 235 Q 196 235 198 218 L 204 64"
            fill="url(#che-glass-sheen)"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Front Top Lip */}
          <path
            d="M 60 62 Q 69 76 136 77 Q 204 77 204 64"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="1.8"
          />

          {/* Calibrated Volumetric Graduation Marks (mL) */}
          {[
            { y: 112, label: "250" },
            { y: 142, label: "200" },
            { y: 172, label: "150" },
            { y: 202, label: "100" },
          ].map((tick) => (
            <g key={tick.label}>
              <line
                x1="158"
                y1={tick.y}
                x2="174"
                y2={tick.y}
                stroke="#475569"
                strokeOpacity="0.55"
                strokeWidth="1.2"
              />
              <text
                x="178"
                y={tick.y + 3.5}
                fontSize="9"
                fill="#475569"
                fillOpacity="0.75"
                fontFamily="var(--font-mono)"
              >
                {tick.label}
              </text>
            </g>
          ))}

          {/* Glass Vertical Specular Highlight */}
          <rect
            x="83"
            y="84"
            width="8"
            height="128"
            rx="4"
            fill="#FFFFFF"
            fillOpacity="0.45"
          />
        </svg>
      </div>

      {/* Calibrated Digital pH Readout Column */}
      <div className="flex flex-col gap-3 sm:col-span-6">
        <div className="flex flex-col gap-1 border-b border-border pb-3">
          <span className="text-xs font-medium text-muted-foreground">
            Giá trị đo từ điện cực thủy tinh
          </span>
          <span
            className={cn(
              "metric-value text-4xl font-bold tracking-tight",
              isInvalid ? "text-destructive" : "text-foreground",
            )}
          >
            {isInvalid || pH === null ? "pH —" : `pH ${pH.toFixed(2).replace(".", ",")}`}
          </span>
          {classificationVi && !isInvalid ? (
            <div className="flex items-center gap-2 pt-0.5 text-xs font-medium text-foreground">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: palette.deep }}
                aria-hidden="true"
              />
              <span>
                {substance} · {classificationVi} (25 °C)
              </span>
            </div>
          ) : null}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Chỉ số pOH</dt>
            <dd className="metric-value text-sm font-semibold text-foreground">
              {isInvalid || pOH === null ? "—" : pOH.toFixed(2).replace(".", ",")}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Nhiệt độ chuẩn</dt>
            <dd className="metric-value text-sm font-semibold text-foreground">25,0 °C</dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Nồng độ [H⁺]</dt>
            <dd className="metric-value text-sm font-semibold text-foreground">
              {isInvalid || hPlusM === null
                ? "—"
                : formatSI(hPlusM, "M", { decimals: 1, scientific: true })}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">Nồng độ [OH⁻]</dt>
            <dd className="metric-value text-sm font-semibold text-foreground">
              {isInvalid || ohMinusM === null
                ? "—"
                : formatSI(ohMinusM, "M", { decimals: 1, scientific: true })}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
