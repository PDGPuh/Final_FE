"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { AnimatePresence, motion } from "framer-motion"
import {
  CheckCircle2,
  ChevronDown,
  Database,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react"
import { toast } from "sonner"
import { BRILLIANT_EASE, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Progress } from "@/components/ui/progress"
import { Skeleton } from "@/components/ui/skeleton"
import { getApiClient } from "@/lib/api/client"
import type { AiDatasetRecord } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

const STATUS_META: Record<
  AiDatasetRecord["status"],
  { labelVi: string; dotClass: string; textClass: string }
> = {
  FROZEN: {
    labelVi: "Đã đóng băng",
    dotClass: "bg-domain-bio",
    textClass: "text-domain-bio",
  },
  LABEL_REVIEW: {
    labelVi: "Đang rà nhãn",
    dotClass: "bg-domain-phy",
    textClass: "text-domain-phy-text",
  },
  DRAFT: {
    labelVi: "Bản nháp",
    dotClass: "bg-muted-foreground",
    textClass: "text-muted-foreground",
  },
}

const LEAKAGE_ROWS = [
  {
    groupId: "GRP-PHY01-R04",
    pair: "SMP-1412 ↔ SMP-1689",
    cosineSim: "0.94",
    excerptVi:
      "Tăng điện trở R khi giữ U cố định làm cản trở dòng điện tăng lên nên dòng I tăng theo.",
    resolutionVi: "Gộp cùng nhóm vào tập train trước khi chia StratifiedGroupKFold.",
  },
  {
    groupId: "GRP-BIO02-C02",
    pair: "SMP-1508 ↔ SMP-1704",
    cosineSim: "0.92",
    excerptVi: "Tế bào thực vật có lục lạp quang hợp nên không cần ti thể để tạo ATP.",
    resolutionVi: "Tách nhóm diễn đạt trùng và gán nhãn kép độc lập bổ sung.",
  },
] as const

function formatShortDateVi(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(parsed))
}

export function OpsDatasetsView() {
  const reduceMotion = useMotionReduced()
  const [showLeakage, setShowLeakage] = React.useState(false)
  const [expandedRightsId, setExpandedRightsId] = React.useState<string | null>(null)

  const datasetsQuery = useQuery({
    queryKey: ["ai-ops", "datasets"],
    queryFn: () => getApiClient().aiIntegration.listDatasets(),
  })

  const datasets = datasetsQuery.data ?? []
  const frozenCount = datasets.filter((d) => d.status === "FROZEN").length
  const totalSamples = datasets.reduce((sum, d) => sum + d.totalSamples, 0)
  const leakageCount = datasets.filter((d) => d.paraphraseLeakageDetected).length
  const avgAgreement =
    datasets.length > 0
      ? (datasets.reduce((sum, d) => sum + d.agreementScore, 0) / datasets.length).toFixed(2)
      : "—"

  return (
    <div className="flex w-full flex-col gap-10">
      {/* Open-Air Masthead */}
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Bộ dữ liệu <span className="italic text-domain-bio">huấn luyện</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Kiểm soát gán nhãn kép và chặn rò rỉ dữ liệu giữa tập huấn luyện – kiểm thử.
        </p>
      </header>

      {/* Open-Air 4-KPI Hairline Strip */}
      {datasets.length > 0 ? (
        <section className="grid grid-cols-2 gap-6 border-b border-border pb-8 sm:grid-cols-4">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Bộ dữ liệu</span>
            <span className="metric-value text-2xl font-bold tabular-nums text-foreground">
              {datasets.length}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Tổng số mẫu</span>
            <span className="metric-value text-2xl font-bold tabular-nums text-foreground">
              {totalSamples.toLocaleString("vi-VN")}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Đồng thuận trung bình</span>
            <span className="metric-value text-2xl font-bold tabular-nums text-domain-bio">
              κ {avgAgreement}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Trạng thái đóng băng</span>
            <span
              className={cn(
                "metric-value text-2xl font-bold tabular-nums",
                leakageCount > 0 ? "text-destructive" : "text-domain-bio",
              )}
            >
              {frozenCount}/{datasets.length} sạch
            </span>
          </div>
        </section>
      ) : null}

      {/* Clean Open-Air Dataset Rows */}
      {datasetsQuery.isError ? (
        <ErrorRetryBanner
          title="Không thể tải bộ dữ liệu"
          message={
            datasetsQuery.error instanceof Error
              ? datasetsQuery.error.message
              : "Lỗi truy vấn bộ dữ liệu."
          }
          onRetry={() => datasetsQuery.refetch()}
        />
      ) : datasetsQuery.isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : datasets.length === 0 ? (
        <EmptyState
          icon={Database}
          title="Chưa có bộ dữ liệu nào"
          description="Đồng bộ tập mẫu đã gán nhãn để bắt đầu đánh giá."
        />
      ) : (
        <section className="flex flex-col gap-5">
          {datasets.map((ds) => {
            const st = STATUS_META[ds.status]
            const meetsDualLabel = ds.dualLabeledPercent >= 20
            const isRightsOpen = expandedRightsId === ds.datasetVersion

            return (
              <article
                key={ds.datasetVersion}
                className={cn(
                  "flex flex-col gap-5 rounded-xl bg-card p-6 ring-1",
                  ds.paraphraseLeakageDetected ? "ring-destructive/35" : "ring-border",
                )}
              >
                {/* Row 1: Identity + Status */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="metric-value text-xs font-semibold text-primary-text">
                        {ds.datasetVersion}
                      </span>
                      <span className="text-xs text-muted-foreground">·</span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                        <span
                          className={cn("size-1.5 rounded-full", st.dotClass)}
                          aria-hidden="true"
                        />
                        <span className={st.textClass}>{st.labelVi}</span>
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-foreground">
                      {ds.topicVi}
                    </h2>
                  </div>

                  <span className="metric-value text-xs tabular-nums text-muted-foreground">
                    {formatShortDateVi(ds.updatedAt)}
                  </span>
                </div>

                {/* Row 2: 3 Clean Inline Metrics + Dual-Label Progress */}
                <div className="grid grid-cols-1 gap-5 border-y border-border py-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">Số mẫu</span>
                    <span className="metric-value text-lg font-semibold tabular-nums text-foreground">
                      {ds.totalSamples.toLocaleString("vi-VN")}
                    </span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">Độ đồng thuận</span>
                    <span className="metric-value text-lg font-semibold tabular-nums text-domain-bio">
                      κ = {ds.agreementScore.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Gán nhãn kép</span>
                      <span
                        className={cn(
                          "metric-value font-semibold tabular-nums",
                          meetsDualLabel ? "text-domain-bio" : "text-destructive",
                        )}
                      >
                        {ds.dualLabeledPercent}% / 20%
                      </span>
                    </div>
                    <Progress value={Math.min(100, Math.round((ds.dualLabeledPercent / 20) * 100))} />
                  </div>
                </div>

                {/* Row 3: Concise Status Action + Progressive Disclosure */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  {ds.paraphraseLeakageDetected ? (
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-destructive">
                        <ShieldAlert className="size-4" strokeWidth={1.75} aria-hidden="true" />
                        <span>Phát hiện 2 cụm trùng lặp giữa train &amp; test — đã khóa đóng băng</span>
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowLeakage((v) => !v)}
                      >
                        <span>{showLeakage ? "Ẩn chi tiết rò rỉ" : "Xem 2 cụm trùng"}</span>
                      </Button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-domain-bio">
                      <ShieldCheck className="size-4" strokeWidth={1.75} aria-hidden="true" />
                      <span>Sạch rò rỉ · Sẵn sàng huấn luyện</span>
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedRightsId(isRightsOpen ? null : ds.datasetVersion)
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <span>Nguồn &amp; pháp lý</span>
                      <ChevronDown
                        className={cn(
                          "size-3.5 transition-transform duration-200",
                          isRightsOpen && "rotate-180",
                        )}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </button>

                    {ds.paraphraseLeakageDetected ? (
                      <Button type="button" variant="outline" size="sm" disabled>
                        <Lock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Đóng băng</span>
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          try {
                            if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
                              await navigator.clipboard.writeText(ds.datasetVersion)
                            }
                            toast.success(`Đã sao chép mã ${ds.datasetVersion}`)
                          } catch {
                            toast.info(`Mã bộ dữ liệu: ${ds.datasetVersion}`)
                          }
                        }}
                      >
                        <CheckCircle2 className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Sao chép mã</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Expandable Rights Basis */}
                <AnimatePresence initial={false}>
                  {isRightsOpen ? (
                    <motion.div
                      initial={reduceMotion ? false : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={reduceMotion ? undefined : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.2, ease: BRILLIANT_EASE }}
                      className="overflow-hidden"
                    >
                      <p className="rounded-lg bg-[#F5F3EC] px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                        <strong className="text-foreground">Cơ sở dữ liệu:</strong> {ds.rightsBasisVi}
                      </p>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </article>
            )
          })}
        </section>
      )}

      {/* On-Demand Expandable Leakage Inspector (Collapsed by Default!) */}
      <AnimatePresence initial={false}>
        {showLeakage ? (
          <motion.section
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: BRILLIANT_EASE }}
            className="flex flex-col gap-4 rounded-xl bg-[#F5F3EC] p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Chi tiết 2 cụm diễn đạt trùng lặp
              </h2>
              <span className="metric-value text-xs font-semibold text-destructive">
                StratifiedGroupKFold
              </span>
            </div>

            <div className="divide-y divide-border/80 border-t border-border/80">
              {LEAKAGE_ROWS.map((row) => (
                <div
                  key={row.groupId}
                  className="grid gap-3 py-4 text-xs md:grid-cols-[150px_130px_1fr]"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="metric-value font-semibold text-foreground">
                      {row.groupId}
                    </span>
                    <span className="metric-value text-[11px] text-destructive">
                      Cosine {row.cosineSim}
                    </span>
                  </div>
                  <span className="metric-value tabular-nums text-muted-foreground">
                    {row.pair}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="text-foreground">“{row.excerptVi}”</p>
                    <p className="text-muted-foreground">{row.resolutionVi}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
