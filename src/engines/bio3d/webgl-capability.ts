export interface WebGLCapabilityReport {
  supported: boolean
  version: "webgl2" | "webgl1" | "none"
  renderer?: string
}

let cachedWebGLReport: WebGLCapabilityReport | null = null

/**
 * SSR-safe WebGL capability check used by MF01 / UC07 to degrade gracefully
 * to annotated 2D fallback diagrams without granting 3D interactive completion.
 * Memoized after first browser probe so React re-renders never exhaust WebGL contexts.
 */
export function detectWebGLSupport(): WebGLCapabilityReport {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { supported: true, version: "webgl2" }
  }
  if (cachedWebGLReport) {
    return cachedWebGLReport
  }

  try {
    const canvas = document.createElement("canvas")
    const gl2 = canvas.getContext("webgl2")
    if (gl2) {
      const debugExt = gl2.getExtension("WEBGL_debug_renderer_info")
      const renderer = debugExt
        ? String(gl2.getParameter(debugExt.UNMASKED_RENDERER_WEBGL))
        : undefined
      gl2.getExtension("WEBGL_lose_context")?.loseContext()
      cachedWebGLReport = { supported: true, version: "webgl2", renderer }
      return cachedWebGLReport
    }

    const gl1 =
      canvas.getContext("webgl") ??
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null)
    if (gl1) {
      gl1.getExtension("WEBGL_lose_context")?.loseContext()
      cachedWebGLReport = { supported: true, version: "webgl1" }
      return cachedWebGLReport
    }
    cachedWebGLReport = { supported: false, version: "none" }
    return cachedWebGLReport
  } catch {
    cachedWebGLReport = { supported: false, version: "none" }
    return cachedWebGLReport
  }
}
