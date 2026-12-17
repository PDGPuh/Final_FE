"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion"
import { ArrowUpRight } from "lucide-react"
import { BOUNCY_SPRING, BRILLIANT_EASE } from "@/components/motion/brilliant-motion"
import { cn } from "@/lib/utils"
import { usePreferencesStore } from "@/stores/use-preferences-store"

export type SpecimenLabCode = "BIO01" | "BIO02" | "PHY01" | "PHY02" | "CHE01" | "CHE02"

const SPECIMEN_ASSETS: Record<
  SpecimenLabCode,
  {
    src: string
    altVi: string
    shadowColor: string
  }
> = {
  BIO01: {
    src: "/images/specimens/bio01-animal-cell.webp",
    altVi: "Mô hình 3D cắt lớp tế bào động vật",
    shadowColor: "rgba(20, 108, 67, 0.22)",
  },
  BIO02: {
    src: "/images/specimens/bio02-plant-cell.webp",
    altVi: "Mô hình 3D cắt lớp tế bào thực vật",
    shadowColor: "rgba(20, 108, 67, 0.22)",
  },
  PHY01: {
    src: "/images/specimens/phy01-ohm-circuit.webp",
    altVi: "Mô hình 3D mạch đồng Định luật Ohm",
    shadowColor: "rgba(180, 83, 9, 0.22)",
  },
  PHY02: {
    src: "/images/specimens/phy02-pendulum.webp",
    altVi: "Mô hình 3D con lắc đơn bằng đồng thau",
    shadowColor: "rgba(180, 120, 24, 0.22)",
  },
  CHE01: {
    src: "/images/specimens/che01-ph-beaker.webp",
    altVi: "Mô hình 3D cốc thủy tinh và đầu đo pH dung dịch",
    shadowColor: "rgba(194, 65, 12, 0.18)",
  },
  CHE02: {
    src: "/images/specimens/che02-dilution-flasks.webp",
    altVi: "Mô hình 3D cặp bình cầu pha loãng dung dịch",
    shadowColor: "rgba(2, 132, 199, 0.20)",
  },
}

const BIO01_ORGANELLE_PINS: ReadonlyArray<{
  id: "NUC" | "MIT" | "GOL"
  labelVi: string
  leftPct: string
  topPct: string
  dotHex: string
}> = [
  { id: "NUC", labelVi: "Nhân tế bào", leftPct: "48%", topPct: "43%", dotHex: "#146C43" },
  { id: "MIT", labelVi: "Ti thể", leftPct: "64%", topPct: "26%", dotHex: "#D97706" },
  { id: "GOL", labelVi: "Bộ máy Golgi", leftPct: "63%", topPct: "62%", dotHex: "#0284C7" },
]

function SpecimenImageSurface({
  labCode,
  className,
  priority = false,
}: {
  labCode: SpecimenLabCode
  className?: string
  priority?: boolean
}) {
  const asset = SPECIMEN_ASSETS[labCode]
  return (
    <span className={cn("relative inline-flex select-none items-center justify-center", className)}>
      <Image
        src={asset.src}
        alt={asset.altVi}
        fill
        unoptimized
        priority={priority}
        draggable={false}
        sizes="(max-width: 640px) 160px, 224px"
        className="pointer-events-none object-contain drop-shadow-[0_10px_14px_rgba(20,24,31,0.12)]"
      />
    </span>
  )
}

export function AnimalCellSculpture({
  reduceMotion,
  highlightOrganelle,
  onSelectOrganelle,
  className,
}: {
  reduceMotion: boolean
  highlightOrganelle?: "MIT" | "NUC" | "GOL"
  onSelectOrganelle?: (id: "MIT" | "NUC" | "GOL") => void
  className?: string
}) {
  const interactive = Boolean(onSelectOrganelle)
  const asset = SPECIMEN_ASSETS.BIO01

  return (
    <div
      className={cn(
        "relative inline-flex size-44 select-none items-center justify-center sm:size-48",
        className,
      )}
    >
      <Image
        src={asset.src}
        alt={asset.altVi}
        fill
        unoptimized
        draggable={false}
        sizes="(max-width: 640px) 192px, 240px"
        className="pointer-events-none object-contain drop-shadow-[0_12px_18px_rgba(20,24,31,0.13)]"
      />

      {interactive ? (
        <div className="absolute inset-0">
          {BIO01_ORGANELLE_PINS.map((pin) => {
            const active = highlightOrganelle === pin.id
            return (
              <button
                key={pin.id}
                type="button"
                aria-label={`Chọn ${pin.labelVi}`}
                aria-pressed={active}
                onClick={() => onSelectOrganelle?.(pin.id)}
                style={{ left: pin.leftPct, top: pin.topPct }}
                className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {active && !reduceMotion ? (
                  <motion.span
                    key={`pulse-${pin.id}`}
                    aria-hidden="true"
                    initial={{ scale: 0.7, opacity: 0.85 }}
                    animate={{ scale: 2.1, opacity: 0 }}
                    transition={{ duration: 1.25, repeat: Infinity, ease: "easeOut" }}
                    style={{ borderColor: pin.dotHex }}
                    className="pointer-events-none absolute inset-1 rounded-full border-2"
                  />
                ) : null}
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: pin.dotHex }}
                  className={cn(
                    "relative block rounded-full border-2 border-white shadow-sm transition-transform duration-150",
                    active ? "size-4 scale-110" : "size-3 opacity-85 group-hover:scale-110 group-hover:opacity-100",
                  )}
                />
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export function PlantCellSculpture({
  className,
}: {
  reduceMotion?: boolean
  className?: string
}) {
  return <SpecimenImageSurface labCode="BIO02" className={cn("size-44 sm:size-48", className)} />
}

export function OhmCircuitSculpture({
  currentAmp,
  className,
}: {
  reduceMotion?: boolean
  currentAmp?: number
  className?: string
}) {
  const glowOpacity =
    typeof currentAmp === "number" ? Math.min(0.45, Math.max(0.08, currentAmp * 1.4)) : 0
  return (
    <span className={cn("relative inline-flex size-44 select-none items-center justify-center sm:size-48", className)}>
      {typeof currentAmp === "number" ? (
        <span
          aria-hidden="true"
          style={{
            opacity: glowOpacity,
            background: "radial-gradient(circle, rgba(245,158,11,0.55) 0%, transparent 68%)",
          }}
          className="pointer-events-none absolute inset-4 rounded-full transition-opacity duration-200"
        />
      ) : null}
      <SpecimenImageSurface labCode="PHY01" className="size-full" />
      {typeof currentAmp === "number" ? (
        <span className="metric-value absolute right-1 top-2 rounded-md border border-border bg-card/95 px-2 py-0.5 text-[11px] font-bold text-domain-phy-text shadow-xs">
          {currentAmp.toFixed(2).replace(".", ",")} A
        </span>
      ) : null}
    </span>
  )
}

export function BrassPendulumSculpture({
  className,
}: {
  reduceMotion?: boolean
  className?: string
}) {
  return <SpecimenImageSurface labCode="PHY02" className={cn("size-44 sm:size-48", className)} />
}

export function PhBeakerSculpture({
  phLabel,
  isBase,
  className,
}: {
  reduceMotion?: boolean
  phLabel?: string
  isBase?: boolean
  phValue?: number
  className?: string
}) {
  const asset = SPECIMEN_ASSETS.CHE01
  return (
    <span className={cn("relative inline-flex size-44 select-none items-center justify-center sm:size-48", className)}>
      <Image
        src={asset.src}
        alt={asset.altVi}
        fill
        unoptimized
        draggable={false}
        sizes="(max-width: 640px) 192px, 240px"
        style={isBase ? { filter: "hue-rotate(198deg) saturate(1.08)" } : undefined}
        className="pointer-events-none object-contain drop-shadow-[0_10px_14px_rgba(20,24,31,0.12)] transition-[filter] duration-300"
      />
      {phLabel ? (
        <span
          className={cn(
            "metric-value absolute right-1 top-2 rounded-md border border-border bg-card/95 px-2 py-0.5 text-[11px] font-bold shadow-xs",
            isBase ? "text-domain-che-text" : "text-domain-phy-text",
          )}
        >
          pH {phLabel}
        </span>
      ) : null}
    </span>
  )
}

export function DilutionFlaskSculpture({
  className,
}: {
  reduceMotion?: boolean
  className?: string
}) {
  return <SpecimenImageSurface labCode="CHE02" className={cn("size-44 sm:size-48", className)} />
}

/** Unified sculptural 3D artwork renderer for all 6 canonical labs (BIO01-02, PHY01-02, CHE01-02). */
export function LabSculpture({
  labCode,
  className,
}: {
  labCode: SpecimenLabCode
  reduceMotion?: boolean
  className?: string
}) {
  return <SpecimenImageSurface labCode={labCode} className={cn("size-36", className)} />
}

interface FloatingSpecimen {
  labCode: "BIO01" | "PHY01" | "CHE01" | "PHY02"
  href: string
  title: string
  telemetry: string
  waveOffsetClass: string
}

const FLOATING_SPECIMENS: readonly FloatingSpecimen[] = [
  {
    labCode: "BIO01",
    href: "/labs/BIO01/bio-3d",
    title: "Tế bào động vật",
    telemetry: "360° 3D",
    waveOffsetClass: "lg:mt-8",
  },
  {
    labCode: "PHY01",
    href: "/labs/PHY01/physics",
    title: "Định luật Ohm",
    telemetry: "0,12 A",
    waveOffsetClass: "lg:mt-0",
  },
  {
    labCode: "CHE01",
    href: "/labs/CHE01/chemistry",
    title: "pH dung dịch",
    telemetry: "pH 3,00",
    waveOffsetClass: "lg:mt-10",
  },
  {
    labCode: "PHY02",
    href: "/labs/PHY02/physics",
    title: "Con lắc đơn",
    telemetry: "2,01 s",
    waveOffsetClass: "lg:mt-0",
  },
]

function Interactive3DSpecimenStage({
  labCode,
  index,
  reduceMotion,
}: {
  labCode: "BIO01" | "PHY01" | "CHE01" | "PHY02"
  index: number
  reduceMotion: boolean
}) {
  const asset = SPECIMEN_ASSETS[labCode]
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const springCfg = { stiffness: 260, damping: 22, mass: 0.6 }
  const rotateX = useSpring(useTransform(rawY, [-0.5, 0.5], [10, -10]), springCfg)
  const rotateY = useSpring(useTransform(rawX, [-0.5, 0.5], [-12, 12]), springCfg)

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    rawX.set((e.clientX - rect.left) / rect.width - 0.5)
    rawY.set((e.clientY - rect.top) / rect.height - 0.5)
  }

  const handlePointerLeave = () => {
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: 900 }}
      className="relative flex flex-col items-center justify-center pb-3"
    >
      <motion.div
        style={reduceMotion ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        whileHover={reduceMotion ? undefined : { y: -10, scale: 1.05 }}
        whileTap={reduceMotion ? undefined : { scale: 0.96, y: -2 }}
        transition={BOUNCY_SPRING}
        className="relative z-10"
      >
        <motion.div
          animate={reduceMotion ? undefined : { y: [0, index % 2 === 0 ? -4 : 4, 0] }}
          transition={{
            duration: 4.4 + index * 0.45,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        >
          <SpecimenImageSurface
            labCode={labCode}
            priority
            className="size-44 sm:size-48 lg:size-[196px]"
          />
        </motion.div>
      </motion.div>

      {/* Sunlit ground contact shadow directly on #FAF9F5 ivory canvas */}
      <span
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse at center, ${asset.shadowColor} 0%, transparent 72%)`,
        }}
        className="pointer-events-none -mt-3 h-4 w-32 rounded-full transition-transform duration-300 group-hover:scale-90 group-hover:opacity-75"
      />
    </div>
  )
}

/**
 * Approved 2C-3 Open-Air Floating Sunlit 3D Specimens sitting directly on #FAF9F5
 * without box/card containers, joined by delicate curved dashed specimen threads.
 */
export function OpenAir3DDioramas() {
  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  return (
    <div className="relative mx-auto w-full max-w-6xl py-4">
      {/* Delicate curved dashed specimen connector arcs drawing sequentially */}
      <svg
        viewBox="0 0 1120 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-8 hidden h-64 w-full lg:block"
        preserveAspectRatio="none"
      >
        {[
          { d: "M225 148Q285 162 342 132", delay: 0.25 },
          { d: "M505 130Q565 162 628 148", delay: 0.42 },
          { d: "M780 144Q845 112 910 132", delay: 0.58 },
        ].map((arc) => (
          <motion.path
            key={arc.d}
            d={arc.d}
            stroke="var(--path-thread, #D6D2C6)"
            strokeWidth="1.6"
            strokeDasharray="5 6"
            strokeLinecap="round"
            initial={shouldReduceMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { duration: 0.65, delay: arc.delay, ease: BRILLIANT_EASE }
            }
          />
        ))}
      </svg>

      <div className="relative z-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        {FLOATING_SPECIMENS.map((item, idx) => (
          <motion.div
            key={item.labCode}
            initial={shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { ...BOUNCY_SPRING, delay: 0.1 + idx * 0.09 }
            }
            className={item.waveOffsetClass}
          >
            <Link
              href={item.href}
              className="group flex flex-col items-center gap-2 rounded-xl p-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Interactive3DSpecimenStage
                labCode={item.labCode}
                index={idx}
                reduceMotion={shouldReduceMotion}
              />

              <div className="flex flex-col items-center gap-0.5">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <span className="metric-value text-xs font-bold">{item.labCode}</span>
                  <span className="text-muted-foreground" aria-hidden="true">
                    ·
                  </span>
                  <span className="transition-colors group-hover:text-primary-text">
                    {item.title}
                  </span>
                </div>

                <span className="metric-value tabular-nums inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <span>{item.telemetry}</span>
                  <ArrowUpRight
                    className="size-3 text-primary-text opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
