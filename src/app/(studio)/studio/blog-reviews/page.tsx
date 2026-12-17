import type { Metadata } from "next"
import { BlogReviewQueueView } from "@/features/m10-blog/components/blog-moderation-views"

export const metadata: Metadata = {
  title: "Hàng đợi phản biện Blog | Studio VirtualLab",
  description: "Phản biện độc lập các bản thảo bài viết khoa học trước khi xuất bản.",
}

export default function StudioBlogReviewsPage() {
  return <BlogReviewQueueView />
}
