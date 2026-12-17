"use client"

import * as React from "react"

function generateKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `idem-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Manages a stable per-intent idempotency key that persists across network retries
 * and rotates ONLY after a confirmed server receipt (BR12 / NFR04 / AT06).
 */
export function useIdempotencyKey() {
  const keyRef = React.useRef<string | null>(null)

  const getOrCreateKey = React.useCallback((): string => {
    if (!keyRef.current) {
      keyRef.current = generateKey()
    }
    return keyRef.current
  }, [])

  const resetKey = React.useCallback(() => {
    keyRef.current = null
  }, [])

  return { getOrCreateKey, resetKey }
}
