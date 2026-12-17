import type { Metadata } from "next"
import { OpsTrainingView } from "@/features/m07-ai-coach-ops/components/ops-training-view"

export const metadata: Metadata = {
  title: "Huấn luyện & Đánh giá PhoBERT | VirtualLab",
}

export default function AiOpsTrainingPage() {
  return <OpsTrainingView />
}
