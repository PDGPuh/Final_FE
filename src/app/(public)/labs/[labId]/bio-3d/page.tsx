import * as React from "react"
import { notFound } from "next/navigation"
import type { BioLabCode } from "@/engines/bio3d/cell-data"
import { BioWorkbenchView } from "@/features/m03-lab-workbench/bio-3d/bio-workbench-view"

function parseBioLabCode(raw: string): BioLabCode | null {
  const upper = raw.toUpperCase()
  if (upper === "BIO01" || upper === "BIO02") return upper
  return null
}

export default async function Bio3DWorkbenchPage({
  params,
}: {
  params: Promise<{ labId: string }>
}) {
  const { labId } = await params
  const labCode = parseBioLabCode(labId)
  if (!labCode) {
    notFound()
  }

  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[70vh] items-center justify-center text-sm text-muted-foreground">
          Đang khởi tạo phòng thí nghiệm Sinh học 3D...
        </div>
      }
    >
      <BioWorkbenchView labCode={labCode} initialMode="explore" />
    </React.Suspense>
  )
}
