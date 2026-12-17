import type { VirtualLabApiClient } from "./contracts"
import { LiveApiAdapter } from "./live-adapter"
import { MockApiAdapter } from "./mock/mock-adapter"

let cachedClient: VirtualLabApiClient | null = null

export function getApiMode(): "mock" | "live" {
  return process.env.NEXT_PUBLIC_API_MODE === "live" ? "live" : "mock"
}

export function getApiClient(): VirtualLabApiClient {
  if (cachedClient) return cachedClient

  if (getApiMode() === "live") {
    const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
    cachedClient = new LiveApiAdapter(baseUrl)
  } else {
    cachedClient = new MockApiAdapter({ latencyMs: 80 })
  }
  return cachedClient
}
