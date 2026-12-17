"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface OhmCircuitCanvasProps {
  voltageV: number
  resistanceOhm: number
  currentA: number | null
  isInvalid: boolean
  reducedMotion: boolean
  className?: string
}

/** Isometric closed rectangular loop path vertices for current carrier animation. */
const LOOP_POINTS: readonly [number, number][] = [
  [112, 114], // Battery (+)
  [184, 72], // Top-right corner
  [248, 108], // Post 1
  [292, 134], // Right corner
  [218, 178], // Resistor right
  [162, 210], // Bottom corner
  [84, 165], // Post 2
  [68, 154], // Left corner
  [112, 114], // Back to battery
]

function sampleLoopPoint(tNormalized: number): { x: number; y: number } {
  const t = ((tNormalized % 1) + 1) % 1
  const segLengths: number[] = []
  let totalLen = 0
  for (let i = 0; i < LOOP_POINTS.length - 1; i += 1) {
    const a = LOOP_POINTS[i]!
    const b = LOOP_POINTS[i + 1]!
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    segLengths.push(len)
    totalLen += len
  }
  let target = t * totalLen
  for (let i = 0; i < segLengths.length; i += 1) {
    const len = segLengths[i]!
    if (target <= len || i === segLengths.length - 1) {
      const ratio = len > 0 ? target / len : 0
      const a = LOOP_POINTS[i]!
      const b = LOOP_POINTS[i + 1]!
      return {
        x: a[0] + (b[0] - a[0]) * ratio,
        y: a[1] + (b[1] - a[1]) * ratio,
      }
    }
    target -= len
  }
  return { x: 112, y: 114 }
}

/** Maps resistance magnitude to 3 color bands reminiscent of axial carbon resistors. */
function getResistorBands(resistanceOhm: number): [string, string, string] {
  if (!Number.isFinite(resistanceOhm) || resistanceOhm <= 0) {
    return ["#B91C1C", "#B91C1C", "#B91C1C"]
  }
  if (resistanceOhm < 50) return ["#D97706", "#16A34A", "#92400E"]
  if (resistanceOhm < 150) return ["#92400E", "#1F2937", "#92400E"]
  if (resistanceOhm < 400) return ["#B91C1C", "#1F2937", "#92400E"]
  if (resistanceOhm < 700) return ["#D97706", "#1F2937", "#B91C1C"]
  return ["#15803D", "#1F2937", "#B91C1C"]
}

const ELECTRON_COUNT = 10

export function OhmCircuitCanvas({
  voltageV,
  resistanceOhm,
  currentA,
  isInvalid,
  reducedMotion,
  className,
}: OhmCircuitCanvasProps) {
  const phaseRef = React.useRef(0)
  const haloRefs = React.useRef<Array<SVGCircleElement | null>>([])
  const coreRefs = React.useRef<Array<SVGCircleElement | null>>([])

  const effectiveCurrent = isInvalid || currentA === null ? 0 : Math.max(0, currentA)
  const powerW =
    !isInvalid && Number.isFinite(voltageV) && effectiveCurrent > 0
      ? Math.max(0, voltageV * effectiveCurrent)
      : 0
  // Subtle Joule thermal aura intensity scaled smoothly from 0 W -> 6 W
  const thermalGlowOpacity = Math.min(0.55, (Math.sqrt(powerW) / Math.sqrt(6)) * 0.55)

  // Visual speed scales nonlinearly so both small mA and larger A currents look smooth & informative
  const speedCyclesPerSec =
    effectiveCurrent <= 0 ? 0 : Math.min(1.15, 0.08 + Math.sqrt(effectiveCurrent) * 0.55)

  // Ref-driven SVG electron motion: 0 React re-renders per second
  React.useEffect(() => {
    const syncDots = (phase: number) => {
      for (let idx = 0; idx < ELECTRON_COUNT; idx += 1) {
        const pt = sampleLoopPoint(phase + idx / ELECTRON_COUNT)
        const halo = haloRefs.current[idx]
        const core = coreRefs.current[idx]
        if (halo) {
          halo.setAttribute("cx", pt.x.toFixed(2))
          halo.setAttribute("cy", pt.y.toFixed(2))
        }
        if (core) {
          core.setAttribute("cx", pt.x.toFixed(2))
          core.setAttribute("cy", pt.y.toFixed(2))
        }
      }
    }

    syncDots(phaseRef.current)
    if (reducedMotion || speedCyclesPerSec <= 0) return

    let rafId = 0
    let lastMs = performance.now()
    const tick = (now: number) => {
      const dt = Math.min((now - lastMs) / 1000, 0.05)
      lastMs = now
      phaseRef.current = (phaseRef.current + dt * speedCyclesPerSec) % 1
      syncDots(phaseRef.current)
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [reducedMotion, speedCyclesPerSec])

  const bands = getResistorBands(resistanceOhm)
  const loopPathD = React.useMemo(
    () =>
      LOOP_POINTS.map(([x, y], idx) => `${idx === 0 ? "M" : "L"} ${x} ${y}`).join(" "),
    [],
  )
  const dotRadius = Math.min(5.2, 3.2 + Math.sqrt(effectiveCurrent) * 2.2)
  const ammeterText = isInvalid
    ? "ERR"
    : effectiveCurrent < 1
      ? `${(effectiveCurrent * 1000).toFixed(0)} mA`
      : `${effectiveCurrent.toFixed(2).replace(".", ",")} A`

  return (
    <div className={cn("relative flex flex-col items-center justify-center", className)}>
      <svg
        viewBox="0 0 360 268"
        role="img"
        aria-label={`Sơ đồ mạch điện trở thuần với U = ${voltageV} V và R = ${resistanceOhm} Ω`}
        className="h-auto w-full max-w-[340px] select-none"
      >
        <defs>
          <linearGradient id="ohm-board-top" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FDFCF8" />
            <stop offset="100%" stopColor="#F2EDE2" />
          </linearGradient>
          <linearGradient id="ohm-board-side" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#DDD5C5" />
            <stop offset="100%" stopColor="#CFC5B2" />
          </linearGradient>
          <linearGradient id="ohm-copper" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EA8A3C" />
            <stop offset="50%" stopColor="#C96A24" />
            <stop offset="100%" stopColor="#9B4A14" />
          </linearGradient>
          <linearGradient id="ohm-battery-body" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4B5563" />
            <stop offset="45%" stopColor="#2A313D" />
            <stop offset="100%" stopColor="#171C24" />
          </linearGradient>
          <linearGradient id="ohm-battery-cap" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F6B86C" />
            <stop offset="100%" stopColor="#C67225" />
          </linearGradient>
          <linearGradient id="ohm-resistor" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F4E2C6" />
            <stop offset="55%" stopColor="#DEC095" />
            <stop offset="100%" stopColor="#BA9668" />
          </linearGradient>
          <radialGradient id="ohm-current-dot" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFF7D6" />
            <stop offset="55%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#EA580C" />
          </radialGradient>
          <radialGradient id="ohm-thermal-aura" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
          <filter id="ohm-soft-shadow" x="-15%" y="-15%" width="130%" height="140%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#1E293B" floodOpacity="0.11" />
          </filter>
        </defs>

        {/* Isometric Sunlit Ceramic Lab Breadboard */}
        <g filter="url(#ohm-soft-shadow)">
          {/* 3D Board Thickness */}
          <path
            d="M 28 156 L 166 236 Q 178 242 190 236 L 332 154 L 332 166 L 190 248 Q 178 254 166 248 L 28 168 Z"
            fill="url(#ohm-board-side)"
          />
          {/* Top Surface */}
          <path
            d="M 180 42 Q 186 38 194 42 L 328 120 Q 336 125 328 131 L 190 212 Q 178 218 166 212 L 32 134 Q 24 128 32 122 Z"
            transform="translate(0, 22)"
            fill="url(#ohm-board-top)"
            stroke="#DFD8CA"
            strokeWidth="1.5"
          />
        </g>

        {/* Copper Circuit Loop Trace */}
        <path
          d={loopPathD}
          fill="none"
          stroke={isInvalid ? "#B91C1C" : "url(#ohm-copper)"}
          strokeWidth="5.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={isInvalid ? 0.55 : 0.95}
        />

        {/* Subtle Inner Schematic Symbol (Ohm Source + Current Direction) */}
        <g transform="translate(180, 146) rotate(-30)" opacity="0.5">
          <line x1="-18" y1="0" x2="-4" y2="0" stroke="#9A5B25" strokeWidth="2.2" />
          <line x1="-4" y1="-10" x2="-4" y2="10" stroke="#9A5B25" strokeWidth="2.5" />
          <line x1="4" y1="-5" x2="4" y2="5" stroke="#9A5B25" strokeWidth="3.2" />
          <line x1="4" y1="0" x2="18" y2="0" stroke="#9A5B25" strokeWidth="2.2" />
        </g>

        {/* Live Flowing Current Spheres (ref-driven 60fps, speed proportional to I = U/R) */}
        {!isInvalid && effectiveCurrent > 0
          ? Array.from({ length: ELECTRON_COUNT }).map((_, idx) => {
              const pt = sampleLoopPoint(idx / ELECTRON_COUNT)
              return (
                <g key={idx}>
                  <circle
                    ref={(el) => {
                      haloRefs.current[idx] = el
                    }}
                    cx={pt.x}
                    cy={pt.y}
                    r={dotRadius + 2.5}
                    fill="#F59E0B"
                    fillOpacity={0.22}
                  />
                  <circle
                    ref={(el) => {
                      coreRefs.current[idx] = el
                    }}
                    cx={pt.x}
                    cy={pt.y}
                    r={dotRadius}
                    fill="url(#ohm-current-dot)"
                    stroke="#FFFFFF"
                    strokeWidth="0.8"
                  />
                </g>
              )
            })
          : null}

        {/* Inline Digital Ammeter Dial Badge on Circuit */}
        <g transform="translate(274, 58)">
          <rect
            x="-34"
            y="-14"
            width="68"
            height="28"
            rx="8"
            fill="#FFFFFF"
            stroke={isInvalid ? "#B91C1C" : "#DFD8CA"}
            strokeWidth="1.2"
          />
          <circle
            cx="-22"
            cy="0"
            r="3"
            fill={isInvalid ? "#B91C1C" : effectiveCurrent > 0 ? "#146C43" : "#94A3B8"}
          />
          <text
            x="4"
            y="4"
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={isInvalid ? "#B91C1C" : "#14181F"}
            fontFamily="var(--font-mono)"
          >
            {ammeterText}
          </text>
        </g>

        {/* Brass Binding Post Top-Right */}
        <g transform="translate(248, 102)">
          <ellipse cx="0" cy="8" rx="12" ry="7" fill="#C49A52" />
          <rect x="-10" y="-4" width="20" height="12" fill="#D9B061" />
          <ellipse cx="0" cy="-4" rx="10" ry="6" fill="#F2D28B" stroke="#B68B40" strokeWidth="1" />
        </g>

        {/* Brass Binding Post Bottom-Left */}
        <g transform="translate(96, 166)">
          <ellipse cx="0" cy="8" rx="12" ry="7" fill="#C49A52" />
          <rect x="-10" y="-4" width="20" height="12" fill="#D9B061" />
          <ellipse cx="0" cy="-4" rx="10" ry="6" fill="#F2D28B" stroke="#B68B40" strokeWidth="1" />
        </g>

        {/* Sculpted Cylindrical Voltage Source (Battery) */}
        <g transform="translate(124, 108) rotate(-30)">
          <rect x="-36" y="-16" width="66" height="32" rx="10" fill="url(#ohm-battery-body)" />
          <rect x="-36" y="-16" width="20" height="32" rx="8" fill="url(#ohm-battery-cap)" />
          <ellipse cx="30" cy="0" rx="6" ry="16" fill="#374151" />
          <rect x="-41" y="-6" width="6" height="12" rx="2" fill="#E5E7EB" />
          <text
            x="-26"
            y="4"
            fontSize="11"
            fontWeight="700"
            fill="#14181F"
            fontFamily="var(--font-mono)"
          >
            +
          </text>
          <text
            x="-4"
            y="4"
            fontSize="9.5"
            fontWeight="600"
            fill="#F8FAFC"
            fontFamily="var(--font-mono)"
          >
            {Number.isFinite(voltageV) ? `${voltageV.toFixed(1).replace(".", ",")}V` : "—"}
          </text>
        </g>

        {/* Sculpted Ceramic Axial Resistor with Dynamic Color Bands & Subtle Thermal Aura */}
        <g transform="translate(216, 178) rotate(-30)">
          {thermalGlowOpacity > 0.02 ? (
            <ellipse
              cx="0"
              cy="0"
              rx="42"
              ry="24"
              fill="url(#ohm-thermal-aura)"
              opacity={thermalGlowOpacity}
            />
          ) : null}
          <rect
            x="-28"
            y="-12"
            width="56"
            height="24"
            rx="11"
            fill="url(#ohm-resistor)"
            stroke="#AE895B"
            strokeWidth="1.2"
          />
          <rect x="-14" y="-11.5" width="5.5" height="23" fill={bands[0]} />
          <rect x="-3" y="-11.5" width="5.5" height="23" fill={bands[1]} />
          <rect x="8" y="-11.5" width="5.5" height="23" fill={bands[2]} />
        </g>
      </svg>

      {/* Subtle status caption */}
      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 rounded-full",
            isInvalid
              ? "bg-destructive"
              : effectiveCurrent > 0
                ? "bg-domain-phy"
                : "bg-muted-foreground",
          )}
        />
        <span>
          {isInvalid
            ? "Mạch bị chặn do vi phạm miền hợp lệ (R > 0)"
            : effectiveCurrent === 0
              ? "Không có dòng điện chạy qua mạch (U = 0 V)"
              : reducedMotion
                ? "Chế độ giảm chuyển động · Chiều dòng quy ước (+) → (−)"
                : "Tốc độ hạt dòng điện tỷ lệ trực tiếp với cường độ I"}
        </span>
      </div>
    </div>
  )
}
