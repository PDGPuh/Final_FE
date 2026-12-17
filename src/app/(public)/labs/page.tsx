import type { Metadata } from "next"
import { LabLibraryView } from "@/features/m02-library/components/lab-library-view"

export const metadata: Metadata = {
  title: "Thư viện 6 bài thí nghiệm · VirtualLab",
  description:
    "Khám phá và lọc 6 bài thí nghiệm 3D Sinh học, mô phỏng Vật lý và Hóa học xác định tại VirtualLab.",
}

export default function LabsLibraryPage() {
  return <LabLibraryView />
}
