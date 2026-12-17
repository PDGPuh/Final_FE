import * as React from "react"
import { DevRoleSwitcher } from "@/components/layout/dev-role-switcher"

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <main className="flex flex-1 flex-col">{children}</main>
      <DevRoleSwitcher />
    </div>
  )
}
