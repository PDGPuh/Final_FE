import Link from "next/link"
import { ArrowLeft, Compass } from "lucide-react"
import { PikoMascot } from "@/components/mascot/piko-mascot"
import { Button } from "@/components/ui/button"
import { VirtualLabLogo } from "@/components/ui/virtual-lab-logo"

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-background px-4 py-8 text-foreground sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link
          href="/"
          className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <VirtualLabLogo size="sm" />
        </Link>
        <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
          <Link href="/">
            <ArrowLeft className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
        </Button>
      </header>

      <main className="mx-auto my-12 flex w-full max-w-lg flex-col items-center gap-6 text-center">
        <div className="flex flex-col items-center gap-3">
          <PikoMascot size="lg" mood="curious" interactive />
          <span className="metric-value text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Mã lỗi 404
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Trang này không có trong <em className="text-primary-text">phòng thí nghiệm</em>
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Đường dẫn có thể đã thay đổi hoặc bài thí nghiệm bạn tìm đã được cập nhật phiên bản mới.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Button asChild variant="tactile" size="default">
            <Link href="/labs">
              <Compass className="size-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Mở thư viện 6 bài Lab</span>
            </Link>
          </Button>
          <Button asChild variant="outline" size="default">
            <Link href="/">Về trang chủ</Link>
          </Button>
        </div>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs text-muted-foreground">
        VirtualLab · Phòng thí nghiệm ảo 3D &amp; mô phỏng khoa học
      </footer>
    </div>
  )
}
