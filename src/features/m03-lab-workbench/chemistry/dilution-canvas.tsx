"use client"

import * as React from "react"
import { cn, formatSI } from "@/lib/utils"

export interface DilutionCanvasProps {
  initialConcentrationM: number
  initialVolumeL: number
  finalVolumeL: number
  finalConcentrationM: number | null
  soluteMoles: number | null
  addedSolventL: number | null
  dilutionFactor: number | null
  isInvalid: boolean
  reducedMotion: boolean
  className?: string
}

/** Stratified golden-angle dispersion so solute particles spread evenly through the full liquid column. */
function generateSoluteParticles(count: number, seedOffset: number) {
  const particles: { rx: number; ry: number; phase: number }[] = []
  for (let i = 0; i < count; i += 1) {
    const u = (((i * 0.61803398875 + seedOffset) % 1) + 1) % 1
    // Stratified vertical band guarantees even top-to-bottom suspension (never clusters at bottom floor)
    const bandCenter = (i + 0.5) / Math.max(1, count)
    const jitter = ((((i * 0.38196601125 + seedOffset * 1.7) % 1) + 1) % 1 - 0.5) * (0.45 / Math.max(1, count))
    const v = Math.min(0.92, Math.max(0.08, bandCenter + jitter))
    particles.push({
      rx: 0.12 + u * 0.76,
      ry: v,
      phase: i * 0.9,
    })
  }
  return particles
}

export function DilutionCanvas({
  initialConcentrationM,
  initialVolumeL,
  finalVolumeL,
  finalConcentrationM,
  soluteMoles,
  addedSolventL,
  dilutionFactor,
  isInvalid,
  reducedMotion,
  className,
}: DilutionCanvasProps) {
  const safeC1 = Number.isFinite(initialConcentrationM) ? Math.max(0.01, initialConcentrationM) : 0.1
  const safeV1 = Number.isFinite(initialVolumeL) ? Math.max(0.05, initialVolumeL) : 0.1
  const safeV2 = Number.isFinite(finalVolumeL) ? Math.max(0.05, finalVolumeL) : 0.5
  const isVolumeViolation =
    Number.isFinite(initialVolumeL) &&
    Number.isFinite(finalVolumeL) &&
    finalVolumeL < initialVolumeL

  // Visual solute count scales monotonically with n = C1*V1 (clamped 6..26 dots) and is IDENTICAL in both flasks!
  const moleCount =
    soluteMoles !== null && Number.isFinite(soluteMoles)
      ? Math.max(0.01, soluteMoles)
      : Math.max(0.01, safeC1 * safeV1)
  const particleCount = Math.min(26, Math.max(6, Math.round(6 + Math.sqrt(moleCount) * 14)))
  const particlesStock = React.useMemo(
    () => generateSoluteParticles(particleCount, 0.13),
    [particleCount],
  )
  const particlesDiluted = React.useMemo(
    () => generateSoluteParticles(particleCount, 0.41),
    [particleCount],
  )

  // Perceptually distinct fill heights: Flask 1 (2 L) vs Flask 2 (5 L) never clamp to identical height on 0.1L -> 0.5L!
  const fillRatio1 = Math.min(0.92, Math.max(0.11, 0.08 + (safeV1 / 2.0) * 0.84))
  const fillRatio2 = Math.min(0.94, Math.max(0.12, 0.08 + Math.pow(safeV2 / 5.0, 0.72) * 0.86))

  // Visual color concentration opacity (diluted flask visibly pales by factor C2/C1)
  const stockOpacity = Math.min(0.88, Math.max(0.32, 0.35 + (Math.min(5, safeC1) / 5) * 0.52))
  const ratioC =
    !isInvalid && finalConcentrationM !== null && Number.isFinite(finalConcentrationM) && safeC1 > 0
      ? Math.min(1, Math.max(0, finalConcentrationM / safeC1))
      : 0.4
  const dilutedOpacity = Math.max(0.14, stockOpacity * ratioC)

  const flask1Height = 114 * fillRatio1
  const flask1TopY = 206 - flask1Height

  const flask2Height = 120 * fillRatio2
  const flask2TopY = 206 - flask2Height

  const stockDotRefs = React.useRef<Array<SVGCircleElement | null>>([])
  const dilutedDotRefs = React.useRef<Array<SVGCircleElement | null>>([])
  const dropletRef = React.useRef<SVGPathElement | null>(null)

  // Ref-driven 60fps Brownian particle motion + solvent droplet pulse (0 React re-renders/sec!)
  React.useEffect(() => {
    if (reducedMotion || isInvalid) return
    let rafId = 0
    const start = performance.now()

    const loop = (now: number) => {
      const t = (now - start) / 1000
      for (let i = 0; i < particlesStock.length; i += 1) {
        const p = particlesStock[i]!
        const el = stockDotRefs.current[i]
        if (el) {
          const cx = 76 + p.rx * 92 + Math.sin(t * 1.4 + p.phase) * 2.4
          const cy =
            flask1TopY +
            6 +
            p.ry * Math.max(10, flask1Height - 14) +
            Math.cos(t * 1.1 + p.phase) * 1.8
          el.setAttribute("cx", cx.toFixed(1))
          el.setAttribute("cy", cy.toFixed(1))
        }
      }
      for (let i = 0; i < particlesDiluted.length; i += 1) {
        const p = particlesDiluted[i]!
        const el = dilutedDotRefs.current[i]
        if (el) {
          const cx = 344 + p.rx * 120 + Math.sin(t * 1.2 + p.phase) * 2.8
          const cy =
            flask2TopY +
            7 +
            p.ry * Math.max(12, flask2Height - 16) +
            Math.cos(t * 1.0 + p.phase) * 2.2
          el.setAttribute("cx", cx.toFixed(1))
          el.setAttribute("cy", cy.toFixed(1))
        }
      }
      if (dropletRef.current && addedSolventL !== null && addedSolventL > 0) {
        const dropPhase = (t * 0.9) % 1
        const dropY = -30 + dropPhase * 12
        const dropOpacity = Math.sin(dropPhase * Math.PI)
        dropletRef.current.setAttribute("transform", `translate(36, ${dropY.toFixed(1)})`)
        dropletRef.current.setAttribute("opacity", dropOpacity.toFixed(2))
      }
      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [
    addedSolventL,
    flask1Height,
    flask1TopY,
    flask2Height,
    flask2TopY,
    isInvalid,
    particlesDiluted,
    particlesStock,
    reducedMotion,
  ])

  const flask1Path =
    "M 104 42 L 104 72 L 68 92 L 68 198 Q 68 208 82 208 L 162 208 Q 176 208 176 198 L 176 92 L 140 72 L 140 42 Z"
  const flask2Path =
    "M 382 36 L 382 68 L 334 88 L 334 198 Q 334 208 350 208 L 458 208 Q 474 208 474 198 L 474 88 L 426 68 L 426 36 Z"

  return (
    <div
      className={cn(
        "flex flex-col gap-5 rounded-xl border border-border bg-card p-5 sm:p-6",
        className,
      )}
    >
      <svg
        viewBox="0 0 540 250"
        role="img"
        aria-label="Minh họa hai bình định mức bảo toàn số mol chất tan khi pha loãng C1 V1 = C2 V2"
        className="h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="dil-stock-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={stockOpacity} />
            <stop offset="100%" stopColor="#0369A1" stopOpacity={Math.min(0.95, stockOpacity + 0.12)} />
          </linearGradient>
          <linearGradient id="dil-final-grad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity={dilutedOpacity} />
            <stop offset="100%" stopColor="#0284C7" stopOpacity={Math.min(0.9, dilutedOpacity + 0.08)} />
          </linearGradient>
          <clipPath id="dil-clip-flask1">
            <path d={flask1Path} />
          </clipPath>
          <clipPath id="dil-clip-flask2">
            <path d={flask2Path} />
          </clipPath>
        </defs>

        {/* ===================== FLASK 1: STOCK SOLUTION (C1, V1 · max 2 L) ===================== */}
        <g>
          <ellipse cx="122" cy="214" rx="56" ry="8" fill="#1E293B" fillOpacity="0.09" />
          {/* Clipped Liquid inside Flask 1 */}
          <g clipPath="url(#dil-clip-flask1)">
            <rect
              x="66"
              y={flask1TopY}
              width="112"
              height={flask1Height + 8}
              fill="url(#dil-stock-grad)"
            />
            <ellipse cx="122" cy={flask1TopY} rx="52" ry="5.5" fill="#7DD3FC" fillOpacity="0.7" />

            {/* Conserved Solute Particles in Flask 1 */}
            {!isInvalid
              ? particlesStock.map((p, idx) => (
                  <circle
                    key={`s1-${idx}`}
                    ref={(el) => {
                      stockDotRefs.current[idx] = el
                    }}
                    cx={76 + p.rx * 92}
                    cy={flask1TopY + 6 + p.ry * Math.max(10, flask1Height - 14)}
                    r="3.2"
                    fill="#0C4A6E"
                    stroke="#E0F2FE"
                    strokeWidth="0.9"
                  />
                ))
              : null}
          </g>

          {/* Calibrated Volumetric Graduation Marks (2 L) */}
          {[
            { vol: 0.5, label: "0,5" },
            { vol: 1.0, label: "1,0" },
            { vol: 1.5, label: "1,5" },
            { vol: 2.0, label: "2,0L" },
          ].map((tick) => {
            const y = 206 - 114 * (0.08 + (tick.vol / 2.0) * 0.84)
            return (
              <g key={tick.label}>
                <line x1="158" y1={y} x2="174" y2={y} stroke="#475569" strokeOpacity="0.55" strokeWidth="1.1" />
                <text
                  x="180"
                  y={y + 3}
                  fontSize="8.5"
                  fill="#64748B"
                  fontFamily="var(--font-mono)"
                >
                  {tick.label}
                </text>
              </g>
            )
          })}

          {/* Glass Beaker Outline */}
          <path
            d="M 104 42 L 104 72 L 68 92 L 68 198 Q 68 208 82 208 L 162 208 Q 176 208 176 198 L 176 92 L 140 72 L 140 42"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse cx="122" cy="42" rx="18" ry="4" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.6" />

          <text
            x="122"
            y="236"
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#14181F"
            fontFamily="var(--font-sans)"
          >
            Dung dịch gốc (C₁, V₁)
          </text>
        </g>

        {/* ===================== MIDDLE ARROW: + H2O SOLVENT ===================== */}
        <g transform="translate(230, 128)">
          {!isInvalid && addedSolventL !== null && addedSolventL > 0 ? (
            <path
              ref={dropletRef}
              d="M 0 -7 C 4 -1 6 3 0 6 C -6 3 -4 -1 0 -7 Z"
              transform="translate(36, -28)"
              fill="#38BDF8"
              stroke="#0284C7"
              strokeWidth="0.9"
              opacity="0.85"
            />
          ) : null}
          <path
            d="M 0 0 L 72 0 M 62 -8 L 74 0 L 62 8"
            fill="none"
            stroke={isInvalid ? "#B91C1C" : "#0369A1"}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="36"
            y="-14"
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="600"
            fill={isInvalid ? "#B91C1C" : "#0369A1"}
            fontFamily="var(--font-mono)"
          >
            {isInvalid || addedSolventL === null
              ? isVolumeViolation
                ? "V₂ < V₁ !"
                : "Ngoài miền !"
              : `+${addedSolventL.toFixed(2).replace(".", ",")}\u00A0L H₂O`}
          </text>
          <text
            x="36"
            y="18"
            textAnchor="middle"
            fontSize="9.5"
            fontWeight="600"
            fill="#334155"
            fontFamily="var(--font-mono)"
          >
            {isInvalid || soluteMoles === null
              ? "n bảo toàn"
              : `n = ${soluteMoles.toFixed(3).replace(".", ",")}\u00A0mol`}
          </text>
          {!isInvalid && soluteMoles !== null ? (
            <text
              x="36"
              y="31"
              textAnchor="middle"
              fontSize="8.5"
              fill="#64748B"
              fontFamily="var(--font-sans)"
            >
              (bảo toàn)
            </text>
          ) : null}
        </g>

        {/* ===================== FLASK 2: DILUTED SOLUTION (C2, V2 · max 5 L) ===================== */}
        <g>
          <ellipse cx="404" cy="214" rx="72" ry="9" fill="#1E293B" fillOpacity="0.09" />
          {/* Clipped Liquid inside Flask 2 */}
          <g clipPath="url(#dil-clip-flask2)">
            <rect
              x="332"
              y={flask2TopY}
              width="144"
              height={flask2Height + 8}
              fill={isInvalid ? "#E5E7EB" : "url(#dil-final-grad)"}
            />
            <ellipse
              cx="404"
              cy={flask2TopY}
              rx="68"
              ry="6.5"
              fill={isInvalid ? "#D1D5DB" : "#BAE6FD"}
              fillOpacity="0.72"
            />

            {/* EXACT Same Number of Solute Particles Spread Across Wider Volume */}
            {!isInvalid
              ? particlesDiluted.map((p, idx) => (
                  <circle
                    key={`s2-${idx}`}
                    ref={(el) => {
                      dilutedDotRefs.current[idx] = el
                    }}
                    cx={344 + p.rx * 120}
                    cy={flask2TopY + 7 + p.ry * Math.max(12, flask2Height - 16)}
                    r="3.2"
                    fill="#0C4A6E"
                    stroke="#FFFFFF"
                    strokeWidth="0.9"
                  />
                ))
              : null}
          </g>

          {/* Calibrated Volumetric Graduation Marks (5 L) */}
          {[
            { vol: 1.0, label: "1,0" },
            { vol: 2.5, label: "2,5" },
            { vol: 4.0, label: "4,0" },
            { vol: 5.0, label: "5,0L" },
          ].map((tick) => {
            const y = 206 - 120 * (0.08 + Math.pow(tick.vol / 5.0, 0.72) * 0.86)
            return (
              <g key={tick.label}>
                <line x1="456" y1={y} x2="472" y2={y} stroke="#475569" strokeOpacity="0.55" strokeWidth="1.1" />
                <text
                  x="478"
                  y={y + 3}
                  fontSize="8.5"
                  fill="#64748B"
                  fontFamily="var(--font-mono)"
                >
                  {tick.label}
                </text>
              </g>
            )
          })}

          {/* Wider Volumetric Vessel Outline */}
          <path
            d="M 382 36 L 382 68 L 334 88 L 334 198 Q 334 208 350 208 L 458 208 Q 474 208 474 198 L 474 88 L 426 68 L 426 36"
            fill="none"
            stroke={isInvalid ? "#B91C1C" : "#94A3B8"}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="404"
            cy="36"
            rx="22"
            ry="4.5"
            fill="#F8FAFC"
            stroke={isInvalid ? "#B91C1C" : "#94A3B8"}
            strokeWidth="1.6"
          />

          <text
            x="404"
            y="236"
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#14181F"
            fontFamily="var(--font-sans)"
          >
            Sau pha loãng (C₂, V₂)
          </text>
        </g>
      </svg>

      {/* Key Conservation Metrics Row */}
      <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Nồng độ mới C₂</span>
          <span
            className={cn(
              "metric-value text-lg font-bold",
              isInvalid ? "text-destructive" : "text-foreground",
            )}
          >
            {isInvalid || finalConcentrationM === null
              ? "— M"
              : formatSI(finalConcentrationM, "M", { decimals: 3 })}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Số mol chất tan n</span>
          <span className="metric-value text-lg font-bold text-domain-bio">
            {isInvalid || soluteMoles === null
              ? "— mol"
              : formatSI(soluteMoles, "mol", { decimals: 4 })}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Nước thêm (V₂ − V₁)</span>
          <span className="metric-value text-lg font-bold text-domain-che-text">
            {isInvalid || addedSolventL === null
              ? "— L"
              : formatSI(addedSolventL, "L", { decimals: 2 })}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] text-muted-foreground">Hệ số pha loãng</span>
          <span className="metric-value text-lg font-bold text-foreground">
            {isInvalid || dilutionFactor === null
              ? "—"
              : `${dilutionFactor.toFixed(2).replace(".", ",")}×`}
          </span>
        </div>
      </div>
    </div>
  )
}
