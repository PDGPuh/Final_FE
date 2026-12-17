import type { Metadata } from "next"
import { LessonsListView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Danh mục học liệu Studio | VirtualLab",
}

export default function StudioLessonsPage() {
  return <LessonsListView />
}
