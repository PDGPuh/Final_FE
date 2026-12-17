"use client"

import * as React from "react"

/**
 * Lightweight rolling FPS sampler for 3D Biology Workbench telemetry (NFR02 >= 30 FPS target).
 */
export function useWebglFps(enabled: boolean = true): number {
  const [fps, setFps] = React.useState<number>(60)

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return
    let frameCount = 0
    let lastSampleMs = performance.now()
    let rafId = 0

    const loop = (now: number) => {
      frameCount += 1
      const elapsed = now - lastSampleMs
      if (elapsed >= 1000) {
        setFps(Math.round((frameCount * 1000) / elapsed))
        frameCount = 0
        lastSampleMs = now
      }
      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [enabled])

  return fps
}
