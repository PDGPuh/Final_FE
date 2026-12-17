import type { Metadata } from "next"
import { BlogReaderView } from "@/features/m10-blog/components/blog-reader-view"

export const metadata: Metadata = {
  title: "Bài viết Khoa học | VirtualLab",
  description: "Đọc bài chia sẻ khoa học đã phản biện độc lập cùng phòng thí nghiệm 3D liên kết.",
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <BlogReaderView slug={decodeURIComponent(slug)} />
}
