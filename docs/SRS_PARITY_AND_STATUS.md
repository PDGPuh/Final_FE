# Báo cáo Đối chiếu Đặc tả SRS & Trạng thái Frontend (`SP27SE068`)

Tài liệu này tổng hợp trung thực mức độ hoàn thiện của mã nguồn Frontend **VirtualLab (`SP27SE068`)** so với đặc tả gốc **SP27SE068 v1.2** — phân tách rõ ràng giữa:
1. **Những gì ĐÃ CÓ & ĐÃ KHỚP SRS** trên Frontend (đã kiểm định bằng unit tests, anti-slop CI và kiểm thử trình duyệt đa độ phân giải).
2. **Những gì CHƯA CÓ / ĐANG CHẠY MOCK** và cần phối hợp Backend / 3D Art / QA Automation hoàn thiện ở giai đoạn tích hợp.
3. **Danh mục REST API Contract** đã dựng sẵn trong `src/lib/api/live-adapter.ts` cùng các endpoint cần bổ sung.

---

## 1. Tổng quan Chỉ số Hiện tại

| Chỉ số | Giá trị hiện tại | Ghi chú |
| :--- | :--- | :--- |
| **Phân hệ nghiệp vụ** | `10 / 10` (`M01`–`M10`) | Phủ trọn kiến trúc FE trong `src/features/m01..m10` |
| **Vai trò & Phân quyền** | `6` vai trò (`R01`–`R06`) + vai trò kép (`R03+R04`) | Có 10 cờ quyền theo phạm vi `GLOBAL` / `CLASS` (`src/lib/rbac/permissions.ts`) |
| **Tuyến trang Next.js App Router** | `62` routes (`61` trang `page.tsx` + `not-found.tsx`) | Biên dịch thành công với `next build` (Turbopack) |
| **Bài thí nghiệm chuẩn hóa** | `6 / 6` (`BIO01`, `BIO02`, `PHY01`, `PHY02`, `CHE01`, `CHE02`) | Có ảnh mẫu PBR WebP tách nền + workbench tương tác trực tiếp |
| **Cổng kiểm thử tự động** | `5 / 5` bộ Vitest (`32` test cases) | Golden Vectors `< 1e-6`, RBAC `AT10/AT19`, DOMPurify, XP Ledger, Bio Registry |
| **Chế độ dữ liệu mặc định** | `NEXT_PUBLIC_API_MODE=mock` | `LiveApiAdapter` đã sẵn sàng cho 50+ endpoint; chưa kết nối BE thật |

---

## 2. Phần A — Những gì ĐÃ CÓ & KHỚP SRS trên Frontend

### 2.1. Ma trận 10 Phân hệ (`M01`–`M10`)

| Module | Phạm vi SRS (UC / BR / AT chính) | Tuyến trang chính đã triển khai | Mức độ khớp FE |
| :--- | :--- | :--- | :---: |
| **M01 — Auth, Hồ sơ & Quản trị RBAC** | `UC01`–`UC04`, `UC32`, `BR01`–`BR04`, `AT01`, `AT10` | `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, `/profile`, `/admin/users` | **UI & Logic Mock: 100%**<br>*(Chưa nối Live Auth API)* |
| **M02 — Landing, Onboarding & Thư viện Lab** | `UC05`–`UC06`, `BR05`, `AT02` | `/`, `/welcome`, `/labs`, `/labs/[labId]`, Command Palette `⌘K`, Tutorial tương tác 5 bước | **100%** |
| **M03 — Phòng Thí Nghiệm 3D & Mô phỏng** | `UC07`–`UC14`, `BR06`–`BR14`, `NFR10`, `MF01`, `AT03`–`AT08` | `/labs/[labId]/bio-3d`, `/labs/[labId]/bio-3d/quiz`, `/labs/[labId]/physics`, `/labs/[labId]/chemistry`, `/sessions`, `/data-compare` | **100%**<br>*(3D hiện dùng Procedural Mesh)* |
| **M04 — Lớp học & Giao Nhiệm vụ** | `UC15`–`UC17`, `UC21`–`UC23`, `BR17`–`BR21`, `AT09`, `AT21` | `/classes`, `/classes/join`, `/classes/[classId]/assignments`, `/instructor/classes`, `/instructor/classes/[classId]/members`, `/instructor/classes/[classId]/assignments/new` | **100%** |
| **M05 — Đánh giá, Trắc nghiệm & Chấm Rubric** | `UC24`–`UC26`, `BR22`–`BR25`, `AT11`–`AT13` | `/assignments/[assignmentId]/submit`, `/assignments/[assignmentId]/quiz`, `/classes/[classId]/results`, `/progress`, `/instructor/grading`, `/instructor/classes/[classId]/grading/[submissionId]`, `/instructor/classes/[classId]/quizzes`, `/instructor/classes/[classId]/analytics` | **100%** |
| **M06 — Biên soạn Học liệu & Thẩm định** | `UC27`–`UC31`, `BR15`–`BR16`, `AT10` | `/studio/lessons`, `/studio/lessons/[id]/edit`, `/studio/lessons/[id]/submit-review`, `/studio/assets-3d`, `/studio/scenarios`, `/studio/quizzes`, `/studio/reviews` | **UI & Workflow: 100%**<br>*(CRUD chi tiết chạy client/mock)* |
| **M07 — Trợ lý Piko AI & AI Ops Studio** | `UC18`–`UC19`, `UC34`–`UC36`, `BR26`–`BR30`, `AT16`–`AT18` | `AiCoachPanel` trong 6 phòng Lab, `/ai-ops/datasets`, `/ai-ops/training`, `/ai-ops/models` | **UI & Guardrails: 100%**<br>*(AI chạy Mock Engine)* |
| **M08 — Báo cáo Sự cố & Xử lý Admin** | `UC20`, `UC33`, `BR31` | Modal báo lỗi ngữ cảnh, `/reports/mine`, `/admin/issues` | **100%** |
| **M09 — Gamification, Sổ cái XP & Thử thách** | `UC37`–`UC43`, `BR32`–`BR35`, `AT14`–`AT15` | `/achievements`, `/achievements/goals`, `/challenges`, `/challenges/[id]`, `/classes/[classId]/leaderboard`, `/instructor/challenges`, `/admin/gamification/rules`, `/admin/gamification/reconcile` | **100%** |
| **M10 — Blog Khoa học & Kiểm duyệt** | `UC44`–`UC50`, `BR36`–`BR47`, `AT19`–`AT24` | `/blog`, `/blog/[slug]`, `/blog/bookmarks`, `/blog/studio`, `/blog/studio/[postId]/edit`, `/blog/studio/[postId]/submit`, `/studio/blog-reviews`, `/studio/blog-comments`, `/studio/blog-taxonomy`, `/admin/blog-moderation` | **100%** |

### 2.2. Các Điểm Kỹ thuật Nổi bật Đã Hoàn thiện

1. **Lõi toán mô phỏng xác định thuần TypeScript (`src/engines/sim/`):**
   - `phy01-ohm.ts`: Định luật Ohm `I = U / R`, công suất `P = U · I`, miền kiểm định an toàn.
   - `phy02-pendulum.ts`: Con lắc đơn góc nhỏ `T = 2π√(L / g)`, kéo thả trực tiếp góc lệch, phân tách động năng/thế năng `E_đ`/`E_t`.
   - `che01-ph.ts`: Tính `pH` / `pOH` cho axit mạnh `HCl` và bazơ mạnh `NaOH` ở `25 °C`, thang màu chỉ thị liên tục pH 1–14.
   - `che02-dilution.ts`: Pha loãng dung dịch `C₁V₁ = C₂V₂`, bảo toàn số mol chất tan, vạch chia thể tích & mật độ hạt chuẩn tỉ lệ.
   - Được khóa bằng `eslint-plugin-boundaries` (không import React/Next/Three) và kiểm thử đối chiếu Golden Vectors sai số `< 1e-6` (`tests/unit/sim-engines.test.ts`).

2. **Phòng Lab Sinh học 3D (`BIO01`, `BIO02`) & Khả năng truy cập (`NFR10`, `MF01`):**
   - Khung cảnh WebGL `@react-three/fiber` hỗ trợ xoay/thu phóng, cắt lớp (cutaway), cô lập bào quan, chuyển nền sáng (`#F2F6F4`) / `Dark Stage` (`#0C1418`), và chiếu nhãn 2D ổn định trên React 19.
   - Cây bào quan điều khiển hoàn toàn bằng bàn phím (`NFR10`), chế độ dự phòng 2D tự động khi thiết bị thiếu WebGL (`MF01`).
   - Bài kiểm tra nhận diện ẩn nhãn (`UC08`, `/labs/[labId]/bio-3d/quiz`): ẩn toàn bộ tên bào quan, khóa Trợ lý AI ngay từ đầu (`AT07`), và loại bỏ đáp án trước khi trả về client (`BR13`).

3. **Bảo mật & Quy tắc Nghiệp vụ Nghiêm ngặt:**
   - **Tách quyền phạm vi (`BR36`, `AT19`):** `hasScopedPermission` chặn tuyệt đối quyền cấp `CLASS` leo thang sang đối tượng `PUBLIC`; `canIndependentlyReview` chặn tác giả tự duyệt bài học, bài blog hoặc bình luận của chính mình kể cả với tài khoản vai trò kép `R03+R04` (`BR16`, `BR43`, `AT10`).
   - **Sandbox Khách (`R01`):** Khóa chặt quyền dùng thử chỉ cho `BIO01` và `PHY01`; chặn nộp bài, lưu phiên, bình luận hoặc truy cập Studio.
   - **Làm sạch nội dung & Tệp tải lên:** `sanitize-html.ts` dùng `isomorphic-dompurify` và loại bỏ thuộc tính `class` chống giả mạo giao diện; `upload-validator.ts` kiểm tra định dạng thực bằng magic-bytes.
   - **Chống nộp trùng & Sổ cái XP bất biến:** `p-idempotent-submit-btn.tsx` sinh `X-Idempotency-Key`; Sổ cái XP ghi nối `CREDIT` / `REVERSAL` / `RESTORE` khi công bố hoặc phúc khảo điểm (`AT14`/`AT15`); Thử thách lớp giữ đúng quy tắc `0 XP thưởng` (chỉ tặng huy hiệu).
   - **Trợ lý Piko AI có biên giới sư phạm rõ ràng:** Kiểm soát ngân sách `256` token (`src/lib/ai/token-budget.ts`), hiển thị đủ 7 mã trạng thái `AiReasonCode`, luôn kèm khuyến cáo không chấm điểm thay giảng viên, và tự mở tab Hỏi đáp học liệu cho các bài chưa bật PhoBERT (`PHY02`, `CHE01`, `CHE02`).

4. **Chất lượng Giao diện & Kiểm định Tự động:**
   - 6 mẫu vật 3D PBR tách nền trong suốt (`public/images/specimens/*.webp`, dung lượng 21–51 KB mỗi ảnh) tích hợp hiệu ứng nghiêng 3D theo con trỏ chuột và bóng đổ nắng tự nhiên.
   - Trình hướng dẫn Spotlight Coachmark trực tiếp trên giao diện (`student-tutorial-modal.tsx`) sử dụng `createPortal` + SVG mask cắt sáng từng vùng giao diện thật (`data-tour`) kèm thẻ chú thích Piko mũi tên trỏ trực tiếp bên cạnh (kích hoạt từ 1 nút `?` duy nhất trên header), kết hợp tìm kiếm inline dropdown `⌘K` và Tạp chí Khoa học (`/blog`) có Featured Hero 3D, thanh tiến độ đọc & tóm tắt nhanh 30 giây cùng Piko.
   - Bộ quy tắc CI chống AI-slop (`scripts/check-anti-slop.mjs`) kiểm duyệt toàn bộ `src/` đạt `0` vi phạm.

---

## 3. Phần B — Những gì CHƯA CÓ / ĐANG CHẠY MOCK (Gap Inventory)

Danh sách dưới đây liệt kê trung thực các phần Frontend hiện **đang giả lập bằng Mock Adapter / Client State** hoặc **chưa tồn tại** và cần triển khai khi tích hợp hệ thống hoàn chỉnh:

### Nhóm P0 — Bắt buộc khi đấu nối Backend thật

1. **Hệ thống Xác thực thật (Real Auth & Session Lifecycle):**
   - Hiện tại các màn hình `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password` chạy trên `useDevRoleStore` + trạng thái mock client (kể cả cách ly tài khoản mới đăng ký `UC01` và đốt token reset 1 lần `UC03`).
   - **Cần làm:** Bổ sung nhóm method `auth` (`login`, `register`, `logout`, `forgotPassword`, `resetPassword`, `refreshSession`) vào `VirtualLabApiClient` (`src/lib/api/contracts/index.ts`) và `LiveApiAdapter`, kết nối cookie `HttpOnly` / JWT và dịch vụ gửi email khôi phục mật khẩu từ Backend.

2. **Triển khai 50+ REST Endpoints Backend & Lưu trữ CSDL (PostgreSQL):**
   - Hiện ứng dụng mặc định chạy `NEXT_PUBLIC_API_MODE=mock` với dữ liệu lưu trong bộ nhớ/localStorage của `MockApiAdapter` (`src/lib/api/mock/mock-adapter.ts`). Tải lại trang hoặc xóa bộ nhớ trình duyệt sẽ đặt lại một phần dữ liệu mock.
   - **Cần làm:** Backend triển khai đủ 8 nhóm endpoint đã định nghĩa trong `src/lib/api/live-adapter.ts` (xem Phần 4 bên dưới) và đồng bộ schema DTO trả về theo `src/lib/api/contracts/index.ts`.

3. **Các Endpoint CRUD nâng cao cho Studio / Authoring / Quiz chưa đấu vào `LiveApiAdapter`:**
   - Hiện các màn hình sau đã hoàn thiện UI, validation và tương tác trên client state nhưng chưa có method tương ứng trong `VirtualLabApiClient` / `LiveApiAdapter`:
     - **M06 Biên tập bài học (`lesson-editor-view.tsx`):** `POST/PATCH /api/v1/studio/lessons` (tạo mới / cập nhật bản nháp bài thí nghiệm).
     - **M06 Ánh xạ 3D (`asset-3d-mapper-view.tsx`):** Upload tệp `.glb` lên Object Storage (S3/GCS/MinIO) và API kiểm định `structure_id ↔ mesh_node_id` ở phía server.
     - **M06 Kịch bản & Golden Test (`scenario-config-view.tsx`):** `PUT /api/v1/studio/scenarios/:labCode` và chạy xác thực Golden Reference trên server.
     - **M05/M06 Ngân hàng câu hỏi & Bài trắc nghiệm lớp (`instructor-assessment-views.tsx`, `learner-assessment-views.tsx`):** API CRUD câu hỏi, đề kiểm tra lớp học và chấm nộp bài trắc nghiệm (`POST /api/v1/assignments/:id/quiz/submit`).
     - **M07 AI Ops Datasets & Training Trigger (`ops-datasets-view.tsx`, `ops-training-view.tsx`):** Upload dataset, chạy kiểm tra rò rỉ dữ liệu (leakage scan) và kích hoạt job huấn luyện thực tế (hiện biểu đồ training được gắn nhãn minh họa UI).

### Nhóm P1 — Dịch vụ AI, Đồng hồ Máy chủ & Tác vụ Nền

4. **Dịch vụ Suy luận PhoBERT & RAG Pipeline thật:**
   - Hiện `predictMisconception` (`UC18`) và `askRagTutor` (`UC19`) trong Mock Mode sử dụng bộ phân tích từ khóa xác định kèm 6 công tắc giả lập sự cố.
   - **Cần làm:** Kết nối AI Inference Service chạy mô hình **PhoBERT** thực tế (áp dụng giới hạn 256 token, ngưỡng độ tin cậy, kiểm tra phạm vi bài pilot) và dịch vụ **RAG** truy xuất trích dẫn từ kho học liệu đã xuất bản.

5. **Đồng hồ Máy chủ (Server-Authoritative Clock) & Background Workers:**
   - `LiveApiAdapter` đã viết sẵn logic đọc header `X-Server-Time` / `Date` để tính `serverOffsetMs`, nhưng ở Mock Mode đồng hồ vẫn dựa theo thời gian máy khách.
   - **Cần làm:** Backend trả header `X-Server-Time` nhất quán, cưỡng chế thời hạn nộp bài (`openAt` / `dueAt` / `closeAt`) phía server, chạy worker tính sổ cái XP bất đồng bộ và tính chuỗi ngày học theo múi giờ chuẩn `Asia/Ho_Chi_Minh`.

6. **Lưu trữ Đối tượng (Object Storage) cho Ảnh Blog & Hồ sơ:**
   - Trình kiểm tra định dạng ảnh magic-bytes (`upload-validator.ts`) đã chạy ở client; cần Backend cung cấp presigned upload URL hoặc multipart upload endpoint kèm quét lại phía server và phân phối qua CDN.

### Nhóm P2 — Tài sản 3D Production & Tự động hóa CI/CD

7. **File Mô hình 3D `.glb` Chuẩn Y sinh cho `BIO01` & `BIO02`:**
   - Hiện `src/features/m03-lab-workbench/bio-3d/bio-cell-scene.tsx` dựng tế bào động vật và tế bào thực vật bằng hình học Three.js procedural (có đầy đủ cắt lớp, chọn bào quan, cô lập, chiếu nhãn và 6–8 bào quan đúng cấu trúc), kết hợp với 6 mẫu vật PBR WebP ở thư viện.
   - **Cần làm:** Bổ sung bộ loader `useGLTF` (Draco/KTX2, ≤ 15 MB/file) để nạp file `.glb` mỹ thuật y sinh chính thức khi đội 3D hoàn thiện, khớp trực tiếp với bảng `meshNodeId` trong `src/engines/bio3d/cell-data.ts`.

8. **GitHub Actions CI & Bộ Kiểm thử Playwright E2E Tự động:**
   - Hiện dự án có `32` unit tests (`Vitest`) và đã kiểm thử trình duyệt trực tiếp qua nhiều độ phân giải (`375×812` → `1920×1080`), nhưng chưa đóng gói thành bộ script `tests/e2e/*.spec.ts` (Playwright) và file `.github/workflows/ci.yml` để chạy tự động trên mỗi Pull Request.

---

## 4. Hợp đồng REST API đã sẵn sàng (`src/lib/api/live-adapter.ts`)

Khi chuyển `NEXT_PUBLIC_API_MODE=live`, Frontend mặc định gọi các nhóm endpoint sau với `credentials: "include"`, `Content-Type: application/json`, `X-Idempotency-Key` (cho các thao tác ghi quan trọng) và đọc `X-Server-Time` từ response headers:

| Nhóm Domain | Endpoints đã đấu sẵn trong `LiveApiAdapter` |
| :--- | :--- |
| **Identity & Admin RBAC** | `GET/PATCH /api/v1/identity/me`, `GET /api/v1/admin/users`, `PATCH /api/v1/admin/users/:userId`, `GET /api/v1/admin/audit-logs` |
| **Learning Content & Review** | `GET /api/v1/lessons`, `GET /api/v1/lessons/:labCode`, `GET /api/v1/studio/reviews`, `POST /api/v1/studio/lessons/:labCode/submit-review`, `POST /api/v1/studio/reviews/:reviewId` |
| **Simulation & Bio 3D** | `GET/POST /api/v1/simulations/trials`, `GET/POST /api/v1/simulations/sessions`, `GET /api/v1/simulations/bio/:labCode/quiz`, `POST /api/v1/simulations/bio/:labCode/quiz/submit` |
| **Classes & Assessment** | `GET/POST /api/v1/classes`, `POST /api/v1/classes/join`, `GET /api/v1/classes/:classId/members`, `PATCH /api/v1/classes/:classId/members/:userId`, `GET /api/v1/assignments`, `POST /api/v1/classes/:classId/assignments`, `POST /api/v1/assignments/:assignmentId/submissions`, `GET /api/v1/submissions`, `POST /api/v1/submissions/:submissionId/grade` |
| **AI Coach & AI Ops** | `POST /api/v1/ai/misconception/predict`, `POST /api/v1/ai/rag/ask`, `GET /api/v1/ai-ops/datasets`, `GET /api/v1/ai-ops/training-runs`, `GET /api/v1/ai-ops/models`, `POST /api/v1/ai-ops/models/:modelVersion/activate` |
| **Gamification & XP Ledger** | `GET /api/v1/gamification/profile`, `PATCH /api/v1/gamification/profile/daily-goal`, `GET /api/v1/gamification/challenges`, `POST /api/v1/classes/:classId/challenges`, `POST /api/v1/gamification/challenges/:challengeId/enroll`, `GET /api/v1/classes/:classId/leaderboard`, `GET /api/v1/admin/gamification/ledger`, `POST /api/v1/admin/gamification/reconcile`, `POST /api/v1/admin/gamification/rules` |
| **Scientific Blog & Moderation** | `GET /api/v1/blog/posts`, `GET /api/v1/blog/posts/:slug`, `POST /api/v1/blog/drafts`, `POST /api/v1/blog/posts/:postId/{submit,withdraw,retire,review,restore,bookmark,helpful}`, `GET/POST /api/v1/blog/posts/:postId/comments`, `PATCH /api/v1/blog/comments/:commentId`, `POST /api/v1/blog/comments/:commentId/{withdraw,moderate}`, `GET /api/v1/blog/bookmarks`, `GET /api/v1/blog/taxonomy`, `POST/PATCH /api/v1/blog/taxonomy/categories*`, `POST /api/v1/blog/taxonomy/tags*` |
| **Issue Reporting & Triage** | `POST /api/v1/issues`, `GET /api/v1/issues?scope=MINE\|ALL`, `PATCH /api/v1/admin/issues/:ticketId` |

---

*Tài liệu này được cập nhật đồng bộ với mã nguồn Frontend `SP27SE068` và phản ánh đúng phạm vi kiểm định hiện tại.*
