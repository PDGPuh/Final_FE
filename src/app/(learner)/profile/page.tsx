import type { Metadata } from "next"
import { ProfileView } from "@/features/m01-auth-rbac/components/profile-view"

export const metadata: Metadata = {
  title: "Hồ sơ & Quyền riêng tư · VirtualLab",
}

export default function ProfilePage() {
  return <ProfileView />
}
