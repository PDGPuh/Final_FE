import * as React from "react"
import { RoleGuard } from "@/components/layout/role-guard"
import { StudioSidebarRail } from "@/components/layout/studio-sidebar-rail"

export default function AiOpsGroupLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <RoleGuard allowedRoles={["R06", "R05", "R03"]}>
      <StudioSidebarRail>{children}</StudioSidebarRail>
    </RoleGuard>
  )
}
