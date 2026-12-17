"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Discipline, LabCode } from "@/lib/api/contracts"

export type StageLightingMode = "sunlit" | "optical-dark"
export type OnboardingSubject = "BIO" | "PHY" | "CHE"
export type OnboardingLevel = "beginner" | "classroom" | "advanced"
export type OnboardingDailyMinutes = 5 | 10 | 15
export type DiagnosticConfidence = "no" | "maybe" | "yes"

export type AvatarColorId = "emerald" | "cobalt" | "amber" | "crimson" | "obsidian"
export type AvatarEmblemId = "initials" | "microscope" | "atom" | "flask" | "compass" | "dna"
export type AccentThemeId = "emerald" | "cobalt" | "amber" | "teal"

export interface UserPersonalization {
  avatarColor: AvatarColorId
  avatarEmblem: AvatarEmblemId
  accentTheme: AccentThemeId
  favoriteDiscipline: Discipline
  dailyGoalMinutes: OnboardingDailyMinutes
  completedSetup: boolean
}

export const DEFAULT_USER_PERSONALIZATION: UserPersonalization = {
  avatarColor: "emerald",
  avatarEmblem: "initials",
  accentTheme: "emerald",
  favoriteDiscipline: "BIOLOGY",
  dailyGoalMinutes: 10,
  completedSetup: false,
}

export const AVATAR_COLOR_SWATCHES: ReadonlyArray<{
  id: AvatarColorId
  labelVi: string
  bgHex: string
  ringHex: string
  textHex: string
}> = [
  { id: "emerald", labelVi: "Ngọc lục bảo", bgHex: "#146C43", ringHex: "#34D399", textHex: "#FAF9F5" },
  { id: "cobalt", labelVi: "Lam quang học", bgHex: "#0F5288", ringHex: "#38BDF8", textHex: "#FAF9F5" },
  { id: "amber", labelVi: "Hổ phách đồng", bgHex: "#B45309", ringHex: "#F59E0B", textHex: "#FAF9F5" },
  { id: "crimson", labelVi: "San hô đỏ", bgHex: "#B91C1C", ringHex: "#F87171", textHex: "#FAF9F5" },
  { id: "obsidian", labelVi: "Than bạch kim", bgHex: "#1C2128", ringHex: "#94A3B8", textHex: "#FAF9F5" },
]

export const ACCENT_THEME_PRESETS: ReadonlyArray<{
  id: AccentThemeId
  labelVi: string
  shortLabelVi: string
  swatchHex: string
  lipHex: string
}> = [
  { id: "emerald", labelVi: "Sinh học lục bảo", shortLabelVi: "Ngọc lục bảo", swatchHex: "#16A34A", lipHex: "#15803D" },
  { id: "cobalt", labelVi: "Vật lý thiên lam", shortLabelVi: "Thiên lam", swatchHex: "#0284C7", lipHex: "#0369A1" },
  { id: "amber", labelVi: "Hóa học hổ phách", shortLabelVi: "Hổ phách", swatchHex: "#D97706", lipHex: "#B45309" },
  { id: "teal", labelVi: "Quang học ngọc bích", shortLabelVi: "Ngọc bích", swatchHex: "#0D9488", lipHex: "#0F766E" },
]

export interface OnboardingProfile {
  completed: boolean
  subject: OnboardingSubject | null
  motivation: string | null
  level: OnboardingLevel | null
  dailyMinutes: OnboardingDailyMinutes
  diagnosticConfidence: Record<string, DiagnosticConfidence>
  recommendedLab: LabCode
}

export const DEFAULT_ONBOARDING_PROFILE: OnboardingProfile = {
  completed: false,
  subject: null,
  motivation: null,
  level: null,
  dailyMinutes: 10,
  diagnosticConfidence: {},
  recommendedLab: "BIO01",
}

interface PreferencesState {
  reducedMotion: boolean
  stageLighting: StageLightingMode
  onboardingProfile: OnboardingProfile
  personalization: UserPersonalization
  tutorialCompleted: boolean
  setReducedMotion: (enabled: boolean) => void
  toggleReducedMotion: () => void
  setStageLighting: (mode: StageLightingMode) => void
  toggleStageLighting: () => void
  saveOnboardingProfile: (profile: Partial<OnboardingProfile>) => void
  resetOnboarding: () => void
  updatePersonalization: (patch: Partial<UserPersonalization>) => void
  setTutorialCompleted: (completed: boolean) => void
}

let didInitiatePreferencesRehydrate = false

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      reducedMotion: false,
      stageLighting: "sunlit",
      onboardingProfile: DEFAULT_ONBOARDING_PROFILE,
      personalization: DEFAULT_USER_PERSONALIZATION,
      tutorialCompleted: false,
      setReducedMotion: (reducedMotion) => {
        didInitiatePreferencesRehydrate = true
        set({ reducedMotion })
      },
      toggleReducedMotion: () => {
        didInitiatePreferencesRehydrate = true
        set((state) => ({ reducedMotion: !state.reducedMotion }))
      },
      setStageLighting: (stageLighting) => {
        didInitiatePreferencesRehydrate = true
        set({ stageLighting })
      },
      toggleStageLighting: () => {
        didInitiatePreferencesRehydrate = true
        set((state) => ({
          stageLighting: state.stageLighting === "sunlit" ? "optical-dark" : "sunlit",
        }))
      },
      saveOnboardingProfile: (profile) => {
        didInitiatePreferencesRehydrate = true
        set((state) => ({
          onboardingProfile: {
            ...state.onboardingProfile,
            ...profile,
            diagnosticConfidence: {
              ...state.onboardingProfile.diagnosticConfidence,
              ...(profile.diagnosticConfidence ?? {}),
            },
          },
        }))
      },
      resetOnboarding: () => {
        didInitiatePreferencesRehydrate = true
        set({ onboardingProfile: DEFAULT_ONBOARDING_PROFILE })
      },
      updatePersonalization: (patch) => {
        didInitiatePreferencesRehydrate = true
        set((state) => ({
          personalization: {
            ...state.personalization,
            ...patch,
          },
        }))
      },
      setTutorialCompleted: (tutorialCompleted) => {
        didInitiatePreferencesRehydrate = true
        set({ tutorialCompleted })
      },
    }),
    {
      name: "sp27se068-ui-preferences",
      skipHydration: true,
    },
  ),
)

/**
 * Safely rehydrates persisted UI, theme, and onboarding preferences strictly after client mount
 * so SSR and initial React hydration always render identical markup.
 */
export function rehydratePreferencesStore(): void {
  if (didInitiatePreferencesRehydrate || typeof window === "undefined") return
  didInitiatePreferencesRehydrate = true
  void usePreferencesStore.persist.rehydrate()
}
