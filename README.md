# PlusMoments.vn — Nền Tảng Thương Mại Điện Tử Dịch Vụ Cưới Cao Cấp

> **Đồ án môn Phát triển Ứng dụng Thương mại Điện tử — Đại học Kinh tế TP. Hồ Chí Minh (UEH)**
> - **Giảng viên hướng dẫn:** TS. Nguyễn Mạnh Tuấn (Khoa CNTTKD)
> - **Nhóm thực hiện:** Nhóm 10 (07 Thành viên)
> - **Live Production:** [https://plusmoments.vn](https://plusmoments.vn)
> - **Slogan:** *More than moments. Pure emotions.*

---

## 1. Tổng Quan & Kiến Trúc Hệ Thống

**PlusMoments.vn** là nền tảng thương mại điện tử khép kín cho dịch vụ phóng sự cưới & ảnh cưới cao cấp (Quiet Luxury Editorial), hợp nhất trọn vẹn hành trình khách hàng: **Khám phá & lọc gói dịch vụ → Giỏ dịch vụ & Upsell Add-ons → Áp Voucher & Phụ phí di chuyển → Đặt cọc đa cổng bảo mật HMAC-SHA256 → Thiệp cưới điện tử tương tác & Cổng trả ảnh `.JPG` chất lượng cao**.

| Lớp kiến trúc | Công nghệ sử dụng | Quy mô thực tế |
|---|---|---|
| **Frontend** | Next.js 14.2 (App Router), React 18, TypeScript, Tailwind CSS, Framer Motion | **64 trang** Public & Admin (Responsive 1440px / 375px) |
| **Backend / API** | Next.js Route Handlers (SSR + REST API), Zod Validation, `sharp`, Nodemailer | **171 API Routes** có chốt chặn Auth/RBAC & CSRF |
| **Database** | PostgreSQL + Prisma ORM 5.22 | **41 Models & 7 Enums** (chặn 100% SQL Injection) |
| **External APIs** | Google Gemini API (Multi-Key Pool), VietQR / SePay / Casso / PayOS / VNPay / MoMo, Meta Graph & Ads v21, Google Drive & Search Console Indexing API | Tích hợp thực tế có xử lý lỗi & Idempotency |

---

## 2. Chức Năng Cốt Lõi, Mở Rộng & Sáng Tạo (Khớp Mục 5 – Mục 8)

### Core Baseline & Giao Diện Nghiệp Vụ (Mục 5 & Mục 7)
- **Trang chủ (`/`):** Hero 8 Album tương tác, Banner sự kiện đếm ngược lấy từ Voucher thực tế trong DB, thẻ gói dịch vụ hiển thị giá/giá gốc/`-% giảm`, Cẩm nang cưới & Đánh giá.
- **Bảng giá & Bộ lọc (`/bang-gia`, `/bang-gia/[slug]`):** Tìm kiếm từ khóa, danh mục, sắp xếp 3 chế độ và **6 thuộc tính lọc kết hợp tức thì (`0ms`)**; chi tiết gói kèm Lightbox Zoom `1.75×`, Add-ons, gói liên quan và Review `1–5★`.
- **Giỏ hàng & Checkout (`/checkout`):** Đổi số lượng/xóa, Upsell Add-ons 1 chạm, tính phụ phí **4 khu vực địa lý** (`src/lib/shipping.ts`), kiểm tra **Voucher 6 tầng** (`src/lib/voucher.ts`), khóa slot ngày cưới 15 phút (soft-hold) và xác thực giá gốc 100% phía server trong `prisma.$transaction`.
- **Cổng Khách Hàng (`/tai-khoan`, `/login`):** Đăng nhập/đăng ký JWT `httpOnly` kèm xác thực chống Bot (`Cloudflare Turnstile` + `Signed HMAC Challenge` fallback trên localhost), 4 tab: *Đơn hàng & Tiến độ bàn giao 4 bước*, *Hồ sơ cá nhân*, *Yêu thích (Wishlist)*, *Đã xem gần đây*.

### Mở Rộng Bắt Buộc & Quản Trị (Mục 6)
- **Thanh toán Sandbox & Đa Cổng Production (`/thanh-toan/[orderCode]`):** Hỗ trợ Sandbox (VNPay / MoMo / VietQR) ký số **HMAC-SHA256** (`crypto.timingSafeEqual` + TTL 30 phút, sai chữ ký trả `HTTP 403`) song song kiến trúc đa cổng thực tế (SePay / Casso / PayOS / VNPay / MoMo) với sổ cái `PaymentTransaction` chống cộng tiền 2 lần (Idempotency).
- **Admin CMS (`/admin`):**
  - **Dashboard KPI thời gian thực (`Promise.all` < 300ms):** Tổng doanh thu đã thanh toán, Tổng đơn hàng, Gói bán chạy nhất, Đơn chờ xử lý/bàn giao, Khách hàng & Leads, Biểu đồ cột kép 6 tháng.
  - **Quản trị đầy đủ:** Gói dịch vụ + **CRUD Danh mục (`TaxonomySelect`)** + Add-ons (`/admin/packages`), Đơn hàng & trạng thái giao (`/admin/orders`), Voucher (`/admin/vouchers`), **Thành viên CMS (RBAC 7 vai trò) & Khách hàng đăng ký (`/admin/users`)**, Cấu hình đa cổng thanh toán (`/admin/settings/payment`), Pháp lý TMĐT NĐ 52 & NĐ 13 (`/admin/legal`).

### Innovation Điểm Cộng (Mục 8)
- **AI Wedding Concierge:** Kết nối Google Gemini API có **Grounding 100% từ PostgreSQL**, đi kèm **Dynamic Multi-API-Key Pool** xoay vòng key tự động chống lỗi `429` và màn hình giám sát `/admin/ai-monitor`.
- **Thiệp Cưới Điện Tử 10 Mẫu Bespoke (`/thiep-cuoi`, `/thiep-cuoi/[slug]`):** Nổi bật mẫu tương tác 2 màn **Noir Photobooth & Silver Tray** (đĩa than phát nhạc, dải phim 3 ảnh, RSVP real-time) cùng 10 thiệp mẫu chuẩn SEO.
- **Cổng Trả Ảnh Khách Hàng (`/tra-anh/[slug]`):** Mã PIN bảo mật, lưới Masonry Zero-CLS, tự chuyển `.webp` sang `.JPG` chất lượng cao bằng `sharp` và hỗ trợ **lưu thẳng vào Thư viện Ảnh điện thoại** qua Web Share API.

---

## 3. Bảo Mật OWASP Top 10 (2021)

| Lớp phòng thủ | Triển khai thực tế trong mã nguồn |
|---|---|
| **Auth & Session** | Tách biệt cookie `httpOnly` + `SameSite=Lax` (`admin_session` vs `pm_customer_session`), mật khẩu băm `bcryptjs`, Anti-Bot (`src/lib/bot-verification.ts`), dẫn xuất secret theo mục đích (`resolveAppSecret` trong `src/lib/security.ts`, cấm fallback cứng ở production). |
| **RBAC 2 lớp** | 7 vai trò (`ADMIN` tổng + 6 `EDITOR` theo phân hệ); vừa lọc ẩn Sidebar vừa chặn cứng `HTTP 403` tại Server API qua `requirePermission()`. |
| **Chống Price Tampering & Race Condition** | `POST /api/checkout` từ chối ngay `HTTP 400` mọi item không có trong DB, đọc giá gốc PostgreSQL và trừ lượt Voucher nguyên tử bằng `tx.voucher.updateMany` có điều kiện `usedCount < usageLimit`. |
| **Chống IDOR, XSS, SQLi & CSRF** | `/api/orders/[orderCode]` đối chiếu `customerId` trả `HTTP 403` + che mờ PII; `sanitizePlainText()` lọc thẻ HTML/script; 100% Prisma Parameterized Queries; `verifySameOrigin()` kiểm tra `Origin/Referer` trả `HTTP 403` cho yêu cầu cross-site. |
| **Payment Callback Security** | Ký 5 trường bằng HMAC-SHA256, so sánh `crypto.timingSafeEqual()`, kiểm tra TTL 30 phút và sổ cái Idempotency chống phát lại. |

---

## 4. Hướng Dẫn Cài Đặt & Chạy Local (Setup Guide)

### Yêu cầu môi trường
- **Node.js** `>= 18.x` (khuyến nghị Node 20/22+)
- **PostgreSQL** `>= 14`

### Các bước chạy nhanh
```bash
# 1. Clone repository
git clone https://github.com/gnurt169-max/plusmoments.git
cd plusmoments

# 2. Cài đặt thư viện
npm install

# 3. Tạo file biến môi trường từ mẫu và điền DATABASE_URL + SESSION_SECRET
cp .env.example .env

# 4. Đồng bộ lược đồ PostgreSQL & khởi tạo Prisma Client
npx prisma generate
npx prisma db push

# 5. (Tùy chọn) Nạp dữ liệu mẫu ban đầu (gói dịch vụ, voucher, tài khoản mẫu)
npx prisma db seed

# 6. Chạy môi trường phát triển (http://localhost:3000)
npm run dev
```

### Kiểm tra build production
```bash
npx tsc --noEmit
npm run build
npm start
```

---

## 5. Cấu Trúc Thư Mục Chính

```text
src/
├── app/
│   ├── (public)/          # Trang chủ, /bang-gia, /checkout, /tai-khoan, /bo-suu-tap, /thiep-cuoi, /blog, /lich-cuoi
│   ├── thanh-toan/        # Cổng thanh toán đa phương thức & Sandbox HMAC-SHA256
│   ├── tra-anh/           # Cổng chọn & tải ảnh .JPG khách hàng (Client Proofing)
│   ├── admin/             # CMS Quản trị: Dashboard KPI, Packages, Orders, Vouchers, Users/Customers, AI Monitor
│   └── api/               # 171 REST API Route Handlers (Checkout, Payments, Webhooks, Customer, Admin RBAC, AI)
├── components/            # UI Quiet Luxury, Pricing Atelier, Cart, Checkout, Lightbox, Admin Panels
├── context/               # CartContext, WishlistContext
├── lib/                   # security.ts, voucher.ts, shipping.ts, payment-sandbox.ts, rbac.ts, auth.ts, customer-auth.ts, gemini-config.ts
└── middleware.ts          # CSP Nonce, HSTS, COOP & Admin CMS Route Guard
prisma/
├── schema.prisma          # 41 Models & 7 Enums PostgreSQL
└── seed.js                # Script khởi tạo dữ liệu mẫu
```

---

## 6. Ghi Nhận Sử Dụng AI & Trách Nhiệm Nhóm (Mục 9)
- Nhóm sử dụng AI có kiểm soát để hỗ trợ phân tích kiến trúc, sinh khung mã nguồn ban đầu, kiểm thử bảo mật và tối ưu giao diện.
- Mọi tính năng trọng yếu (Checkout server-side pricing, Voucher 6 tầng, HMAC-SHA256 callback, RBAC 2 lớp, Shipping 4 vùng, Proofing `.JPG`) đều được các thành viên kiểm duyệt, chạy test thực tế (`36/36 Test Cases PASS`) và sửa lỗi trực tiếp trước khi tích hợp lên `main`.
