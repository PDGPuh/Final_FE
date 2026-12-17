import type { Metadata } from "next"
import { LessonSubmitReviewView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Kiểm tra & Gửi thẩm định | VirtualLab Studio",
}

export default async function StudioLessonSubmitReviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <LessonSubmitReviewView lessonId={id} />
}
