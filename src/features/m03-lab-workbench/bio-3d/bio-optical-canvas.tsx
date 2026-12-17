"use client"

import * as React from "react"
import { Canvas } from "@react-three/fiber"
import { BIO_CELL_ASSETS, type BioLabCode } from "@/engines/bio3d/cell-data"
import { cn } from "@/lib/utils"
import {
  BioCellScene,
  DEFAULT_BIO_CAMERA_POS,
  type BioCellSceneProps,
} from "./bio-cell-scene"

export interface BioOpticalCanvasProps
  extends Omit<BioCellSceneProps, "onDprChange" | "onProjectPin"> {
  labCode: BioLabCode
  onContextLost?: () => void
}

export default function BioOpticalCanvas({
  onContextLost,
  ...sceneProps
}: BioOpticalCanvasProps) {
  const [dpr, setDpr] = React.useState<number>(1.5)
  const [compactPins, setCompactPins] = React.useState<boolean>(false)
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const pinOverlayRefs = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const onContextLostRef = React.useRef(onContextLost)
  const canvasElRef = React.useRef<HTMLCanvasElement | null>(null)
  const isUnmountingRef = React.useRef<boolean>(false)
  const asset = BIO_CELL_ASSETS[sceneProps.labCode]

  React.useEffect(() => {
    onContextLostRef.current = onContextLost
  }, [onContextLost])

  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 640
      setCompactPins(width < 520)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    isUnmountingRef.current = false
    return () => {
      isUnmountingRef.current = true
      const dom = canvasElRef.current
      if (!dom) return
      const handler = (dom as HTMLCanvasElement & { __vlContextLostHandler?: EventListener })
        .__vlContextLostHandler
      if (handler) {
        dom.removeEventListener("webglcontextlost", handler, false)
        delete (dom as HTMLCanvasElement & { __vlContextLostHandler?: EventListener })
          .__vlContextLostHandler
      }
      canvasElRef.current = null
    }
  }, [])

  const handleProjectPin = React.useCallback(
    (structureId: string, xPct: number, yPct: number, visible: boolean) => {
      const btn = pinOverlayRefs.current[structureId]
      if (!btn) return
      if (!visible) {
        btn.style.opacity = "0"
        btn.style.pointerEvents = "none"
        return
      }
      btn.style.left = `${xPct.toFixed(2)}%`
      btn.style.top = `${yPct.toFixed(2)}%`
      btn.style.opacity = "1"
      btn.style.pointerEvents = "auto"
    },
    [],
  )

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative size-full min-h-[380px] sm:min-h-[420px]",
        sceneProps.darkStage
          ? "bg-[radial-gradient(circle_at_50%_42%,#132026_0%,#0C1418_78%)]"
          : "bg-[radial-gradient(circle_at_50%_42%,#FAF9F5_0%,#F2EFE6_72%,#EAE5D9_100%)]",
      )}
    >
      <Canvas
        dpr={[1, dpr]}
        camera={{
          position: [
            DEFAULT_BIO_CAMERA_POS[0],
            DEFAULT_BIO_CAMERA_POS[1],
            DEFAULT_BIO_CAMERA_POS[2],
          ],
          fov: 38,
          near: 0.1,
          far: 50,
        }}
        gl={{
          antialias: true,
          powerPreference: "default",
          alpha: true,
        }}
        onCreated={({ gl }) => {
          const dom = gl.domElement
          const prevHandler = (dom as HTMLCanvasElement & { __vlContextLostHandler?: EventListener })
            .__vlContextLostHandler
          if (prevHandler) {
            dom.removeEventListener("webglcontextlost", prevHandler, false)
          }
          const handleLost = (event: Event) => {
            if (isUnmountingRef.current || !document.contains(dom)) {
              return
            }
            event.preventDefault()
            onContextLostRef.current?.()
          }
          ;(dom as HTMLCanvasElement & { __vlContextLostHandler?: EventListener }).__vlContextLostHandler =
            handleLost
          canvasElRef.current = dom
          dom.addEventListener("webglcontextlost", handleLost, false)
        }}
        className="size-full touch-none"
      >
        <BioCellScene
          {...sceneProps}
          onProjectPin={handleProjectPin}
          onDprChange={setDpr}
        />
      </Canvas>

      {/* Sibling HTML overlay pins projected smoothly from 3D anchors (avoids Drei <Html> React 19 root crash) */}
      {sceneProps.showPins && !sceneProps.blindMode ? (
        <div
          aria-label="Nhãn ghim bào quan trên mô hình 3D"
          className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
        >
          {asset.structures.map((structure) => {
            const isHidden = sceneProps.hiddenStructureIds.includes(structure.structureId)
            const isDimmed =
              sceneProps.isolatedStructureId !== null &&
              sceneProps.isolatedStructureId !== structure.structureId
            if (isHidden || isDimmed) return null

            const isSelected = sceneProps.selectedStructureId === structure.structureId
            const showDotOnly = compactPins && !isSelected

            return (
              <button
                key={structure.structureId}
                ref={(el) => {
                  pinOverlayRefs.current[structure.structureId] = el
                }}
                type="button"
                aria-label={`${structure.nameVi} (${structure.structureId})`}
                onClick={() => sceneProps.onSelectStructure(structure.structureId)}
                style={{
                  left: "50%",
                  top: "50%",
                  opacity: 0,
                  transform: "translate(-50%, -50%)",
                }}
                className={cn(
                  "pointer-events-auto absolute inline-flex items-center justify-center whitespace-nowrap rounded-full border shadow-xs transition-[border-color,box-shadow] hover:z-20",
                  showDotOnly
                    ? "size-5 border-border bg-card/95 p-0"
                    : "gap-1.5 px-2.5 py-1 text-[11px] font-medium",
                  isSelected
                    ? "z-20 border-domain-bio bg-card text-foreground ring-1 ring-domain-bio/30"
                    : "z-10 border-border bg-card/95 text-foreground hover:border-foreground/30",
                )}
              >
                <span
                  className={cn("shrink-0 rounded-full", showDotOnly ? "size-2.5" : "size-1.5")}
                  style={{ backgroundColor: structure.colorHex }}
                  aria-hidden="true"
                />
                {!showDotOnly ? (
                  <>
                    <span>{structure.nameVi}</span>
                    <span className="metric-value text-[10px] text-muted-foreground">
                      · {structure.structureId}
                    </span>
                  </>
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
