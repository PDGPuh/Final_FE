"use client"

import * as React from "react"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  BOUNCY_SPRING,
  BRILLIANT_EASE,
  GeometricSparkBurst,
} from "@/components/motion/brilliant-motion"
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

const SIZE_CONFIG: Record<
  PikoSize,
  { boxClass: string; peekHeightClass: string; shadowClass: string }
> = {
  xs: {
    boxClass: "size-9",
    peekHeightClass: "h-7 w-9",
    shadowClass: "w-5 h-1",
  },
  sm: {
    boxClass: "size-16",
    peekHeightClass: "h-12 w-16",
    shadowClass: "w-10 h-1.5",
  },
  md: {
    boxClass: "size-28",
    peekHeightClass: "h-20 w-28",
    shadowClass: "w-16 h-2",
  },
  lg: {
    boxClass: "size-44",
    peekHeightClass: "h-32 w-44",
    shadowClass: "w-24 h-2.5",
  },
}

interface EyeLensRig {
  left: { cx: number; cy: number; r: number }
  right: { cx: number; cy: number; r: number }
  tiltDeg: number
}

/** Exact measured lens centers in 1024×1024 normalized sprite coordinates. */
const POSE_EYE_RIG: Partial<Record<PikoMood, EyeLensRig>> = {
  wave: {
    left: { cx: 347, cy: 416, r: 86 },
    right: { cx: 608, cy: 354, r: 82 },
    tiltDeg: -13.4,
  },
  happy: {
    left: { cx: 347, cy: 416, r: 86 },
    right: { cx: 608, cy: 354, r: 82 },
    tiltDeg: -13.4,
  },
  curious: {
    left: { cx: 330, cy: 427, r: 84 },
    right: { cx: 592, cy: 360, r: 80 },
    tiltDeg: -14.3,
  },
  pointing: {
    left: { cx: 330, cy: 427, r: 84 },
    right: { cx: 592, cy: 360, r: 80 },
    tiltDeg: -14.3,
  },
  thinking: {
    left: { cx: 411, cy: 398, r: 82 },
    right: { cx: 681, cy: 341, r: 76 },
    tiltDeg: -11.9,
  },
}

const SINGLE_SPRITES: Record<Exclude<PikoMood, "wave" | "happy">, string> = {
  curious: "/images/piko/piko-curious.webp",
  pointing: "/images/piko/piko-curious.webp",
  thinking: "/images/piko/piko-thinking.webp",
  celebrate: "/images/piko/piko-celebrate.webp",
}

/**
 * Piko — VirtualLab's 3D Porcelain & Brushed-Brass Lab Owl Mascot.
 * Renders crisp 1024×1024 HiDPI transparent WebP sprites (zero CSS 3D perspective blur)
 * with a true layered waving-wing puppet rig, live blinking porcelain eyelids, brass lens glint,
 * grounded squash-and-stretch breathing, and interactive cursor lean + celebratory click boop.
 */
export function PikoMascot({
  mood = "wave",
  size = "md",
  peek = false,
  interactive = false,
  reactKey,
  className,
}: PikoMascotProps): React.JSX.Element {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "")
  const containerRef = React.useRef<HTMLDivElement | null>(null)

  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  const [lean, setLean] = React.useState<{ x: number; rot: number }>({ x: 0, rot: 0 })
  const [hovered, setHovered] = React.useState(false)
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
    }, 1250)
  }

  // Smooth 2D cursor lean (zero perspective / rotateX / rotateY to preserve razor-sharp HiDPI rendering!)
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
        const dx = Math.max(-1, Math.min(1, (event.clientX - cx) / 300))
        setLean({
          x: Number((dx * 3).toFixed(2)),
          rot: Number((dx * 4.5).toFixed(2)),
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
  const effectiveMood: PikoMood = isBooped ? "celebrate" : mood
  const usesLayeredWaveRig = effectiveMood === "wave" || effectiveMood === "happy"
  const eyeRig = !isCompact ? POSE_EYE_RIG[effectiveMood] : undefined
  const activeLean = interactive && !shouldReduceMotion ? lean : { x: 0, rot: 0 }

  // Lively grounded squash-and-stretch breathing & mood choreography (anchored at claws: 50% 92%)
  const bodyAnimation = React.useMemo(() => {
    if (shouldReduceMotion) {
      return { y: 0, rotate: 0, scaleX: 1, scaleY: 1 }
    }
    switch (effectiveMood) {
      case "wave":
      case "happy":
        return {
          y: [0, -5, 0],
          rotate: [-2.5, 2.5, -2.5],
          scaleY: [1, 1.038, 0.985, 1],
          scaleX: [1, 0.972, 1.018, 1],
        }
      case "curious":
      case "pointing":
        return {
          y: [0, -3.5, 0],
          rotate: [-5, 2.5, -5],
          scaleY: [1, 1.03, 1],
          scaleX: [1, 0.98, 1],
        }
      case "thinking":
        return {
          y: [0, -4, 0],
          rotate: [-2, 2.5, -2],
          scaleY: [1, 1.028, 1],
          scaleX: [1, 0.982, 1],
        }
      case "celebrate":
        return {
          y: [0, -13, 0, -7, 0],
          rotate: [-5, 5, -3, 3, 0],
          scaleY: [1, 1.07, 0.92, 1.04, 1],
          scaleX: [1, 0.94, 1.08, 0.97, 1],
        }
    }
  }, [effectiveMood, shouldReduceMotion])

  const bodyTransition = React.useMemo(() => {
    if (shouldReduceMotion) return { duration: 0.01 }
    if (effectiveMood === "celebrate") {
      return { duration: 1.35, repeat: Infinity, repeatDelay: 0.35, ease: "easeInOut" as const }
    }
    if (effectiveMood === "curious" || effectiveMood === "pointing") {
      return { duration: 2.5, repeat: Infinity, ease: "easeInOut" as const }
    }
    return { duration: 2.7, repeat: Infinity, ease: "easeInOut" as const }
  }, [effectiveMood, shouldReduceMotion])

  const activeReactionKey = `${reactKey ?? "idle"}-${boopCount}`
  const poseKey = usesLayeredWaveRig ? "layered-wave" : SINGLE_SPRITES[effectiveMood]

  return (
    <motion.div
      ref={containerRef}
      role={interactive ? "button" : "img"}
      tabIndex={interactive && !isCompact ? 0 : undefined}
      onClick={interactive ? handleBoop : undefined}
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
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
      whileHover={interactive && !shouldReduceMotion ? { scale: 1.05 } : undefined}
      whileTap={
        interactive && !shouldReduceMotion
          ? { scaleX: 1.09, scaleY: 0.91, y: 2 }
          : undefined
      }
      transition={BOUNCY_SPRING}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        interactive && "cursor-pointer",
        peek ? cn("items-start overflow-hidden", cfg.peekHeightClass) : cfg.boxClass,
        className,
      )}
    >
      {boopCount > 0 && !peek && !isCompact ? (
        <GeometricSparkBurst
          triggerKey={boopCount}
          scale={size === "lg" ? 1.2 : size === "sm" ? 0.7 : 0.95}
        />
      ) : null}

      {/* Crisp soft sunlit ground contact shadow reacting to breathing & hops */}
      {!peek && !isCompact ? (
        <motion.span
          aria-hidden="true"
          initial={{ scaleX: 1, opacity: 0.85 }}
          animate={
            shouldReduceMotion
              ? { scaleX: 1, opacity: 0.85 }
              : effectiveMood === "celebrate"
                ? { scaleX: [1, 0.65, 1, 0.82, 1], opacity: [0.85, 0.35, 0.85, 0.55, 0.85] }
                : { scaleX: [1, 0.84, 1], opacity: [0.85, 0.55, 0.85] }
          }
          transition={bodyTransition}
          className={cn(
            "pointer-events-none absolute bottom-0.5 rounded-full bg-[#14181F]/16 blur-[3px]",
            cfg.shadowClass,
          )}
        />
      ) : null}

      {/* Floating ambient mood accents (Celebrate glints / Thinking rising dots) */}
      {!peek && !isCompact && !shouldReduceMotion && effectiveMood === "celebrate" ? (
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible"
        >
          <motion.path
            d="M14 26L16.4 31.6L22 34L16.4 36.4L14 42L11.6 36.4L6 34L11.6 31.6Z"
            fill="#D97706"
            style={{ transformOrigin: "14px 34px" }}
            animate={{ scale: [0.65, 1.2, 0.65], opacity: [0.4, 1, 0.4], rotate: [0, 22, 0] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.path
            d="M106 20L108 24.5L112.5 26.5L108 28.5L106 33L104 28.5L99.5 26.5L104 24.5Z"
            fill="#146C43"
            style={{ transformOrigin: "106px 26.5px" }}
            animate={{ scale: [1.1, 0.6, 1.1], opacity: [1, 0.35, 1], rotate: [0, -20, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
          />
        </svg>
      ) : null}

      {!peek && !isCompact && !shouldReduceMotion && effectiveMood === "thinking" ? (
        <svg
          viewBox="0 0 120 120"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible"
        >
          {[
            { cx: 92, cy: 26, r: 2.3, delay: 0 },
            { cx: 100, cy: 17, r: 3.1, delay: 0.25 },
            { cx: 109, cy: 9, r: 4.1, delay: 0.5 },
          ].map((dot) => (
            <motion.circle
              key={dot.cx}
              cx={dot.cx}
              cy={dot.cy}
              r={dot.r}
              fill="#C88A2B"
              animate={{ y: [3, -4, 3], opacity: [0.35, 0.95, 0.35] }}
              transition={{
                duration: 1.8,
                repeat: Infinity,
                ease: "easeInOut",
                delay: dot.delay,
              }}
            />
          ))}
        </svg>
      ) : null}

      {/* Reaction Nod Container */}
      <motion.div
        key={activeReactionKey}
        initial={
          shouldReduceMotion || (reactKey === undefined && boopCount === 0)
            ? false
            : { scaleX: 1.1, scaleY: 0.9, y: 2 }
        }
        animate={{ scaleX: 1, scaleY: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : BOUNCY_SPRING}
        className="relative flex size-full items-center justify-center"
      >
        {/* Smooth 2D Pointer Lean Layer (zero perspective blur!) */}
        <motion.div
          animate={{ x: activeLean.x, rotate: activeLean.rot }}
          transition={{ type: "spring", stiffness: 200, damping: 22, mass: 0.6 }}
          style={{ transformOrigin: "50% 92%" }}
          className="relative flex size-full items-center justify-center"
        >
          {/* Main Grounded Breathing & Squash-Stretch Layer */}
          <motion.div
            initial={{ y: 0, rotate: 0, scaleX: 1, scaleY: 1 }}
            animate={bodyAnimation}
            transition={bodyTransition}
            style={{ transformOrigin: "50% 92%" }}
            className="relative flex size-full items-center justify-center"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={poseKey}
                initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: BRILLIANT_EASE }}
                className="relative size-full"
              >
                {usesLayeredWaveRig ? (
                  <>
                    {/* Layer 1: Crisp 1024px Owl Body & Brass Goggles */}
                    <Image
                      src="/images/piko/piko-wave-body.webp"
                      alt="Linh vật trợ lý khoa học Piko"
                      width={1024}
                      height={1024}
                      unoptimized
                      priority={size === "lg" || size === "md"}
                      className="size-full object-contain"
                    />

                    {/* Layer 2: Independently Articulated Emerald Waving Wing pivoted at shoulder (73.4%, 59.4%) */}
                    <motion.div
                      aria-hidden="true"
                      style={{ transformOrigin: "73.4% 59.4%" }}
                      animate={
                        shouldReduceMotion
                          ? { rotate: 0 }
                          : { rotate: hovered ? [-15, 18, -12, 17, -15] : [-12, 15, -8, 13, -12] }
                      }
                      transition={
                        shouldReduceMotion
                          ? { duration: 0.01 }
                          : {
                              duration: hovered ? 1.05 : 1.9,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }
                      }
                      className="pointer-events-none absolute inset-0 size-full"
                    >
                      <Image
                        src="/images/piko/piko-wave-wing.webp"
                        alt=""
                        width={1024}
                        height={1024}
                        unoptimized
                        priority={size === "lg" || size === "md"}
                        className="size-full object-contain"
                      />
                    </motion.div>
                  </>
                ) : (
                  <Image
                    src={SINGLE_SPRITES[effectiveMood]}
                    alt="Linh vật trợ lý khoa học Piko"
                    width={1024}
                    height={1024}
                    unoptimized
                    priority={size === "lg" || size === "md"}
                    className="size-full object-contain"
                  />
                )}

                {/* Layer 3: Precision Aligned Blinking Porcelain Eyelids & Crystal Lens Glint */}
                {eyeRig && !shouldReduceMotion ? (
                  <svg
                    viewBox="0 0 1024 1024"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10 size-full"
                  >
                    <defs>
                      <clipPath id={`piko-l-lens-${uid}`}>
                        <circle cx={eyeRig.left.cx} cy={eyeRig.left.cy} r={eyeRig.left.r} />
                      </clipPath>
                      <clipPath id={`piko-r-lens-${uid}`}>
                        <circle cx={eyeRig.right.cx} cy={eyeRig.right.cy} r={eyeRig.right.r} />
                      </clipPath>
                      <linearGradient id={`piko-lid-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#EFE8D8" />
                        <stop offset="82%" stopColor="#DDD2BC" />
                        <stop offset="100%" stopColor="#5C4936" />
                      </linearGradient>
                      <linearGradient id={`piko-glint-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.46" />
                        <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                      </linearGradient>
                    </defs>

                    {/* Left Eye Blinking Lid + Glass Glint */}
                    <g clipPath={`url(#piko-l-lens-${uid})`}>
                      <motion.rect
                        x={eyeRig.left.cx - eyeRig.left.r - 12}
                        y={eyeRig.left.cy - eyeRig.left.r - 8}
                        width={(eyeRig.left.r + 12) * 2}
                        height={eyeRig.left.r * 2 + 16}
                        fill={`url(#piko-lid-${uid})`}
                        style={{
                          transformOrigin: `${eyeRig.left.cx}px ${eyeRig.left.cy - eyeRig.left.r}px`,
                        }}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: [0, 0, 1, 0, 0, 1, 0, 0] }}
                        transition={{
                          duration: 5.8,
                          times: [0, 0.44, 0.47, 0.5, 0.86, 0.89, 0.92, 1],
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                      />
                      <motion.rect
                        x={eyeRig.left.cx - eyeRig.left.r * 1.8}
                        y={eyeRig.left.cy - eyeRig.left.r * 1.4}
                        width={54}
                        height={eyeRig.left.r * 2.8}
                        fill={`url(#piko-glint-${uid})`}
                        transform={`rotate(24 ${eyeRig.left.cx} ${eyeRig.left.cy})`}
                        initial={{ x: -160 }}
                        animate={{ x: [-160, 260, 260] }}
                        transition={{
                          duration: 4.8,
                          times: [0, 0.24, 1],
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: 0.8,
                        }}
                      />
                    </g>

                    {/* Right Eye Blinking Lid + Glass Glint */}
                    <g clipPath={`url(#piko-r-lens-${uid})`}>
                      <motion.rect
                        x={eyeRig.right.cx - eyeRig.right.r - 12}
                        y={eyeRig.right.cy - eyeRig.right.r - 8}
                        width={(eyeRig.right.r + 12) * 2}
                        height={eyeRig.right.r * 2 + 16}
                        fill={`url(#piko-lid-${uid})`}
                        style={{
                          transformOrigin: `${eyeRig.right.cx}px ${eyeRig.right.cy - eyeRig.right.r}px`,
                        }}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: [0, 0, 1, 0, 0, 1, 0, 0] }}
                        transition={{
                          duration: 5.8,
                          times: [0, 0.44, 0.47, 0.5, 0.86, 0.89, 0.92, 1],
                          repeat: Infinity,
                          ease: "easeInOut",
                        }}
                      />
                      <motion.rect
                        x={eyeRig.right.cx - eyeRig.right.r * 1.8}
                        y={eyeRig.right.cy - eyeRig.right.r * 1.4}
                        width={54}
                        height={eyeRig.right.r * 2.8}
                        fill={`url(#piko-glint-${uid})`}
                        transform={`rotate(24 ${eyeRig.right.cx} ${eyeRig.right.cy})`}
                        initial={{ x: -160 }}
                        animate={{ x: [-160, 260, 260] }}
                        transition={{
                          duration: 4.8,
                          times: [0, 0.24, 1],
                          repeat: Infinity,
                          ease: "easeInOut",
                          delay: 0.92,
                        }}
                      />
                    </g>
                  </svg>
                ) : null}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
