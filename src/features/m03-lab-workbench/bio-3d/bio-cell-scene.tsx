"use client"

import * as React from "react"
import * as THREE from "three"
import { useFrame, type ThreeEvent } from "@react-three/fiber"
import { OrbitControls, PerformanceMonitor } from "@react-three/drei"
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib"
import { BIO_CELL_ASSETS, type BioLabCode } from "@/engines/bio3d/cell-data"

export interface BioCellSceneProps {
  labCode: BioLabCode
  selectedStructureId: string | null
  hiddenStructureIds: readonly string[]
  isolatedStructureId: string | null
  darkStage: boolean
  showPins: boolean
  cutaway: boolean
  blindMode: boolean
  reducedMotion: boolean
  cameraFocusTarget: {
    pos: readonly [number, number, number]
    target: readonly [number, number, number]
    nonce: number
  } | null
  onProjectPin?: (structureId: string, xPct: number, yPct: number, visible: boolean) => void
  onSelectStructure: (structureId: string) => void
  onDprChange?: (dpr: number) => void
}

interface OrganelleVisualState {
  visible: boolean
  selected: boolean
  hovered: boolean
  dimmed: boolean
}

function getOrganelleVisualState(
  structureId: string,
  selectedStructureId: string | null,
  hoveredStructureId: string | null,
  hiddenStructureIds: readonly string[],
  isolatedStructureId: string | null,
): OrganelleVisualState {
  const hidden = hiddenStructureIds.includes(structureId)
  const dimmed = isolatedStructureId !== null && isolatedStructureId !== structureId
  return {
    visible: !hidden,
    selected: selectedStructureId === structureId,
    hovered: hoveredStructureId === structureId,
    dimmed,
  }
}

function getEmissiveHex(selected: boolean, hovered: boolean, accentHex: string, darkStage: boolean): string {
  if (selected) return darkStage ? "#34D399" : accentHex
  if (hovered) return darkStage ? "#2DD4BF" : "#16A34A"
  return "#000000"
}

function getEmissiveIntensity(selected: boolean, hovered: boolean, darkStage: boolean): number {
  if (selected) return darkStage ? 0.52 : 0.34
  if (hovered) return darkStage ? 0.28 : 0.18
  return 0
}

/** Sculpted mitochondrion capsule in warm copper-amber/terracotta with folded cristae ridges inside. */
function MitochondrionCluster({
  position,
  rotation,
  scale = 1,
  state,
  darkStage,
}: {
  position: [number, number, number]
  rotation: [number, number, number]
  scale?: number
  state: OrganelleVisualState
  darkStage: boolean
}) {
  const emissive = getEmissiveHex(state.selected, state.hovered, "#EA580C", darkStage)
  const emissiveIntensity = getEmissiveIntensity(state.selected, state.hovered, darkStage)
  const opacity = state.dimmed ? 0.1 : 1

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Outer copper-amber capsule shell (distinct from emerald Chloroplasts) */}
      <mesh castShadow={!state.dimmed} receiveShadow={!state.dimmed}>
        <capsuleGeometry args={[0.21, 0.36, 12, 24]} />
        <meshStandardMaterial
          color={darkStage ? "#F97316" : "#EA580C"}
          roughness={0.34}
          metalness={0.08}
          emissive={emissive}
          emissiveIntensity={state.dimmed ? 0 : emissiveIntensity}
          transparent={state.dimmed}
          depthWrite={!state.dimmed}
          opacity={opacity}
        />
      </mesh>
      {/* Inner recessed warm golden matrix & folded cristae (hidden when ghosted so alpha never stacks opaque) */}
      {!state.dimmed ? (
        <>
          <mesh position={[0, 0, 0.12]} scale={[0.78, 0.84, 0.45]}>
            <capsuleGeometry args={[0.19, 0.32, 10, 18]} />
            <meshStandardMaterial
              color={darkStage ? "#FDE68A" : "#FED7AA"}
              roughness={0.46}
              emissive={emissive}
              emissiveIntensity={emissiveIntensity * 0.65}
            />
          </mesh>
          {[-0.16, -0.05, 0.06, 0.17].map((yOffset, idx) => (
            <mesh
              key={yOffset}
              position={[idx % 2 === 0 ? -0.025 : 0.025, yOffset, 0.19]}
              rotation={[0, 0, idx % 2 === 0 ? 0.14 : -0.14]}
            >
              <boxGeometry args={[0.21, 0.036, 0.055]} />
              <meshStandardMaterial
                color={darkStage ? "#C2410C" : "#9A3412"}
                roughness={0.4}
                emissive={emissive}
                emissiveIntensity={emissiveIntensity}
              />
            </mesh>
          ))}
        </>
      ) : null}
    </group>
  )
}

/** Sculpted Chloroplast with stacked thylakoid grana coins (BIO02). */
function ChloroplastUnit({
  position,
  rotation,
  state,
  darkStage,
}: {
  position: [number, number, number]
  rotation: [number, number, number]
  state: OrganelleVisualState
  darkStage: boolean
}) {
  const emissive = getEmissiveHex(state.selected, state.hovered, "#16A34A", darkStage)
  const emissiveIntensity = getEmissiveIntensity(state.selected, state.hovered, darkStage)

  return (
    <group position={position} rotation={rotation}>
      <mesh scale={[1.35, 0.72, 0.9]} castShadow={!state.dimmed} receiveShadow={!state.dimmed}>
        <sphereGeometry args={[0.24, 24, 18]} />
        <meshPhysicalMaterial
          color={darkStage ? "#22C55E" : "#16A34A"}
          roughness={0.28}
          metalness={0.04}
          clearcoat={0.35}
          emissive={emissive}
          emissiveIntensity={state.dimmed ? 0 : emissiveIntensity}
          transparent
          depthWrite={!state.dimmed}
          opacity={state.dimmed ? 0.1 : 0.88}
        />
      </mesh>
      {/* Internal stacked grana coins (hidden when ghosted to preserve clean 10% silhouette) */}
      {!state.dimmed
        ? [-0.12, 0.02, 0.14].map((xPos, stackIdx) => (
            <group key={xPos} position={[xPos, 0.02, 0.08]}>
              {[0, 0.045, 0.09].map((yCoin) => (
                <mesh key={`${stackIdx}-${yCoin}`} position={[0, yCoin - 0.04, 0]}>
                  <cylinderGeometry args={[0.055, 0.055, 0.028, 16]} />
                  <meshStandardMaterial color="#0F5132" roughness={0.4} />
                </mesh>
              ))}
            </group>
          ))
        : null}
    </group>
  )
}

export const DEFAULT_BIO_CAMERA_POS: readonly [number, number, number] = [0.38, 2.15, 6.1]
const DEFAULT_TARGET: readonly [number, number, number] = [0, 0.14, 0]
const SPECIMEN_BASE_Y = 0.18

const ANIMAL_CUTAWAY_THETA_START = Math.PI * 0.34
const ANIMAL_CUTAWAY_RADIUS = 1.58
const ANIMAL_RIM_Y = ANIMAL_CUTAWAY_RADIUS * Math.cos(ANIMAL_CUTAWAY_THETA_START)
const ANIMAL_RIM_R = ANIMAL_CUTAWAY_RADIUS * Math.sin(ANIMAL_CUTAWAY_THETA_START)

/** Per-lab 3D pin anchor offsets aligned directly to each organelle mesh center. */
const PIN_OFFSETS_BY_LAB: Record<BioLabCode, Record<string, readonly [number, number, number]>> = {
  BIO01: {
    "NUC-01": [0.04, 0.72, -0.05],
    "MIT-02": [1.02, 0.56, 0.42],
    "GOL-03": [-0.95, -0.02, 0.56],
    "ER-04": [0.58, -0.05, 0.56],
    "MEM-05": [-0.25, 1.46, 0.18],
    "LYS-06": [0.58, -0.82, 0.62],
  },
  BIO02: {
    "NUC-01": [0.46, 0.78, -0.08],
    "MIT-02": [1.02, -0.2, 0.56],
    "GOL-03": [-0.52, 0.84, 0.48],
    "ER-04": [0.54, -0.24, -0.04],
    "MEM-05": [-1.22, 0.64, 0.62],
    "CW-01": [1.62, 0.94, 0.12],
    "CHL-02": [1.14, 0.56, 0.42],
    "VAC-03": [-0.82, -0.28, 0.48],
  },
}

export function BioCellScene({
  labCode,
  selectedStructureId,
  hiddenStructureIds,
  isolatedStructureId,
  darkStage,
  showPins,
  cutaway,
  blindMode,
  reducedMotion,
  cameraFocusTarget,
  onProjectPin,
  onSelectStructure,
  onDprChange,
}: BioCellSceneProps) {
  const asset = BIO_CELL_ASSETS[labCode]
  const isPlant = labCode === "BIO02"

  const [hoveredId, setHoveredId] = React.useState<string | null>(null)
  const controlsRef = React.useRef<OrbitControlsImpl | null>(null)
  const specimenGroupRef = React.useRef<THREE.Group | null>(null)
  const projVecRef = React.useRef<THREE.Vector3>(new THREE.Vector3())
  const organelleGroupRefs = React.useRef<Record<string, THREE.Group | null>>({})

  const cameraGoalRef = React.useRef<{
    pos: THREE.Vector3
    target: THREE.Vector3
    active: boolean
  }>({
    pos: new THREE.Vector3(...DEFAULT_BIO_CAMERA_POS),
    target: new THREE.Vector3(...DEFAULT_TARGET),
    active: false,
  })

  // Apply cursor feedback on hover
  React.useEffect(() => {
    if (typeof document === "undefined") return
    document.body.style.cursor = hoveredId ? "pointer" : "auto"
    return () => {
      document.body.style.cursor = "auto"
    }
  }, [hoveredId])

  // Trigger smooth camera focus when requested
  React.useEffect(() => {
    if (!cameraFocusTarget) return
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...cameraFocusTarget.pos),
      target: new THREE.Vector3(...cameraFocusTarget.target),
      active: true,
    }
  }, [cameraFocusTarget])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    // Subtle living hover buoyancy centered cleanly above the bottom dock
    if (specimenGroupRef.current && !reducedMotion) {
      specimenGroupRef.current.position.y =
        SPECIMEN_BASE_Y + Math.sin(state.clock.elapsedTime * 0.9) * 0.03
    } else if (specimenGroupRef.current) {
      specimenGroupRef.current.position.y = SPECIMEN_BASE_Y
    }

    // Smoothly damp organelle selection emphasis scale (zero abrupt React scale pops)
    const scaleAlpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 10)
    const dampedTargets: Array<{ id: string; base: number; selected: number }> = [
      { id: "NUC-01", base: 1, selected: 1.07 },
      { id: "ER-04", base: 0.92, selected: 1.06 },
      { id: "GOL-03", base: isPlant ? 0.88 : 0.96, selected: 1.1 },
      { id: "VAC-03", base: 1, selected: 1.06 },
    ]
    for (const item of dampedTargets) {
      const grp = organelleGroupRefs.current[item.id]
      if (!grp) continue
      const targetScale = selectedStructureId === item.id ? item.selected : item.base
      const next = THREE.MathUtils.lerp(grp.scale.x, targetScale, scaleAlpha)
      grp.scale.setScalar(next)
    }

    // Smooth camera glide toward focused organelle
    const goal = cameraGoalRef.current
    if (goal.active && controlsRef.current) {
      const alpha = reducedMotion ? 1 : 1 - Math.exp(-dt * 6.5)
      state.camera.position.lerp(goal.pos, alpha)
      controlsRef.current.target.lerp(goal.target, alpha)
      controlsRef.current.update()

      if (
        state.camera.position.distanceTo(goal.pos) < 0.03 &&
        controlsRef.current.target.distanceTo(goal.target) < 0.03
      ) {
        goal.active = false
      }
    }

    // Project 3D organelle anchors + 2-pass 2D declustering into sibling HTML overlay pins
    if (onProjectPin && showPins && !blindMode) {
      const floatY = specimenGroupRef.current?.position.y ?? SPECIMEN_BASE_Y
      const projVec = projVecRef.current
      const projected: Array<{
        structureId: string
        x: number
        y: number
        visible: boolean
        priority: number
      }> = []

      for (const structure of asset.structures) {
        const hidden = hiddenStructureIds.includes(structure.structureId)
        const dimmed =
          isolatedStructureId !== null && isolatedStructureId !== structure.structureId

        if (hidden || dimmed) {
          projected.push({ structureId: structure.structureId, x: 50, y: 50, visible: false, priority: 0 })
          continue
        }

        const anchor = PIN_OFFSETS_BY_LAB[labCode][structure.structureId] ?? structure.targetPos
        projVec.set(anchor[0], anchor[1] + floatY, anchor[2])
        projVec.project(state.camera)

        const inFront = projVec.z >= -1 && projVec.z <= 1
        if (!inFront) {
          projected.push({ structureId: structure.structureId, x: 50, y: 50, visible: false, priority: 0 })
          continue
        }

        const rawX = (projVec.x * 0.5 + 0.5) * 100
        const rawY = (-projVec.y * 0.5 + 0.5) * 100
        projected.push({
          structureId: structure.structureId,
          x: Math.min(86, Math.max(14, rawX)),
          y: Math.min(76, Math.max(10, rawY)),
          visible: true,
          priority: structure.structureId === selectedStructureId ? 2 : 1,
        })
      }

      // 2-pass screen-space repulsion prevents adjacent pill collisions on BIO02 / narrow viewports
      const activePins = projected.filter((p) => p.visible)
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < activePins.length; i++) {
          for (let j = i + 1; j < activePins.length; j++) {
            const a = activePins[i]!
            const b = activePins[j]!
            const dx = b.x - a.x
            const dy = b.y - a.y
            const minX = 19
            const minY = 8.2
            if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
              const pushY = (minY - Math.abs(dy)) * 0.55
              const dirY = dy >= 0 ? 1 : -1
              if (a.priority > b.priority) {
                b.y = Math.min(76, Math.max(10, b.y + dirY * pushY * 1.4))
              } else if (b.priority > a.priority) {
                a.y = Math.min(76, Math.max(10, a.y - dirY * pushY * 1.4))
              } else {
                a.y = Math.min(76, Math.max(10, a.y - dirY * pushY))
                b.y = Math.min(76, Math.max(10, b.y + dirY * pushY))
              }
            }
          }
        }
      }

      for (const pin of projected) {
        onProjectPin(pin.structureId, pin.x, pin.y, pin.visible)
      }
    }
  })

  const makeHandlers = (structureId: string) => ({
    onClick: (event: ThreeEvent<MouseEvent>) => {
      event.stopPropagation()
      onSelectStructure(structureId)
    },
    onPointerOver: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation()
      setHoveredId(structureId)
    },
    onPointerOut: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation()
      setHoveredId((prev) => (prev === structureId ? null : prev))
    },
  })

  const vis = (structureId: string) =>
    getOrganelleVisualState(
      structureId,
      selectedStructureId,
      hoveredId,
      hiddenStructureIds,
      isolatedStructureId,
    )

  const nucleusState = vis("NUC-01")
  const mitoState = vis("MIT-02")
  const golgiState = vis("GOL-03")
  const erState = vis("ER-04")
  const memState = vis("MEM-05")
  const lysoState = vis("LYS-06")
  const cwState = vis("CW-01")
  const chlState = vis("CHL-02")
  const vacState = vis("VAC-03")

  // When isolating an interior organelle, hide enclosing outer shells so no translucent sheet slices across it (#82)
  const isolatingInteriorOrganelle =
    isolatedStructureId !== null &&
    isolatedStructureId !== "CW-01" &&
    isolatedStructureId !== "MEM-05"

  // Force Three.js material shader recompilation whenever transparent/depthWrite toggles during isolation (#108 #5)
  React.useEffect(() => {
    const root = specimenGroupRef.current
    if (!root) return
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const material = (obj as THREE.Mesh).material
        if (Array.isArray(material)) {
          material.forEach((mat) => {
            mat.needsUpdate = true
          })
        } else if (material) {
          material.needsUpdate = true
        }
      }
    })
  }, [isolatedStructureId, labCode, cutaway, darkStage])

  return (
    <>
      <PerformanceMonitor
        onDecline={() => onDprChange?.(1)}
        onIncline={() => onDprChange?.(1.5)}
      />

      {/* Transparent WebGL background lets the subtle sunlit alabaster / optical radial backdrop shine through */}

      {/* Studio 3-point sunlit lighting vs dark optical specimen rim lighting */}
      <ambientLight intensity={darkStage ? 0.48 : 0.92} color={darkStage ? "#CBD5E1" : "#FFFDF8"} />
      <hemisphereLight
        args={[
          darkStage ? "#5EEAD4" : "#FFFFFF",
          darkStage ? "#0F172A" : "#D6E8DF",
          darkStage ? 0.45 : 0.7,
        ]}
      />
      <directionalLight
        position={[4.5, 6.2, 5.2]}
        intensity={darkStage ? 1.35 : 1.45}
        color={darkStage ? "#E2F8F3" : "#FFFDF5"}
      />
      <directionalLight
        position={[-5, 3, -3.5]}
        intensity={darkStage ? 0.85 : 0.58}
        color={darkStage ? "#38BDF8" : "#D8F0EA"}
      />
      <pointLight
        position={[0, -3.2, 2.5]}
        intensity={darkStage ? 0.55 : 0.3}
        color={darkStage ? "#34D399" : "#FEF9C3"}
      />

      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={2.2}
        maxDistance={8.5}
        onStart={() => {
          cameraGoalRef.current.active = false
        }}
      />

      <group ref={specimenGroupRef}>
        {/* ================================================================
            1. PLANT CELL WALL (BIO02 ONLY — CW-01 / mesh_cell_wall)
           ================================================================ */}
        {isPlant && cwState.visible && !isolatingInteriorOrganelle ? (
          <group
            name="mesh_cell_wall"
            position={[0, -0.04, 0]}
            rotation={[0.16, 0, 0]}
            userData={{ structureId: "CW-01" }}
            {...makeHandlers("CW-01")}
          >
            {/* Outer hexagonal rigid cellulose wall — cutaway opens cleanly toward front +Z camera */}
            <mesh receiveShadow>
              <cylinderGeometry
                args={[
                  1.82,
                  1.72,
                  1.66,
                  6,
                  1,
                  cutaway,
                  cutaway ? Math.PI * 0.3 : 0,
                  cutaway ? Math.PI * 1.4 : Math.PI * 2,
                ]}
              />
              <meshPhysicalMaterial
                color={darkStage ? "#16A34A" : "#228B54"}
                roughness={0.35}
                metalness={0.04}
                clearcoat={0.25}
                side={THREE.DoubleSide}
                emissive={getEmissiveHex(cwState.selected, cwState.hovered, "#15803D", darkStage)}
                emissiveIntensity={getEmissiveIntensity(cwState.selected, cwState.hovered, darkStage)}
                transparent
                opacity={cwState.dimmed ? 0.1 : cutaway ? 0.78 : 0.38}
              />
            </mesh>
            {/* Inner wall lining + top beveled rim collar giving real structural wall thickness */}
            <mesh receiveShadow>
              <cylinderGeometry
                args={[
                  1.74,
                  1.64,
                  1.66,
                  6,
                  1,
                  cutaway,
                  cutaway ? Math.PI * 0.3 : 0,
                  cutaway ? Math.PI * 1.4 : Math.PI * 2,
                ]}
              />
              <meshStandardMaterial
                color={darkStage ? "#22C55E" : "#34A86B"}
                roughness={0.44}
                side={THREE.DoubleSide}
                emissive={getEmissiveHex(cwState.selected, cwState.hovered, "#15803D", darkStage)}
                emissiveIntensity={getEmissiveIntensity(cwState.selected, cwState.hovered, darkStage) * 0.7}
                transparent
                opacity={cwState.dimmed ? 0.08 : cutaway ? 0.68 : 0.28}
              />
            </mesh>
            <mesh position={[0, 0.83, 0]} rotation={[Math.PI / 2, 0, Math.PI / 6]}>
              <torusGeometry args={[1.78, 0.052, 10, 6]} />
              <meshStandardMaterial
                color={darkStage ? "#4ADE80" : "#2D9B62"}
                roughness={0.32}
                emissive={getEmissiveHex(cwState.selected, cwState.hovered, "#15803D", darkStage)}
                emissiveIntensity={getEmissiveIntensity(cwState.selected, cwState.hovered, darkStage)}
                transparent
                opacity={cwState.dimmed ? 0.08 : 0.92}
              />
            </mesh>
            {/* Hexagonal rigid base plate seated flush to bottom of wall */}
            <mesh position={[0, -0.83, 0]} receiveShadow>
              <cylinderGeometry args={[1.72, 1.72, 0.1, 6]} />
              <meshStandardMaterial
                color={darkStage ? "#15803D" : "#2D9B62"}
                roughness={0.42}
                transparent={cwState.dimmed}
                depthWrite={!cwState.dimmed}
                opacity={cwState.dimmed ? 0.1 : 0.9}
              />
            </mesh>
          </group>
        ) : null}

        {/* ================================================================
            2. PLASMA MEMBRANE (SHARED — MEM-05 / mesh_plasma_membrane)
           ================================================================ */}
        {memState.visible && !isolatingInteriorOrganelle ? (
          <group
            name="mesh_plasma_membrane"
            userData={{ structureId: "MEM-05" }}
            {...makeHandlers("MEM-05")}
          >
            {isPlant ? (
              <mesh position={[0, -0.04, 0]} rotation={[0.16, 0, 0]}>
                <cylinderGeometry
                  args={[
                    1.64,
                    1.56,
                    1.5,
                    6,
                    1,
                    cutaway,
                    cutaway ? Math.PI * 0.3 : 0,
                    cutaway ? Math.PI * 1.4 : Math.PI * 2,
                  ]}
                />
                <meshPhysicalMaterial
                  color={darkStage ? "#34D399" : "#9AD8C3"}
                  roughness={0.22}
                  transmission={0.32}
                  thickness={0.4}
                  side={THREE.DoubleSide}
                  emissive={getEmissiveHex(memState.selected, memState.hovered, "#146C43", darkStage)}
                  emissiveIntensity={getEmissiveIntensity(memState.selected, memState.hovered, darkStage)}
                  transparent
                  opacity={memState.dimmed ? 0.08 : 0.42}
                />
              </mesh>
            ) : (
              <>
                {/* Sunlit sea-glass cutaway bowl + flush rim ring sharing exact Euler transform */}
                <group rotation={[0.35, -0.6, 0.15]}>
                  <mesh receiveShadow>
                    <sphereGeometry
                      args={[
                        ANIMAL_CUTAWAY_RADIUS,
                        48,
                        36,
                        0,
                        Math.PI * 2,
                        cutaway ? ANIMAL_CUTAWAY_THETA_START : 0,
                        cutaway ? Math.PI - ANIMAL_CUTAWAY_THETA_START : Math.PI,
                      ]}
                    />
                    <meshPhysicalMaterial
                      color={darkStage ? "#1E6F64" : "#9AD8C7"}
                      roughness={0.18}
                      metalness={0.02}
                      clearcoat={0.6}
                      clearcoatRoughness={0.15}
                      side={THREE.DoubleSide}
                      emissive={getEmissiveHex(memState.selected, memState.hovered, "#146C43", darkStage)}
                      emissiveIntensity={getEmissiveIntensity(memState.selected, memState.hovered, darkStage)}
                      transparent
                      opacity={memState.dimmed ? 0.08 : cutaway ? 0.56 : 0.32}
                    />
                  </mesh>

                  {cutaway ? (
                    <mesh position={[0, ANIMAL_RIM_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
                      <torusGeometry args={[ANIMAL_RIM_R, 0.048, 16, 64]} />
                      <meshStandardMaterial
                        color={darkStage ? "#5EEAD4" : "#B8E6D8"}
                        roughness={0.25}
                        emissive={getEmissiveHex(memState.selected, memState.hovered, "#146C43", darkStage)}
                        emissiveIntensity={getEmissiveIntensity(memState.selected, memState.hovered, darkStage)}
                        transparent
                        opacity={memState.dimmed ? 0.1 : 0.82}
                      />
                    </mesh>
                  ) : null}
                </group>

                {/* Translucent inner cytoplasm cushion */}
                <mesh position={[0, -0.18, -0.05]} scale={[1.42, 0.9, 1.36]}>
                  <sphereGeometry args={[0.94, 32, 24]} />
                  <meshStandardMaterial
                    color={darkStage ? "#11323A" : "#DDF2EA"}
                    roughness={0.65}
                    transparent
                    opacity={memState.dimmed ? 0.04 : 0.34}
                    depthWrite={false}
                  />
                </mesh>
              </>
            )}
          </group>
        ) : null}

        {/* ================================================================
            3. NUCLEUS & NUCLEOLUS (SHARED — NUC-01 / mesh_nucleus)
           ================================================================ */}
        {nucleusState.visible ? (
          <group
            ref={(el) => {
              organelleGroupRefs.current["NUC-01"] = el
            }}
            name="mesh_nucleus"
            position={isPlant ? [0.42, 0.24, -0.12] : [0, 0.14, -0.1]}
            userData={{ structureId: "NUC-01" }}
            {...makeHandlers("NUC-01")}
          >
            {/* Outer warm golden-ochre nuclear envelope (opens when cutaway enabled) */}
            <mesh rotation={[0.25, -0.5, 0]} castShadow receiveShadow>
              <sphereGeometry
                args={[
                  isPlant ? 0.44 : 0.48,
                  36,
                  28,
                  0,
                  cutaway ? Math.PI * 1.55 : Math.PI * 2,
                  0,
                  Math.PI,
                ]}
              />
              <meshStandardMaterial
                color={darkStage ? "#EAB308" : "#EAB85E"}
                roughness={0.36}
                metalness={0.05}
                side={THREE.DoubleSide}
                emissive={getEmissiveHex(nucleusState.selected, nucleusState.hovered, "#D97706", darkStage)}
                emissiveIntensity={getEmissiveIntensity(nucleusState.selected, nucleusState.hovered, darkStage)}
                transparent={nucleusState.dimmed}
                depthWrite={!nucleusState.dimmed}
                opacity={nucleusState.dimmed ? 0.12 : 1}
              />
            </mesh>
            {/* Inner nucleoplasm & nucleolus (hidden when ghosted so silhouette stays feather-light) */}
            {!nucleusState.dimmed ? (
              <>
                <mesh>
                  <sphereGeometry args={[isPlant ? 0.38 : 0.41, 28, 22]} />
                  <meshStandardMaterial
                    color={darkStage ? "#FDE047" : "#F8D88E"}
                    roughness={0.5}
                    transparent
                    opacity={0.72}
                  />
                </mesh>
                <mesh position={[0.04, 0.02, 0.07]} castShadow>
                  <sphereGeometry args={[isPlant ? 0.17 : 0.19, 24, 24]} />
                  <meshStandardMaterial
                    color={darkStage ? "#F59E0B" : "#D98A2B"}
                    roughness={0.3}
                    emissive={getEmissiveHex(nucleusState.selected, nucleusState.hovered, "#B45309", darkStage)}
                    emissiveIntensity={getEmissiveIntensity(nucleusState.selected, nucleusState.hovered, darkStage)}
                  />
                </mesh>
              </>
            ) : null}
          </group>
        ) : null}

        {/* ================================================================
            4. MITOCHONDRIA (SHARED — MIT-02 / mesh_mitochondria)
           ================================================================ */}
        {mitoState.visible ? (
          <group
            name="mesh_mitochondria"
            userData={{ structureId: "MIT-02" }}
            {...makeHandlers("MIT-02")}
          >
            <MitochondrionCluster
              position={isPlant ? [0.96, -0.34, 0.46] : [0.98, 0.22, 0.38]}
              rotation={[0.25, -0.45, -0.55]}
              scale={mitoState.selected ? (isPlant ? 0.98 : 1.08) : isPlant ? 0.86 : 0.95}
              state={mitoState}
              darkStage={darkStage}
            />
            <MitochondrionCluster
              position={isPlant ? [-1.08, 0.18, 0.52] : [-0.86, 0.46, 0.22]}
              rotation={[0.2, 0.52, 0.78]}
              scale={mitoState.selected ? (isPlant ? 0.95 : 1.02) : isPlant ? 0.84 : 0.9}
              state={mitoState}
              darkStage={darkStage}
            />
            {!isPlant ? (
              <MitochondrionCluster
                position={[0.45, 0.58, -0.68]}
                rotation={[-0.3, -0.2, 1.05]}
                scale={mitoState.selected ? 0.96 : 0.84}
                state={mitoState}
                darkStage={darkStage}
              />
            ) : null}
          </group>
        ) : null}

        {/* ================================================================
            5. ROUGH ENDOPLASMIC RETICULUM (SHARED — ER-04 / mesh_rough_er)
           ================================================================ */}
        {erState.visible ? (
          <group
            ref={(el) => {
              organelleGroupRefs.current["ER-04"] = el
            }}
            name="mesh_rough_er"
            position={isPlant ? [0.38, -0.34, -0.28] : [0.42, -0.18, 0.28]}
            userData={{ structureId: "ER-04" }}
            {...makeHandlers("ER-04")}
          >
            {[0.54, 0.67, 0.8].map((radius, idx) => (
              <mesh
                key={radius}
                position={[0, idx * 0.08 - 0.1, -idx * 0.05]}
                rotation={[Math.PI * 0.44, 0.25, -0.8 + idx * 0.14]}
                castShadow
              >
                <torusGeometry args={[radius * 0.58, 0.058, 14, 36, Math.PI * 0.92]} />
                <meshStandardMaterial
                  color={darkStage ? "#38BDF8" : "#4E89B8"}
                  roughness={0.38}
                  emissive={getEmissiveHex(erState.selected, erState.hovered, "#0284C7", darkStage)}
                  emissiveIntensity={getEmissiveIntensity(erState.selected, erState.hovered, darkStage)}
                  transparent={erState.dimmed}
                  depthWrite={!erState.dimmed}
                  opacity={erState.dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
            {/* Embedded ribosome studs */}
            {[
              [0.26, -0.04, 0.19],
              [0.36, 0.07, 0.1],
              [0.15, -0.15, 0.27],
              [0.43, -0.08, 0.04],
              [0.2, 0.1, 0.23],
              [0.33, -0.18, 0.15],
            ].map((pos, idx) => (
              <mesh key={idx} position={pos as [number, number, number]}>
                <sphereGeometry args={[0.026, 10, 10]} />
                <meshStandardMaterial
                  color={darkStage ? "#BAE6FD" : "#1E4E75"}
                  roughness={0.5}
                  transparent={erState.dimmed}
                  depthWrite={!erState.dimmed}
                  opacity={erState.dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
          </group>
        ) : null}

        {/* ================================================================
            6. GOLGI APPARATUS (SHARED — GOL-03 / mesh_golgi)
           ================================================================ */}
        {golgiState.visible ? (
          <group
            ref={(el) => {
              organelleGroupRefs.current["GOL-03"] = el
            }}
            name="mesh_golgi"
            position={isPlant ? [-0.48, 0.56, 0.4] : [-0.86, -0.26, 0.46]}
            rotation={[0.35, 0.45, -0.25]}
            userData={{ structureId: "GOL-03" }}
            {...makeHandlers("GOL-03")}
          >
            {[-0.14, -0.05, 0.04, 0.13].map((zOff, idx) => (
              <mesh key={zOff} position={[0, idx * 0.03 - 0.05, zOff]} scale={[1.3 - idx * 0.12, 0.26, 0.85]} castShadow>
                <torusGeometry args={[0.26, 0.075, 12, 28, Math.PI * 1.15]} />
                <meshStandardMaterial
                  color={darkStage ? "#FB7185" : "#E07A68"}
                  roughness={0.36}
                  emissive={getEmissiveHex(golgiState.selected, golgiState.hovered, "#DC2626", darkStage)}
                  emissiveIntensity={getEmissiveIntensity(golgiState.selected, golgiState.hovered, darkStage)}
                  transparent={golgiState.dimmed}
                  depthWrite={!golgiState.dimmed}
                  opacity={golgiState.dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
            {/* Budding secretory vesicles */}
            {[
              [0.32, 0.06, 0.14],
              [-0.3, -0.08, 0.16],
              [0.22, -0.14, -0.08],
            ].map((pos, idx) => (
              <mesh key={idx} position={pos as [number, number, number]}>
                <sphereGeometry args={[0.055, 14, 14]} />
                <meshStandardMaterial
                  color={darkStage ? "#FDA4AF" : "#EA9584"}
                  roughness={0.35}
                  transparent={golgiState.dimmed}
                  depthWrite={!golgiState.dimmed}
                  opacity={golgiState.dimmed ? 0.12 : 1}
                />
              </mesh>
            ))}
          </group>
        ) : null}

        {/* ================================================================
            7. LYSOSOMES (ANIMAL ONLY — LYS-06 / mesh_lysosome)
           ================================================================ */}
        {!isPlant && lysoState.visible ? (
          <group
            name="mesh_lysosome"
            userData={{ structureId: "LYS-06" }}
            {...makeHandlers("LYS-06")}
          >
            {[
              [0.58, -0.68, 0.52],
              [-0.28, -0.68, 0.62],
              [-0.98, 0.08, -0.35],
            ].map((pos, idx) => (
              <group
                key={idx}
                position={pos as [number, number, number]}
                scale={lysoState.selected ? 1.16 : 1}
              >
                <mesh castShadow>
                  <sphereGeometry args={[0.13, 22, 22]} />
                  <meshStandardMaterial
                    color={darkStage ? "#FB923C" : "#DF8948"}
                    roughness={0.32}
                    emissive={getEmissiveHex(lysoState.selected, lysoState.hovered, "#C2410C", darkStage)}
                    emissiveIntensity={getEmissiveIntensity(lysoState.selected, lysoState.hovered, darkStage)}
                    transparent={lysoState.dimmed}
                    depthWrite={!lysoState.dimmed}
                    opacity={lysoState.dimmed ? 0.12 : 0.96}
                  />
                </mesh>
                <mesh position={[0.03, 0.02, 0.09]}>
                  <sphereGeometry args={[0.04, 12, 12]} />
                  <meshStandardMaterial
                    color="#FEF3C7"
                    roughness={0.4}
                    transparent={lysoState.dimmed}
                    depthWrite={!lysoState.dimmed}
                    opacity={lysoState.dimmed ? 0.1 : 0.9}
                  />
                </mesh>
              </group>
            ))}
          </group>
        ) : null}

        {/* ================================================================
            8. CHLOROPLASTS (PLANT ONLY — CHL-02 / mesh_chloroplast)
           ================================================================ */}
        {isPlant && chlState.visible ? (
          <group
            name="mesh_chloroplast"
            userData={{ structureId: "CHL-02" }}
            {...makeHandlers("CHL-02")}
          >
            <ChloroplastUnit
              position={[1.06, 0.36, 0.34]}
              rotation={[0.22, -0.4, 0.3]}
              state={chlState}
              darkStage={darkStage}
            />
            <ChloroplastUnit
              position={[0.18, -0.56, 0.56]}
              rotation={[-0.18, 0.25, -0.25]}
              state={chlState}
              darkStage={darkStage}
            />
            <ChloroplastUnit
              position={[-0.95, 0.44, -0.45]}
              rotation={[0.32, 0.28, 0.14]}
              state={chlState}
              darkStage={darkStage}
            />
          </group>
        ) : null}

        {/* ================================================================
            9. CENTRAL VACUOLE (PLANT ONLY — VAC-03 / mesh_central_vacuole)
           ================================================================ */}
        {isPlant && vacState.visible ? (
          <group
            ref={(el) => {
              organelleGroupRefs.current["VAC-03"] = el
            }}
            name="mesh_central_vacuole"
            position={[-0.66, -0.14, 0.02]}
            userData={{ structureId: "VAC-03" }}
            {...makeHandlers("VAC-03")}
          >
            <mesh scale={[1.05, 0.85, 0.8]} castShadow>
              <sphereGeometry args={[0.52, 32, 24]} />
              <meshPhysicalMaterial
                color={darkStage ? "#38BDF8" : "#67B7DC"}
                roughness={0.14}
                metalness={0.02}
                clearcoat={0.75}
                emissive={getEmissiveHex(vacState.selected, vacState.hovered, "#0284C7", darkStage)}
                emissiveIntensity={getEmissiveIntensity(vacState.selected, vacState.hovered, darkStage)}
                transparent
                depthWrite={!vacState.dimmed}
                opacity={vacState.dimmed ? 0.1 : 0.74}
              />
            </mesh>
          </group>
        ) : null}
      </group>

      {/* Lightweight seamless studio floor contact shadow (zero offscreen FBOs, no hard edge) */}
      <group position={[0, -1.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <circleGeometry args={[1.45, 48]} />
          <meshBasicMaterial
            color={darkStage ? "#020617" : "#146C43"}
            transparent
            opacity={darkStage ? 0.24 : 0.08}
            depthWrite={false}
          />
        </mesh>
        <mesh position={[0, 0, 0.002]}>
          <circleGeometry args={[0.92, 48]} />
          <meshBasicMaterial
            color={darkStage ? "#020617" : "#146C43"}
            transparent
            opacity={darkStage ? 0.34 : 0.11}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  )
}
