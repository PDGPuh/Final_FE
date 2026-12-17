import type { Metadata } from "next"
import { LabGuideView } from "@/features/m02-library/components/lab-guide-view"

export const metadata: Metadata = {
  title: "Hướng dẫn bài thí nghiệm · VirtualLab",
  description:
    "Mục tiêu thực hành, lý thuyết, quy trình và giả định giới hạn mô hình khoa học theo phiên bản cố định.",
}

export default async function LabGuidePage({
  params,
  searchParams,
}: {
  params: Promise<{ labId: string }>
  searchParams: Promise<{ version?: string }>
}) {
  const { labId } = await params
  const { version } = await searchParams
  return <LabGuideView labId={labId} pinnedVersion={version} />
}
