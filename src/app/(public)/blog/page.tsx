import type { Metadata } from "next"
import { BlogFeedView } from "@/features/m10-blog/components/blog-feed-view"

export const metadata: Metadata = {
  title: "Tạp chí Khoa học | VirtualLab",
  description:
    "Khám phá các bài viết thực nghiệm, phân tích khoa học đã qua phản biện độc lập gắn với phòng thí nghiệm 3D VirtualLab.",
}

export default function BlogFeedPage() {
  return <BlogFeedView />
}
