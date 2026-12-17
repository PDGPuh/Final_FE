import type { Metadata } from "next"
import { LandingView } from "@/features/m02-library/components/landing-view"

export const metadata: Metadata = {
  title: "VirtualLab — Chạm, xoay và kiểm chứng khoa học thật",
  description:
    "Mô hình 3D tế bào sinh học, mô phỏng Vật lý & Hóa học xác định và trợ lý gợi ý lỗi khái niệm AI PhoBERT.",
}

export default function HomePage() {
  return <LandingView />
}
