import type { Metadata } from "next"
import { BlogStudioListView } from "@/features/m10-blog/components/blog-studio-views"

export const metadata: Metadata = {
  title: "Studio Tác giả Blog | VirtualLab",
  description: "Quản lý bản nháp, bản làm việc và gửi phản biện bài viết khoa học.",
}

export default function BlogStudioPage() {
  return <BlogStudioListView />
}
