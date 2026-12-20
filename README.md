# UniSystem Frontend

> Giao diện web đa vai trò (Quản trị viên, Giảng viên, Sinh viên) cho hệ thống tự động đánh giá đề án sinh viên **UniSystem** (Đồ án Chuyên ngành CO4029).
> Xây dựng trên **Next.js 16.4.3** (App Router), **React 19.3.0**, **TypeScript 5 (`strict: true`)**, **Tailwind CSS v4** và **PDF.js (`pdfjs-dist 6.5.438`)**.

---

## Tính năng & Các màn hình chính

Toàn bộ giao diện kết nối trực tiếp với API thật từ `UniSystem-Auth` (cổng `8001`) và `UniSystem-BE` (cổng `8000`) thông qua Next.js rewrites — **không sử dụng mock data**:

- **Xác thực & điều hướng theo vai trò:** `/login`, `/register`, phân quyền giao diện Admin / Giảng viên / Sinh viên.
- **Quản lý học vụ & nộp bài:** `/overview`, `/courses`, `/courses/[id]`, `/rubric`, `/members`, `/student/submit` (tải lên PDF báo cáo + ZIP mã nguồn và kích hoạt Layer 1).
- **Không gian đánh giá 4 phân hệ đồng bộ theo `submission_id`:**
  - **Tổng hợp & Chấm Rubric (P1):** `/evaluations/[id]` — hiển thị điểm có trọng số (`total_raw_score`), phương sai giữa 3 lượt chấm, cờ `Dao động`, trình xem PDF song song (`PdfEvidenceViewer`) tải trực tiếp từ `GET /api/v1/submissions/{id}/report-pdf` kèm tô sáng bằng chứng, quản lý câu hỏi phản biện.
  - **Thẩm định trích dẫn (P2):** `/evaluations/[id]/citations` — danh mục tài liệu tham khảo đã phân giải (Crossref / Open Library / Web-RFC), thẻ tổng quan đủ 5 trạng thái (`Tổng nguồn`, `SUPPORT`, `REFUTE`, `NEI`, `Chưa trích dẫn`) và chi tiết đối soát mệnh đề nguyên tử.
  - **Đối soát Code – Báo cáo (P3):** `/evaluations/[id]/code-audit` — danh sách phán quyết theo khẳng định kỹ thuật, điểm nhấn kiến trúc PageRank (top 15 cụm tính năng) và sơ đồ liên kết hai phía tương tác SVG.
  - **Tín hiệu văn phong AI (P4):** `/evaluations/[id]/ai-signals` — bảng điều khiển tín hiệu tham khảo phi trừng phạt (`academic_score_effect = 0`), bản đồ tín hiệu dọc báo cáo, biểu đồ radar 5 trục, sơ đồ lọc Tier 1 tách bạch rõ `excluded_blocks`, `eligible_blocks` và `analyzed_segments`, cùng ghi chú vấn đáp của giảng viên.

> **Lưu ý phạm vi hiện tại (ĐACN):** Các thao tác chỉnh sửa/duyệt điểm trên màn hình P1 hiện mới phản hồi cục bộ trên giao diện; phần lưu `human_overrides` vào DB và xuất báo cáo phản hồi PDF/CSV thuộc Layer 3 sẽ hoàn thiện ở giai đoạn ĐATN.

---

## Cấu trúc thư mục

```text
UniSystem-FE/
├── next.config.ts                   # Proxy rewrites sang Auth (:8001) và Backend (:8000)
├── src/
│   ├── app/                         # Next.js App Router pages (11 màn hình chính)
│   │   └── evaluations/[id]/        # 4 tab đánh giá đồng bộ (page, citations, code-audit, ai-signals)
│   ├── components/
│   │   ├── evaluation/              # PdfEvidenceViewer, CodeGraphView, AiSignalVisualDashboard, EvaluationSubNav
│   │   ├── layout/                  # Sidebar, Topbar, ProtectedRoute
│   │   └── ui/                      # Button, Card, Badge, Modal
│   ├── context/                     # AuthContext (JWT access/refresh lifecycle)
│   ├── services/                    # Axios clients gọi API thật (auth, course, project, group, rubric, submission, pipeline...)
│   └── types/                       # TypeScript interfaces khớp schema Pydantic (pipeline1..4, submission...)
├── package.json
└── tsconfig.json                    # TypeScript strict: true
```

---

## Quick Start

### Yêu cầu
- Node.js `20+` và `npm`
- `UniSystem-Auth` đang chạy tại `http://127.0.0.1:8001`
- `UniSystem-BE` đang chạy tại `http://127.0.0.1:8000`

### 1. Cài đặt dependencies

```powershell
npm install
```

### 2. Cấu hình proxy (tùy chọn)
Mặc định trong `next.config.ts`:
- `/api/v1/auth/*` $\rightarrow$ `AUTH_SERVICE_URL` (mặc định `http://127.0.0.1:8001`)
- `/api/v1/*` và `/health` $\rightarrow$ `BACKEND_URL` (mặc định `http://127.0.0.1:8000`)

Chỉ cần tạo `.env.local` nếu bạn chạy Auth hoặc Backend trên host/cổng khác.

### 3. Kiểm tra kiểu tĩnh TypeScript & Khởi chạy Dev Server (cổng `3000`)

```powershell
# Kiểm tra kiểu tĩnh (kỳ vọng: 0 lỗi)
npx tsc --noEmit

# Chạy máy chủ phát triển
npm run dev
```

Mở trình duyệt tại `http://localhost:3000` (tài khoản giảng viên mẫu sau khi seed: `gv1@hcmut.edu.vn` / `Password123!`).

---

## Scripts

| Lệnh | Mô tả |
|------|-------|
| `npm run dev` | Khởi chạy Next.js dev server (cổng `3000`) |
| `npx tsc --noEmit` | Kiểm tra kiểu tĩnh toàn bộ dự án (`strict: true`) |
| `npm run lint` | Kiểm tra ESLint |
| `npm run build` | Build production bundle |
