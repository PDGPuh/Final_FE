import type { Metadata } from "next"
import { Inter, JetBrains_Mono, Source_Serif_4 } from "next/font/google"
import { Providers } from "@/components/providers"
import "@/styles/globals.css"

const sourceSerif4 = Source_Serif_4({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-source-serif-4",
  display: "swap",
})

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
})

export const metadata: Metadata = {
  title: "VirtualLab — Phòng Thí Nghiệm Ảo 3D Sinh Học, Vật Lý & Hóa Học",
  description:
    "Hệ thống phòng thí nghiệm ảo trên nền web với mô hình 3D Sinh học, mô phỏng xác định Vật lý/Hóa học, trợ lý gợi ý lỗi khái niệm AI PhoBERT và blog khoa học.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="vi"
      className={`${sourceSerif4.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
