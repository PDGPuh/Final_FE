<div align="center">

# VirtualLab — Interactive 3D STEM Virtual Laboratory

**Web Frontend cho Hệ thống Phòng thí nghiệm ảo `SP27SE068`**
*Mô hình Sinh học 3D · Mô phỏng Vật lý & Hóa học xác định · Trợ lý AI Piko (PhoBERT & RAG) · Lớp học & Chấm Rubric · Sổ cái XP · Tạp chí Khoa học*

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-111827?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-0F766E?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9_Strict-1D4ED8?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0284C7?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Three.js](https://img.shields.io/badge/Three.js-R3F_v9-146C43?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vitest](https://img.shields.io/badge/Unit_Tests-32%2F32_Passed-15803D?style=flat-square&logo=vitest&logoColor=white)](https://vitest.dev/)
[![Routes](https://img.shields.io/badge/App_Router-62_Routes-374151?style=flat-square)](#kiến-trúc-hệ-thống)

[Giao diện thực tế](#giao-diện-thực-tế) · [6 Phòng thí nghiệm](#6-phòng-thí-nghiệm-chuẩn-hóa) · [Kiến trúc](#kiến-trúc-hệ-thống) · [Cài đặt nhanh](#cài-đặt--khởi-chạy-nhanh) · [Tài khoản Demo](#tài-khoản-demo-7-vai-trò-rbac) · [Đối chiếu SRS](#đối-chiếu-đặc-tả-srs-đã-khớp-vs-chưa-có) · [Kiểm định](#cổng-kiểm-định-chất-lượng)

<br />

<img src="./docs/screenshots/01-landing-hero.png" alt="VirtualLab Landing Page — Sunlit Open-Air Science Lab với 4 mẫu vật 3D PBR" width="100%" />

</div>

---

## Tổng quan

**VirtualLab (`SP27SE068`)** là ứng dụng Frontend thế hệ mới phục vụ thực hành Khoa học Tự nhiên trên trình duyệt (**Sinh học 3D, Vật lý, Hóa học**), thiết kế theo ngôn ngữ **Sunlit Open-Air Science Lab** (nền sáng `#FAF9F5`, tương phản cao chuẩn WCAG AA, không AI-slop) kết hợp nhịp điệu tương tác trực quan, linh thú trợ giảng nguyên bản **Piko** và kiến trúc **Contract-First API** cho phép chạy độc lập bằng `MockApiAdapter` hoặc chuyển trực tiếp sang Backend thật qua biến môi trường.

### Điểm nhấn Sản phẩm
- **Đầy đủ 10 phân hệ nghiệp vụ (`M01`–`M10`):** Phủ trọn **62 tuyến trang** Next.js App Router (`61` trang + trang `404` tùy chỉnh) và **6 vai trò RBAC** (`R01`–`R06` + vai trò kép `R03+R04`) với 10 cờ quyền theo phạm vi `GLOBAL` / `CLASS`.
- **6 bài thí nghiệm chuẩn hóa + 6 mẫu vật 3D PBR tách nền:** 2 phòng Lab Sinh học 3D WebGL (`BIO01`, `BIO02`, có chế độ Kiểm tra ẩn nhãn và fallback 2D), 2 phòng mô phỏng Vật lý (`PHY01`, `PHY02`) và 2 phòng mô phỏng Hóa học (`CHE01`, `CHE02`) có lõi toán thuần TypeScript sai số `< 1e-6`.
- **Trợ lý Piko AI có ranh giới sư phạm minh bạch:** Kiểm tra lập luận tiếng Việt (PhoBERT pilot, giới hạn 256 token, 7 `reason_code`, tuyệt đối không chấm điểm thay giảng viên) và Hỏi đáp học liệu RAG có trích dẫn nguồn bài học.
- **Trải nghiệm tinh gọn & chủ động:** Thanh tìm kiếm **inline dropdown (`⌘K`)** bám ngay dưới header, hệ thống **Spotlight Coachmark Tour** cắt sáng vùng giao diện thật kèm chú thích Piko qua 1 nút `?` duy nhất, luồng Onboarding `/welcome` 10 bước và **Tạp chí Khoa học (`/blog`)** gắn mẫu vật 3D + Tóm tắt 30 giây cùng Piko.

---

## Giao diện Thực tế

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/02-lab-library-search.png" alt="Thư viện 6 phòng Lab 3D và Dropdown tìm kiếm inline" width="100%" />
      <p align="center"><strong>Thư viện 6 phòng Lab &amp; Tìm kiếm Inline Dropdown (<code>⌘K</code>)</strong><br /><sub>6 mẫu vật 3D PBR, lọc phân môn lò xo mượt, tìm nhanh không bật cửa sổ popup.</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="./docs/screenshots/03-lab-workbench-piko-tour.png" alt="Phòng thí nghiệm Hóa học CHE01 và Spotlight Coachmark Tour" width="100%" />
      <p align="center"><strong>Phòng thí nghiệm &amp; Spotlight Coachmark Tour cùng Piko</strong><br /><sub>SVG mask cắt sáng đúng vùng giao diện thật kèm thẻ chú thích mũi tên bên cạnh.</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <img src="./docs/screenshots/04-science-journal-blog.png" alt="Tạp chí Khoa học Blog 3D với Featured Hero và lưới mẫu vật 3D" width="100%" />
      <p align="center"><strong>Tạp chí Khoa học (<code>/blog</code>) — Featured Editorial Hero &amp; Lưới mẫu vật 3D</strong><br /><sub>Bố cục tạp chí bất đối xứng, nút lưu nhanh trên thẻ, thanh tiến độ đọc &amp; Tóm tắt 30 giây cùng Piko.</sub></p>
    </td>
  </tr>
</table>

---

## 6 Phòng Thí nghiệm Chuẩn hóa

| Mã bài | Tên thí nghiệm | Phân môn | Mô hình / Công thức lõi | Trợ lý AI | Khách (`R01`) | Tuyến trang |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- |
| **`BIO01`** | Tế bào động vật 3D | Sinh học 3D | WebGL 360° · 6 bào quan · Cắt lớp & Cô lập | PhoBERT + RAG | Dùng thử tự do | `/labs/BIO01/bio-3d` |
| **`BIO02`** | Tế bào thực vật 3D | Sinh học 3D | WebGL 360° · 8 cấu trúc (3 đặc trưng thực vật) | PhoBERT + RAG | Cần đăng nhập | `/labs/BIO02/bio-3d` |
| **`PHY01`** | Định luật Ohm | Vật lý | `I = U / R` · `P = U · I` · Đồ thị I–U trực tuyến | PhoBERT + RAG | Dùng thử tự do | `/labs/PHY01/physics` |
| **`PHY02`** | Con lắc đơn lý tưởng | Vật lý | `T = 2π√(L / g)` (`θ₀ ≤ 10°`) · Kéo thả góc & `E_đ`/`E_t` | RAG học liệu | Cần đăng nhập | `/labs/PHY02/physics` |
| **`CHE01`** | pH dung dịch lý tưởng | Hóa học | `pH = −log₁₀[H⁺]` ở `25 °C` (`HCl`/`NaOH`, thang màu 1–14) | RAG học liệu | Cần đăng nhập | `/labs/CHE01/chemistry` |
| **`CHE02`** | Pha loãng dung dịch | Hóa học | `C₁ · V₁ = C₂ · V₂` (`0 < V₁ ≤ V₂ ≤ 5,0 L`) · Bảo toàn mol | RAG học liệu | Cần đăng nhập | `/labs/CHE02/chemistry` |

---

## Kiến trúc Hệ thống

### Luồng phụ thuộc & Tách lớp (Enforced by `eslint-plugin-boundaries`)

```mermaid
flowchart LR
  subgraph UI["App Router · 8 Route Groups (62 Routes)"]
    R_PUB["(public) · (welcome) · (auth)"]
    R_LRN["(learner) · Classes · Achievements"]
    R_STF["(instructor) · (studio) · (ai-ops) · (admin)"]
  end

  subgraph FEAT["Feature Modules (src/features/m01 .. m10)"]
    M_CORE["M01 Auth · M02 Library · M03 Workbenches"]
    M_EDU["M04 Classes · M05 Rubric · M06 Authoring"]
    M_OPS["M07 AI Coach & Ops · M08 Issues · M09 XP · M10 Blog"]
  end

  subgraph SHARED["Shared Core (Zero Upward Imports)"]
    ENG_SIM["src/engines/sim\nPure TS Math (< 1e-6)"]
    ENG_BIO["src/engines/bio3d\nStructure Registry & WebGL"]
    SEC["src/lib/rbac & security\nDOMPurify · Magic-Bytes · Scopes"]
  end

  subgraph API["Contract-First Data Layer (src/lib/api)"]
    CLIENT["VirtualLabApiClient Interface"]
    MOCK["MockApiAdapter\n(NEXT_PUBLIC_API_MODE=mock)"]
    LIVE["LiveApiAdapter\n(NEXT_PUBLIC_API_MODE=live)"]
  end

  UI --> FEAT
  FEAT --> SHARED
  FEAT --> CLIENT
  CLIENT --> MOCK
  CLIENT --> LIVE
```

> **Kỷ luật kiến trúc tự động (`eslint.config.mjs`):**
> - Tầng dùng chung (`components/ui`, `hooks`, `lib`, `stores`, `engines`) **bị cấm import ngược** từ `features/` hoặc `app/`.
> - `src/engines/sim` **bị cấm import** `react`, `react-dom`, `next/*`, `three` để giữ lõi toán mô phỏng thuần TypeScript, đảm bảo đối xứng công thức Client–Server.

### Công nghệ Chính

| Nhóm | Công nghệ & Phiên bản |
| :--- | :--- |
| **Core Framework** | Next.js `16.5.2` (App Router, Turbopack), React `19.3.1`, TypeScript `5.9.3` (`strict`, `noUncheckedIndexedAccess`) |
| **Styling & Motion** | Tailwind CSS `v4`, Radix UI Primitives, `lucide-react`, `framer-motion` (tôn trọng `prefers-reduced-motion` / `NFR18`), `sonner` |
| **3D & Data Visualization** | `three`, `@react-three/fiber` `v9`, `@react-three/drei` `v10`, `recharts` `v3`, `@tanstack/react-table` `v8` |
| **Data, State & Security** | `@tanstack/react-query` `v5`, `zustand` `v5`, `react-hook-form` + `zod` `v4`, `isomorphic-dompurify` |
| **Testing & Guardrails** | `vitest` `v5` + Testing Library, `eslint` `v9` + `eslint-plugin-boundaries`, `scripts/check-anti-slop.mjs` |

<details>
<summary><strong>Xem cấu trúc thư mục đầy đủ của dự án</strong></summary>

```text
.
├── docs/
│   ├── SRS_PARITY_AND_STATUS.md      # Ma trận đối chiếu chi tiết SRS & REST API Contract
│   └── screenshots/                  # 4 ảnh chụp giao diện thực tế dùng cho tài liệu
├── public/images/
│   ├── auth-lab-backdrop.jpg         # Ảnh nền phòng thí nghiệm cho màn hình Auth Sliding Card
│   └── specimens/*.webp              # 6 mẫu vật 3D PBR tách nền trong suốt (21–51 KB/ảnh)
├── scripts/
│   └── check-anti-slop.mjs           # Cổng kiểm định Anti-AI-Slop v2 trên toàn bộ src/
├── src/
│   ├── app/                          # 8 Route Groups: (public), (welcome), (auth), (learner), (instructor), (studio), (ai-ops), (admin)
│   ├── components/
│   │   ├── layout/                   # PublicHeader, HeaderSearchDropdown, StudentAppTutorialModal (Spotlight Tour), StudioSidebarRail, RoleGuard
│   │   ├── mascot/                   # PikoMascot nguyên bản (6 biểu cảm, theo dõi con trỏ chuột)
│   │   ├── motion/                   # Bộ preset chuyển động lò xo chuẩn & hook reduced-motion
│   │   └── ui/                       # Radix UI primitives, StudioFormPrimitives & 12 Domain Particles
│   ├── engines/
│   │   ├── sim/                      # Lõi toán PHY01, PHY02, CHE01, CHE02 & Golden Reference Vectors
│   │   └── bio3d/                    # Dữ liệu bào quan BIO01/BIO02, structure_id ↔ mesh_node_id, kiểm tra WebGL
│   ├── features/                     # 10 module nghiệp vụ m01-auth-rbac .. m10-blog
│   ├── hooks/                        # useAuth, useIdempotencyKey, useServerClock, useWebglFps
│   ├── lib/                          # API contracts + Mock/Live adapters, RBAC scopes, Token budget, DOMPurify, Magic-bytes
│   └── stores/                       # Zustand stores (dev-role persona, lab workbench, user preferences)
└── tests/unit/                       # 5 bộ unit test Vitest (32 test cases)
```

</details>

---

## Cài đặt & Khởi chạy Nhanh

### 1. Yêu cầu môi trường
- **Node.js** `>= 20.x` *(khuyến nghị Node 22 LTS)*
- **npm** `>= 10.x`

### 2. Clone & Cài đặt phụ thuộc

```bash
git clone https://github.com/PDGPuh/Final_FE.git
cd Final_FE
npm install
cp .env.example .env.local
```

### 3. Biến môi trường (`.env.local`)

| Biến môi trường | Mặc định (`.env.example`) | Mô tả |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_MODE` | `mock` | `mock` để chạy độc lập không cần Backend; đổi sang `live` để kết nối API thật |
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | URL gốc của Backend REST API khi `NEXT_PUBLIC_API_MODE=live` |
| `NEXT_PUBLIC_APP_TIMEZONE` | `Asia/Ho_Chi_Minh` | Múi giờ chuẩn hiển thị hạn nộp bài và tính chuỗi ngày học |

### 4. Khởi chạy máy chủ phát triển

```bash
npm run dev
```

Mở trình duyệt tại **[http://localhost:3000](http://localhost:3000)** *(hoặc `/welcome` để trải nghiệm luồng khởi động cùng Piko, `/labs` cho thư viện 6 bài Lab, `/blog` cho Tạp chí Khoa học)*.

### 5. Kết nối sang Backend thật (`Live Mode`)
Đổi `NEXT_PUBLIC_API_MODE=live` và `NEXT_PUBLIC_API_BASE_URL=<backend-url>` trong `.env.local`:
- Ứng dụng tự chuyển từ `MockApiAdapter` sang [`src/lib/api/live-adapter.ts`](./src/lib/api/live-adapter.ts).
- Tự động gửi `credentials: "include"`, `X-Idempotency-Key`, đọc `X-Server-Time` để đồng bộ đồng hồ máy chủ và ẩn bảng chuyển vai trò demo.

---

## Tài khoản Demo (7 Vai trò RBAC)

Trong `mock` mode, bấm nút **Dev Role Switcher** ở góc dưới phải màn hình để chuyển tức thì giữa 7 vai trò (hoặc đăng nhập nhanh tại `/auth/login`):

| Vai trò | Nhân vật mẫu | Email | Tuyến mặc định | Phạm vi quyền nổi bật |
| :--- | :--- | :--- | :--- | :--- |
| **`R01`** Khách | Khách tham quan | *(chưa đăng nhập)* | `/` | Dùng thử tự do `BIO01` & `PHY01`; đọc Blog `PUBLIC` |
| **`R02`** Học viên | Nguyễn Minh Anh | `minhanh.nguyen@student.edu.vn` | `/labs` | Đủ 6 Lab, lưu phiên, ghi mốc đo, nộp báo cáo, lớp `VL10-A1`, XP & Blog |
| **`R03`** Giảng viên | TS. Trần Quốc Bảo | `quocbao.tran@faculty.edu.vn` | `/instructor/classes` | Tạo lớp, giao bài, chấm Rubric chia đôi, phân tích lớp, thử thách, duyệt Blog lớp |
| **`R04`** Biên tập viên | Lê Thu Hà | `thuha.le@content.edu.vn` | `/studio/lessons` | Soạn bài Lab, ánh xạ `.glb`, Golden Test, kho câu hỏi, duyệt học liệu & Blog công khai |
| **`R03+R04`** Vai trò kép | TS. Hoàng Lan | `hoanglan.du@faculty.edu.vn` | `/studio/reviews` | Kiểm chứng tách quyền độc lập (`reviewer ≠ author` — `BR16`, `AT10`) |
| **`R05`** Quản trị viên | Phạm Đức Huy | `duchuy.pham@admin.edu.vn` | `/admin/users` | Quản trị RBAC/Audit Log, xử lý sự cố, đối soát sổ cái XP, kiểm duyệt Blog toàn hệ thống |
| **`R06`** AI Ops | Vũ Hoàng Nam | `hoangnam.vu@ai.edu.vn` | `/ai-ops/models` | Quản lý Datasets/Leakage, biểu đồ Training, kích hoạt/thu hồi phiên bản PhoBERT |

<details>
<summary><strong>Xem 6 công tắc Giả lập Sự cố (Fault Simulator) phục vụ kiểm thử AT01–AT24</strong></summary>

Ngay trong menu **Dev Role Switcher**, có 6 công tắc bật/tắt lỗi thời gian thực để kiểm chứng toàn bộ luồng suy giảm an toàn:
1. **`AI MODEL_UNAVAILABLE`** — Giả lập dịch vụ PhoBERT/RAG tạm gián đoạn (`AT16`).
2. **`AI LOW_CONFIDENCE`** — Giả lập mô hình AI từ chối trả lời khi độ tin cậy thấp (`AT17`).
3. **`AI POLICY_BLOCKED`** — Giả lập chặn yêu cầu ngoài phạm vi sư phạm / giải bài hộ (`AT18`).
4. **`XP_WORKER_PENDING`** — Giả lập trạng thái bảng xếp hạng `Tạm tính` khi worker XP đang đồng bộ (`AT15`).
5. **`NETWORK_SUBMIT_DROP`** — Giả lập rớt mạng khi nộp báo cáo để kiểm chứng nút chống nộp trùng `X-Idempotency-Key` (`AT11`).
6. **`CLASS_REVOKED`** — Giả lập thu hồi tư cách thành viên lớp `VL10-A1` tức thì (chặn Blog nội bộ lớp & bảng xếp hạng lớp — `AT21`).

</details>

---

## Đối chiếu Đặc tả SRS: Đã khớp vs. Chưa có

> **Xem bảng đối chiếu chi tiết từng phân hệ (`M01`–`M10`), 50 UCs, 47 BRs, 24 ATs và danh mục 50+ REST API endpoints tại:**
> [**`docs/SRS_PARITY_AND_STATUS.md`**](./docs/SRS_PARITY_AND_STATUS.md)

| Hạng mục | Trạng thái FE | Chi tiết tóm tắt |
| :--- | :---: | :--- |
| **10 phân hệ (`M01`–`M10`), 62 routes, 6 vai trò RBAC (`R01`–`R06`)** | **Đã khớp SRS** | Đầy đủ luồng nghiệp vụ, tách quyền `CLASS ≠ PUBLIC`, tách `reviewer ≠ author` |
| **4 lõi toán mô phỏng (`PHY01`, `PHY02`, `CHE01`, `CHE02`)** | **Đã khớp SRS** | Pure TypeScript, đối chiếu Golden Vectors `< 1e-6`, định dạng SI chuẩn |
| **Phòng Lab Sinh học 3D (`BIO01`, `BIO02`) + 2D Fallback + Blind Quiz** | **Đã có (Procedural 3D)** | WebGL R3F, cây phím `NFR10`, ẩn nhãn `UC08`; sẵn sàng cắm file `.glb` y sinh thật |
| **Bảo mật FE (`DOMPurify`, Magic-Bytes, `X-Idempotency-Key`, XP Ledger)** | **Đã khớp SRS** | Chặn giả mạo class HTML, kiểm tra định dạng ảnh thực, sổ cái XP `CREDIT/REVERSAL/RESTORE` |
| **Trợ lý Piko AI (`UC18`/`UC19`), Spotlight Tour & Tạp chí Khoa học 3D** | **Đã có (Mock AI)** | Đủ 7 `reason_code`, ngân sách 256 token; đang chờ nối dịch vụ PhoBERT & RAG thật |
| **Auth JWT/HttpOnly Cookie, Lưu trữ PostgreSQL & Studio CRUD Live API** | **Chưa kết nối BE** | `LiveApiAdapter` đã dựng sẵn 50+ endpoint; cần bổ sung nhóm Auth & Studio CRUD khi BE sẵn sàng |
| **File `.glb` Y sinh Production & CI Playwright E2E tự động** | **Chưa có** | Hiện dùng Procedural 3D mesh + 6 mẫu PBR WebP và 32 Vitest unit tests |

---

## Cổng Kiểm định Chất lượng

Chạy toàn bộ các lệnh dưới đây trước khi tạo hoặc gộp Pull Request:

| Lệnh | Mục đích | Kết quả xác thực hiện tại |
| :--- | :--- | :---: |
| `npm run typecheck` | Kiểm tra TypeScript strict (`tsc --noEmit`) | **PASS (`0` lỗi)** |
| `npm run lint` | ESLint 9 + kiểm soát ranh giới kiến trúc (`eslint-plugin-boundaries`) | **PASS (`0` lỗi, `0` cảnh báo)** |
| `npm run check:anti-slop` | Quét bộ quy tắc UI Anti-AI-Slop v2 trên toàn bộ `src/` | **PASS (`0` vi phạm / `203` tệp)** |
| `npm run test:unit` | Chạy 5 bộ unit test Vitest (Golden Vectors, RBAC, Security, XP Ledger, Bio) | **PASS (`32/32` tests)** |
| `npm run build` | Biên dịch production Next.js Turbopack toàn bộ 62 App Router routes | **PASS (`62/62` routes)** |

### Quy ước Đóng góp (Git Hygiene)
- Tạo nhánh riêng theo mục tiêu (`feat/...`, `fix/...`, `docs/...`), **không commit trực tiếp lên `main`**.
- Viết commit theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/) bằng tiếng Anh (`feat(web): ...`, `fix(ui): ...`, `docs(readme): ...`).
- Tuyệt đối không commit `.env`, `.env.local`, dữ liệu dump hoặc bí mật cá nhân (`.gitignore` đã chặn sẵn).

---

<div align="center">
  <sub><strong>VirtualLab Frontend (`SP27SE068`)</strong> · Built with Next.js 16, React 19, Three.js &amp; Tailwind CSS v4 · <a href="./docs/SRS_PARITY_AND_STATUS.md">SRS Parity &amp; API Contract</a></sub>
</div>
