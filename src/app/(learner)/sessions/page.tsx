import * as React from "react"
import { SessionsManagerView } from "@/features/m03-lab-workbench/shared/session-drawer"

export default function LearnerSessionsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Đang tải danh sách phiên thí nghiệm đã lưu...
        </div>
      }
    >
      <SessionsManagerView />
    </React.Suspense>
  )
}
