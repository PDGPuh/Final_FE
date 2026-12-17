"use client"

import * as React from "react"
import { motion, useReducedMotion } from "framer-motion"
import { BOUNCY_SPRING, GeometricSparkBurst } from "@/components/motion/brilliant-motion"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

export type PikoMood =
  | "wave"
  | "happy"
  | "curious"
  | "thinking"
  | "pointing"
  | "celebrate"

export type PikoSize = "xs" | "sm" | "md" | "lg"

export interface PikoMascotProps {
  mood?: PikoMood
  size?: PikoSize
  peek?: boolean
  interactive?: boolean
  /** Change this value to trigger a playful squash-and-stretch reaction nod. */
  reactKey?: number | string
  className?: string
}

const SIZE_CONFIG: Record<PikoSize, { px: number; boxClass: string; peekHeightClass: string }> = {
  xs: { px: 32, boxClass: "size-8", peekHeightClass: "h-6 w-8" },
  sm: { px: 56, boxClass: "size-14", peekHeightClass: "h-10 w-14" },
  md: { px: 96, boxClass: "size-24", peekHeightClass: "h-16 w-24" },
  lg: { px: 144, boxClass: "size-36", peekHeightClass: "h-24 w-36" },
}

// Orbit coordinates sampled around the tilted brass ellipse centered at (60, 62), rx=44, ry=15, tilted -18 deg
const ORBIT_OFFSETS_X = [0, 32, 42, 24, -8, -36, -42, -20, 0]
const ORBIT_OFFSETS_Y = [0, -6, -15, -22, -18, -7, 4, 8, 0]

/**
 * Piko ("Hạt Lăng Kính Phòng Thí Nghiệm") — VirtualLab's 100% original Science AI Mascot.
 * Sculpted rounded-hexagonal botanical optical droplet with tilted warm-brass orbital ring,
 * dual expressive pill eyes, subtle pointer eye-tracking, and 6 distinct moods (NFR18 compliant).
 */
export function PikoMascot({
  mood = "wave",
  size = "md",
  peek = false,
  interactive = false,
  reactKey,
  className,
}: PikoMascotProps): React.JSX.Element {
  const rawId = React.useId()
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "")
  const containerRef = React.useRef<HTMLDivElement | null>(null)

  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const [gaze, setGaze] = React.useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [boopCount, setBoopCount] = React.useState(0)
  const [isBooped, setIsBooped] = React.useState(false)
  const boopTimerRef = React.useRef<number | null>(null)

  React.useEffect(() => {
    return () => {
      if (boopTimerRef.current !== null) {
        window.clearTimeout(boopTimerRef.current)
      }
    }
  }, [])

  const handleBoop = () => {
    if (!interactive || shouldReduceMotion) return
    setBoopCount((c) => c + 1)
    setIsBooped(true)
    if (boopTimerRef.current !== null) {
      window.clearTimeout(boopTimerRef.current)
    }
    boopTimerRef.current = window.setTimeout(() => {
      setIsBooped(false)
      boopTimerRef.current = null
    }, 950)
  }

  React.useEffect(() => {
    if (!interactive || shouldReduceMotion) return

    let frameId = 0
    const handlePointerMove = (event: PointerEvent) => {
      if (frameId !== 0) return
      frameId = window.requestAnimationFrame(() => {
        frameId = 0
        const node = containerRef.current
        if (!node) return
        const rect = node.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const dx = event.clientX - cx
        const dy = event.clientY - cy
        const dist = Math.hypot(dx, dy) || 1
        const maxRange = 220
        const strength = Math.min(1, dist / maxRange)
        const maxOffset = 2.6
        setGaze({
          x: Number(((dx / dist) * maxOffset * strength).toFixed(2)),
          y: Number(((dy / dist) * (maxOffset * 0.75) * strength).toFixed(2)),
        })
      })
    }

    window.addEventListener("pointermove", handlePointerMove, { passive: true })
    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId)
      }
    }
  }, [interactive, shouldReduceMotion])

  const cfg = SIZE_CONFIG[size]
  const isCompact = size === "xs"
  const activeGaze = interactive && !shouldReduceMotion ? gaze : { x: 0, y: 0 }

  // Mood-specific base pupil gaze bias
  const moodPupilBase = React.useMemo(() => {
    if (mood === "pointing") return { x: 2.2, y: -0.4 }
    if (mood === "curious") return { x: -1.1, y: -0.8 }
    return { x: 0, y: 0 }
  }, [mood])

  const bodyAnimation = React.useMemo(() => {
    if (shouldReduceMotion) {
      return { y: 0, rotate: mood === "curious" ? -4 : mood === "pointing" ? 3 : 0 }
    }
    switch (mood) {
      case "wave":
        return { y: [0, -3.5, 0], rotate: [-2.5, 2.5, -2.5] }
      case "happy":
        return { y: [0, -3, 0], rotate: [0, 1.5, 0] }
      case "curious":
        return { y: [0, -2, 0], rotate: [-5.5, -3.5, -5.5] }
      case "thinking":
        return { y: [0, -2.5, 0], rotate: [-1.5, 1.5, -1.5] }
      case "pointing":
        return { y: [0, -2, 0], rotate: [3, 4.5, 3] }
      case "celebrate":
        return { y: [0, -6.5, 0, -3, 0], rotate: [-4, 4, -2, 2, 0] }
    }
  }, [mood, shouldReduceMotion])

  const bodyTransition = React.useMemo(() => {
    if (shouldReduceMotion) return { duration: 0.01 }
    if (mood === "celebrate") {
      return { duration: 1.5, repeat: Infinity, repeatDelay: 0.5, ease: "easeInOut" as const }
    }
    return { duration: 3.4, repeat: Infinity, ease: "easeInOut" as const }
  }, [mood, shouldReduceMotion])

  const effectiveMood: PikoMood = isBooped ? "celebrate" : mood
  const orbitDuration =
    effectiveMood === "thinking" ? 1.45 : effectiveMood === "celebrate" ? 2.1 : 4.6
  const showCrescentEyes = effectiveMood === "happy" || effectiveMood === "celebrate"
  const activeReactionKey = `${reactKey ?? "idle"}-${boopCount}`

  return (
    <motion.div
      ref={containerRef}
      role={interactive ? "button" : "img"}
      tabIndex={interactive && !isCompact ? 0 : undefined}
      onClick={interactive ? handleBoop : undefined}
      onKeyDown={
        interactive && !isCompact
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                handleBoop()
              }
            }
          : undefined
      }
      aria-label="Linh vật trợ lý khoa học Piko"
      whileHover={interactive && !shouldReduceMotion ? { scale: 1.06 } : undefined}
      whileTap={
        interactive && !shouldReduceMotion
          ? { scaleX: 1.12, scaleY: 0.88, y: 2 }
          : undefined
      }
      transition={BOUNCY_SPRING}
      className={cn(
        "relative inline-flex shrink-0 select-none items-start justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-full",
        interactive && "cursor-pointer",
        peek ? cn("overflow-hidden", cfg.peekHeightClass) : cfg.boxClass,
        className,
      )}
    >
      {boopCount > 0 && !peek && !isCompact ? (
        <GeometricSparkBurst triggerKey={boopCount} scale={size === "lg" ? 1.15 : size === "sm" ? 0.65 : 0.9} />
      ) : null}

      <motion.div
        key={activeReactionKey}
        initial={
          shouldReduceMotion || (reactKey === undefined && boopCount === 0)
            ? false
            : { scaleX: 1.1, scaleY: 0.9, y: 2 }
        }
        animate={{ scaleX: 1, scaleY: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : BOUNCY_SPRING}
        className="inline-flex items-start justify-center"
      >
      <svg
        viewBox="0 0 120 120"
        width={cfg.px}
        height={cfg.px}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 overflow-visible"
      >
        <defs>
          <radialGradient id={`piko-shadow-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#146C43" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#146C43" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`piko-body-${uid}`} x1="20%" y1="12%" x2="82%" y2="92%">
            <stop offset="0%" stopColor="#5EEAD4" />
            <stop offset="32%" stopColor="#16A34A" />
            <stop offset="76%" stopColor="#146C43" />
            <stop offset="100%" stopColor="#0D472C" />
          </linearGradient>

          <radialGradient id={`piko-core-${uid}`} cx="38%" cy="28%" r="64%">
            <stop offset="0%" stopColor="#CCFBF1" stopOpacity="0.82" />
            <stop offset="45%" stopColor="#34D399" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#146C43" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={`piko-brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#F4D37E" />
            <stop offset="52%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#92400E" />
          </linearGradient>
        </defs>

        {/* Ground ambient contact shadow responding to hover buoyancy */}
        {!peek && !isCompact ? (
          <motion.g
            style={{ transformOrigin: "60px 108px" }}
            initial={{ scaleX: 1, opacity: 0.9 }}
            animate={
              shouldReduceMotion
                ? { scaleX: 1, opacity: 0.9 }
                : { scaleX: [1, 0.84, 1], opacity: [0.95, 0.55, 0.95] }
            }
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
          >
            <ellipse cx={60} cy={108} rx={26} ry={5.5} fill={`url(#piko-shadow-${uid})`} />
          </motion.g>
        ) : null}

        {/* Celebrate brass diamond glints */}
        {effectiveMood === "celebrate" ? (
          <g aria-hidden="true">
            <motion.g
              initial={{ scale: 1, opacity: 0.9 }}
              animate={
                shouldReduceMotion
                  ? { scale: 1, opacity: 0.9 }
                  : { scale: [0.8, 1.2, 0.8], opacity: [0.45, 1, 0.45] }
              }
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "20px 26px" }}
            >
              <path d="M20 19L22 24L27 26L22 28L20 33L18 28L13 26L18 24Z" fill="#D97706" />
            </motion.g>
            <motion.g
              initial={{ scale: 1, opacity: 0.9 }}
              animate={
                shouldReduceMotion
                  ? { scale: 1, opacity: 0.9 }
                  : { scale: [1.1, 0.75, 1.1], opacity: [0.95, 0.4, 0.95] }
              }
              transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
              style={{ transformOrigin: "102px 24px" }}
            >
              <path d="M102 18L103.8 22.2L108 24L103.8 25.8L102 30L100.2 25.8L96 24L100.2 22.2Z" fill="#16A34A" />
            </motion.g>
          </g>
        ) : null}

        <motion.g
          initial={{ y: 0, rotate: 0 }}
          animate={bodyAnimation}
          transition={bodyTransition}
          style={{ transformOrigin: "60px 62px" }}
        >
          {/* Back half of tilted warm-brass orbital ring */}
          <g transform="rotate(-18 60 62)">
            <path
              d="M16 62A44 15 0 0 1 104 62"
              stroke={`url(#piko-brass-${uid})`}
              strokeWidth={isCompact ? 3.2 : 2.5}
              strokeOpacity="0.6"
              strokeLinecap="round"
            />
          </g>

          {/* Sculpted rounded-hexagonal botanical prism/droplet body */}
          <path
            d="M60 18C65.5 18 70.8 19.6 75.4 22.5L88.8 31C95.8 35.4 100 43.1 100 51.4V68.6C100 76.9 95.8 84.6 88.8 89L75.4 97.5C70.8 100.4 65.5 102 60 102C54.5 102 49.2 100.4 44.6 97.5L31.2 89C24.2 84.6 20 76.9 20 68.6V51.4C20 43.1 24.2 35.4 31.2 31L44.6 22.5C49.2 19.6 54.5 18 60 18Z"
            fill={`url(#piko-body-${uid})`}
            stroke="#0F5132"
            strokeWidth={isCompact ? 2.6 : 1.8}
          />

          {/* Translucent optical core glow */}
          <path
            d="M60 22C64.6 22 69 23.3 72.9 25.8L84.7 33.2C90.6 36.9 94.2 43.4 94.2 50.4V66.6C94.2 73.6 90.6 80.1 84.7 83.8L72.9 91.2C69 93.7 64.6 95 60 95C55.4 95 51 93.7 47.1 91.2L35.3 83.8C29.4 80.1 25.8 73.6 25.8 66.6V50.4C25.8 43.4 29.4 36.9 35.3 33.2L47.1 25.8C51 23.3 55.4 22 60 22Z"
            fill={`url(#piko-core-${uid})`}
          />

          {/* Subtle refractive prism facet edge */}
          {!isCompact ? (
            <path
              d="M60 24.5L88.5 41.5V77.5L60 94.5L31.5 77.5V41.5L60 24.5Z"
              stroke="#FFFFFF"
              strokeOpacity="0.22"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          ) : null}

          {/* Specular optical glass crescent highlight */}
          <path
            d="M34 40C39 32 47 26.8 57 25.8"
            stroke="#FFFFFF"
            strokeOpacity="0.82"
            strokeWidth={isCompact ? 4 : 3.2}
            strokeLinecap="round"
          />
          <circle cx={30} cy={47} r={2} fill="#FFFFFF" fillOpacity={0.75} />

          {/* Clean white luminous face plate backdrop for ultra-crisp eye contrast */}
          <rect
            x={34}
            y={45}
            width={52}
            height={30}
            rx={15}
            fill="#FFFFFF"
            fillOpacity={0.94}
          />

          {/* Dual expressive eyes + gentle blink + pointer gaze */}
          <motion.g
            initial={{ x: 0, y: 0 }}
            animate={
              mood === "thinking" && !shouldReduceMotion
                ? { x: [-2.2, 2.2, -2.2], y: -0.6 }
                : {
                    x: moodPupilBase.x + activeGaze.x,
                    y: moodPupilBase.y + activeGaze.y,
                  }
            }
            transition={
              mood === "thinking" && !shouldReduceMotion
                ? { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
                : { type: "spring", stiffness: 260, damping: 24, mass: 0.5 }
            }
          >
            {showCrescentEyes ? (
              <g stroke="#14181F" strokeWidth={isCompact ? 3.8 : 3.2} strokeLinecap="round">
                <path d="M43 60C45 55.2 50 55.2 52 60" />
                <path d="M68 60C70 55.2 75 55.2 77 60" />
              </g>
            ) : (
              <motion.g
                style={{ transformOrigin: "60px 58px" }}
                initial={{ scaleY: 1 }}
                animate={
                  shouldReduceMotion
                    ? { scaleY: 1 }
                    : { scaleY: [1, 1, 1, 0.08, 1] }
                }
                transition={{
                  duration: 4.4,
                  times: [0, 0.88, 0.93, 0.96, 1],
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              >
                {/* Left rounded pill eye */}
                <rect
                  x={44}
                  y={52}
                  width={7.2}
                  height={mood === "curious" ? 11.2 : 12.2}
                  rx={3.6}
                  fill="#14181F"
                />
                <circle cx={46.3} cy={55.3} r={1.5} fill="#FFFFFF" />

                {/* Right rounded pill eye */}
                <rect
                  x={68.8}
                  y={mood === "curious" ? 50.8 : 52}
                  width={7.2}
                  height={mood === "curious" ? 13.4 : 12.2}
                  rx={3.6}
                  fill="#14181F"
                />
                <circle cx={71.1} cy={55.3} r={1.5} fill="#FFFFFF" />
              </motion.g>
            )}
          </motion.g>

          {/* Expressive minimal mouth */}
          {!isCompact ? (
            mood === "thinking" ? (
              <path
                d="M55.5 68.5H64.5"
                stroke="#146C43"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            ) : mood === "curious" ? (
              <circle cx={60} cy={68.2} r={2.2} fill="#146C43" />
            ) : mood === "celebrate" ? (
              <path
                d="M54.5 66.5C56.2 71.2 63.8 71.2 65.5 66.5Z"
                fill="#146C43"
                stroke="#146C43"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M55 67.2C57.2 70.1 62.8 70.1 65 67.2"
                stroke="#146C43"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            )
          ) : null}

          {/* Subtle botanical cheek glow dots */}
          {!isCompact ? (
            <>
              <circle cx={40.5} cy={65} r={2.4} fill="#5EEAD4" fillOpacity={0.55} />
              <circle cx={79.5} cy={65} r={2.4} fill="#5EEAD4" fillOpacity={0.55} />
            </>
          ) : null}

          {/* Front half of tilted warm-brass orbital ring crossing over Piko's body */}
          <g transform="rotate(-18 60 62)">
            <path
              d="M104 62A44 15 0 0 1 16 62"
              stroke={`url(#piko-brass-${uid})`}
              strokeWidth={isCompact ? 3.2 : 2.6}
              strokeLinecap="round"
            />
          </g>

          {/* Tiny glowing brass orbital spark animated strictly via motion.g transform (ZERO cx/cy animation!) */}
          <motion.g
            initial={{ x: 0, y: 0 }}
            animate={
              shouldReduceMotion
                ? { x: 0, y: 0 }
                : { x: ORBIT_OFFSETS_X, y: ORBIT_OFFSETS_Y }
            }
            transition={{
              duration: orbitDuration,
              repeat: Infinity,
              ease: "linear",
            }}
          >
            <circle
              cx={58}
              cy={75}
              r={isCompact ? 4.2 : 3.4}
              fill="#F4D37E"
              stroke="#B45309"
              strokeWidth={1.3}
            />
          </motion.g>
        </motion.g>
      </svg>
      </motion.div>
    </motion.div>
  )
}
