"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { AlertTriangle, Check, RotateCcw, SlidersHorizontal, UserCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { useAuth } from "@/hooks/use-auth"
import { getApiMode } from "@/lib/api/client"
import type { FaultSimulatorConfig } from "@/lib/api/contracts"
import { ROLE_LABELS_VI, type SystemRole } from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"
import {
  useDevRoleStore,
  type DemoPersonaId,
} from "@/stores/use-dev-role-store"
import { useLabWorkbenchStore } from "@/stores/use-lab-workbench-store"

interface PersonaOption {
  id: DemoPersonaId
  name: string
  roles: readonly SystemRole[]
  summary: string
}

const PERSONA_OPTIONS: readonly PersonaOption[] = [
  {
    id: "user-guest",
    name: "Khách tham quan",
    roles: ["R01"],
    summary: "Sandbox không lưu (BIO01, PHY01)",
  },
  {
    id: "user-learner-anh",
    name: "Nguyễn Minh Anh",
    roles: ["R02"],
    summary: "Lớp VL10-A1 · 110 XP · AI Consent",
  },
  {
    id: "user-instructor-bao",
    name: "TS. Trần Quốc Bảo",
    roles: ["R03"],
    summary: "Giảng viên VL10-A1 · Chấm Rubric",
  },
  {
    id: "user-editor-ha",
    name: "Lê Thu Hà",
    roles: ["R04"],
    summary: "Biên tập học liệu · Duyệt Blog",
  },
  {
    id: "user-dual-lan",
    name: "TS. Hoàng Lan",
    roles: ["R03", "R04"],
    summary: "Kiêm nhiệm Giảng viên & Biên tập học liệu",
  },
  {
    id: "user-admin-huy",
    name: "Phạm Đức Huy",
    roles: ["R05"],
    summary: "Quản trị RBAC · Issues · Đối soát XP",
  },
  {
    id: "user-ai-nam",
    name: "Vũ Hoàng Nam",
    roles: ["R06"],
    summary: "AI Ops · PhoBERT Datasets & Models",
  },
]

const FAULT_OPTIONS: ReadonlyArray<{
  key: keyof FaultSimulatorConfig
  label: string
  hint: string
}> = [
  {
    key: "aiModelUnavailable",
    label: "AI MODEL_UNAVAILABLE",
    hint: "Giả lập gián đoạn dịch vụ PhoBERT",
  },
  {
    key: "aiLowConfidence",
    label: "AI LOW_CONFIDENCE",
    hint: "Bắt buộc AI từ chối kết luận chắc chắn",
  },
  {
    key: "aiPolicyBlocked",
    label: "AI POLICY_BLOCKED",
    hint: "Kích hoạt chặn an toàn nội dung AI",
  },
  {
    key: "xpWorkerPending",
    label: "XP_WORKER_PENDING",
    hint: "Trạng thái đang đối soát điểm thưởng",
  },
  {
    key: "networkSubmitDrop",
    label: "NETWORK_SUBMIT_DROP",
    hint: "Rớt mạng 1 lần khi nộp để kiểm tra chống gửi trùng (AT06)",
  },
  {
    key: "classRevoked",
    label: "CLASS_REVOKED",
    hint: "Thu hồi quyền truy cập lớp VL10-A1",
  },
]

/**
 * Discreet floating bottom-left mock demo switcher rendered ONLY when API mode is "mock".
 * Positioned at bottom-left so it never occludes right-column CTAs or bottom-right toasts.
 * Switches across all 7 Vietnamese RBAC personas and 6 Fault Simulator flags with full cache purge.
 */
export function DevRoleSwitcher() {
  const apiMode = getApiMode()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const { principal } = useAuth()

  const activePersonaId = useDevRoleStore((state) => state.activePersonaId)
  const faults = useDevRoleStore((state) => state.faults)
  const setActivePersona = useDevRoleStore((state) => state.setActivePersona)
  const toggleFault = useDevRoleStore((state) => state.toggleFault)
  const resetFaults = useDevRoleStore((state) => state.resetFaults)
  const resetAllWorkbench = useLabWorkbenchStore((state) => state.resetAllWorkbench)

  if (apiMode !== "mock") {
    return null
  }

  const activeFaultCount = Object.values(faults).filter(Boolean).length
  const currentPersona =
    PERSONA_OPTIONS.find((p) => p.id === activePersonaId) ?? PERSONA_OPTIONS[1]

  const purgeCaches = () => {
    queryClient.clear()
    resetAllWorkbench()
  }

  const isWelcomeFlow = pathname?.startsWith("/welcome") ?? false

  return (
    <div
      className={cn(
        "fixed right-3 z-40 print:hidden sm:bottom-3 sm:right-4",
        isWelcomeFlow ? "bottom-24" : "bottom-3",
      )}
    >
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Chuyển đổi vai trò demo và mô phỏng lỗi"
            title={`${principal?.displayName ?? currentPersona?.name} (${(principal?.roles ?? currentPersona?.roles ?? ["R02"]).join("+")})`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[11px] font-medium text-foreground shadow-md transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-auto sm:px-3"
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                activeFaultCount > 0 ? "bg-domain-phy" : "bg-domain-bio",
              )}
            />
            <SlidersHorizontal
              className="size-3.5 shrink-0 text-muted-foreground"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="hidden max-w-36 truncate font-semibold sm:inline">
              {principal?.displayName ?? currentPersona?.name}
            </span>
            <span className="metric-value hidden rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
              {(principal?.roles ?? currentPersona?.roles ?? ["R02"]).join("+")}
            </span>
            {activeFaultCount > 0 ? (
              <span className="metric-value inline-flex items-center gap-1 text-[11px] font-semibold text-domain-phy-text">
                <AlertTriangle className="size-3" strokeWidth={1.75} aria-hidden="true" />
                {activeFaultCount}
              </span>
            ) : null}
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          side="top"
          sideOffset={10}
          className="w-[calc(100vw-1.5rem)] max-w-sm max-h-[80vh] overflow-y-auto rounded-xl border border-border bg-card p-4 text-card-foreground shadow-lg sm:w-96 sm:max-w-none"
        >
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
              <div className="flex flex-col gap-0.5">
                <p className="text-xs font-semibold text-foreground">
                  Mock Sandbox · Vai trò &amp; Sự cố
                </p>
                <p className="text-xs text-muted-foreground">
                  Chuyển vai trò tự động xóa sạch React Query cache & trạng thái 3D.
                </p>
              </div>
              {activeFaultCount > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => resetFaults(purgeCaches)}
                  className="h-7 px-2 text-xs text-muted-foreground"
                >
                  <RotateCcw className="size-3" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đặt lại lỗi</span>
                </Button>
              ) : null}
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <UserCheck className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>7 Tài khoản mẫu (R01–R06)</span>
              </p>
              <div className="flex flex-col gap-1">
                {PERSONA_OPTIONS.map((persona) => {
                  const isActive = persona.id === activePersonaId
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => {
                        if (!isActive) {
                          setActivePersona(persona.id, purgeCaches)
                        }
                      }}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        isActive
                          ? "border-transparent bg-background font-semibold text-foreground ring-1 ring-foreground/15"
                          : "border-transparent bg-transparent hover:bg-muted/70",
                      )}
                    >
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-xs font-semibold text-foreground">
                            {persona.name}
                          </span>
                          <span className="metric-value text-[10px] font-medium text-primary-text">
                            {persona.roles.map((r) => `${r}`).join("+")}
                          </span>
                        </div>
                        <span className="truncate text-[11px] text-muted-foreground">
                          {persona.roles.map((r) => ROLE_LABELS_VI[r]).join(" · ")} — {persona.summary}
                        </span>
                      </div>
                      {isActive ? (
                        <Check
                          className="size-4 shrink-0 text-domain-bio"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border pt-3">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <AlertTriangle className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Bộ giả lập sự cố (6 Fault Flags)</span>
              </p>
              <div className="flex flex-col divide-y divide-border rounded-lg border border-border bg-background px-3">
                {FAULT_OPTIONS.map((item) => {
                  const checked = faults[item.key]
                  const switchId = `fault-${item.key}`
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <label htmlFor={switchId} className="flex min-w-0 cursor-pointer flex-col gap-0.5">
                        <span className="metric-value text-[11px] font-semibold text-foreground">
                          {item.label}
                        </span>
                        <span className="text-[11px] leading-snug text-muted-foreground">
                          {item.hint}
                        </span>
                      </label>
                      <Switch
                        id={switchId}
                        checked={checked}
                        onCheckedChange={() => toggleFault(item.key, purgeCaches)}
                      />
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}
