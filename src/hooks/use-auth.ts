"use client"

import { useEffect, useSyncExternalStore } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getApiClient, getApiMode } from "@/lib/api/client"
import { DEMO_PERSONAS } from "@/lib/api/mock/fixtures"
import {
  canIndependentlyReview,
  hasAnyScopedPermission,
  hasRole,
  hasScopedPermission,
  isGuest,
  type IndependentReviewFlag,
  type ScopedPermission,
  type SessionPrincipal,
  type SystemRole,
} from "@/lib/rbac/permissions"
import {
  DEFAULT_DEMO_PERSONA_ID,
  rehydrateDevRoleStore,
  useDevRoleStore,
  type DemoPersonaId,
} from "@/stores/use-dev-role-store"
import { useLabWorkbenchStore } from "@/stores/use-lab-workbench-store"

export const PRINCIPAL_QUERY_KEY = ["identity", "principal"] as const

const emptySubscribe = () => () => {}
const getClientHydrated = () => true
const getServerHydrated = () => false

function resolveSeedPrincipal(
  personaId: DemoPersonaId,
  classRevoked: boolean,
): SessionPrincipal {
  const base = DEMO_PERSONAS[personaId] ?? DEMO_PERSONAS["user-guest"]
  if (classRevoked && base.enrolledClassIds.length > 0) {
    return { ...base, enrolledClassIds: [] }
  }
  return base
}

export function useAuth() {
  const queryClient = useQueryClient()
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    getClientHydrated,
    getServerHydrated,
  )

  useEffect(() => {
    rehydrateDevRoleStore()
  }, [])

  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const hasRehydrated = useDevRoleStore((state) => state.hasRehydrated)
  const classRevoked = useDevRoleStore((state) => state.faults.classRevoked)
  const registeredLearnerOverride = useDevRoleStore((state) => state.registeredLearnerOverride)
  const setActivePersona = useDevRoleStore((state) => state.setActivePersona)
  const resetAllWorkbench = useLabWorkbenchStore((state) => state.resetAllWorkbench)

  const isMockMode = getApiMode() === "mock"
  const isRoleReady = isHydrated && (!isMockMode || hasRehydrated)
  const effectivePersonaId: DemoPersonaId = isRoleReady
    ? activePersonaId
    : DEFAULT_DEMO_PERSONA_ID
  const effectiveClassRevoked = isRoleReady ? classRevoked : false
  const initialPrincipal = isMockMode
    ? resolveSeedPrincipal(effectivePersonaId, effectiveClassRevoked)
    : undefined

  const query = useQuery({
    queryKey: [
      ...PRINCIPAL_QUERY_KEY,
      effectivePersonaId,
      effectiveClassRevoked,
      registeredLearnerOverride?.email ?? null,
    ],
    queryFn: () => getApiClient().identity.getCurrentPrincipal(),
    initialData: initialPrincipal,
    initialDataUpdatedAt: isMockMode ? 0 : undefined,
    enabled: isRoleReady,
    staleTime: 10_000,
  })

  const rawPrincipal = query.data ?? null
  const principal: SessionPrincipal | null =
    rawPrincipal && registeredLearnerOverride && effectivePersonaId === "user-learner-anh"
      ? {
          ...rawPrincipal,
          userId: `user-registered-${registeredLearnerOverride.email.toLowerCase()}`,
          displayName: registeredLearnerOverride.displayName,
          email: registeredLearnerOverride.email,
          avatarInitials: registeredLearnerOverride.displayName
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("") || "HV",
          enrolledClassIds: effectiveClassRevoked
            ? []
            : (registeredLearnerOverride.enrolledClassIds ?? []),
          aiDataConsent: registeredLearnerOverride.aiDataConsent,
          leaderboardOptIn: registeredLearnerOverride.leaderboardOptIn ?? false,
        }
      : rawPrincipal

  const purgeSessionCache = () => {
    queryClient.clear()
    resetAllWorkbench()
  }

  const switchDemoPersona = (personaId: DemoPersonaId) => {
    setActivePersona(personaId, purgeSessionCache)
  }

  const logout = () => {
    setActivePersona("user-guest", purgeSessionCache)
  }

  return {
    principal,
    isLoading: !isRoleReady || query.isLoading,
    isGuest: isGuest(principal),
    hasRole: (role: SystemRole | readonly SystemRole[]) => hasRole(principal, role),
    hasPermission: (flag: ScopedPermission, classId?: string) =>
      hasScopedPermission(principal, flag, classId),
    hasAnyPermission: (flag: ScopedPermission) =>
      hasAnyScopedPermission(principal, flag),
    canReviewIndependently: (
      authorId: string,
      flag: IndependentReviewFlag,
      classId?: string,
    ) => canIndependentlyReview(principal, authorId, flag, classId),
    switchDemoPersona,
    logout,
    purgeSessionCache,
  }
}
