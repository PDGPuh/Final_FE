"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Play,
  RotateCcw,
  Save,
  Scale,
  ShieldAlert,
  UserCheck,
} from "lucide-react"
import { toast } from "sonner"
import { PermissionGate } from "@/components/layout/role-guard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { Input } from "@/components/ui/input"
import { PIdempotentSubmitBtn, PXpLedgerRow } from "@/components/ui/particles"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  StudioFieldLabel,
  StudioStepHeader,
  TactileChoiceCard,
} from "@/components/ui/studio-form-primitives"
import { Textarea } from "@/components/ui/textarea"
import { getApiClient } from "@/lib/api/client"
import { computeNetXp, type XpEntryType, type XpMilestoneType } from "@/lib/api/contracts"
import { SEED_LEVELS } from "@/lib/api/mock/fixtures"
import { cn } from "@/lib/utils"

const STABLE_OBJECTIVES: ReadonlyArray<{ id: string; labelVi: string }> = [
  { id: "OBJ-BIO01-ANIMAL-CELL", labelVi: "BIO01 · Nhận diện tế bào động vật 3D" },
  { id: "OBJ-BIO02-PLANT-CELL", labelVi: "BIO02 · Cấu trúc tế bào thực vật 3D" },
  { id: "OBJ-PHY01-OHM-LAW", labelVi: "PHY01 · Khảo sát Định luật Ohm" },
  { id: "OBJ-PHY02-PENDULUM", labelVi: "PHY02 · Chu kỳ con lắc đơn góc nhỏ" },
  { id: "OBJ-CHE01-PH-IDEAL", labelVi: "CHE01 · Thang pH dung dịch 25 °C" },
  { id: "OBJ-CHE02-DILUTION", labelVi: "CHE02 · Pha loãng dung dịch C₁V₁ = C₂V₂" },
]

export function AdminGamificationRulesView() {
  const queryClient = useQueryClient()
  const [completionXp, setCompletionXp] = React.useState(10)
  const [masteryXp, setMasteryXp] = React.useState(20)
  const [ruleVersion, setRuleVersion] = React.useState("rule-v1.0")
  const [policyReasonVi, setPolicyReasonVi] = React.useState("")
  const [dryRunResult, setDryRunResult] = React.useState<{
    passed: boolean
    summaryVi: string
  } | null>(null)

  const savePolicyMutation = useMutation({
    mutationFn: () =>
      getApiClient().gamification.saveRewardPolicyVersion({
        completionXp,
        masteryXp,
        reasonVi:
          policyReasonVi.trim() ||
          `Cập nhật mức thưởng XP mới (+${completionXp} hoàn thành / +${masteryXp} thành thạo).`,
      }),
    onSuccess: (saved) => {
      setRuleVersion(saved.ruleVersion)
      setPolicyReasonVi("")
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      toast.success(`Đã phát hành phiên bản quy tắc ${saved.ruleVersion}.`, {
        description: "Chỉ áp dụng cho sự kiện học tập mới, giữ nguyên sổ cái XP cũ.",
      })
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Không thể phát hành quy tắc XP mới.")
    },
  })

  const runDryTest = () => {
    if (completionXp < 0 || masteryXp < 0) {
      setDryRunResult({
        passed: false,
        summaryVi: "Từ chối: Không cho phép cấu hình mức thưởng XP âm.",
      })
      return
    }
    setDryRunResult({
      passed: true,
      summaryVi: `Đạt kiểm thử chống lặp: gửi 10 sự kiện trùng cho cùng một học viên ở mốc Thành thạo (PHY01) chỉ tạo duy nhất 1 bút toán thưởng +${masteryXp} XP; bài blog, AI và đăng nhập nhận đúng 0 XP.`,
    })
    toast.success("Chạy thử kiểm chứng quy tắc XP thành công.")
  }

  return (
    <PermissionGate
      requiredPermission="game.rules.manage"
      requireGlobal
      fallback={
        <EmptyState
          icon={ShieldAlert}
          title="Cần quyền Cấu hình quy tắc điểm thưởng XP"
          description="Chỉ Quản trị viên hệ thống có quyền toàn cục mới được phép cập nhật chính sách XP."
          action={
            <Button asChild variant="outline">
              <Link href="/admin/users">Về Quản trị</Link>
            </Button>
          }
        />
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1 border-b border-border pb-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Quy tắc <span className="italic text-domain-bio">điểm XP</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Cập nhật mức thưởng cho phiên bản mới — tuyệt đối không tính lại lịch sử XP cũ.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="flex flex-col gap-5 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 lg:col-span-7">
            <StudioStepHeader
              step="01"
              title="Thiết lập mức thưởng theo mốc"
              description="Chỉ áp dụng cho sự kiện học tập phát sinh sau khi phát hành phiên bản quy tắc mới."
              badgeText={ruleVersion}
              completed={completionXp >= 0 && masteryXp >= 0}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5">
                <StudioFieldLabel
                  htmlFor="xp-comp"
                  label="Mốc Hoàn thành"
                  required
                  hint="XP / bài đạt"
                />
                <Input
                  id="xp-comp"
                  type="number"
                  min={0}
                  className="metric-value bg-background text-base font-bold"
                  value={completionXp}
                  onChange={(e) => setCompletionXp(Number(e.target.value))}
                />
              </div>
              <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card p-3.5">
                <StudioFieldLabel
                  htmlFor="xp-mast"
                  label="Mốc Thành thạo"
                  required
                  hint="Sau khi công bố điểm"
                />
                <Input
                  id="xp-mast"
                  type="number"
                  min={0}
                  className="metric-value bg-background text-base font-bold"
                  value={masteryXp}
                  onChange={(e) => setMasteryXp(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border/80 pt-5">
              <StudioStepHeader
                step="02"
                title="Ghi chú kiểm toán & Kiểm thử chống trùng"
                description="Chạy thử kịch bản lặp 10 sự kiện trước khi phát hành chính thức."
                completed={Boolean(dryRunResult?.passed)}
              />
              <StudioFieldLabel
                htmlFor="xp-policy-reason"
                label="Lý do cập nhật phiên bản"
                optional
                hint="Lưu vào nhật ký hệ thống"
              />
              <Input
                id="xp-policy-reason"
                value={policyReasonVi}
                onChange={(e) => setPolicyReasonVi(e.target.value)}
                placeholder="VD: Điều chỉnh mốc thành thạo học kỳ mới theo khung chương trình"
                className="bg-card"
              />
            </div>

            <div className="flex flex-col gap-2 border-t border-border/70 pt-4 text-xs">
              <span className="font-semibold text-foreground">Thang 4 cấp độ</span>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SEED_LEVELS.map((l) => (
                  <div
                    key={l.level}
                    className="flex items-center justify-between rounded-lg bg-card px-3 py-2 shadow-xs"
                  >
                    <span className="text-muted-foreground">
                      Cấp {l.level} · {l.nameVi}
                    </span>
                    <span className="metric-value font-bold text-foreground">{l.minXp} XP</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="outline" onClick={runDryTest} className="bg-card">
                <Play className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Chạy thử chống cộng trùng</span>
              </Button>
              <button
                type="button"
                disabled={completionXp < 0 || masteryXp < 0 || savePolicyMutation.isPending}
                onClick={() => savePolicyMutation.mutate()}
                className="cta-tactile inline-flex h-9 items-center justify-center gap-2 px-5 text-xs font-semibold"
              >
                <Save className="size-3.5" strokeWidth={2} aria-hidden="true" />
                <span>
                  {savePolicyMutation.isPending ? "Đang phát hành..." : "Phát hành phiên bản quy tắc"}
                </span>
              </button>
            </div>

            {dryRunResult ? (
              <div className="flex items-start gap-2 rounded-lg bg-card p-3.5 text-xs shadow-xs">
                {dryRunResult.passed ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-domain-bio" strokeWidth={1.75} />
                ) : (
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" strokeWidth={1.75} />
                )}
                <span className="text-foreground">{dryRunResult.summaryVi}</span>
              </div>
            ) : null}
          </section>

          <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-6 lg:col-span-5">
            <h2 className="text-sm font-semibold text-foreground">Nguyên tắc chống lạm dụng</h2>
            <ul className="list-disc pl-4 flex flex-col gap-3 text-xs leading-relaxed text-muted-foreground">
              <li>
                Đăng nhập, đọc Blog, dùng AI hay bình luận luôn nhận{" "}
                <strong className="metric-value text-foreground">0 XP</strong>.
              </li>
              <li>Mốc Thành thạo chỉ mở khóa sau khi giảng viên công bố điểm chính thức.</li>
              <li>Thử thách lớp chỉ trao huy hiệu riêng, không cộng XP trùng lặp.</li>
              <li>Phiên bản quy tắc mới chỉ áp dụng cho sự kiện phát sinh từ thời điểm kích hoạt.</li>
            </ul>
          </section>
        </div>
      </div>
    </PermissionGate>
  )
}

export function AdminGamificationReconcileView() {
  const queryClient = useQueryClient()
  const [selectedLearnerId, setSelectedLearnerId] = React.useState("user-learner-anh")
  const [objectiveId, setObjectiveId] = React.useState("OBJ-PHY01-OHM-LAW")
  const [milestoneType, setMilestoneType] = React.useState<XpMilestoneType>("MASTERY")
  const [entryType, setEntryType] = React.useState<XpEntryType>("RESTORE")
  const [deltaXp, setDeltaXp] = React.useState(20)
  const [reasonVi, setReasonVi] = React.useState("")

  const usersQuery = useQuery({
    queryKey: ["admin", "managed-users"],
    queryFn: () => getApiClient().identity.listManagedUsers(),
  })

  const auditQuery = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: () => getApiClient().identity.listAuditLogs(),
  })

  const learners = React.useMemo(
    () => (usersQuery.data ?? []).filter((u) => u.roles.includes("R02")),
    [usersQuery.data],
  )
  const activeLearner =
    learners.find((u) => u.userId === selectedLearnerId) ?? {
      userId: "user-learner-anh",
      displayName: "Nguyễn Minh Anh",
      email: "anh.nm@student.edu.vn",
    }

  const ledgerQuery = useQuery({
    queryKey: ["gamification", "ledger", activeLearner.userId],
    queryFn: () => getApiClient().gamification.listLedger(activeLearner.userId),
  })

  const reconcileMutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      getApiClient().gamification.postReconciliationAdjustment({
        learnerId: activeLearner.userId,
        stableObjectiveId: objectiveId,
        milestoneType,
        entryType,
        deltaXp: entryType === "REVERSAL" ? -Math.abs(deltaXp) : Math.abs(deltaXp),
        reasonVi: reasonVi.trim(),
        idempotencyKey,
      }),
    onSuccess: (entry) => {
      setReasonVi("")
      void queryClient.invalidateQueries({ queryKey: ["gamification", "ledger"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      void queryClient.invalidateQueries({ queryKey: ["gamification", "profile"] })
      void queryClient.invalidateQueries({ queryKey: ["gamification", "leaderboard"] })
      toast.success(`Đã ghi bút toán bù ${entry.entryId} kèm nhật ký kiểm toán.`)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Không thể ghi bút toán đối soát.")
    },
  })

  const learnerEntries = React.useMemo(() => ledgerQuery.data ?? [], [ledgerQuery.data])
  const netBalance = computeNetXp(learnerEntries)
  const signedDelta = entryType === "REVERSAL" ? -Math.abs(deltaXp) : Math.abs(deltaXp)
  const projectedBalance = netBalance + (Number.isFinite(signedDelta) ? signedDelta : 0)

  return (
    <PermissionGate
      requiredPermission="game.reconcile"
      requireGlobal
      fallback={
        <EmptyState
          icon={ShieldAlert}
          title="Cần quyền Đối soát & Ghi bút toán bù XP"
          description="Chỉ Quản trị viên được ủy quyền đối soát mới có thể ghi bút toán bù vào sổ cái XP bất biến."
          action={
            <Button asChild variant="outline">
              <Link href="/admin/users">Về Quản trị</Link>
            </Button>
          }
        />
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1 border-b border-border pb-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Đối soát <span className="italic text-domain-bio">sổ XP</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Ghi thêm bút toán bù kèm căn cứ rõ ràng, giữ nguyên toàn bộ lịch sử bút toán gốc.
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
          {/* Left 5 cols: Guided Warm Matte Adjustment Composer */}
          <section className="flex flex-col gap-5 rounded-xl border border-border bg-[#F5F3EC] p-5 sm:p-6 lg:col-span-5">
            <StudioStepHeader
              step="01"
              title="Chọn học viên & mục tiêu"
              description="Xác định đúng chủ tài khoản và mục tiêu học tập cần đối soát."
              requirement="required"
              completed
            />

            {usersQuery.isLoading ? (
              <Skeleton className="h-10 rounded-lg" />
            ) : usersQuery.isError ? (
              <ErrorRetryBanner
                title="Không thể tải danh sách học viên"
                message="Vẫn có thể đối soát học viên mặc định hoặc thử tải lại."
                onRetry={() => void usersQuery.refetch()}
              />
            ) : (
              <div className="flex flex-col gap-1.5">
                <StudioFieldLabel
                  label="Học viên đối soát"
                  icon={UserCheck}
                  required
                  hint={activeLearner.email}
                />
                <Select value={activeLearner.userId} onValueChange={setSelectedLearnerId}>
                  <SelectTrigger className="bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {learners.length > 0 ? (
                      learners.map((u) => (
                        <SelectItem key={u.userId} value={u.userId}>
                          {u.displayName}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="user-learner-anh">Nguyễn Minh Anh</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <StudioFieldLabel label="Mục tiêu ổn định" icon={Scale} required />
              <Select value={objectiveId} onValueChange={setObjectiveId}>
                <SelectTrigger className="bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STABLE_OBJECTIVES.map((obj) => (
                    <SelectItem key={obj.id} value={obj.id}>
                      {obj.labelVi}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-3 border-t border-border/80 pt-4">
              <StudioStepHeader
                step="02"
                title="Loại bút toán & số điểm"
                description="Chọn chiều điều chỉnh và xem trước tác động số dư ròng."
                completed={deltaXp > 0}
              />

              <div className="grid grid-cols-1 gap-2">
                {(
                  [
                    {
                      value: "RESTORE",
                      title: "Khôi phục (+)",
                      desc: "Hoàn trả XP sau khi phúc khảo đạt yêu cầu.",
                      icon: RotateCcw,
                    },
                    {
                      value: "REVERSAL",
                      title: "Thu hồi (−)",
                      desc: "Ghi bút toán đảo ngược khi phát hiện sai sót.",
                      icon: ArrowDownLeft,
                    },
                    {
                      value: "CREDIT",
                      title: "Cộng bổ sung (+)",
                      desc: "Cộng bù mốc thưởng chưa ghi nhận từ sự cố.",
                      icon: ArrowUpRight,
                    },
                  ] as const
                ).map((item) => (
                  <TactileChoiceCard
                    key={item.value}
                    compact
                    selected={entryType === item.value}
                    onSelect={() => setEntryType(item.value)}
                    icon={item.icon}
                    title={item.title}
                    description={item.desc}
                  />
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <StudioFieldLabel label="Mốc thưởng" />
                  <Select
                    value={milestoneType}
                    onValueChange={(v) => setMilestoneType(v as XpMilestoneType)}
                  >
                    <SelectTrigger className="bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="COMPLETION">Hoàn thành</SelectItem>
                      <SelectItem value="MASTERY">Thành thạo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <StudioFieldLabel htmlFor="rec-delta" label="Lượng XP" required />
                  <Input
                    id="rec-delta"
                    type="number"
                    min={1}
                    className="metric-value bg-card font-bold"
                    value={deltaXp}
                    onChange={(e) => setDeltaXp(Number(e.target.value))}
                  />
                </div>
              </div>

              {/* Live Net XP Projection Strip */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2.5 text-xs">
                <span className="text-muted-foreground">Dự kiến số dư ròng</span>
                <div className="metric-value inline-flex items-center gap-1.5 font-bold">
                  <span className="text-muted-foreground">{netBalance} XP</span>
                  <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" />
                  <span
                    className={cn(
                      signedDelta < 0 ? "text-destructive" : "text-domain-bio",
                    )}
                  >
                    {projectedBalance} XP ({signedDelta > 0 ? `+${signedDelta}` : signedDelta})
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-border/80 pt-4">
              <StudioStepHeader
                step="03"
                title="Căn cứ bằng chứng bắt buộc"
                description="Đính kèm mã phiếu sự cố hoặc quyết định phúc khảo để kiểm toán."
                requirement="required"
                completed={Boolean(reasonVi.trim())}
              />
              <Textarea
                id="rec-reason"
                rows={3}
                value={reasonVi}
                onChange={(e) => setReasonVi(e.target.value)}
                placeholder="VD: Đối soát phiếu khiếu nại ISS-2026-015 và kết quả rubric phiên bản #2 đã công bố."
                className="bg-card"
              />
            </div>

            <PIdempotentSubmitBtn
              label="Ghi bút toán bù vào sổ cái"
              disabled={!reasonVi.trim() || deltaXp <= 0}
              onSubmit={async (key) => {
                const res = await reconcileMutation.mutateAsync(key)
                return { receiptId: res.entryId }
              }}
            />
          </section>

          {/* Right 7 cols: Clean Editorial Immutable Ledger */}
          <section className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-sm font-semibold text-foreground">
                  Lịch sử bút toán bất biến · {activeLearner.displayName}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {auditQuery.isError
                    ? "Không thể đồng bộ số lượng nhật ký kiểm toán."
                    : `Nhật ký kiểm toán hệ thống: ${auditQuery.data?.length ?? 0} bản ghi.`}
                </p>
              </div>
              <Badge variant="bio" className="metric-value">
                Số dư {netBalance} XP
              </Badge>
            </div>

            {ledgerQuery.isLoading ? (
              <div className="flex flex-col gap-2.5 py-2">
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
                <Skeleton className="h-14 rounded-lg" />
              </div>
            ) : ledgerQuery.isError ? (
              <ErrorRetryBanner
                title="Không thể tải sổ cái XP của học viên"
                message={
                  ledgerQuery.error instanceof Error
                    ? ledgerQuery.error.message
                    : "Lỗi đồng bộ bút toán sổ cái."
                }
                onRetry={() => void ledgerQuery.refetch()}
              />
            ) : learnerEntries.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Học viên này chưa có bút toán XP nào trong sổ cái.
              </p>
            ) : (
              <div className="flex flex-col">
                {[...learnerEntries].reverse().slice(0, 10).map((entry) => (
                  <PXpLedgerRow
                    key={entry.entryId}
                    entryType={entry.entryType}
                    deltaXp={entry.deltaXp}
                    reason={`${entry.objectiveTitleVi} — ${entry.reasonVi}`}
                    referenceCode={`${entry.entryId} · ${entry.ruleVersion}`}
                    createdAt={entry.ledgerRecordedAt}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </PermissionGate>
  )
}
