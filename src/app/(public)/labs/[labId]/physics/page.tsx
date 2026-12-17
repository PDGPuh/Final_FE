import * as React from "react"
import { notFound } from "next/navigation"
import {
  PhysicsWorkbenchView,
  type PhysicsLabCode,
} from "@/features/m03-lab-workbench/physics/physics-workbench-view"

function parsePhysicsLabCode(raw: string): PhysicsLabCode | null {
  const upper = raw.toUpperCase()
  if (upper === "PHY01" || upper === "PHY02") return upper
  return null
}

export default async function PhysicsWorkbenchPage({
  params,
}: {
  params: Promise<{ labId: string }>
}) {
  const { labId } = await params
  const labCode = parsePhysicsLabCode(labId)
  if (!labCode) {
    notFound()
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-sm text-muted-foreground">
          Đang khởi tạo phòng mô phỏng Vật lý...
        </div>
      }
    >
      <PhysicsWorkbenchView labCode={labCode} />
    </React.Suspense>
  )
}
