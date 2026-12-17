import type { Metadata } from "next"
import { ScenarioConfigView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Cấu hình kịch bản & Ca chuẩn vàng | VirtualLab Studio",
}

export default function StudioScenariosPage() {
  return <ScenarioConfigView />
}
