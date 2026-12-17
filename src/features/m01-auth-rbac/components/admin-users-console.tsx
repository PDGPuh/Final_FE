"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  FileText,
  KeyRound,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { Input } from "@/components/ui/input"
import { PSegmentedPillTabs, type SegmentedPillTabOption } from "@/components/ui/particles"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { PRINCIPAL_QUERY_KEY } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { ApiError, type ManagedUserRecord } from "@/lib/api/contracts"
import {
  ROLE_LABELS_VI,
  type ScopedPermission,
  type ScopedPermissionGrant,
  type SystemRole,
} from "@/lib/rbac/permissions"
import { cn } from "@/lib/utils"

type ConsoleTab = "users" | "audit"

const ASSIGNABLE_ROLES: readonly SystemRole[] = ["R02", "R03", "R04", "R05", "R06"]

const ALL_SCOPED_PERMISSIONS: readonly {
  flag: ScopedPermission
  labelVi: string
  supportsClassScope: boolean
}[] = [
  { flag: "content.review", labelVi: "Thẩm định học liệu độc lập", supportsClassScope: false },
  { flag: "ai.release", labelVi: "Kích hoạt / Khôi phục mô hình AI", supportsClassScope: false },
  { flag: "challenge.manage", labelVi: "Quản lý thử thách lớp", supportsClassScope: true },
  { flag: "game.rules.manage", labelVi: "Cấu hình luật Gamification", supportsClassScope: false },
  { flag: "game.reconcile", labelVi: "Đối soát & Ghi bút toán bù XP", supportsClassScope: false },
  { flag: "blog.write", labelVi: "Soạn thảo bài viết Blog khoa học", supportsClassScope: false },
  { flag: "blog.review", labelVi: "Duyệt xuất bản bài Blog", supportsClassScope: true },
  { flag: "blog.moderate", labelVi: "Đình chỉ khẩn cấp bài Blog", supportsClassScope: false },
  { flag: "blog.comment.review", labelVi: "Kiểm duyệt bình luận Blog", supportsClassScope: true },
  { flag: "blog.taxonomy.manage", labelVi: "Quản lý chuyên mục & thẻ Blog", supportsClassScope: false },
]

const AUDIT_ACTION_VI: Record<string, string> = {
  USER_ACCESS_UPDATED: "Cập nhật phân quyền",
  USER_ROLE_UPDATED: "Thay đổi vai trò",
  USER_LOCKED: "Khóa tài khoản",
  AI_MODEL_ACTIVATED: "Kích hoạt mô hình AI",
  AI_MODEL_ROLLBACK: "Khôi phục mô hình AI",
  XP_RECONCILED: "Đối soát bút toán XP",
  BLOG_APPROVED: "Duyệt xuất bản Blog",
  BLOG_NEEDS_REVISION: "Yêu cầu sửa bài Blog",
  BLOG_SUSPENDED: "Đình chỉ khẩn cấp Blog",
  BLOG_CATEGORY_RETIRED: "Ngừng dùng chuyên mục Blog",
  LESSON_APPROVED: "Phê duyệt bài học",
  ISSUE_RESOLVED: "Đóng phiếu sự cố",
}

const AUDIT_TARGET_VI: Record<string, string> = {
  User: "Tài khoản",
  USER: "Tài khoản",
  BlogPost: "Bài Blog",
  BlogCategory: "Chuyên mục Blog",
  AiModel: "Mô hình AI",
  XpLedger: "Sổ cái XP",
  Lesson: "Bài thí nghiệm",
  Issue: "Phiếu sự cố",
}

function formatAuditActionVi(action: string): string {
  return AUDIT_ACTION_VI[action] ?? action.toLowerCase().replace(/_/g, " ")
}

function formatAuditTargetVi(targetType: string): string {
  return AUDIT_TARGET_VI[targetType] ?? targetType
}

function formatDateVi(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return iso
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(parsed))
}

export function AdminUsersConsole() {
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = React.useState<ConsoleTab>("users")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<string>("ALL")
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL")
  const [auditSearch, setAuditSearch] = React.useState("")

  // Editor modal state
  const [editingUser, setEditingUser] = React.useState<ManagedUserRecord | null>(null)
  const [draftRoles, setDraftRoles] = React.useState<SystemRole[]>([])
  const [draftPermissions, setDraftPermissions] = React.useState<ScopedPermissionGrant[]>([])
  const [draftStatus, setDraftStatus] = React.useState<"ACTIVE" | "LOCKED">("ACTIVE")
  const [auditReason, setAuditReason] = React.useState("")
  const [modalError, setModalError] = React.useState<string | null>(null)

  const usersQuery = useQuery({
    queryKey: ["admin", "managed-users"],
    queryFn: () => getApiClient().identity.listManagedUsers(),
  })

  const auditQuery = useQuery({
    queryKey: ["admin", "audit-logs"],
    queryFn: () => getApiClient().identity.listAuditLogs(),
  })

  const classesQuery = useQuery({
    queryKey: ["admin", "classes"],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
  })

  const availableClasses = React.useMemo(() => {
    const list = classesQuery.data ?? []
    if (list.length > 0) return list
    return [{ classId: "cls-vl10-a1", code: "VL10A1", nameVi: "Lớp Vật lý 10A1" }]
  }, [classesQuery.data])

  const updateAccessMutation = useMutation({
    mutationFn: (input: {
      userId: string
      roles: readonly SystemRole[]
      permissions: readonly ScopedPermissionGrant[]
      status: "ACTIVE" | "LOCKED"
      reason: string
    }) => getApiClient().identity.updateUserAccess(input),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "managed-users"] })
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] })
      queryClient.invalidateQueries({ queryKey: PRINCIPAL_QUERY_KEY })
      setEditingUser(null)
      setAuditReason("")
      setModalError(null)
      toast.success(`Đã cập nhật phân quyền cho ${updated.displayName}`, {
        description: "Thay đổi đã được ghi vào nhật ký kiểm toán bất biến.",
      })
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Không thể cập nhật quyền tài khoản."
      setModalError(msg)
      toast.error("Cập nhật phân quyền bị từ chối", { description: msg })
    },
  })

  const users = React.useMemo(() => usersQuery.data ?? [], [usersQuery.data])
  const auditLogs = React.useMemo(() => auditQuery.data ?? [], [auditQuery.data])

  const activeAdmins = React.useMemo(
    () => users.filter((u) => u.status === "ACTIVE" && u.roles.includes("R05")),
    [users],
  )

  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter !== "ALL" && !u.roles.includes(roleFilter as SystemRole)) return false
      if (statusFilter !== "ALL" && u.status !== statusFilter) return false
      if (!q) return true
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.userId.toLowerCase().includes(q)
      )
    })
  }, [users, searchQuery, roleFilter, statusFilter])

  const filteredAudits = React.useMemo(() => {
    const q = auditSearch.trim().toLowerCase()
    if (!q) return auditLogs
    return auditLogs.filter(
      (log) =>
        log.auditId.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.targetId.toLowerCase().includes(q) ||
        log.reason.toLowerCase().includes(q),
    )
  }, [auditLogs, auditSearch])

  const openEditor = (user: ManagedUserRecord) => {
    setEditingUser(user)
    setDraftRoles([...user.roles])
    setDraftPermissions(user.permissions.map((p) => ({ ...p })))
    setDraftStatus(user.status)
    setAuditReason("")
    setModalError(null)
  }

  const toggleRole = (role: SystemRole) => {
    setDraftRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    )
  }

  const togglePermission = (flag: ScopedPermission, checked: boolean) => {
    setDraftPermissions((prev) => {
      if (!checked) return prev.filter((p) => p.flag !== flag)
      if (prev.some((p) => p.flag === flag)) return prev
      return [...prev, { flag, scopeType: "GLOBAL" }]
    })
  }

  const updatePermissionScope = (
    flag: ScopedPermission,
    scopeType: "GLOBAL" | "CLASS",
    scopeId?: string,
  ) => {
    const fallbackClassId = availableClasses[0]?.classId ?? "cls-vl10-a1"
    setDraftPermissions((prev) =>
      prev.map((p) =>
        p.flag === flag
          ? {
              flag,
              scopeType,
              scopeId: scopeType === "CLASS" ? (scopeId ?? fallbackClassId) : undefined,
            }
          : p,
      ),
    )
  }

  const isViolatingLastAdmin =
    Boolean(editingUser) &&
    activeAdmins.length === 1 &&
    activeAdmins[0]?.userId === editingUser?.userId &&
    (draftStatus !== "ACTIVE" || !draftRoles.includes("R05"))

  const tabOptions: readonly SegmentedPillTabOption<ConsoleTab>[] = [
    {
      value: "users",
      label: "Danh bạ tài khoản & RBAC",
      icon: <Users className="size-3.5" strokeWidth={1.75} aria-hidden="true" />,
      badge: users.length,
    },
    {
      value: "audit",
      label: "Nhật ký kiểm toán",
      icon: <FileText className="size-3.5" strokeWidth={1.75} aria-hidden="true" />,
      badge: auditLogs.length,
    },
  ]

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Open-Air Header */}
      <header className="flex flex-col gap-4 border-b border-border pb-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-foreground xl:text-4xl">
            Người dùng &amp; <span className="italic text-domain-bio">Phân quyền</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Cấp/thu hồi vai trò và cờ quyền kèm lý do kiểm toán, tự động bảo vệ Quản trị viên cuối.
          </p>
        </div>

        <PSegmentedPillTabs
          ariaLabel="Chọn phân khu quản trị người dùng"
          options={tabOptions}
          value={activeTab}
          onValueChange={setActiveTab}
          size="sm"
        />
      </header>

      {/* Open-Air 4-KPI Strip (Zero Card Boxes!) */}
      <section aria-label="Thống kê người dùng" className="grid grid-cols-2 gap-6 border-b border-border pb-6 lg:grid-cols-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Tổng tài khoản</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {users.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Đang hoạt động</span>
          <span className="metric-value text-2xl font-bold text-domain-bio sm:text-3xl">
            {users.filter((u) => u.status === "ACTIVE").length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Quản trị viên</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {activeAdmins.length}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-xs text-muted-foreground">Nhật ký kiểm toán</span>
          <span className="metric-value text-2xl font-bold text-foreground sm:text-3xl">
            {auditLogs.length}
          </span>
        </div>
      </section>

      {activeTab === "users" ? (
        <>
          {/* Open-Air Filter Toolbar */}
          <section className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên, email hoặc mã tài khoản..."
                aria-label="Tìm tài khoản người dùng"
                className="bg-card pl-9"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Select value={roleFilter} onValueChange={setRoleFilter}>
                <SelectTrigger className="w-48" aria-label="Lọc theo vai trò">
                  <SelectValue placeholder="Tất cả vai trò" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Tất cả vai trò</SelectItem>
                  {ASSIGNABLE_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r} · {ROLE_LABELS_VI[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40" aria-label="Lọc theo trạng thái tài khoản">
                  <SelectValue placeholder="Tất cả trạng thái" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Mọi trạng thái</SelectItem>
                  <SelectItem value="ACTIVE">Đang hoạt động</SelectItem>
                  <SelectItem value="LOCKED">Đã khóa</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </section>

          {/* Users Table */}
          {usersQuery.isError ? (
            <ErrorRetryBanner
              title="Không thể tải danh bạ người dùng"
              message={
                usersQuery.error instanceof Error
                  ? usersQuery.error.message
                  : "Lỗi truy vấn danh bạ tài khoản."
              }
              onRetry={() => usersQuery.refetch()}
            />
          ) : usersQuery.isLoading ? (
            <Card>
              <CardContent className="flex flex-col gap-3 p-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          ) : filteredUsers.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Không có tài khoản khớp bộ lọc"
              description="Thử xóa từ khóa tìm kiếm hoặc đặt lại bộ lọc vai trò và trạng thái."
              action={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("")
                    setRoleFilter("ALL")
                    setStatusFilter("ALL")
                  }}
                >
                  Đặt lại bộ lọc
                </Button>
              }
            />
          ) : (
            <Card>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
                <div className="flex flex-col gap-0.5">
                  <CardTitle className="text-base">Danh bạ tài khoản hệ thống</CardTitle>
                  <CardDescription>
                    Hỗ trợ đa vai trò (ví dụ TS. Hoàng Lan giữ R03 + R04) và phân quyền chi tiết
                    theo phạm vi toàn cục / lớp học.
                  </CardDescription>
                </div>
                <span className="metric-value ml-auto whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                  Hiển thị {filteredUsers.length} / {users.length} tài khoản
                </span>
              </CardHeader>
              <CardContent className="overflow-x-auto p-0">
                <Table className="min-w-[780px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Người dùng</TableHead>
                      <TableHead className="whitespace-nowrap">Vai trò hệ thống</TableHead>
                      <TableHead className="whitespace-nowrap">Quyền phạm vi</TableHead>
                      <TableHead className="whitespace-nowrap">Trạng thái</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredUsers.map((user) => {
                      const isSoleAdmin =
                        activeAdmins.length === 1 && activeAdmins[0]?.userId === user.userId
                      return (
                        <TableRow key={user.userId}>
                          <TableCell className="min-w-52">
                            <div className="flex flex-col gap-0.5">
                              <span className="whitespace-nowrap font-semibold text-foreground">
                                {user.displayName}
                              </span>
                              <span className="text-xs text-muted-foreground">{user.email}</span>
                              <span className="metric-value text-[11px] text-muted-foreground">
                                {user.userId}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {user.roles.map((r) => (
                                <span
                                  key={r}
                                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-medium text-foreground"
                                >
                                  <span className="metric-value font-semibold text-muted-foreground">
                                    {r}
                                  </span>
                                  <span>{ROLE_LABELS_VI[r]}</span>
                                </span>
                              ))}
                              {isSoleAdmin ? (
                                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border bg-[#F5F3EC] px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                  <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                                  <span>Admin cuối</span>
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="min-w-56 max-w-xs">
                            {user.permissions.length === 0 ? (
                              <span className="whitespace-nowrap text-xs text-muted-foreground">
                                Theo mặc định vai trò
                              </span>
                            ) : (
                              <div className="flex flex-wrap items-center gap-1">
                                {user.permissions.slice(0, 3).map((perm) => (
                                  <span
                                    key={`${perm.flag}-${perm.scopeType}`}
                                    className="metric-value inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] text-foreground"
                                  >
                                    <span>{perm.flag}</span>
                                    <span className="text-muted-foreground">
                                      ({perm.scopeType === "CLASS" ? "Lớp" : "Toàn cục"})
                                    </span>
                                  </span>
                                ))}
                                {user.permissions.length > 3 ? (
                                  <Popover>
                                    <PopoverTrigger asChild>
                                      <button
                                        type="button"
                                        className="metric-value inline-flex items-center rounded-md border border-border bg-[#F5F3EC] px-2 py-0.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                      >
                                        +{user.permissions.length - 3} quyền khác
                                      </button>
                                    </PopoverTrigger>
                                    <PopoverContent align="start" className="w-72 p-3">
                                      <div className="flex flex-col gap-2">
                                        <p className="text-xs font-semibold text-foreground">
                                          Toàn bộ quyền phạm vi ({user.permissions.length})
                                        </p>
                                        <div className="flex flex-wrap gap-1.5">
                                          {user.permissions.map((perm) => (
                                            <span
                                              key={`${perm.flag}-${perm.scopeType}-${perm.scopeId ?? "all"}`}
                                              className="metric-value inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] text-foreground"
                                            >
                                              <span>{perm.flag}</span>
                                              <span className="text-muted-foreground">
                                                ({perm.scopeType === "CLASS" ? "Lớp" : "Toàn cục"})
                                              </span>
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    </PopoverContent>
                                  </Popover>
                                ) : null}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium">
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  user.status === "ACTIVE" ? "bg-domain-bio" : "bg-destructive",
                                )}
                                aria-hidden="true"
                              />
                              <span
                                className={
                                  user.status === "ACTIVE" ? "text-domain-bio" : "text-destructive"
                                }
                              >
                                {user.status === "ACTIVE" ? "Hoạt động" : "Đã khóa"}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditor(user)}
                            >
                              <UserCog className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                              <span>Sửa quyền</span>
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        /* LIVE AUDIT LOG TAB */
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck
                  className="size-4 text-domain-bio"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Nhật ký kiểm toán hệ thống</span>
              </CardTitle>
              <CardDescription>
                Tự động cập nhật ngay khi có thay đổi phân quyền RBAC, kích hoạt mô hình AI, thẩm
                định học liệu hoặc đối soát điểm XP.
              </CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <Input
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Lọc mã hành động, tác nhân..."
                aria-label="Lọc nhật ký kiểm toán"
                className="h-9 pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {auditQuery.isError ? (
              <div className="p-4">
                <ErrorRetryBanner
                  title="Không thể tải nhật ký kiểm toán"
                  message={
                    auditQuery.error instanceof Error
                      ? auditQuery.error.message
                      : "Lỗi truy vấn nhật ký kiểm toán."
                  }
                  onRetry={() => auditQuery.refetch()}
                />
              </div>
            ) : auditQuery.isLoading ? (
              <div className="flex flex-col gap-3 p-6">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : filteredAudits.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={FileText}
                  title="Không có bản ghi kiểm toán phù hợp"
                  description="Thử xóa từ khóa lọc để xem toàn bộ lịch sử kiểm toán."
                />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã &amp; Thời điểm</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead>Đối tượng</TableHead>
                    <TableHead>Lý do kiểm toán</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAudits.map((log) => (
                    <TableRow key={log.auditId}>
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <span className="metric-value text-xs font-semibold text-foreground">
                            {log.auditId}
                          </span>
                          <span className="metric-value text-[11px] tabular-nums text-muted-foreground">
                            {formatDateVi(log.createdAt)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm font-medium text-foreground">
                        {log.actorName}
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex whitespace-nowrap rounded-md border border-border bg-background px-2 py-0.5 text-xs font-semibold text-primary-text">
                          {formatAuditActionVi(log.action)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {formatAuditTargetVi(log.targetType)} ·{" "}
                          <strong className="metric-value text-foreground">{log.targetId}</strong>
                        </span>
                      </TableCell>
                      <TableCell className="min-w-64 text-xs leading-relaxed text-foreground">
                        {log.reason}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Role & Scoped-Flag Editor Modal */}
      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null)
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
              <span>Chỉnh sửa vai trò &amp; quyền phạm vi · {editingUser?.displayName}</span>
            </DialogTitle>
            <DialogDescription>
              Tài khoản <span className="metric-value">{editingUser?.userId}</span> (
              {editingUser?.email}). Mọi thay đổi bắt buộc nhập lý do kiểm toán.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5">
            {/* Roles section */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-foreground">1. Vai trò hệ thống</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {ASSIGNABLE_ROLES.map((role) => {
                  const active = draftRoles.includes(role)
                  return (
                    <label
                      key={role}
                      className={cn(
                        "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs transition-colors",
                        active ? "border-primary-text/50 bg-card" : "border-border bg-background",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className="metric-value font-semibold text-foreground">{role}</span>
                        <span className="text-foreground">{ROLE_LABELS_VI[role]}</span>
                      </span>
                      <Switch checked={active} onCheckedChange={() => toggleRole(role)} />
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Scoped permissions section */}
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-foreground">2. Cờ quyền phạm vi</p>
              <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background px-3">
                {ALL_SCOPED_PERMISSIONS.map((item) => {
                  const grant = draftPermissions.find((p) => p.flag === item.flag)
                  const enabled = Boolean(grant)
                  return (
                    <div
                      key={item.flag}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="flex flex-col">
                        <span className="metric-value text-xs font-semibold text-foreground">
                          {item.flag}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{item.labelVi}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {enabled && item.supportsClassScope ? (
                          <Select
                            value={
                              grant?.scopeType === "CLASS"
                                ? `CLASS:${grant.scopeId ?? availableClasses[0]?.classId ?? "cls-vl10-a1"}`
                                : "GLOBAL"
                            }
                            onValueChange={(val) => {
                              if (val === "GLOBAL") {
                                updatePermissionScope(item.flag, "GLOBAL")
                              } else {
                                updatePermissionScope(item.flag, "CLASS", val.replace(/^CLASS:/, ""))
                              }
                            }}
                          >
                            <SelectTrigger className="h-7 w-40 text-[11px]">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="GLOBAL">Toàn cục</SelectItem>
                              {availableClasses.map((cls) => (
                                <SelectItem key={cls.classId} value={`CLASS:${cls.classId}`}>
                                  {cls.code} · {cls.nameVi}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : null}
                        <Switch
                          checked={enabled}
                          onCheckedChange={(checked) => togglePermission(item.flag, checked)}
                          aria-label={`Bật quyền ${item.flag}`}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Status toggle */}
            <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-semibold text-foreground">
                  3. Trạng thái tài khoản
                </span>
                <span className="text-xs text-muted-foreground">
                  {draftStatus === "ACTIVE"
                    ? "Tài khoản đang hoạt động và có thể đăng nhập."
                    : "Tài khoản bị khóa tạm thời (thu hồi phiên làm việc)."}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "text-xs font-semibold",
                    draftStatus === "ACTIVE" ? "text-domain-bio" : "text-destructive",
                  )}
                >
                  {draftStatus === "ACTIVE" ? "Hoạt động" : "Đã khóa"}
                </span>
                <Switch
                  checked={draftStatus === "ACTIVE"}
                  onCheckedChange={(checked) => setDraftStatus(checked ? "ACTIVE" : "LOCKED")}
                  aria-label="Chuyển trạng thái hoạt động của tài khoản"
                />
              </div>
            </div>

            {/* Last-Admin Protection Warning */}
            {isViolatingLastAdmin ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-destructive/45 bg-card p-3.5 text-xs"
              >
                <ShieldAlert
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <p className="font-semibold text-destructive">
                    Không thể khóa hoặc tước quyền Quản trị viên cuối cùng
                  </p>
                  <p className="leading-relaxed text-muted-foreground">
                    Hệ thống hiện chỉ có duy nhất 1 Quản trị viên (R05) đang hoạt động. Bạn không
                    thể khóa hoặc tước vai trò R05 của tài khoản này trước khi bổ nhiệm thêm một
                    Quản trị viên dự phòng khác.
                  </p>
                </div>
              </div>
            ) : null}

            {/* Mandatory Audit Reason */}
            <div className="flex flex-col gap-1.5 border-t border-border pt-4">
              <label htmlFor="rbac-audit-reason" className="text-xs font-semibold text-foreground">
                4. Lý do thay đổi quyền (bắt buộc ghi nhật ký kiểm toán)
              </label>
              <Textarea
                id="rbac-audit-reason"
                value={auditReason}
                onChange={(e) => setAuditReason(e.target.value)}
                placeholder="Ví dụ: Bổ sung quyền blog.review cho giảng viên phụ trách lớp VL10-A1 học kỳ mới..."
              />
            </div>

            {modalError ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/40 bg-background px-3 py-2 text-xs font-medium text-destructive"
              >
                {modalError}
              </p>
            ) : null}
            {isViolatingLastAdmin ? (
              <details className="rounded-lg border border-border bg-[#F5F3EC] px-3.5 py-2.5 text-xs">
                <summary className="cursor-pointer font-medium text-muted-foreground hover:text-foreground">
                  Công cụ kiểm thử mô phỏng (Mock)
                </summary>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                  <span className="text-[11px] text-muted-foreground">
                    Gửi yêu cầu trực tiếp để kiểm chứng phản hồi từ chối phía máy chủ.
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={updateAccessMutation.isPending || auditReason.trim().length < 4}
                    onClick={() => {
                      if (!editingUser) return
                      updateAccessMutation.mutate({
                        userId: editingUser.userId,
                        roles: draftRoles,
                        permissions: draftPermissions,
                        status: draftStatus,
                        reason: auditReason.trim(),
                      })
                    }}
                  >
                    <Lock className="size-3.5 text-destructive" strokeWidth={1.75} aria-hidden="true" />
                    <span>Kiểm chứng chặn phía máy chủ</span>
                  </Button>
                </div>
              </details>
            ) : null}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="default"
              disabled={
                isViolatingLastAdmin ||
                updateAccessMutation.isPending ||
                draftRoles.length === 0 ||
                auditReason.trim().length < 4
              }
              onClick={() => {
                if (!editingUser || isViolatingLastAdmin) return
                updateAccessMutation.mutate({
                  userId: editingUser.userId,
                  roles: draftRoles,
                  permissions: draftPermissions,
                  status: draftStatus,
                  reason: auditReason.trim(),
                })
              }}
            >
              Lưu &amp; Ghi nhật ký kiểm toán
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
