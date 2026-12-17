import * as React from "react"
import { notFound } from "next/navigation"
import {
  ChemistryWorkbenchView,
  type ChemistryLabCode,
} from "@/features/m03-lab-workbench/chemistry/chemistry-workbench-view"

function parseChemistryLabCode(raw: string): ChemistryLabCode | null {
  const upper = raw.toUpperCase()
  if (upper === "CHE01" || upper === "CHE02") return upper
  return null
}

export default async function ChemistryWorkbenchPage({
  params,
}: {
  params: Promise<{ labId: string }>
}) {
  const { labId } = await params
  const labCode = parseChemistryLabCode(labId)
  if (!labCode) {
    notFound()
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-sm text-muted-foreground">
          Đang khởi tạo phòng mô phỏng Hóa học...
        </div>
      }
    >
      <ChemistryWorkbenchView labCode={labCode} />
    </React.Suspense>
  )
}
