"use client"

import * as React from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  LogIn,
  ShieldCheck,
} from "lucide-react"
import { getLabWorkbenchHref } from "@/components/layout/command-palette"
import { AnimatedCheckmark, useMotionReduced } from "@/components/motion/brilliant-motion"
import { Button } from "@/components/ui/button"
import { ErrorRetryBanner } from "@/components/ui/error-retry-banner"
import type { ModelAssumptionBound } from "@/components/ui/particles"
import { Skeleton } from "@/components/ui/skeleton"
import { LabSculpture } from "@/features/m02-library/components/open-air-3d-dioramas"
import { IssueReportTrigger } from "@/features/m08-issues/components/issue-report-modal"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import type { Discipline, LabCode } from "@/lib/api/contracts"
import { formatVNDate } from "@/lib/utils"

const VALID_LAB_CODES = new Set<string>(["BIO01", "BIO02", "PHY01", "PHY02", "CHE01", "CHE02"])
const GUEST_SANDBOX_LABS = new Set<LabCode>(["BIO01", "PHY01"])

const LAB_BOUNDS_MAP: Record<LabCode, readonly ModelAssumptionBound[]> = {
  BIO01: [
    { parameter: "Số bào quan định danh", range: "6 cấu trúc" },
    { parameter: "Khung hình WebGL mục tiêu", range: "≥ 30", unit: "FPS" },
  ],
  BIO02: [
    { parameter: "Số cấu trúc định danh", range: "8 cấu trúc", unit: "3 đặc trưng thực vật" },
    { parameter: "Khung hình WebGL mục tiêu", range: "≥ 30", unit: "FPS" },
  ],
  PHY01: [
    { parameter: "Hiệu điện thế U", range: "0 – 24", unit: "V" },
    { parameter: "Điện trở thuần R", range: "1 – 1.000", unit: "Ω" },
  ],
  PHY02: [
    { parameter: "Chiều dài dây L", range: "0,1 – 3,0", unit: "m" },
    { parameter: "Gia tốc trọng trường g", range: "1,0 – 20,0", unit: "m/s²" },
    { parameter: "Biên độ góc nhỏ θ₀", range: "1 – 10", unit: "°" },
  ],
  CHE01: [
    { parameter: "Chất hỗ trợ", range: "HCl | NaOH", unit: "25 °C" },
    { parameter: "Nồng độ mol C", range: "10⁻⁵ – 10⁻²", unit: "mol/L" },
  ],
  CHE02: [
    { parameter: "Nồng độ ban đầu C₁", range: "0,01 – 5,0", unit: "mol/L" },
    { parameter: "Ràng buộc thể tích", range: "0 < V₁ ≤ V₂ ≤ 5", unit: "L" },
  ],
}

const DISCIPLINE_LABEL: Record<Discipline, { label: string; textClass: string }> = {
  BIOLOGY: { label: "Sinh học 3D", textClass: "text-domain-bio" },
  PHYSICS: { label: "Vật lý", textClass: "text-domain-phy-text" },
  CHEMISTRY: { label: "Hóa học", textClass: "text-domain-che-text" },
}

export interface LabGuideViewProps {
  labId: string
  pinnedVersion?: string
}

/**
 * UC06 — Version-pinned Lab Guide displaying objectives, theory, procedure,
 * Model Assumptions (BR06-07), Guest Sandbox notice, IssueReportTrigger, and Workbench CTA.
 */
export function LabGuideView({ labId, pinnedVersion }: LabGuideViewProps) {
  const { isGuest } = useAuth()
  const reduceMotion = useMotionReduced()
  const normalizedCode = labId.toUpperCase()
  const isValidCode = VALID_LAB_CODES.has(normalizedCode)
  const labCode = (isValidCode ? normalizedCode : "BIO01") as LabCode

  const detailQuery = useQuery({
    queryKey: ["lessons", "detail", labCode, pinnedVersion ?? "latest"],
    queryFn: () => getApiClient().learningContent.getLessonDetail(labCode, pinnedVersion),
    enabled: isValidCode,
  })

  if (!isValidCode) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-16">
        <ErrorRetryBanner
          title="Không tìm thấy mã bài thí nghiệm"
          message={`Mã "${labId}" không thuộc danh mục 6 bài thí nghiệm chuẩn (BIO01, BIO02, PHY01, PHY02, CHE01, CHE02).`}
        />
        <div>
          <Button asChild variant="outline">
            <Link href="/labs">
              <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Quay lại Thư viện Lab</span>
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  if (detailQuery.isLoading) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-xl" />
      </div>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-12">
        <ErrorRetryBanner
          title="Không thể tải chi tiết bài thí nghiệm"
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : "Lỗi đồng bộ dữ liệu bài học."
          }
          onRetry={() => void detailQuery.refetch()}
        />
      </div>
    )
  }

  const lesson = detailQuery.data
  const disc = DISCIPLINE_LABEL[lesson.discipline]
  const workbenchHref = getLabWorkbenchHref(lesson.labCode)
  const isGuestSandbox = GUEST_SANDBOX_LABS.has(lesson.labCode)
  const bounds = LAB_BOUNDS_MAP[lesson.labCode]

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 pb-16 pt-6 sm:px-6">
      {/* Top Breadcrumb & Contextual Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/labs"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Thư viện 6 bài Lab</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <IssueReportTrigger
            objectType="LESSON"
            objectId={lesson.labCode}
            objectLabel={`${lesson.labCode} · ${lesson.titleVi}`}
            version={lesson.version}
            variant="outline"
          />
        </div>
      </div>

      {/* Visual-First Header Hero Spread */}
      <div className="flex flex-col gap-6 border-b border-border pb-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="flex flex-col gap-3 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
              <span className={`font-semibold ${disc.textClass}`}>{disc.label}</span>
              <span aria-hidden="true">·</span>
              <span className="metric-value font-semibold text-foreground">{lesson.labCode}</span>
              <span aria-hidden="true">·</span>
              <span className="metric-value inline-flex items-center gap-1">
                <Clock className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                {lesson.estimatedMinutes} phút
              </span>
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              {lesson.titleVi}
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
              {lesson.subtitleVi}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href={workbenchHref}
                className="cta-tactile inline-flex h-11 items-center justify-center gap-2 px-6 text-sm font-semibold"
              >
                <span>
                  {lesson.activityType === "MODEL_3D" ? "Mở mô hình 3D" : "Mở phòng mô phỏng"}
                </span>
                <ArrowUpRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Link>

              {isGuest ? (
                <Link
                  href="/auth/login"
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                >
                  <LogIn className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    {isGuestSandbox ? "Đăng nhập để lưu tiến độ" : "Đăng nhập Học viên"}
                  </span>
                </Link>
              ) : null}
            </div>
          </div>

          <div className="flex items-center justify-center rounded-xl bg-[#F5F3EC] p-5 lg:col-span-4">
            <LabSculpture
              labCode={lesson.labCode}
              reduceMotion={reduceMotion}
              className="size-36 sm:size-40"
            />
          </div>
        </div>
      </div>

      {/* Main Guide Content */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="flex flex-col gap-8 lg:col-span-8">
          {/* Learning Objectives */}
          <section className="flex flex-col gap-3">
            <h2 className="font-display text-xl font-bold text-foreground">Mục tiêu thực hành</h2>
            <ul className="flex flex-col gap-2.5">
              {lesson.objectivesVi.map((obj) => (
                <li
                  key={obj}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground"
                >
                  <AnimatedCheckmark className="mt-0.5 size-4 shrink-0 text-domain-bio" />
                  <span>{obj}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Theory Background */}
          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 className="font-display text-xl font-bold text-foreground">Cơ sở lý thuyết</h2>
            {lesson.formulaDisplay ? (
              <div className="rounded-xl bg-[#F5F3EC] px-5 py-3.5">
                <p className="text-xs font-medium text-muted-foreground">Công thức chi phối</p>
                <p className="metric-value mt-1 text-xl font-bold text-foreground">
                  {lesson.formulaDisplay}
                </p>
              </div>
            ) : null}
            <div className="editorial-prose flex flex-col gap-3 text-sm text-foreground">
              {lesson.theoryVi.map((para) => (
                <p key={para}>{para}</p>
              ))}
            </div>
          </section>

          {/* Step-by-step Procedure */}
          <section className="flex flex-col gap-3 border-t border-border pt-6">
            <h2 className="font-display text-xl font-bold text-foreground">Quy trình thực hiện</h2>
            <ol className="flex flex-col divide-y divide-border border-y border-border">
              {lesson.procedureStepsVi.map((step, index) => (
                <li key={step} className="flex items-start gap-3.5 py-4">
                  <span className="metric-value inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#14181F] text-xs font-semibold text-[#FAF9F5]">
                    {index + 1}
                  </span>
                  <p className="text-sm leading-relaxed text-foreground">{step}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Right Reference Rail: Calm Warm Matte Surface */}
        <aside className="lg:col-span-4">
          <div className="flex flex-col divide-y divide-border/80 rounded-xl bg-[#F5F3EC]">
            <div className="flex flex-col gap-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Miền thông số hợp lệ</h3>
              <dl className="flex flex-col divide-y divide-border/70 text-xs">
                {bounds.map((b) => (
                  <div key={b.parameter} className="flex items-center justify-between gap-2 py-2">
                    <dt className="text-muted-foreground">{b.parameter}</dt>
                    <dd className="metric-value font-semibold text-foreground">
                      {b.range} {b.unit ?? ""}
                    </dd>
                  </div>
                ))}
              </dl>
              <ul className="flex flex-col gap-1.5 border-t border-border/70 pt-3">
                {lesson.assumptionsAndLimitsVi.map((limit) => (
                  <li
                    key={limit}
                    className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/60"
                    />
                    <span>{limit}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-2 p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-domain-bio" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">Điều kiện hoàn thành</h3>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {lesson.completionCriteriaVi}
              </p>
            </div>

            <div className="flex flex-col gap-1.5 p-5 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">{lesson.authorName}</p>
              <p className="metric-value">
                Phát hành {formatVNDate(lesson.publishedAt)} · {lesson.version}
              </p>
              <p>{lesson.licenseVi}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
