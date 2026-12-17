"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { FaultSimulatorConfig } from "@/lib/api/contracts"

export type DemoPersonaId =
  | "user-guest"
  | "user-learner-anh"
  | "user-instructor-bao"
  | "user-editor-ha"
  | "user-dual-lan"
  | "user-admin-huy"
  | "user-ai-nam"

export const DEFAULT_DEMO_PERSONA_ID: DemoPersonaId = "user-learner-anh"

export const DEFAULT_FAULTS: FaultSimulatorConfig = {
  aiModelUnavailable: false,
  aiLowConfidence: false,
  aiPolicyBlocked: false,
  xpWorkerPending: false,
  networkSubmitDrop: false,
  classRevoked: false,
}

export interface RegisteredLearnerOverride {
  displayName: string
  email: string
  aiDataConsent: boolean
  leaderboardOptIn?: boolean
  enrolledClassIds?: readonly string[]
}

interface DevRoleState {
  activePersonaId: DemoPersonaId
  faults: FaultSimulatorConfig
  hasRehydrated: boolean
  registeredLearnerOverride: RegisteredLearnerOverride | null
  setActivePersona: (personaId: DemoPersonaId, onCachePurge?: () => void) => void
  setRegisteredLearnerOverride: (override: RegisteredLearnerOverride | null) => void
  enrollRegisteredLearnerClass: (classId: string) => void
  toggleFault: (key: keyof FaultSimulatorConfig, onCachePurge?: () => void) => void
  resetFaults: (onCachePurge?: () => void) => void
  markRehydrated: () => void
}

let didInitiateRehydrate = false

export const useDevRoleStore = create<DevRoleState>()(
  persist(
    (set) => ({
      activePersonaId: DEFAULT_DEMO_PERSONA_ID,
      faults: DEFAULT_FAULTS,
      hasRehydrated: false,
      registeredLearnerOverride: null,
      setActivePersona: (activePersonaId, onCachePurge) => {
        didInitiateRehydrate = true
        set({ activePersonaId, hasRehydrated: true, registeredLearnerOverride: null })
        onCachePurge?.()
      },
      setRegisteredLearnerOverride: (registeredLearnerOverride) => {
        didInitiateRehydrate = true
        set({ registeredLearnerOverride, hasRehydrated: true })
      },
      enrollRegisteredLearnerClass: (classId) => {
        didInitiateRehydrate = true
        set((state) => {
          if (!state.registeredLearnerOverride) return state
          const existing = state.registeredLearnerOverride.enrolledClassIds ?? []
          if (existing.includes(classId)) return state
          return {
            registeredLearnerOverride: {
              ...state.registeredLearnerOverride,
              enrolledClassIds: [...existing, classId],
            },
            hasRehydrated: true,
          }
        })
      },
      toggleFault: (key, onCachePurge) => {
        didInitiateRehydrate = true
        set((state) => ({
          faults: { ...state.faults, [key]: !state.faults[key] },
          hasRehydrated: true,
        }))
        if (key === "classRevoked") {
          onCachePurge?.()
        }
      },
      resetFaults: (onCachePurge) => {
        didInitiateRehydrate = true
        set({ faults: DEFAULT_FAULTS, hasRehydrated: true })
        onCachePurge?.()
      },
      markRehydrated: () => set({ hasRehydrated: true }),
    }),
    {
      name: "sp27se068-dev-role-store",
      skipHydration: true,
      partialize: (state) => ({
        activePersonaId: state.activePersonaId,
        faults: state.faults,
        registeredLearnerOverride: state.registeredLearnerOverride,
      }),
      onRehydrateStorage: () => (state) => {
        state?.markRehydrated()
      },
    },
  ),
)

/**
 * Safely rehydrates persisted demo persona & fault flags strictly after client mount
 * so SSR and first React hydration pass always agree on DEFAULT_DEMO_PERSONA_ID.
 */
export function rehydrateDevRoleStore(): void {
  if (typeof window === "undefined") return
  if (didInitiateRehydrate) {
    if (!useDevRoleStore.getState().hasRehydrated) {
      useDevRoleStore.getState().markRehydrated()
    }
    return
  }
  didInitiateRehydrate = true
  Promise.resolve(useDevRoleStore.persist.rehydrate()).finally(() => {
    useDevRoleStore.getState().markRehydrated()
  })
}
