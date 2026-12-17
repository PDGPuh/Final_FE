"use client"

import * as React from "react"
import { motion } from "framer-motion"
import { BRILLIANT_EASE } from "@/components/motion/brilliant-motion"

export type AuthSlideMode = "login" | "register"

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  baseVx: number
  baseVy: number
  radius: number
  depth: number
  phase: number
  colorRgb: string
  alpha: number
}

const LOGIN_PALETTE = [
  "52, 211, 153", // emerald
  "16, 185, 129", // bio green
  "245, 158, 11", // warm amber spark
  "250, 249, 245", // crisp ivory
] as const

const REGISTER_PALETTE = [
  "56, 189, 248", // optical sky
  "52, 211, 153", // emerald
  "245, 158, 11", // brass gold
  "250, 249, 245", // crisp ivory
] as const

function createParticles(width: number, height: number, mode: AuthSlideMode): Particle[] {
  const palette = mode === "login" ? LOGIN_PALETTE : REGISTER_PALETTE
  const count = 28
  const list: Particle[] = []
  for (let i = 0; i < count; i += 1) {
    // Deterministic seeded distribution so initial frame is balanced across edges & center
    const seedA = Math.sin(i * 12.9898 + 4.1414) * 43758.5453
    const seedB = Math.sin(i * 78.233 + 1.618) * 24634.6345
    const randA = seedA - Math.floor(seedA)
    const randB = seedB - Math.floor(seedB)
    const depth = 0.35 + (i % 5) * 0.16
    const baseVx = (randA - 0.5) * 0.28 * depth
    const baseVy = (-0.14 - randB * 0.22) * depth
    const colorRgb = palette[i % palette.length] ?? "52, 211, 153"

    list.push({
      x: randA * width,
      y: randB * height,
      vx: baseVx,
      vy: baseVy,
      baseVx,
      baseVy,
      radius: i % 6 === 0 ? 16 + randA * 14 : 2.2 + depth * 3.2,
      depth,
      phase: randA * Math.PI * 2,
      colorRgb,
      alpha: i % 6 === 0 ? 0.16 : 0.42 + depth * 0.35,
    })
  }
  return list
}

interface AuthMotionBackdropProps {
  mode: AuthSlideMode
  slideDirection: 1 | -1
  transitionPulse: number
  reduceMotion: boolean
  pointerOffset: { x: number; y: number }
}

/**
 * 60 FPS living optical cinemagraph backdrop for the sliding Login / Register showcase panel.
 * Combines bespoke studio glass-microscope artwork (Ken Burns parallax drift),
 * interactive HTML5 canvas molecular bokeh physics with slide-burst swirl, and precision vernier optics.
 */
export function AuthMotionBackdrop({
  mode,
  slideDirection,
  transitionPulse,
  reduceMotion,
  pointerOffset,
}: AuthMotionBackdropProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const particlesRef = React.useRef<Particle[]>([])
  const modeRef = React.useRef<AuthSlideMode>(mode)
  const pointerRef = React.useRef<{ x: number; y: number }>(pointerOffset)

  React.useEffect(() => {
    modeRef.current = mode
    const palette = mode === "login" ? LOGIN_PALETTE : REGISTER_PALETTE
    particlesRef.current.forEach((p, idx) => {
      p.colorRgb = palette[idx % palette.length] ?? p.colorRgb
    })
  }, [mode])

  React.useEffect(() => {
    pointerRef.current = pointerOffset
  }, [pointerOffset])

  // Apply kinetic horizontal swirl impulse whenever the overlay card glides Login <-> Register
  React.useEffect(() => {
    if (reduceMotion || transitionPulse === 0) return
    particlesRef.current.forEach((p) => {
      p.vx += slideDirection * (2.4 + p.depth * 3.4)
      p.vy += (Math.sin(p.phase) * 0.9) * p.depth
    })
  }, [transitionPulse, slideDirection, reduceMotion])

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return

    let width = canvas.clientWidth || 480
    let height = canvas.clientHeight || 620
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = Math.max(240, canvas.clientWidth || 480)
      height = Math.max(240, canvas.clientHeight || 620)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (particlesRef.current.length === 0) {
        particlesRef.current = createParticles(width, height, modeRef.current)
      }
    }

    resize()

    let observer: ResizeObserver | null = null
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(resize)
      observer.observe(canvas)
    }

    let rafId = 0
    let tick = 0

    const drawFrame = (animateStep: boolean) => {
      tick += 0.014
      ctx.clearRect(0, 0, width, height)

      const list = particlesRef.current
      const ptr = pointerRef.current

      // 1. Delicate molecular bond hairlines between close mid-depth motes
      ctx.lineWidth = 0.85
      for (let i = 0; i < list.length; i += 1) {
        const a = list[i]
        if (!a || a.radius > 10) continue
        for (let j = i + 1; j < list.length; j += 1) {
          const b = list[j]
          if (!b || b.radius > 10) continue
          const dx = a.x - b.x
          const dy = a.y - b.y
          const distSq = dx * dx + dy * dy
          if (distSq < 9800) {
            const strength = (1 - Math.sqrt(distSq) / 99) * 0.17
            ctx.strokeStyle = `rgba(250, 249, 245, ${strength.toFixed(3)})`
            ctx.beginPath()
            ctx.moveTo(a.x, a.y)
            ctx.lineTo(b.x, b.y)
            ctx.stroke()
          }
        }
      }

      // 2. Render & step floating optical bokeh spheres and luminous vesicles
      for (let i = 0; i < list.length; i += 1) {
        const p = list[i]
        if (!p) continue

        if (animateStep) {
          // Smooth velocity damping back toward natural buoyant drift
          p.vx += (p.baseVx - p.vx) * 0.032
          p.vy += (p.baseVy - p.vy) * 0.032
          p.x += p.vx + Math.sin(tick + p.phase) * 0.16 * p.depth + ptr.x * 0.14 * p.depth
          p.y += p.vy + Math.cos(tick * 0.8 + p.phase) * 0.12 * p.depth + ptr.y * 0.14 * p.depth

          const pad = p.radius + 16
          if (p.x < -pad) p.x = width + pad
          if (p.x > width + pad) p.x = -pad
          if (p.y < -pad) p.y = height + pad
          if (p.y > height + pad) p.y = -pad
        }

        const pulse = 0.84 + Math.sin(tick * 1.4 + p.phase) * 0.16
        const alpha = p.alpha * pulse

        if (p.radius > 10) {
          // Soft translucent optical bokeh orb
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius)
          grad.addColorStop(0, `rgba(${p.colorRgb}, ${(alpha * 0.95).toFixed(3)})`)
          grad.addColorStop(0.55, `rgba(${p.colorRgb}, ${(alpha * 0.32).toFixed(3)})`)
          grad.addColorStop(1, `rgba(${p.colorRgb}, 0)`)
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
          ctx.fill()
        } else {
          // Crisp bright microscopic spore / particle with subtle halo
          const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 3.1)
          halo.addColorStop(0, `rgba(${p.colorRgb}, ${(alpha * 0.92).toFixed(3)})`)
          halo.addColorStop(0.45, `rgba(${p.colorRgb}, ${(alpha * 0.25).toFixed(3)})`)
          halo.addColorStop(1, `rgba(${p.colorRgb}, 0)`)
          ctx.fillStyle = halo
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.radius * 3.1, 0, Math.PI * 2)
          ctx.fill()

          ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`
          ctx.beginPath()
          ctx.arc(p.x, p.y, Math.max(1.1, p.radius * 0.45), 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }

    if (reduceMotion) {
      drawFrame(false)
    } else {
      const loop = () => {
        drawFrame(true)
        rafId = window.requestAnimationFrame(loop)
      }
      rafId = window.requestAnimationFrame(loop)
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      if (observer) observer.disconnect()
    }
  }, [reduceMotion])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0B1B15]"
    >
      {/* Layer 1: Bespoke Studio Optical Macro Artwork with Continuous Cinemagraph Drift + Slide Parallax */}
      <motion.div
        className="absolute -inset-8"
        animate={
          reduceMotion
            ? { x: 0, y: 0, scale: 1.04 }
            : {
                x: [
                  mode === "login" ? -10 : 12,
                  mode === "login" ? 10 : -10,
                  mode === "login" ? -10 : 12,
                ],
                y: [-8, 10, -8],
                scale: [1.06, 1.13, 1.06],
              }
        }
        transition={
          reduceMotion
            ? { duration: 0 }
            : {
                duration: 18,
                repeat: Infinity,
                ease: "easeInOut",
              }
        }
      >
        <div
          className="size-full bg-cover bg-center opacity-85"
          style={{ backgroundImage: "url('/images/auth-lab-backdrop.jpg')" }}
        />
      </motion.div>

      {/* Layer 2: Mode-Responsive Atmospheric Light Grading (Emerald Bio <-> Cobalt-Amber Discovery) */}
      <motion.div
        className="absolute inset-0"
        animate={{
          opacity: mode === "login" ? 1 : 0,
        }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.65, ease: BRILLIANT_EASE }}
        style={{
          background:
            "radial-gradient(circle at 24% 22%, rgba(20, 108, 67, 0.42) 0%, rgba(11, 27, 21, 0.56) 54%, rgba(11, 18, 24, 0.84) 100%)",
        }}
      />
      <motion.div
        className="absolute inset-0"
        animate={{
          opacity: mode === "register" ? 1 : 0,
        }}
        transition={reduceMotion ? { duration: 0 } : { duration: 0.65, ease: BRILLIANT_EASE }}
        style={{
          background:
            "radial-gradient(circle at 76% 24%, rgba(15, 82, 136, 0.44) 0%, rgba(14, 31, 36, 0.58) 52%, rgba(11, 18, 24, 0.84) 100%)",
        }}
      />

      {/* Layer 3: Precision Rotating Optical Reticle & Harmonic Caustic Rings */}
      <motion.svg
        viewBox="0 0 420 560"
        fill="none"
        className="absolute inset-0 size-full opacity-35"
        animate={
          reduceMotion
            ? undefined
            : {
                x: pointerOffset.x * -10,
                y: pointerOffset.y * -10,
              }
        }
        transition={{ type: "spring", stiffness: 120, damping: 24 }}
      >
        <motion.g
          style={{ transformOrigin: "330px 104px" }}
          animate={reduceMotion ? undefined : { rotate: 360 }}
          transition={reduceMotion ? undefined : { duration: 42, repeat: Infinity, ease: "linear" }}
        >
          <circle
            cx={330}
            cy={104}
            r={86}
            stroke="#34D399"
            strokeOpacity={0.38}
            strokeWidth={1}
            strokeDasharray="4 8"
          />
          <circle
            cx={330}
            cy={104}
            r={58}
            stroke="#F59E0B"
            strokeOpacity={0.32}
            strokeWidth={1}
            strokeDasharray="2 10"
          />
        </motion.g>

        <motion.g
          style={{ transformOrigin: "78px 468px" }}
          animate={reduceMotion ? undefined : { rotate: -360 }}
          transition={reduceMotion ? undefined : { duration: 54, repeat: Infinity, ease: "linear" }}
        >
          <circle
            cx={78}
            cy={468}
            r={112}
            stroke="#38BDF8"
            strokeOpacity={0.28}
            strokeWidth={1}
            strokeDasharray="6 10"
          />
        </motion.g>

        {/* Living laboratory sinusoidal light wave across lower third */}
        <motion.path
          d="M-20 472 C 65 436, 145 508, 230 468 C 310 432, 375 496, 445 456"
          stroke={mode === "login" ? "#34D399" : "#38BDF8"}
          strokeOpacity={0.32}
          strokeWidth={1.6}
          strokeLinecap="round"
          animate={
            reduceMotion
              ? undefined
              : {
                  y: [-5, 5, -5],
                }
          }
          transition={
            reduceMotion
              ? undefined
              : { duration: 7.5, repeat: Infinity, ease: "easeInOut" }
          }
        />
      </motion.svg>

      {/* Layer 4: Live 60 FPS Canvas Molecular Bokeh & Swirl Physics */}
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />

      {/* Subtle Crisp Inner Edge Highlight */}
      <div className="absolute inset-0 ring-1 ring-inset ring-white/10" />
    </div>
  )
}
