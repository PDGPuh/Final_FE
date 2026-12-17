import type { Metadata } from "next"
import { ForgotPasswordForm } from "@/features/m01-auth-rbac/components/auth-forms"

export const metadata: Metadata = {
  title: "Khôi phục mật khẩu · VirtualLab",
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />
}
