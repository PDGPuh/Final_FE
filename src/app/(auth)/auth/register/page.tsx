import type { Metadata } from "next"
import { RegisterForm } from "@/features/m01-auth-rbac/components/auth-forms"

export const metadata: Metadata = {
  title: "Đăng ký tài khoản Học viên · VirtualLab",
}

export default function RegisterPage() {
  return <RegisterForm />
}
