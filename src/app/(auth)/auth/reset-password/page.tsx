import type { Metadata } from "next"
import { ResetPasswordForm } from "@/features/m01-auth-rbac/components/auth-forms"

export const metadata: Metadata = {
  title: "Đặt lại mật khẩu · VirtualLab",
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const { token } = await searchParams
  return <ResetPasswordForm initialToken={token ?? ""} />
}
