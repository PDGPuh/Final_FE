import type { Metadata } from "next"
import { RoleGuard } from "@/components/layout/role-guard"
import { Asset3dMapperView } from "@/features/m06-authoring"

export const metadata: Metadata = {
  title: "Ánh xạ mô hình 3D | VirtualLab Studio",
}

export default function StudioAssets3dPage() {
  return (
    <RoleGuard allowedRoles={["R04", "R05"]}>
      <Asset3dMapperView />
    </RoleGuard>
  )
}
