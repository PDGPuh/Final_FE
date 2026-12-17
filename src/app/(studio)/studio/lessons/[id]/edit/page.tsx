import type { Metadata } from "next"
import { LessonEditorView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Biên tập học liệu | VirtualLab Studio",
}

export default async function StudioLessonEditPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LessonEditorView lessonId={id} />
}
