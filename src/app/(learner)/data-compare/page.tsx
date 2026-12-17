import * as React from "react"
import { TrialCompareView } from "@/features/m03-lab-workbench/shared/trial-compare-view"

export default function LearnerDataComparePage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Đang tải công cụ so sánh số liệu thí nghiệm...
        </div>
      }
    >
      <TrialCompareView />
    </React.Suspense>
  )
}
