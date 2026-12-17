import type { Metadata } from "next"
import { OnboardingWelcomeView } from "@/features/m02-library/components/onboarding-welcome-view"

export const metadata: Metadata = {
  title: "Bắt đầu cùng Piko | VirtualLab",
  description:
    "Thiết lập lộ trình phòng thí nghiệm ảo 3D Sinh học, Vật lý và Hóa học cá nhân hóa cùng Piko.",
}

export default function WelcomePage() {
  return <OnboardingWelcomeView />
}
