import type { Metadata } from "next"
import { OpsModelsView } from "@/features/m07-ai-coach-ops/components/ops-models-view"

export const metadata: Metadata = {
  title: "Vòng đời mô hình AI | VirtualLab",
}

export default function AiOpsModelsPage() {
  return <OpsModelsView />
}
