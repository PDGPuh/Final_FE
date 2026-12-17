# VirtualLab STEM — Interactive 3D Virtual Laboratory Web Frontend (`SP27SE068`)

> Web-based Virtual Laboratory frontend for **Biology 3D Models**, **Deterministic Physics & Chemistry Simulations**, **Vietnamese AI Misconception Coach (Piko / PhoBERT)**, **Class Assessment & Rubric Grading**, **Gamification XP Ledger**, and **Moderated Scientific Blog**.

[![Next.js](https://img.shields.io/badge/Next.js-16.5-111827?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3-0F766E?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9_Strict-1D4ED8?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0284C7?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F_v9-146C43?style=flat-square&logo=threedotjs)](https://threejs.org/)
[![Vitest](https://img.shields.io/badge/Vitest-32_Unit_Tests-15803D?style=flat-square&logo=vitest)](https://vitest.dev/)

---

## Tổng quan Dự án

**VirtualLab** (mã đặc tả **SP27SE068 v1.2**) là nền tảng phòng thí nghiệm ảo trên nền Web phục vụ dạy và học Khoa học Tự nhiên (Sinh học, Vật lý, Hóa học) với thiết kế **Sunlit Open-Air Science Lab** (nền sáng `#FAF9F5`, tương phản cao WCAG AA, kiểm soát chống AI-slop bằng CI script), linh thú trợ giảng nguyên bản **Piko**, và kiến trúc **Contract-First API** cho phép chạy độc lập bằng `MockApiAdapter` hoặc chuyển thẳng sang Backend thật qua biến môi trường.

- **61 trang nghiệp vụ + trang 404 tùy chỉnh** (**62 routes** Next.js App Router) phủ trọn **10 phân hệ (`M01`–`M10`)** và **6 vai trò RBAC (`R01`–`R06` + vai trò kép `R03+R04`)**.
- **6 bài thí nghiệm chuẩn hóa** kèm ảnh mẫu PBR tách nền trong suốt (`public/images/specimens/*.webp`):
  - **Sinh học 3D:** `BIO01` (Tế bào động vật 3D — 6 bào quan), `BIO02` (Tế bào thực vật 3D — 8 cấu trúc, phân tách 3 bào quan đặc trưng thực vật).
  - **Vật lý mô phỏng xác định:** `PHY01` (Định luật Ohm `I = U / R`, đồ thị I–U), `PHY02` (Con lắc đơn lý tưởng góc nhỏ `T = 2π√(L/g)`, kéo thả trực tiếp & thanh năng lượng `E_đ`/`E_t`).
  - **Hóa học mô phỏng xác định:** `CHE01` (pH dung dịch axit/bazơ mạnh ở 25 °C, thang màu chỉ thị liên tục pH 1–14), `CHE02` (Pha loãng dung dịch bảo toàn số mol `C₁V₁ = C₂V₂`).
- **Trợ lý Piko AI, Dropdown tìm kiếm & Spotlight Coachmark Tour:** Hỗ trợ phân tích lỗi khái niệm tiếng Việt (`PhoBERT` pilot, ngân sách 256 token, 7 `reason_code`, tuyệt đối không chấm điểm thay giảng viên), Hỏi đáp học liệu RAG có trích dẫn nguồn, thanh tìm kiếm inline dropdown (`⌘K`), luồng Onboarding `/welcome` 10 bước, Spotlight Tour chiếu sáng từng vùng giao diện thật qua 1 nút `?` duy nhất trên header, và Tạp chí Khoa học (`/blog`) gắn mẫu vật 3D kèm tóm tắt nhanh 30 giây cùng Piko.

> **Đối chiếu chi tiết những gì ĐÃ KHỚP SRS và những gì CHƯA CÓ / ĐANG CHỜ BACKEND:**
> Xem tài liệu chuyên sâu tại [**`docs/SRS_PARITY_AND_STATUS.md`**](./docs/SRS_PARITY_AND_STATUS.md).

---

## Tóm tắt Trạng thái Khớp Đặc tả (Quick Matrix)

| Hạng mục | Trạng thái trên FE | Ghi chú nhanh |
| :--- | :---: | :--- |
| **10 phân hệ (`M01`–`M10`), 62 App Router routes, 6 vai trò (`R01`–`R06`)** | **Đã có & Khớp SRS** | Đầy đủ luồng Khách, Học viên, Giảng viên, Biên tập, Admin, AI Ops |
| **4 lõi toán mô phỏng (`PHY01`, `PHY02`, `CHE01`, `CHE02`)** | **Đã có & Khớp SRS** | Pure TypeScript không phụ thuộc React, sai số Golden Vector `< 1e-6` |
| **Phòng Lab Sinh học 3D (`BIO01`, `BIO02`) + 2D Fallback + Blind Quiz** | **Đã có (Procedural 3D)** | Chạy WebGL Three.js + phím điều khiển `NFR10`; sẵn sàng cắm file `.glb` y sinh thật |
| **Bảo mật FE, RBAC tách quyền (`CLASS` ≠ `PUBLIC`), Sổ cái XP nối chuỗi** | **Đã có & Khớp SRS** | `DOMPurify`, kiểm tra magic-bytes ảnh, tách tác giả ≠ người duyệt, `X-Idempotency-Key` |
| **Trợ lý Piko AI (`UC18`/`UC19`), Onboarding `/welcome`, Tutorial 5 bước** | **Đã có (Mock AI)** | Đủ 7 `reason_code` & fault switches; đang chờ nối dịch vụ PhoBERT & RAG thật |
| **Tích hợp Backend API thật, Auth JWT/Cookie & Lưu trữ CSDL** | **Chưa kết nối (Mock Mode)** | Đã dựng sẵn `LiveApiAdapter` cho 50+ endpoint; cần bổ sung Auth/Studio CRUD endpoints khi có BE |
| **CI Playwright E2E tự động & File `.glb` Production** | **Chưa có** | Hiện có 32 Vitest unit tests + Anti-AI-Slop CI script; chưa có workflow E2E trong GitHub Actions |

---

## Kiến trúc Công nghệ & Thư mục

### Tech Stack
- **Framework:** Next.js `16.5.2` (App Router, Turbopack), React `19.3.1`, TypeScript `5.9.3` (`strict: true`, `noUncheckedIndexedAccess: true`)
- **UI & Motion:** Tailwind CSS v4, Radix UI primitives, `lucide-react`, `framer-motion` (tôn trọng `prefers-reduced-motion` / `NFR18`), `cmdk`, `sonner`
- **3D & Data Viz:** `three`, `@react-three/fiber` v9, `@react-three/drei` v10, `recharts` v3, `@tanstack/react-table` v8
- **State, Forms & Security:** `@tanstack/react-query` v5, `zustand` v5, `react-hook-form` + `zod` v4, `isomorphic-dompurify`
- **Quality & Testing:** `vitest` v5 + Testing Library, `eslint` v9 + `eslint-plugin-boundaries`, custom `scripts/check-anti-slop.mjs`

### Cấu trúc Thư mục Chính

```text
.
├── docs/
│   └── SRS_PARITY_AND_STATUS.md   # Ma trận đối chiếu chi tiết Đã khớp vs. Chưa có / API Contract
├── public/images/
│   ├── auth-lab-backdrop.jpg      # Ảnh nền phòng thí nghiệm cho màn hình Đăng nhập/Đăng ký
│   └── specimens/*.webp           # 6 mẫu vật 3D PBR tách nền trong suốt cho 6 bài Lab
├── scripts/
│   └── check-anti-slop.mjs        # Cổng kiểm định Anti-AI-Slop v2 (cấm pastel slop, rounded quá mức, v.v.)
├── src/
│   ├── app/                       # 8 Route Groups: (public), (welcome), (auth), (learner), (instructor), (studio), (ai-ops), (admin)
│   ├── components/                # Layout shells, Piko Mascot, Student Tutorial Modal, UI & Domain Particles
│   ├── engines/
│   │   ├── sim/                   # Lõi toán Vật lý/Hóa học thuần TypeScript (cấm import React/DOM qua ESLint)
│   │   └── bio3d/                 # Danh mục bào quan, registry structure_id ↔ mesh_node_id, kiểm tra WebGL
│   ├── features/
│   │   ├── m01-auth-rbac/         # Đăng nhập/Đăng ký sliding card, Hồ sơ, Quản trị người dùng & Audit Log
│   │   ├── m02-library/           # Landing, Onboarding /welcome, Thư viện 6 Lab, Hướng dẫn chi tiết
│   │   ├── m03-lab-workbench/     # Phòng Lab 3D Sinh học, Vật lý, Hóa học, Phiên lưu & Đối chiếu mốc đo
│   │   ├── m04-classes/           # Lớp học học viên & Studio tạo lớp/nhiệm vụ cho giảng viên
│   │   ├── m05-assessment/        # Nộp báo cáo, Trắc nghiệm, Chấm Rubric chia đôi & Phân tích lớp
│   │   ├── m06-authoring/         # Biên soạn bài Lab, Ánh xạ 3D, Golden Reference & Hàng đợi thẩm định
│   │   ├── m07-ai-coach-ops/      # Trợ lý Piko AI (PhoBERT + RAG) & AI Ops Studio (Datasets/Training/Models)
│   │   ├── m08-issues/            # Báo cáo sự cố theo ngữ cảnh, Phiếu của tôi & Bảng phân loại Admin
│   │   ├── m09-gamification/      # Huy hiệu điêu khắc, Sổ cái XP, Chuỗi ngày, Thử thách, Xếp hạng & Đối soát
│   │   └── m10-blog/              # Blog khoa học, Trình soạn thảo, Kiểm duyệt bài/bình luận & Danh mục
│   ├── hooks/                     # Custom React hooks (auth, server clock, queries)
│   ├── lib/
│   │   ├── api/                   # VirtualLabApiClient contracts, MockApiAdapter & LiveApiAdapter
│   │   ├── ai/                    # Bộ đếm ngân sách 256 token cho PhoBERT
│   │   ├── rbac/                  # Kiểm tra vai trò, scoped permissions (CLASS vs GLOBAL) & tách quyền duyệt
│   │   └── security/              # DOMPurify sanitizer & trình kiểm định magic-bytes tệp tải lên
│   └── stores/                    # Zustand stores (dev-role persona, lab workbench, user preferences)
└── tests/unit/                    # 5 bộ kiểm thử Vitest (32 test cases)
```

> **Kiểm soát ranh giới kiến trúc (`eslint.config.mjs`):**
> `eslint-plugin-boundaries` chặn tuyệt đối tầng dùng chung (`components/ui`, `lib`, `stores`, `hooks`, `engines`) import ngược từ `features/` hoặc `app/`, đồng thời giữ `src/engines/sim` thuần TypeScript không phụ thuộc React/Next/Three để đảm bảo đối xứng công thức Client–Server.

---

## Hướng dẫn Chạy Dự án (Quick Start)

### 1. Yêu cầu môi trường
- **Node.js** `>= 20.x` (khuyến nghị Node 22 LTS)
- **npm** `>= 10.x`

### 2. Cài đặt & Cấu hình biến môi trường

```bash
npm install
cp .env.example .env.local
```

Nội dung mặc định trong `.env.example`:

```env
NEXT_PUBLIC_API_MODE=mock
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
NEXT_PUBLIC_APP_TIMEZONE=Asia/Ho_Chi_Minh
```

### 3. Khởi chạy máy chủ phát triển

```bash
npm run dev
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000) (hoặc [http://localhost:3000/welcome](http://localhost:3000/welcome) để trải nghiệm luồng khởi động cùng Piko).

### 4. Chế độ Chuyển Vai trò & Giả lập Lỗi (Mock Mode)
Khi `NEXT_PUBLIC_API_MODE=mock`, nút **Dev Role Switcher** ở góc dưới màn hình cho phép chuyển tức thì giữa **7 tài khoản mẫu** (`R01 Khách`, `R02 Học viên`, `R03 Giảng viên`, `R04 Biên tập`, `R03+R04 Vai trò kép`, `R05 Quản trị viên`, `R06 AI Ops`) và bật/tắt **6 công tắc giả lập sự cố** (`AI MODEL_UNAVAILABLE`, `LOW_CONFIDENCE`, `POLICY_BLOCKED`, `XP_WORKER_PENDING`, `NETWORK_SUBMIT_DROP`, `CLASS_REVOKED`) để kiểm thử các kịch bản nghiệm thu `AT01`–`AT24`.

### 5. Chuyển sang Backend thật (`Live Mode`)
Đặt `NEXT_PUBLIC_API_MODE=live` và `NEXT_PUBLIC_API_BASE_URL=<url-backend>` trong `.env.local`. Ứng dụng sẽ tự động dùng [`src/lib/api/live-adapter.ts`](./src/lib/api/live-adapter.ts), tự động gửi `credentials: "include"`, `X-Idempotency-Key`, đọc `X-Server-Time` để đồng bộ đồng hồ máy chủ và ẩn thanh chuyển vai trò demo.

---

## Cổng Kiểm định Chất lượng (Quality Gates)

Chạy toàn bộ các lệnh dưới đây trước khi mở Pull Request:

```bash
npm run typecheck        # Kiểm tra TypeScript strict (tsc --noEmit)
npm run lint             # ESLint + kiểm tra ranh giới kiến trúc (eslint-plugin-boundaries)
npm run check:anti-slop  # Quét quy tắc UI Anti-AI-Slop trên toàn bộ src/
npm run test:unit        # Chạy 32 bài unit test Vitest (Golden Vectors, RBAC, XP Ledger, Bio Registry, Security)
npm run build            # Kiểm tra build production toàn bộ 62 App Router routes
```

---

## Tài liệu Liên quan

- [**`docs/SRS_PARITY_AND_STATUS.md`**](./docs/SRS_PARITY_AND_STATUS.md) — Bảng đối chiếu đầy đủ **Đã khớp SRS (`M01`–`M10`, `UC01`–`UC50`, `BR01`–`BR47`, `AT01`–`AT24`)**, danh sách **Chưa có / Đang chạy Mock**, và **Danh mục REST API Contract** chờ Backend tích hợp.
