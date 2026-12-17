"use client"

import * as React from "react"
import { getApiClient } from "@/lib/api/client"

/**
 * Server-authoritative clock ticker (BR11 / BR34).
 * Computes current wall time using the API client's synced server clock reference.
 */
export function useServerClock(intervalMs: number = 1000): number {
  const [nowMs, setNowMs] = React.useState<number>(() =>
    Date.parse(getApiClient().getServerNowIso()),
  )

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.parse(getApiClient().getServerNowIso()))
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [intervalMs])

  return nowMs
}
