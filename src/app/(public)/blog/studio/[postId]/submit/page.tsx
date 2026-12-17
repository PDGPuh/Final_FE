import type { Metadata } from "next"
import { BlogSubmitReviewView } from "@/features/m10-blog/components/blog-studio-views"

export const metadata: Metadata = {
  title: "Gửi phản biện bài viết | Studio Tác giả VirtualLab",
  description: "Xác nhận điều kiện xuất bản và phạm vi hiển thị trước khi gửi phản biện độc lập.",
}

export default async function BlogStudioSubmitPage({
  params,
}: {
  params: Promise<{ postId: string }>
}) {
  const { postId } = await params
  return <BlogSubmitReviewView postId={decodeURIComponent(postId)} />
}
