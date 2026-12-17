import type * as React from "react"
import { RoleGuard } from "@/components/layout/role-guard"
import { StudioSidebarRail } from "@/components/layout/studio-sidebar-rail"

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard allowedRoles={["R03", "R05"]}>
      <StudioSidebarRail>{children}</StudioSidebarRail>
    </RoleGuard>
  )
}
