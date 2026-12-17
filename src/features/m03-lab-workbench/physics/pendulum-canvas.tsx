"use client"

import * as React from "react"
import { Pause, Play, RotateCcw, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { evaluatePendulumAngleDeg } from "@/engines/sim/phy02-pendulum"
import { cn, formatSI } from "@/lib/utils"

export interface PendulumCanvasProps {
  lengthM: number
  gravityMs2: number
  initialAngleDeg: number
  theoreticalPeriodS: number | null
  isInvalid: boolean
  reducedMotion: boolean
  isRunning: boolean
  onToggleRunning: () => void
  onTimeUpdate?: (timeSec: number) => void
  onInitialAngleChange?: (nextAngleDeg: number) => void
  className?: string
}

const PIVOT_X = 180
const PIVOT_Y = 44
const ENERGY_BAR_W = 128

export function PendulumCanvas({
  lengthM,
  gravityMs2,
  initialAngleDeg,
  theoreticalPeriodS,
  isInvalid,
  reducedMotion,
  isRunning,
  onToggleRunning,
  onTimeUpdate,
  onInitialAngleChange,
  className,
}: PendulumCanvasProps) {
  const [stopwatchRunning, setStopwatchRunning] = React.useState(false)
  const [stopwatchSec, setStopwatchSec] = React.useState(0)
  const [measuredPeriods, setMeasuredPeriods] = React.useState<readonly number[]>([])
  const [isDraggingBob, setIsDraggingBob] = React.useState(false)

  const svgRef = React.useRef<SVGSVGElement | null>(null)
  const cordRef = React.useRef<SVGLineElement | null>(null)
  const shadowRef = React.useRef<SVGEllipseElement | null>(null)
  const bobGroupRef = React.useRef<SVGGElement | null>(null)
  const angleTextRef = React.useRef<SVGTextElement | null>(null)
  const keBarRef = React.useRef<SVGRectElement | null>(null)
  const peBarRef = React.useRef<SVGRectElement | null>(null)

  const simTimeRef = React.useRef(0)
  const stopwatchSecRef = React.useRef(0)
  const stopwatchRunningRef = React.useRef(stopwatchRunning)
  const onTimeUpdateRef = React.useRef(onTimeUpdate)
  const lastReportedBucketRef = React.useRef(-1)
  const lastStopwatchBucketRef = React.useRef(-1)

  const safeLengthM = Number.isFinite(lengthM) ? lengthM : 1.0
  const safeGravityMs2 = Number.isFinite(gravityMs2) ? gravityMs2 : 9.81
  const safeInitialAngleDeg = Number.isFinite(initialAngleDeg) ? initialAngleDeg : 5
  const visualLengthPx = 76 + ((Math.min(3, Math.max(0.1, safeLengthM)) - 0.1) / 2.9) * 98

  React.useEffect(() => {
    stopwatchRunningRef.current = stopwatchRunning
  }, [stopwatchRunning])

  React.useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate
  }, [onTimeUpdate])

  const applyPendulumFrame = React.useCallback(
    (angleDeg: number) => {
      const visualAngleRad = ((angleDeg * 2.4) * Math.PI) / 180
      const bobX = PIVOT_X + Math.sin(visualAngleRad) * visualLengthPx
      const bobY = PIVOT_Y + Math.cos(visualAngleRad) * visualLengthPx

      if (cordRef.current) {
        cordRef.current.setAttribute("x2", bobX.toFixed(2))
        cordRef.current.setAttribute("y2", bobY.toFixed(2))
      }
      if (shadowRef.current) {
        shadowRef.current.setAttribute("cx", bobX.toFixed(2))
      }
      if (bobGroupRef.current) {
        bobGroupRef.current.setAttribute("transform", `translate(${bobX.toFixed(2)}, ${bobY.toFixed(2)})`)
      }
      if (angleTextRef.current) {
        const sign = angleDeg >= 0 ? "+" : ""
        angleTextRef.current.textContent = `θ(t) = ${sign}${angleDeg.toFixed(2).replace(".", ",")}°`
      }

      const maxAmp = Math.max(0.01, Math.abs(safeInitialAngleDeg))
      const peFrac = isInvalid ? 0 : Math.min(1, Math.pow(angleDeg / maxAmp, 2))
      const keFrac = isInvalid ? 0 : Math.max(0, 1 - peFrac)
      if (peBarRef.current) {
        peBarRef.current.setAttribute("width", (peFrac * ENERGY_BAR_W).toFixed(1))
      }
      if (keBarRef.current) {
        keBarRef.current.setAttribute("width", (keFrac * ENERGY_BAR_W).toFixed(1))
      }
    },
    [isInvalid, safeInitialAngleDeg, visualLengthPx],
  )

  // Ref-driven 60fps SVG animation (zero 60Hz React state loop!)
  React.useEffect(() => {
    const computeCurrentAngle = (tSec: number) =>
      isInvalid
        ? 0
        : reducedMotion || isDraggingBob
          ? safeInitialAngleDeg
          : evaluatePendulumAngleDeg(
              {
                lengthM: safeLengthM,
                gravityMs2: safeGravityMs2,
                initialAngleDeg: safeInitialAngleDeg,
              },
              tSec,
            )

    applyPendulumFrame(computeCurrentAngle(simTimeRef.current))
    if (isInvalid || reducedMotion || !isRunning || isDraggingBob) return

    let rafId = 0
    let lastMs = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastMs) / 1000, 0.05)
      lastMs = now
      simTimeRef.current += dt

      applyPendulumFrame(computeCurrentAngle(simTimeRef.current))

      // Notify parent chart cursor at 10 Hz without tearing down RAF
      const bucket = Math.floor(simTimeRef.current * 10)
      if (bucket !== lastReportedBucketRef.current) {
        lastReportedBucketRef.current = bucket
        onTimeUpdateRef.current?.(simTimeRef.current)
      }

      if (stopwatchRunningRef.current) {
        stopwatchSecRef.current += dt
        // Update stopwatch readout at 20 Hz for crisp 0.05s readability without 60Hz thrash
        const swBucket = Math.floor(stopwatchSecRef.current * 20)
        if (swBucket !== lastStopwatchBucketRef.current) {
          lastStopwatchBucketRef.current = swBucket
          setStopwatchSec(stopwatchSecRef.current)
        }
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [
    applyPendulumFrame,
    isDraggingBob,
    isInvalid,
    isRunning,
    reducedMotion,
    safeGravityMs2,
    safeInitialAngleDeg,
    safeLengthM,
  ])

  const initialVisualRad = ((safeInitialAngleDeg * 2.4) * Math.PI) / 180
  const initialBobX = PIVOT_X + Math.sin(initialVisualRad) * visualLengthPx
  const initialBobY = PIVOT_Y + Math.cos(initialVisualRad) * visualLengthPx

  const maxVisualRad = ((Math.min(10, Math.max(1, safeInitialAngleDeg)) * 2.4) * Math.PI) / 180
  const arcLeftX = PIVOT_X - Math.sin(maxVisualRad) * visualLengthPx
  const arcLeftY = PIVOT_Y + Math.cos(maxVisualRad) * visualLengthPx
  const arcRightX = PIVOT_X + Math.sin(maxVisualRad) * visualLengthPx
  const arcRightY = PIVOT_Y + Math.cos(maxVisualRad) * visualLengthPx

  const updateAngleFromPointer = (clientX: number, clientY: number) => {
    if (!svgRef.current || !onInitialAngleChange) return
    const rect = svgRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const svgX = ((clientX - rect.left) / rect.width) * 360
    const svgY = ((clientY - rect.top) / rect.height) * 282
    const dx = svgX - PIVOT_X
    const dy = Math.max(20, svgY - PIVOT_Y)
    const visualDeg = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI
    const physicalDeg = Math.min(10, Math.max(1, Math.round((visualDeg / 2.4) * 2) / 2))
    simTimeRef.current = 0
    onInitialAngleChange(physicalDeg)
  }

  const handleBobPointerDown: React.PointerEventHandler<SVGGElement> = (event) => {
    if (isInvalid || !onInitialAngleChange) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDraggingBob(true)
    updateAngleFromPointer(event.clientX, event.clientY)
  }

  const handleBobPointerMove: React.PointerEventHandler<SVGGElement> = (event) => {
    if (!isDraggingBob) return
    updateAngleFromPointer(event.clientX, event.clientY)
  }

  const handleBobPointerUp: React.PointerEventHandler<SVGGElement> = (event) => {
    if (!isDraggingBob) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setIsDraggingBob(false)
  }

  const handleLapStopwatch = () => {
    if (stopwatchSecRef.current > 0.05) {
      setMeasuredPeriods((prev) => [stopwatchSecRef.current, ...prev].slice(0, 3))
      stopwatchSecRef.current = 0
      lastStopwatchBucketRef.current = -1
      setStopwatchSec(0)
    }
  }

  const handleResetStopwatch = () => {
    setStopwatchRunning(false)
    stopwatchSecRef.current = 0
    lastStopwatchBucketRef.current = -1
    setStopwatchSec(0)
    setMeasuredPeriods([])
  }

  const latestMeasured = measuredPeriods[0] ?? null
  const relErrorPct =
    latestMeasured !== null && theoreticalPeriodS && theoreticalPeriodS > 0
      ? Math.abs((latestMeasured - theoreticalPeriodS) / theoreticalPeriodS) * 100
      : null

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <svg
        ref={svgRef}
        viewBox="0 0 360 282"
        role="img"
        aria-label={`Con lắc đơn lý tưởng chiều dài ${safeLengthM.toFixed(2).replace(".", ",")} m, biên độ góc ${safeInitialAngleDeg.toFixed(1).replace(".", ",")} độ`}
        className="h-auto w-full max-w-[348px] select-none touch-none"
      >
        <defs>
          <radialGradient id="pendulum-brass-bob" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#FEF0B8" />
            <stop offset="45%" stopColor="#D99B38" />
            <stop offset="85%" stopColor="#9E681A" />
            <stop offset="100%" stopColor="#6D450F" />
          </radialGradient>
          <linearGradient id="pendulum-stand" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5C4938" />
            <stop offset="50%" stopColor="#7A614A" />
            <stop offset="100%" stopColor="#4A3A2B" />
          </linearGradient>
        </defs>

        {/* Sunlit Wooden Base & Pivot Arm */}
        <rect x="76" y="232" width="208" height="12" rx="6" fill="#E6E0D3" stroke="#D3CBB9" />
        <rect x="116" y="24" width="128" height="14" rx="5" fill="url(#pendulum-stand)" />
        <circle cx={PIVOT_X} cy={PIVOT_Y} r="6.5" fill="#B58130" stroke="#7A5218" strokeWidth="1.5" />

        {/* Equilibrium Vertical Reference Dashed Line */}
        <line
          x1={PIVOT_X}
          y1={PIVOT_Y + 6}
          x2={PIVOT_X}
          y2={PIVOT_Y + visualLengthPx + 18}
          stroke="#D6D2C6"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        {/* Calibrated Protractor Arc */}
        <path
          d={`M ${PIVOT_X - 36} ${PIVOT_Y + 46} A 58 58 0 0 0 ${PIVOT_X + 36} ${PIVOT_Y + 46}`}
          fill="none"
          stroke={isDraggingBob ? "#D97706" : "#CBD5E1"}
          strokeWidth={isDraggingBob ? "2.2" : "1.4"}
        />

        {/* Bob Trajectory Arc */}
        {!isInvalid ? (
          <path
            d={`M ${arcLeftX} ${arcLeftY} A ${visualLengthPx} ${visualLengthPx} 0 0 0 ${arcRightX} ${arcRightY}`}
            fill="none"
            stroke="#D97706"
            strokeOpacity={isDraggingBob ? "0.65" : "0.32"}
            strokeWidth={isDraggingBob ? "2.5" : "2"}
            strokeDasharray="4 4"
          />
        ) : null}

        {/* Suspension Cord */}
        <line
          ref={cordRef}
          x1={PIVOT_X}
          y1={PIVOT_Y}
          x2={initialBobX}
          y2={initialBobY}
          stroke="#374151"
          strokeWidth="2"
        />

        {/* Soft Floor Shadow Directly Below Bob */}
        <ellipse
          ref={shadowRef}
          cx={initialBobX}
          cy={236}
          rx="18"
          ry="4.5"
          fill="#1F2937"
          fillOpacity="0.14"
        />

        {/* Interactive Direct-Manipulation Brass Bob */}
        <g
          ref={bobGroupRef}
          transform={`translate(${initialBobX.toFixed(2)}, ${initialBobY.toFixed(2)})`}
          onPointerDown={handleBobPointerDown}
          onPointerMove={handleBobPointerMove}
          onPointerUp={handleBobPointerUp}
          onPointerCancel={handleBobPointerUp}
          className={cn(
            onInitialAngleChange && !isInvalid && "cursor-grab active:cursor-grabbing",
          )}
        >
          {/* Invisible generous 48px touch hit area */}
          <circle cx="0" cy="0" r="24" fill="transparent" />
          <circle
            cx="0"
            cy="0"
            r="17"
            fill="url(#pendulum-brass-bob)"
            stroke={isDraggingBob ? "#D97706" : "#7C4D12"}
            strokeWidth={isDraggingBob ? "2.2" : "1.2"}
          />
          <ellipse cx="-5" cy="-6" rx="4.5" ry="3" fill="#FFFFFF" fillOpacity="0.55" />
        </g>

        {/* Live Angle & Length Readout Tags */}
        <text
          ref={angleTextRef}
          x="18"
          y="22"
          fontSize="11"
          fill="#4B5563"
          fontFamily="var(--font-mono)"
        >
          θ(t) = +{safeInitialAngleDeg.toFixed(2).replace(".", ",")}°
        </text>
        <text
          x="262"
          y="22"
          fontSize="11"
          fill="#4B5563"
          fontFamily="var(--font-mono)"
        >
          L = {Number.isFinite(lengthM) ? `${lengthM.toFixed(2).replace(".", ",")} m` : "— m"}
        </text>

        {/* Coupled Kinetic (E_đ) vs Potential (E_t) Energy Bars (60fps ref-driven) */}
        <g transform="translate(22, 256)">
          <text x="0" y="9" fontSize="9.5" fontWeight="600" fill="#146C43" fontFamily="var(--font-mono)">
            E_đ
          </text>
          <rect x="26" y="2" width={ENERGY_BAR_W} height="7" rx="3.5" fill="#EBE8DF" />
          <rect ref={keBarRef} x="26" y="2" width="0" height="7" rx="3.5" fill="#146C43" />

          <text x="166" y="9" fontSize="9.5" fontWeight="600" fill="#B45309" fontFamily="var(--font-mono)">
            E_t
          </text>
          <rect x="190" y="2" width={ENERGY_BAR_W} height="7" rx="3.5" fill="#EBE8DF" />
          <rect ref={peBarRef} x="190" y="2" width={ENERGY_BAR_W} height="7" rx="3.5" fill="#D97706" />
        </g>
      </svg>

      {onInitialAngleChange && !isInvalid ? (
        <p className="text-[11px] text-muted-foreground">
          Kéo trực tiếp quả cầu đồng để chỉnh góc thả ban đầu θ₀ (1°–10°).
        </p>
      ) : null}

      {/* Interactive Digital Stopwatch + Motion Controls */}
      <div className="flex w-full flex-col gap-2.5 border-t border-border pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="size-4 text-domain-phy-text" strokeWidth={1.75} aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground">Đồng hồ bấm giờ chu kỳ</span>
          </div>
          <span className="metric-value text-base font-bold text-foreground">
            {formatSI(stopwatchSec, "s", { decimals: 2 })}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleRunning}
            disabled={reducedMotion || isInvalid}
            className="h-9 px-2.5 sm:h-8"
          >
            {isRunning && !reducedMotion ? (
              <Pause className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Play className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{isRunning && !reducedMotion ? "Tạm dừng" : "Chạy"}</span>
          </Button>

          <Button
            type="button"
            variant={stopwatchRunning ? "default" : "outline"}
            size="sm"
            disabled={reducedMotion || !isRunning || isInvalid}
            onClick={() => setStopwatchRunning((r) => !r)}
            className="h-9 px-2.5 sm:h-8"
          >
            <span>{stopwatchRunning ? "Dừng giờ" : "Bấm giờ"}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={stopwatchSec < 0.05}
            onClick={handleLapStopwatch}
            className="h-9 px-2.5 sm:h-8"
          >
            Chốt chu kỳ
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đặt lại đồng hồ"
            onClick={handleResetStopwatch}
            className="ml-auto size-9 shrink-0 sm:size-8"
          >
            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          </Button>
        </div>

        {latestMeasured !== null ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
            <span>
              Chu kỳ đo gần nhất:{" "}
              <strong className="metric-value text-foreground">
                {formatSI(latestMeasured, "s", { decimals: 3 })}
              </strong>
            </span>
            {relErrorPct !== null ? (
              <span className="metric-value text-domain-bio">
                Sai lệch: {relErrorPct.toFixed(1).replace(".", ",")}%
              </span>
            ) : null}
          </div>
        ) : reducedMotion ? (
          <p className="text-[11px] text-muted-foreground">
            Chế độ giảm chuyển động đang bật — con lắc cố định tại biên độ góc θ₀.
          </p>
        ) : null}
      </div>
    </div>
  )
}
