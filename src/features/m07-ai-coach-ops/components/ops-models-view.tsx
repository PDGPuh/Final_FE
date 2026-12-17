"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowRight,
  ChevronDown,
  Cpu,
  Lock,
  Power,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { BIO_CELL_ASSETS } from "@/engines/bio3d"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import {
  ApiError,
  type AiModelLifecycleStatus,
  type AiModelVersionRecord,
} from "@/lib/api/contracts"
import { cn } from "@/lib/utils"
import { useDevRoleStore } from "@/stores/use-dev-role-store"

const MODEL_STATUS_META: Record<
  AiModelLifecycleStatus,
  { labelVi: string; dotClass: string; textClass: string }
> = {
  ACTIVE: {
    labelVi: "Đang chạy",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  VALIDATED: {
    labelVi: "Đã kiểm định",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
  },
  CANDIDATE: {
    labelVi: "Ứng viên",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
  INACTIVE: {
    labelVi: "Tạm dừng",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
  RETIRED: {
    labelVi: "Ngừng dùng",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
  REVOKED: {
    labelVi: "Đã thu hồi",
    dotClass: "bg-destructive",
    textClass: "text-destructive",
  },
}

function formatShortDateVi(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(parsed))
}

export function OpsModelsView() {
  const queryClient = useQueryClient()
  const { hasPermission, hasRole } = useAuth()
  const reduceMotion = useMotionReduced()
  const aiModelUnavailable = useDevRoleStore((state) => state.faults.aiModelUnavailable)
  const toggleFault = useDevRoleStore((state) => state.toggleFault)

  const canRelease = hasPermission("ai.release")
  const canOpenAssets3d = hasRole(["R04", "R05"])

  const modelsQuery = useQuery({
    queryKey: ["ai-ops", "models"],
    queryFn: () => getApiClient().aiIntegration.listModelVersions(),
  })

  const auditQuery = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: () => getApiClient().identity.listAuditLogs(),
  })

  const [expandedVersion, setExpandedVersion] = React.useState<string | null>(null)
  const [activateTarget, setActivateTarget] = React.useState<AiModelVersionRecord | null>(null)
  const [reasonVi, setReasonVi] = React.useState("")
  const [serverRejection, setServerRejection] = React.useState<string | null>(null)

  const activateMutation = useMutation({
    mutationFn: (input: { modelVersion: string; reasonVi: string }) =>
      getApiClient().aiIntegration.activateModelVersion(input),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["ai-ops", "models"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      setActivateTarget(null)
      setReasonVi("")
      toast.success(`Đã kích hoạt ${updated.modelVersion}`)
    },
    onError: (err) => {
      const message =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Không thể kích hoạt phiên bản mô hình."
      if (err instanceof ApiError && err.code === "MODEL_NOT_VALIDATED") {
        setServerRejection(message)
      }
      toast.error("Bị chặn bởi chính sách phát hành", { description: message })
    },
  })

  const models = modelsQuery.data ?? []
  const activeModel = models.find((m) => m.status === "ACTIVE") ?? models[0] ?? null
  const recentAiAudits = (auditQuery.data ?? [])
    .filter((a) => a.action.includes("AI_MODEL"))
    .slice(0, 3)

  const handleToggleSafeFallback = () => {
    if (!canRelease) return
    toggleFault("aiModelUnavailable")
    if (!aiModelUnavailable) {
      toast.warning("Đã bật chế độ dự phòng an toàn")
    } else {
      toast.success("Đã khôi phục phục vụ PhoBERT")
    }
  }

  return (
    <div className="flex w-full flex-col gap-10">
      {/* Open-Air Masthead */}
      <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Mô hình <span className="italic text-domain-bio">PhoBERT</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Quản lý phát hành, khôi phục phiên bản và trạng thái phục vụ AI.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {canRelease ? (
            <ShieldCheck className="size-4 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Lock className="size-4 text-domain-phy" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>{canRelease ? "Quyền phát hành: Đã mở" : "Chỉ xem"}</span>
        </span>
      </header>

      {/* Single Warm Matte Hero Strip: Live Production Model + Safe Fallback Switch */}
      {activeModel ? (
        <section
          className={cn(
            "flex flex-col gap-6 rounded-xl bg-[#F5F3EC] p-6 lg:flex-row lg:items-center lg:justify-between",
            aiModelUnavailable && "ring-1 ring-destructive/40",
          )}
        >
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={cn(
                  "size-2 rounded-full",
                  aiModelUnavailable ? "bg-destructive" : "bg-domain-bio",
                )}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {aiModelUnavailable ? "Đang bật dự phòng an toàn" : "Đang phục vụ học viên"}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2">
              <span className="metric-value text-xl font-bold text-foreground sm:text-2xl">
                {activeModel.modelVersion}
              </span>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs">
                <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                  <span>Macro-F1</span>
                  <strong className="metric-value text-sm font-semibold tabular-nums text-foreground">
                    {activeModel.macroF1.toFixed(2)}
                  </strong>
                </span>
                <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                  <span>Chính xác</span>
                  <strong className="metric-value text-sm font-semibold tabular-nums text-domain-bio">
                    {(activeModel.selectiveAccuracy * 100).toFixed(1)}%
                  </strong>
                </span>
                <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                  <span>p95</span>
                  <strong className="metric-value text-sm font-semibold tabular-nums text-foreground">
                    {activeModel.p95LatencyMs} ms
                  </strong>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div className="flex items-center gap-2.5">
              <Power
                className={cn(
                  "size-4 shrink-0",
                  aiModelUnavailable ? "text-destructive" : "text-muted-foreground",
                )}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-foreground">Dự phòng an toàn</span>
                <span className="text-[11px] text-muted-foreground">
                  {!canRelease
                    ? "Cần quyền phát hành (R05)"
                    : aiModelUnavailable
                      ? "Đang tạm ngắt AI"
                      : "Phục vụ bình thường"}
                </span>
              </div>
            </div>
            <Switch
              checked={aiModelUnavailable}
              disabled={!canRelease}
              onCheckedChange={handleToggleSafeFallback}
              aria-label="Bật hoặc tắt chế độ dự phòng an toàn"
            />
          </div>
        </section>
      ) : null}

      {/* Open-Air Versions List (Zero Boxed Cards) */}
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
            Các phiên bản
          </h2>
          <span className="metric-value text-xs tabular-nums text-muted-foreground">
            {models.length} bản · 256 token
          </span>
        </div>

        {modelsQuery.isError ? (
          <ErrorRetryBanner
            title="Không thể tải danh sách mô hình"
            message={
              modelsQuery.error instanceof Error
                ? modelsQuery.error.message
                : "Lỗi truy vấn danh mục mô hình."
            }
            onRetry={() => modelsQuery.refetch()}
          />
        ) : modelsQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <Skeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : models.length === 0 ? (
          <EmptyState
            icon={Cpu}
            title="Chưa có phiên bản mô hình"
            description="Hoàn tất huấn luyện để đăng ký mô hình ứng viên."
          />
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {models.map((model) => {
              const st = MODEL_STATUS_META[model.status]
              const isActivatable = model.status === "VALIDATED" || model.status === "INACTIVE"
              const isCandidate = model.status === "CANDIDATE"
              const isExpanded = expandedVersion === model.modelVersion

              return (
                <div key={model.modelVersion} className="flex flex-col py-4">
                  <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[minmax(0,1.4fr)_auto_156px] lg:items-center lg:gap-6">
                    {/* Left: Status + Version */}
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex w-28 shrink-0 items-center gap-2 text-xs font-semibold">
                        <span
                          className={cn("size-2 shrink-0 rounded-full", st.dotClass)}
                          aria-hidden="true"
                        />
                        <span className={st.textClass}>{st.labelVi}</span>
                      </span>
                      <span className="metric-value truncate text-sm font-semibold text-foreground">
                        {model.modelVersion}
                      </span>
                    </div>

                    {/* Middle: Crisp Vertically-Aligned Inline Metrics */}
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-xs tabular-nums">
                      <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                        <span>F1</span>
                        <strong className="metric-value font-semibold text-foreground">
                          {model.macroF1.toFixed(2)}
                        </strong>
                      </span>
                      <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                        <span>Chính xác</span>
                        <strong className="metric-value font-semibold text-domain-bio">
                          {(model.selectiveAccuracy * 100).toFixed(1)}%
                        </strong>
                      </span>
                      <span className="inline-flex items-baseline gap-1.5 text-muted-foreground">
                        <span>Độ phủ</span>
                        <strong className="metric-value font-semibold text-foreground">
                          {(model.coverage * 100).toFixed(0)}%
                        </strong>
                      </span>
                      <span className="metric-value w-14 text-right text-muted-foreground">
                        {model.p95LatencyMs} ms
                      </span>
                    </div>

                    {/* Right: Single Primary Action + Expand */}
                    <div className="flex items-center justify-end gap-2">
                      {model.status === "ACTIVE" ? (
                        <span
                          className={cn(
                            "px-1 text-xs font-semibold",
                            aiModelUnavailable ? "text-destructive" : "text-domain-bio",
                          )}
                        >
                          {aiModelUnavailable ? "Đang tạm ngắt" : "Đang phục vụ"}
                        </span>
                      ) : isActivatable ? (
                        <Button
                          type="button"
                          variant={
                            canRelease && model.status === "VALIDATED" ? "tactile" : "outline"
                          }
                          size="sm"
                          disabled={!canRelease || activateMutation.isPending}
                          onClick={() => {
                            setActivateTarget(model)
                            setReasonVi(
                              model.status === "VALIDATED"
                                ? `Kích hoạt ${model.modelVersion} sau khi hoàn tất thẩm định chuyên môn.`
                                : `Khôi phục về phiên bản ổn định ${model.modelVersion}.`,
                            )
                          }}
                        >
                          {!canRelease ? (
                            <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          ) : model.status === "INACTIVE" ? (
                            <RotateCcw className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          ) : null}
                          <span>{model.status === "VALIDATED" ? "Kích hoạt" : "Khôi phục"}</span>
                        </Button>
                      ) : isCandidate ? (
                        <span className="inline-flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
                          <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                          <span>Chờ kiểm định</span>
                        </span>
                      ) : null}

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        aria-label={`Xem chi tiết ${model.modelVersion}`}
                        onClick={() =>
                          setExpandedVersion(isExpanded ? null : model.modelVersion)
                        }
                        className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:size-8"
                      >
                        <ChevronDown
                          className={cn(
                            "size-4 transition-transform duration-200",
                            isExpanded && "rotate-180",
                          )}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>

                  {/* Progressive Disclosure: Technical Versions & Verification */}
                  <AnimatePresence initial={false}>
                    {isExpanded ? (
                      <motion.div
                        initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
                        className="overflow-hidden"
                      >
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#F5F3EC]/80 px-4 py-3 text-xs text-muted-foreground">
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
                            <span>
                              Dữ liệu:{" "}
                              <strong className="metric-value text-foreground">
                                {model.datasetVersion}
                              </strong>
                            </span>
                            <span>
                              Lược đồ:{" "}
                              <strong className="metric-value text-foreground">
                                {model.labelSchemaVersion}
                              </strong>
                            </span>
                            <span>
                              Ngưỡng:{" "}
                              <strong className="metric-value text-foreground">
                                {model.thresholdConfigVersion}
                              </strong>
                            </span>
                            <span>
                              Thẩm định:{" "}
                              <strong className="text-foreground">
                                {model.validatedByInstructor ?? "Chưa duyệt"}
                              </strong>
                            </span>
                            <span className="metric-value tabular-nums">
                              {formatShortDateVi(model.updatedAt)}
                            </span>
                          </div>

                          {isCandidate && canRelease ? (
                            <details className="text-xs">
                              <summary className="cursor-pointer select-none font-medium text-muted-foreground hover:text-foreground">
                                Kiểm thử chặn phát hành (Mock)
                              </summary>
                              <div className="mt-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  disabled={activateMutation.isPending}
                                  onClick={() => {
                                    setServerRejection(null)
                                    activateMutation.mutate({
                                      modelVersion: model.modelVersion,
                                      reasonVi: "Kiểm thử từ chối bản ứng viên chưa kiểm định.",
                                    })
                                  }}
                                  className="h-7 text-xs text-destructive hover:text-destructive"
                                >
                                  <ShieldAlert className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                                  <span>Thử kiểm tra chặn phát hành</span>
                                </Button>
                              </div>
                            </details>
                          ) : null}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        )}

        {serverRejection ? (
          <div
            role="alert"
            className="flex items-center gap-2.5 rounded-xl border border-destructive/30 bg-card px-4 py-3 text-xs text-destructive"
          >
            <ShieldAlert className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{serverRejection}</span>
          </div>
        ) : null}
      </section>

      {/* Open-Air 2-Column Footer: 3D Assets & Release Log (Zero Heavy Cards) */}
      <section className="grid gap-10 border-t border-border pt-8 lg:grid-cols-2">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">Tài nguyên 3D đi kèm</h2>
            {canOpenAssets3d ? (
              <Link
                href="/studio/assets-3d"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
              >
                <span>Ánh xạ 3D</span>
                <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          <div className="divide-y divide-border border-t border-border">
            {(["BIO01", "BIO02"] as const).map((code) => {
              const asset = BIO_CELL_ASSETS[code]
              return (
                <div
                  key={code}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="metric-value font-semibold text-foreground">{code}.glb</span>
                    <span className="metric-value tabular-nums text-muted-foreground">
                      {asset.fileSizeMb.toFixed(1)} MB
                    </span>
                  </div>
                  <span className="metric-value font-medium tabular-nums text-domain-bio">
                    {asset.structures.length}/{asset.structures.length} bào quan
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold text-foreground">Nhật ký phát hành gần đây</h2>
          <div className="divide-y divide-border border-t border-border">
            {recentAiAudits.length === 0 ? (
              <p className="py-3 text-xs text-muted-foreground">Chưa có lịch sử kích hoạt.</p>
            ) : (
              recentAiAudits.map((log) => (
                <div key={log.auditId} className="flex flex-col gap-0.5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="metric-value font-semibold text-foreground">
                      {log.targetId}
                    </span>
                    <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                      {formatShortDateVi(log.createdAt)}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-muted-foreground">
                    {log.actorName} · {log.reason}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Activate / Rollback Confirmation Dialog */}
      <Dialog
        open={Boolean(activateTarget)}
        onOpenChange={(open) => {
          if (!open) setActivateTarget(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {activateTarget?.status === "INACTIVE"
                ? "Khôi phục phiên bản mô hình"
                : "Kích hoạt phiên bản mô hình"}
            </DialogTitle>
            <DialogDescription>
              <span className="metric-value font-semibold text-foreground">
                {activateTarget?.modelVersion}
              </span>{" "}
              sẽ thay thế mô hình hiện tại và ghi nhận vào nhật ký kiểm toán.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-2">
            <label htmlFor="activate-reason" className="text-xs font-semibold text-foreground">
              Lý do thay đổi
            </label>
            <Textarea
              id="activate-reason"
              value={reasonVi}
              onChange={(e) => setReasonVi(e.target.value)}
              placeholder="Ghi ngắn gọn căn cứ thẩm định chuyên môn..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setActivateTarget(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="tactile"
              disabled={activateMutation.isPending || reasonVi.trim().length < 6}
              onClick={() => {
                if (!activateTarget) return
                activateMutation.mutate({
                  modelVersion: activateTarget.modelVersion,
                  reasonVi: reasonVi.trim(),
                })
              }}
            >
              Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
