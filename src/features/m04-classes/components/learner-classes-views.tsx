"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Lock,
  ShieldCheck,
  Trophy,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import { PInviteCodeInput, PServerCountdownChip } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { useDevRoleStore } from "@/stores/use-dev-role-store"

export function JoinClassView() {
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()
  const [code, setCode] = React.useState("")
  const [joinedResult, setJoinedResult] = React.useState<{
    nameVi: string
    status: "ACTIVE" | "PENDING"
  } | null>(null)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)

  const joinMutation = useMutation({
    mutationFn: (inviteCode: string) => getApiClient().classesAssessment.joinClassByCode(inviteCode),
    onSuccess: (cls) => {
      setErrorMsg(null)
      const status = cls.myMembershipStatus === "PENDING" ? "PENDING" : "ACTIVE"
      if (status === "ACTIVE" && useDevRoleStore.getState().registeredLearnerOverride) {
        useDevRoleStore.getState().enrollRegisteredLearnerClass(cls.classId)
      }
      setJoinedResult({ nameVi: cls.nameVi, status })
      void queryClient.invalidateQueries({ queryKey: ["classes"] })
      void queryClient.invalidateQueries({ queryKey: ["identity"] })
      toast.success(
        status === "PENDING"
          ? `Đã gửi yêu cầu tham gia lớp ${cls.nameVi} — đang chờ giảng viên duyệt.`
          : `Đã tham gia lớp ${cls.nameVi} thành công.`,
      )
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : "Mã mời không hợp lệ hoặc đã hết hạn.")
    },
  })

  if (isGuest) {
    return (
      <div className="mx-auto max-w-2xl py-10">
        <EmptyState
          icon={GraduationCap}
          title="Đăng nhập để tham gia lớp học"
          description="Mã mời lớp học chỉ áp dụng cho tài khoản Học viên đã đăng nhập."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập ngay</Link>
            </Button>
          }
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 py-4">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
          Tham gia <span className="italic text-domain-bio">lớp học</span>
        </h1>
        <p className="text-sm text-muted-foreground">
          Nhập mã mời 6–8 ký tự từ giảng viên để nhận bài thực hành và bảng tiêu chí chấm.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-muted-foreground">
          <span>Mã gợi ý:</span>
          {(["VL10A1", "SH11B2"] as const).map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setCode(sample)}
              className="metric-value rounded-md border border-border bg-card px-2 py-0.5 font-semibold text-foreground transition-colors hover:border-foreground/30"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-5 p-6">
          <PInviteCodeInput
            value={code}
            onValueChange={setCode}
            error={errorMsg}
            helperText="Mã mời chỉ cấp quyền thành viên học viên, không tự cấp quyền giảng viên."
            onSubmitCode={(validCode) => joinMutation.mutate(validCode)}
          />

          <Button
            type="button"
            variant="tactile"
            disabled={code.length < 6 || joinMutation.isPending}
            onClick={() => joinMutation.mutate(code)}
          >
            {joinMutation.isPending ? "Đang kiểm tra mã mời..." : "Xác nhận tham gia lớp"}
          </Button>

          {joinedResult ? (
            <div className="flex items-start gap-3 border-t border-border pt-4 text-sm">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-domain-bio" strokeWidth={1.75} />
              <div className="flex flex-col gap-1">
                <p className="font-semibold text-foreground">{joinedResult.nameVi}</p>
                <p className="text-xs text-muted-foreground">
                  {joinedResult.status === "PENDING"
                    ? "Trạng thái: Đang chờ giảng viên duyệt. Bạn chưa thể xem nhiệm vụ riêng của lớp cho tới khi được chấp thuận."
                    : "Trạng thái: Thành viên đang hoạt động. Bạn có thể mở danh sách nhiệm vụ ngay bây giờ."}
                </p>
                {joinedResult.status === "ACTIVE" ? (
                  <Link href="/classes" className="pt-1 text-xs font-medium text-primary-text hover:underline">
                    Mở không gian lớp học →
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}

export function MyClassesView() {
  const { principal, isGuest } = useAuth()
  const registeredLearnerOverride = useDevRoleStore((state) => state.registeredLearnerOverride)

  const classesQuery = useQuery({
    queryKey: ["classes", "mine", principal?.userId, principal?.enrolledClassIds.join(",")],
    queryFn: () => getApiClient().classesAssessment.listMyClasses(),
    enabled: !isGuest,
  })

  const assignmentsQuery = useQuery({
    queryKey: ["assignments", "all", principal?.userId, principal?.enrolledClassIds.join(",")],
    queryFn: () => getApiClient().classesAssessment.listAssignments(),
    enabled: !isGuest,
  })

  if (isGuest) {
    return (
      <div className="mx-auto w-full max-w-4xl py-12">
        <EmptyState
          icon={GraduationCap}
          title="Đăng nhập để xem lớp học & nhiệm vụ"
          description="Tham gia lớp bằng mã mời để nhận nhiệm vụ thực hành, nộp báo cáo có biên nhận và xem phản hồi rubric."
          action={
            <Button asChild variant="tactile">
              <Link href="/auth/login">Đăng nhập</Link>
            </Button>
          }
        />
      </div>
    )
  }

  const visibleClasses = registeredLearnerOverride
    ? (classesQuery.data ?? []).filter((cls) =>
        (principal?.enrolledClassIds ?? []).includes(cls.classId),
      )
    : (classesQuery.data ?? [])

  const upcomingAssignments = (
    registeredLearnerOverride
      ? (assignmentsQuery.data ?? []).filter((asg) =>
          (principal?.enrolledClassIds ?? []).includes(asg.classId),
        )
      : (assignmentsQuery.data ?? [])
  ).slice(0, 4)

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Lớp học <span className="italic text-domain-bio">của tôi</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Theo dõi lớp đang tham gia, nhiệm vụ sắp hạn và kết quả chấm Rubric.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/classes/join">Nhập mã mời lớp</Link>
        </Button>
      </div>

      {classesQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Skeleton className="h-48 lg:col-span-7" />
          <Skeleton className="h-48 lg:col-span-5" />
        </div>
      ) : classesQuery.isError ? (
        <ErrorRetryBanner
          message="Không thể tải danh sách lớp học."
          onRetry={() => void classesQuery.refetch()}
        />
      ) : !visibleClasses.length ? (
        <EmptyState
          icon={GraduationCap}
          title="Bạn chưa tham gia lớp học nào"
          description="Hãy nhập mã mời từ giảng viên (ví dụ: VL10A1) để truy cập nhiệm vụ thực hành."
          action={
            <Button asChild variant="tactile">
              <Link href="/classes/join">Tham gia lớp ngay</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Left: Enrolled Classes */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Lớp đang hoạt động ({visibleClasses.length})
              </h2>
            </div>

            {visibleClasses.map((cls) => (
              <Card key={cls.classId} className="transition-colors hover:border-foreground/25">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="bio" className="metric-value">
                      {cls.code}
                    </Badge>
                    <span className="metric-value text-xs text-muted-foreground">
                      {cls.memberCount} thành viên
                    </span>
                  </div>
                  <CardTitle className="pt-2">{cls.nameVi}</CardTitle>
                  <CardDescription>
                    {cls.subjectVi} · Giảng viên: {cls.instructorName}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Button asChild variant="default" size="sm">
                    <Link href={`/classes/${cls.classId}/assignments`}>
                      <ClipboardList className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Nhiệm vụ</span>
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/classes/${cls.classId}/results`}>
                      <BookOpen className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Kết quả</span>
                    </Link>
                  </Button>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/classes/${cls.classId}/leaderboard`}>
                      <Trophy className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                      <span>Xếp hạng</span>
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Right: Upcoming Assignments Live Feed */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Nhiệm vụ sắp tới</h2>
              <Link href="/labs" className="text-xs font-medium text-primary-text hover:underline">
                Mở thư viện Lab →
              </Link>
            </div>

            {assignmentsQuery.isLoading ? (
              <div className="flex flex-col gap-3">
                <Skeleton className="h-24 rounded-xl" />
                <Skeleton className="h-24 rounded-xl" />
              </div>
            ) : assignmentsQuery.isError ? (
              <ErrorRetryBanner
                title="Không thể tải nhiệm vụ sắp tới"
                message="Lỗi tải danh sách nhiệm vụ của lớp."
                onRetry={() => void assignmentsQuery.refetch()}
              />
            ) : upcomingAssignments.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                Hiện chưa có nhiệm vụ nào đang mở trong lớp của bạn.
              </div>
            ) : (
              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {upcomingAssignments.map((asg) => {
                  const isQuiz = asg.assignmentId.includes("QUIZ")
                  const targetHref = isQuiz
                    ? `/assignments/${asg.assignmentId}/quiz`
                    : `/assignments/${asg.assignmentId}/submit`
                  return (
                    <div key={asg.assignmentId} className="flex flex-col gap-2.5 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="metric-value shrink-0 whitespace-nowrap text-xs font-semibold text-primary-text">
                          {asg.labCode} · {asg.pinnedLessonVersion}
                        </span>
                        <PServerCountdownChip
                          dueAt={asg.dueAt}
                          closeAt={asg.closeAt}
                          className="shrink-0 whitespace-nowrap"
                        />
                      </div>
                      <p className="text-sm font-semibold text-foreground">{asg.titleVi}</p>
                      <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                        <span className="text-muted-foreground">
                          {asg.mySubmissionStatus === "RELEASED"
                            ? "Đã công bố điểm"
                            : asg.mySubmissionStatus === "SUBMITTED" || asg.mySubmissionStatus === "GRADED_DRAFT"
                              ? "Đã nộp báo cáo"
                              : asg.mySubmissionStatus === "LATE"
                                ? "Đã nộp muộn"
                                : "Chưa nộp"}
                        </span>
                        <Link
                          href={targetHref}
                          className="inline-flex items-center gap-1 font-semibold text-primary-text hover:underline"
                        >
                          <span>
                            {isQuiz
                              ? "Làm bài kiểm tra"
                              : asg.mySubmissionStatus === "NOT_SUBMITTED"
                                ? "Nộp bài"
                                : "Xem bài"}
                          </span>
                          <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function ClassAssignmentsView({ classId }: { classId: string }) {
  const { principal } = useAuth()
  const query = useQuery({
    queryKey: ["classes", classId, "assignments", principal?.userId],
    queryFn: () => getApiClient().classesAssessment.listAssignments(classId),
  })

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 py-2">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div className="flex flex-col gap-1.5">
          <Link
            href="/classes"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Lớp học của tôi</span>
          </Link>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground">
            Nhiệm vụ <span className="italic text-domain-bio">được giao</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            Mỗi nhiệm vụ cố định phiên bản học liệu, bảng tiêu chí chấm và chính sách trợ lý AI tại thời điểm phát hành.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={`/classes/${classId}/results`}>Xem điểm đã công bố →</Link>
        </Button>
      </div>

      {query.isLoading ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : query.isError ? (
        <ErrorRetryBanner
          title="Không thể tải danh sách nhiệm vụ"
          message={query.error instanceof Error ? query.error.message : "Lỗi đồng bộ dữ liệu nhiệm vụ của lớp."}
          onRetry={() => void query.refetch()}
        />
      ) : !query.data?.length ? (
        <EmptyState
          icon={CalendarClock}
          title="Chưa có nhiệm vụ nào trong lớp"
          description="Khi giảng viên giao nhiệm vụ mới, thời hạn và hướng dẫn sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="flex flex-col divide-y divide-border border-y border-border">
          {query.data.map((asg) => {
            const isQuiz = asg.assignmentId.includes("QUIZ")
            const workbenchPath =
              asg.labCode === "BIO01" || asg.labCode === "BIO02"
                ? `/labs/${asg.labCode}/bio-3d`
                : asg.labCode === "PHY01" || asg.labCode === "PHY02"
                  ? `/labs/${asg.labCode}/physics`
                  : `/labs/${asg.labCode}/chemistry`

            return (
              <article key={asg.assignmentId} className="flex flex-col gap-4 py-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="bio" className="metric-value whitespace-nowrap">
                      {asg.labCode} · {asg.pinnedLessonVersion}
                    </Badge>
                    {asg.aiPolicy === "DISABLED_FOR_ASSESSMENT" ? (
                      <Badge variant="outline">
                        <Lock className="size-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>Tắt trợ lý AI</span>
                      </Badge>
                    ) : (
                      <Badge variant="ai">
                        <ShieldCheck className="size-3" strokeWidth={1.75} aria-hidden="true" />
                        <span>Cho phép gợi ý AI</span>
                      </Badge>
                    )}
                  </div>
                  <PServerCountdownChip dueAt={asg.dueAt} closeAt={asg.closeAt} showTargetDate />
                </div>

                <div className="flex flex-col gap-1">
                  <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                    {asg.titleVi}
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Lượt nộp:{" "}
                    <span className="metric-value font-semibold text-foreground">
                      {asg.usedAttempts}/{asg.maxAttempts}
                    </span>{" "}
                    · Trạng thái:{" "}
                    <span className="font-medium text-foreground">
                      {asg.mySubmissionStatus === "RELEASED"
                        ? "Đã công bố điểm"
                        : asg.mySubmissionStatus === "SUBMITTED" || asg.mySubmissionStatus === "GRADED_DRAFT"
                          ? "Đã nộp báo cáo"
                          : asg.mySubmissionStatus === "LATE"
                            ? "Đã nộp muộn"
                            : "Chưa nộp"}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    href={workbenchPath}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground hover:underline"
                  >
                    <span>Mở phòng thí nghiệm {asg.labCode} →</span>
                  </Link>
                  <Button asChild variant="tactile" size="sm">
                    <Link
                      href={
                        isQuiz
                          ? `/assignments/${asg.assignmentId}/quiz`
                          : `/assignments/${asg.assignmentId}/submit`
                      }
                    >
                      <span>{isQuiz ? "Bắt đầu làm bài kiểm tra" : "Nộp báo cáo thực hành"}</span>
                      <ArrowRight className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
