import * as React from "react"
import { CommandPalette } from "@/components/layout/command-palette"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"
import { PageTransition } from "@/components/layout/page-transition"
import { PublicHeader } from "@/components/layout/public-header"

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicHeader />
      <CommandPalette />
      <main className="flex flex-1 flex-col">
        <PageTransition>{children}</PageTransition>
      </main>
      <DevRoleSwitcher />
    </div>
  )
}
