import type { Metadata } from "next"
import { AdminTriageConsole } from "@/features/m08-issues/components/admin-triage-console"

export const metadata: Metadata = {
  title: "Hàng đợi phân loại báo lỗi | VirtualLab Admin",
}

export default function AdminIssuesPage() {
  return <AdminTriageConsole />
}
