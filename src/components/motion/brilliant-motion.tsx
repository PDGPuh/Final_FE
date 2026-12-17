"use client"

import * as React from "react"
import { motion, useReducedMotion, type HTMLMotionProps, type Transition } from "framer-motion"
import { usePreferencesStore } from "@/stores/use-preferences-store"

/**
 * Calibrated Brilliant.org-inspired motion physics presets.
 * Strictly GPU-accelerated (transform/opacity/pathLength) and NFR18 reduced-motion safe.
 */
export const BRILLIANT_EASE = [0.22, 1, 0.36, 1] as const

export const BRILLIANT_SPRING: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 28,
  mass: 0.9,
}

export const BOUNCY_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 20,
  mass: 0.8,
}

export const GENTLE_SPRING: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 26,
  mass: 1,
}

export function useMotionReduced(): boolean {
  const osReduced = useReducedMotion()
  const appReduced = usePreferencesStore((state) => state.reducedMotion)
  return Boolean(osReduced || appReduced)
}

interface ScrollRevealProps extends HTMLMotionProps<"div"> {
  delay?: number
  y?: number
  scale?: number
  amount?: number
}

/**
 * Crisp viewport-choreographed entrance matching Brilliant's smooth deceleration curve.
 */
export function ScrollReveal({
  children,
  delay = 0,
  y = 22,
  scale = 1,
  amount = 0.2,
  className,
  ...props
}: ScrollRevealProps) {
  const reduced = useMotionReduced()

  if (reduced) {
    return <div className={className}>{children as React.ReactNode}</div>
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, scale }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount }}
      transition={{ duration: 0.52, delay, ease: BRILLIANT_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

/**
 * Self-drawing SVG checkmark (pathLength 0 -> 1) for tactile selection confirmation.
 */
export function AnimatedCheckmark({
  className = "size-4 text-domain-bio",
}: {
  className?: string
}) {
  const reduced = useMotionReduced()
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <motion.path
        d="M4.5 10.5L8.2 14.2L15.5 6.5"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={reduced ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0.4 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={reduced ? { duration: 0 } : { duration: 0.28, ease: BRILLIANT_EASE }}
      />
    </svg>
  )
}

interface SparkSpec {
  id: string
  dx: number
  dy: number
  rot: number
  color: string
  size: number
  shape: "diamond" | "dot" | "ring"
}

const SPARK_VECTORS: readonly SparkSpec[] = [
  { id: "s1", dx: -56, dy: -44, rot: -25, color: "#16A34A", size: 8, shape: "diamond" },
  { id: "s2", dx: 58, dy: -42, rot: 28, color: "#D97706", size: 8, shape: "diamond" },
  { id: "s3", dx: -72, dy: 4, rot: 12, color: "#0284C7", size: 6, shape: "dot" },
  { id: "s4", dx: 74, dy: 8, rot: -15, color: "#146C43", size: 7, shape: "ring" },
  { id: "s5", dx: -36, dy: -66, rot: 40, color: "#F59E0B", size: 6, shape: "dot" },
  { id: "s6", dx: 38, dy: -64, rot: -35, color: "#16A34A", size: 7, shape: "ring" },
  { id: "s7", dx: -48, dy: 38, rot: 20, color: "#D97706", size: 6, shape: "diamond" },
  { id: "s8", dx: 50, dy: 36, rot: -22, color: "#0284C7", size: 6, shape: "diamond" },
]

/**
 * Clean geometric scientific spark burst (zero emoji confetti) for celebrations and boops.
 */
export function GeometricSparkBurst({
  triggerKey,
  scale = 1,
}: {
  triggerKey: number | string
  scale?: number
}) {
  const reduced = useMotionReduced()
  if (reduced) return null

  return (
    <span
      key={triggerKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible"
    >
      {SPARK_VECTORS.map((spark, idx) => (
        <motion.span
          key={spark.id}
          initial={{ opacity: 0, x: 0, y: 0, scale: 0.2, rotate: 0 }}
          animate={{
            opacity: [0, 1, 1, 0],
            x: spark.dx * scale,
            y: spark.dy * scale,
            scale: [0.2, 1.15, 0.9, 0.4],
            rotate: spark.rot,
          }}
          transition={{
            duration: 0.72,
            delay: idx * 0.02,
            ease: BRILLIANT_EASE,
          }}
          style={{
            position: "absolute",
            width: spark.size,
            height: spark.size,
            backgroundColor: spark.shape === "ring" ? "transparent" : spark.color,
            border: spark.shape === "ring" ? `2px solid ${spark.color}` : undefined,
            borderRadius: spark.shape === "diamond" ? "2px" : "9999px",
          }}
        />
      ))}
    </span>
  )
}
