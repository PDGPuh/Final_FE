import type { Metadata } from "next"
import { MyTicketsView } from "@/features/m08-issues/components/my-tickets-view"

export const metadata: Metadata = {
  title: "Báo cáo sự cố của tôi · VirtualLab",
}

export default function MyReportsPage() {
  return <MyTicketsView />
}
