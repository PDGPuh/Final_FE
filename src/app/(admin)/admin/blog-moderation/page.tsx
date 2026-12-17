import type { Metadata } from "next"
import { AdminBlogModerationView } from "@/features/m10-blog/components/blog-moderation-views"

export const metadata: Metadata = {
  title: "Đình chỉ khẩn cấp Blog | Quản trị VirtualLab",
  description: "Quản trị đình chỉ khẩn cấp và nhật ký kiểm toán cho Blog Khoa học.",
}

export default function AdminBlogModerationPage() {
  return <AdminBlogModerationView />
}
