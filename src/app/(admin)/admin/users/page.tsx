import type { Metadata } from "next"
import { AdminUsersConsole } from "@/features/m01-auth-rbac/components/admin-users-console"

export const metadata: Metadata = {
  title: "Quản trị người dùng & Phân quyền | VirtualLab Admin",
}

export default function AdminUsersPage() {
  return <AdminUsersConsole />
}
