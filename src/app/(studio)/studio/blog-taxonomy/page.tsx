import type { Metadata } from "next"
import { BlogTaxonomyView } from "@/features/m10-blog/components/blog-moderation-views"

export const metadata: Metadata = {
  title: "Chuyên mục & Thẻ chủ đề Blog | Studio VirtualLab",
  description: "Quản trị và ngừng sử dụng mềm chuyên mục, thẻ chủ đề blog khoa học.",
}

export default function StudioBlogTaxonomyPage() {
  return <BlogTaxonomyView />
}
