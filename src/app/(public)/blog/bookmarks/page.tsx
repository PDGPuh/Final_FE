import type { Metadata } from "next"
import { BlogBookmarksView } from "@/features/m10-blog/components/blog-bookmarks-view"

export const metadata: Metadata = {
  title: "Bài viết đã lưu | VirtualLab",
  description: "Danh sách bài viết khoa học bạn đã đánh dấu đọc sau.",
}

export default function BlogBookmarksPage() {
  return <BlogBookmarksView />
}
