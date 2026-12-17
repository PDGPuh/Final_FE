import type { Metadata } from "next"
import { BlogCommentsModerationView } from "@/features/m10-blog/components/blog-moderation-views"

export const metadata: Metadata = {
  title: "Kiểm duyệt bình luận Blog | Studio VirtualLab",
  description: "Tiền kiểm duyệt bình luận thảo luận khoa học trước khi hiển thị.",
}

export default function StudioBlogCommentsPage() {
  return <BlogCommentsModerationView />
}
