import type { Metadata } from "next"
import { LoginForm } from "@/features/m01-auth-rbac/components/auth-forms"

export const metadata: Metadata = {
  title: "Đăng nhập · VirtualLab",
}

export default function LoginPage() {
  return <LoginForm />
}
