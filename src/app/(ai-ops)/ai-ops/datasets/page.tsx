import type { Metadata } from "next"
import { OpsDatasetsView } from "@/features/m07-ai-coach-ops/components/ops-datasets-view"

export const metadata: Metadata = {
  title: "Bộ dữ liệu AI Ops | VirtualLab",
}

export default function AiOpsDatasetsPage() {
  return <OpsDatasetsView />
}
