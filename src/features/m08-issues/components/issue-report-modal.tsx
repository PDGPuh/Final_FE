"use client"

import * as React from "react"
import Link from "next/link"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { AlertCircle, CheckCircle2, Flag, Loader2, LogIn } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/hooks/use-auth"
import { getApiClient } from "@/lib/api/client"
import { ApiError, type IssueObjectType, type IssueTicketRecord } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

const OBJECT_TYPE_LABELS_VI: Record<IssueObjectType, string> = {
  LESSON: "Bài thí nghiệm",
  AI_PREDICTION: "Phản hồi AI PhoBERT",
  GAMIFICATION: "Điểm XP & Thành tích",
  BLOG_POST: "Bài viết Khoa học",
  BLOG_COMMENT: "Bình luận Blog",
}

const ISSUE_CATEGORIES_BY_TYPE: Record<IssueObjectType, readonly string[]> = {
  LESSON: [
    "Sai số công thức hoặc đơn vị SI",
    "Lỗi hiển thị mô hình 3D / nhãn bào quan",
    "Nội dung hướng dẫn chưa rõ ràng",
    "Lỗi kỹ thuật khác",
  ],
  AI_PREDICTION: [
    "Gợi ý AI chưa khớp lập luận khoa học",
    "Phân loại nhầm lỗi khái niệm",
    "Báo cáo nội dung phản hồi không phù hợp",
    "Lỗi kỹ thuật dịch vụ AI",
  ],
  GAMIFICATION: [
    "Sai lệch số dư hoặc sổ cái XP",
    "Huy hiệu chưa đồng bộ sau khi hoàn thành",
    "Sai mốc chuỗi ngày học tập",
    "Khác",
  ],
  BLOG_POST: [
    "Thông tin khoa học chưa chính xác",
    "Thiếu nguồn trích dẫn hoặc bản quyền hình ảnh",
    "Nội dung không phù hợp môi trường học đường",
    "Liên kết bài Lab bị lỗi",
  ],
  BLOG_COMMENT: [
    "Ngôn từ không phù hợp",
    "Thông tin sai lệch",
    "Spam hoặc nội dung ngoài chủ đề",
  ],
}

export interface IssueReportTriggerProps {
  objectType: IssueObjectType
  objectId: string
  objectLabel: string
  version?: string
  variant?: "ghost" | "outline" | "link"
}

/**
 * Contextual issue-reporting trigger & accessible Dialog (UC20).
 * Pre-fills target object context and creates a trackable ticket via administration.reportIssue.
 */
export function IssueReportTrigger({
  objectType,
  objectId,
  objectLabel,
  version = "v1.0",
  variant = "ghost",
}: IssueReportTriggerProps) {
  const queryClient = useQueryClient()
  const { isGuest } = useAuth()

  const categories = ISSUE_CATEGORIES_BY_TYPE[objectType]
  const defaultCategory = categories[0] ?? "Lỗi kỹ thuật khác"

  const [open, setOpen] = React.useState(false)
  const [categoryVi, setCategoryVi] = React.useState<string>(defaultCategory)
  const [descriptionVi, setDescriptionVi] = React.useState("")
  const [validationError, setValidationError] = React.useState<string | null>(null)
  const [createdTicket, setCreatedTicket] = React.useState<IssueTicketRecord | null>(null)

  const reportMutation = useMutation({
    mutationFn: () =>
      getApiClient().administration.reportIssue({
        objectType,
        objectId,
        objectVersion: version,
        categoryVi,
        descriptionVi: descriptionVi.trim(),
      }),
    onSuccess: (ticket) => {
      setCreatedTicket(ticket)
      setDescriptionVi("")
      setValidationError(null)
      void queryClient.invalidateQueries({ queryKey: ["issues"] })
      void queryClient.invalidateQueries({ queryKey: ["admin", "issues"] })
      toast.success(`Đã gửi phiếu báo lỗi ${ticket.ticketId}`)
    },
    onError: (err) => {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Không thể gửi phiếu báo lỗi lúc này. Vui lòng thử lại."
      setValidationError(msg)
    },
  })

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      setCategoryVi(defaultCategory)
      setValidationError(null)
      setCreatedTicket(null)
    }
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (descriptionVi.trim().length < 10) {
      setValidationError("Vui lòng mô tả chi tiết tối thiểu 10 ký tự để đội ngũ xử lý nhanh.")
      return
    }
    setValidationError(null)
    reportMutation.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size="sm"
          className={cn(
            variant === "ghost" && "text-muted-foreground hover:text-foreground",
            variant === "link" && "h-auto px-0 py-0 text-xs text-muted-foreground hover:text-foreground",
          )}
        >
          <Flag className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Báo lỗi</span>
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg">
        <DialogHeader>
          <span className="text-xs font-medium text-muted-foreground">
            {OBJECT_TYPE_LABELS_VI[objectType]}
          </span>
          <DialogTitle>Báo cáo sự cố hoặc sai lệch nội dung</DialogTitle>
          <DialogDescription>
            Phiếu báo lỗi sẽ tự động đính kèm mã đối tượng và phiên bản hiện tại để đội ngũ học liệu/kỹ thuật rà soát.
          </DialogDescription>
        </DialogHeader>

        {/* Context metadata summary */}
        <dl className="flex flex-col gap-1.5 rounded-lg border border-border bg-background px-3.5 py-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Đối tượng</dt>
            <dd className="truncate font-medium text-foreground">{objectLabel}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">Mã & Phiên bản</dt>
            <dd className="metric-value text-foreground">
              {objectId} · {version}
            </dd>
          </div>
        </dl>

        {isGuest ? (
          <div className="flex flex-col gap-4 border-t border-border pt-4">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Vui lòng đăng nhập tài khoản VirtualLab để gửi phiếu báo lỗi và theo dõi tiến độ xử lý tại mục <strong className="font-semibold text-foreground">Báo cáo của tôi</strong>.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Đóng
              </Button>
              <Button asChild variant="tactile">
                <Link href="/auth/login" onClick={() => setOpen(false)}>
                  <LogIn className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  <span>Đăng nhập</span>
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : createdTicket ? (
          <div className="flex flex-col gap-4 border-t border-border pt-4">
            <div className="flex items-start gap-3">
              <CheckCircle2
                className="mt-0.5 size-5 shrink-0 text-domain-bio"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-foreground">
                  Đã tiếp nhận phiếu{" "}
                  <span className="metric-value text-primary-text">{createdTicket.ticketId}</span>
                </p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Trạng thái hiện tại: <strong className="text-foreground">Mới gửi</strong>. Bạn có thể xem phản hồi xử lý bất cứ lúc nào trong trang Báo cáo của tôi.
                </p>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Đóng
              </Button>
              <Button asChild variant="default">
                <Link href="/reports/mine" onClick={() => setOpen(false)}>
                  Xem phiếu của tôi
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="issue-category" className="text-xs font-medium text-foreground">
                Phân loại vấn đề
              </label>
              <Select value={categoryVi} onValueChange={setCategoryVi}>
                <SelectTrigger id="issue-category">
                  <SelectValue placeholder="Chọn loại sự cố" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="issue-description" className="text-xs font-medium text-foreground">
                Mô tả chi tiết <span className="text-destructive">*</span>
              </label>
              <Textarea
                id="issue-description"
                rows={4}
                value={descriptionVi}
                onChange={(e) => setDescriptionVi(e.target.value)}
                placeholder="Ghi rõ thông số đang nhập, giá trị mong đợi hoặc chi tiết lỗi hiển thị..."
                required
              />
            </div>

            {validationError ? (
              <p
                role="alert"
                className="flex items-start gap-1.5 text-xs font-medium text-destructive"
              >
                <AlertCircle
                  className="mt-0.5 size-3.5 shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{validationError}</span>
              </p>
            ) : null}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={reportMutation.isPending}
              >
                Hủy
              </Button>
              <Button type="submit" variant="tactile" disabled={reportMutation.isPending}>
                {reportMutation.isPending ? (
                  <Loader2
                    className="size-4 animate-spin motion-reduce:animate-none"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                ) : (
                  <Flag className="size-4" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{reportMutation.isPending ? "Đang gửi..." : "Gửi báo lỗi"}</span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
