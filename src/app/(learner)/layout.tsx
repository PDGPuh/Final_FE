import * as React from "react"
import { CommandPalette } from "@/components/layout/command-palette"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"
import { PageTransition } from "@/components/layout/page-transition"
import { PublicHeader } from "@/components/layout/public-header"
import { RoleGuard } from "@/components/layout/role-guard"

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <CommandPalette />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pb-16 pt-6 sm:px-6 lg:px-8">
        <RoleGuard allowedRoles={["R02", "R03", "R04", "R05", "R06"]}>
          <PageTransition>{children}</PageTransition>
        </RoleGuard>
      </main>
      <DevRoleSwitcher />
    </div>
  )
}
