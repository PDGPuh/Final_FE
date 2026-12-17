import type { Metadata } from "next"
import { BlogEditorView } from "@/features/m10-blog/components/blog-studio-views"

export const metadata: Metadata = {
  title: "Soạn thảo bài viết | Studio Tác giả VirtualLab",
  description: "Trình soạn thảo cấu trúc an toàn có lọc DOMPurify và kiểm tra chữ ký ảnh minh họa.",
}

export default async function BlogStudioEditPage({
  params,
}: {
  params: Promise<{ postId: string }>
}) {
  const { postId } = await params
  return <BlogEditorView postId={decodeURIComponent(postId)} />
}
