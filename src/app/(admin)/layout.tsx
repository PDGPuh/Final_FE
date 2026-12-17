import * as React from "react"
import { RoleGuard } from "@/components/layout/role-guard"
import { StudioSidebarRail } from "@/components/layout/studio-sidebar-rail"

export default function AdminGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <RoleGuard allowedRoles={["R05"]}>
      <StudioSidebarRail>{children}</StudioSidebarRail>
    </RoleGuard>
  )
}
