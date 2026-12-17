"use client"

import { create } from "zustand"
import type { LabCode } from "@/lib/api/contracts"

export interface ActiveLabParams {
  PHY01: { voltageV: number; resistanceOhm: number }
  PHY02: { lengthM: number; gravityMs2: number; initialAngleDeg: number }
  CHE01: { substance: "HCl" | "NaOH"; concentrationM: number }
  CHE02: { initialConcentrationM: number; initialVolumeL: number; finalVolumeL: number }
}

export const DEFAULT_LAB_PARAMS: ActiveLabParams = {
  PHY01: { voltageV: 12, resistanceOhm: 100 },
  PHY02: { lengthM: 1.0, gravityMs2: 9.81, initialAngleDeg: 5 },
  CHE01: { substance: "HCl", concentrationM: 1e-3 },
  CHE02: { initialConcentrationM: 0.1, initialVolumeL: 0.1, finalVolumeL: 0.5 },
}

interface LabWorkbenchState {
  selectedStructureId: string | null
  hiddenStructureIds: readonly string[]
  isolatedStructureId: string | null
  /** Default false = Sunlit Daylight 3D Studio (#F2F6F4); true = Dark Optical Stage (#0C1418). */
  darkStage: boolean
  showPins: boolean
  cutaway: boolean
  activeLabParams: ActiveLabParams
  selectStructure: (structureId: string | null) => void
  toggleHideStructure: (structureId: string) => void
  toggleIsolateStructure: (structureId: string) => void
  resetBioVisibility: () => void
  setDarkStage: (dark: boolean) => void
  toggleDarkStage: () => void
  togglePins: () => void
  toggleCutaway: () => void
  setLabParam: <K extends keyof ActiveLabParams>(
    labCode: K,
    patch: Partial<ActiveLabParams[K]>,
  ) => void
  resetLabParams: (labCode: LabCode) => void
  resetAllWorkbench: () => void
}

export const useLabWorkbenchStore = create<LabWorkbenchState>()((set) => ({
  selectedStructureId: "MIT-02",
  hiddenStructureIds: [],
  isolatedStructureId: null,
  darkStage: false,
  showPins: true,
  cutaway: true,
  activeLabParams: DEFAULT_LAB_PARAMS,
  selectStructure: (selectedStructureId) => set({ selectedStructureId }),
  toggleHideStructure: (structureId) =>
    set((state) => ({
      hiddenStructureIds: state.hiddenStructureIds.includes(structureId)
        ? state.hiddenStructureIds.filter((id) => id !== structureId)
        : [...state.hiddenStructureIds, structureId],
    })),
  toggleIsolateStructure: (structureId) =>
    set((state) => ({
      isolatedStructureId: state.isolatedStructureId === structureId ? null : structureId,
    })),
  resetBioVisibility: () =>
    set({
      hiddenStructureIds: [],
      isolatedStructureId: null,
      showPins: true,
    }),
  setDarkStage: (darkStage) => set({ darkStage }),
  toggleDarkStage: () => set((state) => ({ darkStage: !state.darkStage })),
  togglePins: () => set((state) => ({ showPins: !state.showPins })),
  toggleCutaway: () => set((state) => ({ cutaway: !state.cutaway })),
  setLabParam: (labCode, patch) =>
    set((state) => ({
      activeLabParams: {
        ...state.activeLabParams,
        [labCode]: { ...state.activeLabParams[labCode], ...patch },
      },
    })),
  resetLabParams: (labCode) =>
    set((state) => {
      if (labCode === "BIO01" || labCode === "BIO02") {
        return { hiddenStructureIds: [], isolatedStructureId: null }
      }
      return {
        activeLabParams: {
          ...state.activeLabParams,
          [labCode]: DEFAULT_LAB_PARAMS[labCode],
        },
      }
    }),
  resetAllWorkbench: () =>
    set({
      selectedStructureId: "MIT-02",
      hiddenStructureIds: [],
      isolatedStructureId: null,
      darkStage: false,
      showPins: true,
      cutaway: true,
      activeLabParams: DEFAULT_LAB_PARAMS,
    }),
}))
