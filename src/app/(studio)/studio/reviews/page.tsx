import type { Metadata } from "next"
import { ContentReviewQueueView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Hàng đợi thẩm định học liệu | VirtualLab Studio",
}

export default function StudioReviewsPage() {
  return <ContentReviewQueueView />
}
