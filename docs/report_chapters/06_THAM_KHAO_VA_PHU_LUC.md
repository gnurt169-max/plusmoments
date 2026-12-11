# TÀI LIỆU THAM KHẢO VÀ PHỤ LỤC

## TÀI LIỆU THAM KHẢO (CHUẨN TRÍCH DẪN APA)

1. Bộ Công Thương — Cục Thương mại điện tử và Kinh tế số. (2025). *Sách trắng Thương mại điện tử Việt Nam 2025*. Nhà xuất bản Công Thương, Hà Nội.
2. Google, Temasek, & Bain & Company. (2025). *e-Conomy SEA 2025 Report: Southeast Asia's Digital Economy*. Truy cập từ https://economysea.withgoogle.com/
3. Vercel Inc. (2025). *Next.js 14 App Router Documentation: Server Components, Route Handlers & Caching*. Truy cập từ https://nextjs.org/docs
4. Prisma Data Inc. (2025). *Prisma ORM Documentation: Schema Reference, Transactions & Security*. Truy cập từ https://www.prisma.io/docs
5. Google DeepMind & Google AI for Developers. (2026). *Gemini API Documentation: Structured Outputs, Multimodal Vision & Function Calling*. Truy cập từ https://ai.google.dev/gemini-api/docs
6. Meta Platforms Inc. (2025). *Meta Graph API Reference: Pages API, Photos, Feed & Comments*. Truy cập từ https://developers.facebook.com/docs/graph-api
7. OWASP Foundation. (2021). *OWASP Top 10:2021 — The Ten Most Critical Web Application Security Risks*. Truy cập từ https://owasp.org/Top10/
8. Tailwind Labs Inc. (2025). *Tailwind CSS Documentation: Responsive Design & Utility-First Workflow*. Truy cập từ https://tailwindcss.com/docs
9. Framer B.V. (2025). *Framer Motion Documentation: Gestures, AnimatePresence & Layout Animations*. Truy cập từ https://www.framer.com/motion/
10. Internet Engineering Task Force (IETF). (2015). *RFC 7519: JSON Web Token (JWT)* & *RFC 2104: HMAC Keyed-Hashing for Message Authentication*.

---

## PHỤ LỤC A: THÔNG TIN TRIỂN KHAI, HƯỚNG DẪN CÀI ĐẶT VÀ TÀI KHOẢN DEMO

### A.1. Thông tin triển khai chính thức
- **Website triển khai thực tế (Production Live URL):** `https://plusmoments.vn`
- **Kho mã nguồn (GitHub Repository):** `https://github.com/gnurt169-max/plusmoments` (Nhánh chính: `main`)
- **Tài liệu kỹ thuật bổ trợ trong kho mã nguồn (`docs/`):**
  1. `docs/CORE_BASELINE_DATA_FLOW.md` (Kiến trúc & Luồng dữ liệu Mục 5)
  2. `docs/SECTION6_EXTENSION_SECURITY_TESTING.md` (Mở rộng, Bảo mật & Test Cases Mục 6)
  3. `docs/SECTION7_UI_UX_SPECIFICATION.md` (Đặc tả UI/UX, 6 thuộc tính lọc & 03 hiệu ứng Mục 7)
  4. `docs/SECTION8_INNOVATION_SPECIFICATION.md` (Đặc tả AI Concierge & Omnichannel Mục 8)
  5. `docs/FINAL_REPORT_100P_OUTLINE.md` (Đề cương chi tiết 100 trang)

### A.2. Hướng dẫn cài đặt và chạy cục bộ (Local Setup)

```bash
# 1. Clone mã nguồn từ GitHub
git clone https://github.com/gnurt169-max/plusmoments.git
cd plusmoments

# 2. Cài đặt thư viện phụ thuộc
npm install

# 3. Tạo file .env từ cấu hình mẫu (điền DATABASE_URL, JWT_SECRET, GEMINI_API_KEY...)
cp .env.example .env

# 4. Đồng bộ Schema 34 bảng lên PostgreSQL & nạp dữ liệu mẫu
npx prisma db push
npx prisma generate
node scripts/seed-vouchers.mjs

# 5. Khởi chạy môi trường phát triển hoặc biên dịch Production
npm run dev
# Hoặc kiểm tra build sạch:
npm run build && npm run start
```

### Bảng A.1: Danh mục biến môi trường cốt lõi và tài khoản Demo phục vụ chấm bài

| Hạng mục | Khóa / Đường dẫn | Giá trị mẫu / Hướng dẫn sử dụng |
| :--- | :--- | :--- |
| **Biến môi trường bắt buộc** | `DATABASE_URL` | Chuỗi kết nối PostgreSQL (`postgresql://user:pass@host:5432/plusmoments`) |
| | `JWT_SECRET` | Chuỗi ngẫu nhiên bảo mật ≥ 32 ký tự để ký `pm_admin_session` & `pm_customer_session` |
| | `PAYMENT_SANDBOX_SECRET` | Khóa bí mật dùng ký & xác thực chữ ký `HMAC-SHA256` cho Payment Sandbox |
| | `GEMINI_API_KEY` | Khóa Google Gemini API (nếu bỏ trống hệ thống tự chạy `GROUNDED_FALLBACK`) |
| | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` | Cấu hình gửi email xác nhận 2 chiều qua Nodemailer SMTP / Resend |
| **Tài khoản Demo Customer** | `/tai-khoan` | Giảng viên có thể đăng ký trực tiếp tài khoản mới trong 5 giây hoặc dùng tài khoản kiểm thử cung cấp trong file nộp LMS. |
| **Tài khoản Demo Admin** | `/admin/login` | Tài khoản `ADMIN` tổng và 1 tài khoản `EDITOR_BLOG` (dùng kiểm chứng chặn phân quyền RBAC HTTP `403`, cung cấp kèm gói nộp bài LMS). |
| **Mã Voucher kiểm thử** | `/checkout` | `WELCOME10` (giảm 10%, tối đa 2tr, đơn ≥ 5tr), `VIPWEDDING` (giảm 1.5tr, đơn ≥ 15tr), `EXPIRED2025` (mã hết hạn). |

---

## PHỤ LỤC B: LỊCH SỬ PHÁT TRIỂN GIT COMMIT VÀ ĐỐI CHIẾU ĐÓNG GÓP THÀNH VIÊN

Danh sách trích xuất trực tiếp từ `git log --oneline` trên nhánh `main` của kho lưu trữ `gnurt169-max/plusmoments`:

- `748df5d` — `feat(baseline): complete Core Baseline e-commerce flows (customer auth, cart/checkout, reviews, search/filter) and data flow docs` *(Thành viên 1)*
- `1276b72` — `feat(extensions): complete Section 6 requirements (payment sandbox, shipping, voucher engine, admin KPI/charts, security hardening, and test docs)` *(Thành viên 2)*
- `f2bc24e` — `feat(ui-ux): complete Section 7 requirements (5+ attribute filters, wishlist, recently viewed, upsell cart, discount badges, and UX docs)` *(Thành viên 3)*
- `f546f69` — `feat(innovation): finalize Section 8 AI Wedding Concierge workflow, error handling, and technical specification docs` *(Thành viên 4)*
- `85957fc` & `a1ac1a6` — `feat(invitations): add interactive Noir Photobooth & Silver Tray luxury digital wedding invitation template` & seed demo record *(Thành viên 4)*
- `4ece408`, `481adfa`, `c5af081`, `85de32b`, `bdeb4f8`, `f3f3c1a` — Chuỗi phát triển hoàn thiện **Cổng trả ảnh khách hàng chuẩn Albumse** (nguồn kép Media/Google Drive, 2 hạn mức Retouch/Photobook, Deterministic Zero-CLS Masonry, cụm 3 icon kính mờ, xuất ảnh `.JPG`) *(Thành viên 1 & 3)*
- `9bc8084` & `edb8b8b` — Khôi phục email xác nhận 2 chiều, chuẩn hóa dropdown gói dịch vụ động từ PostgreSQL và loại bỏ `[FBCLID]` khỏi ghi chú khách hàng *(Thành viên 2)*
- `e044a68`, `2dce3a4`, `26361d2` — Xây dựng HTTP Range Streaming Proxy cho video phim cưới Google Drive dung lượng lớn (`>100MB`) trên mobile *(Thành viên 2)*
- `ba92f84` — Tối ưu Dynamic `sitemap.xml`, Canonical Metadata và liên kết nội bộ cho chuyên mục `/blog` *(Thành viên 1)*
- `3a4bcd4` & `08ac324` — Khóa cứng hạn mức `postsPerDay` + khung giờ cấu hình và triệt tiêu lỗi rò rỉ JSON cắt cụt trên Social Auto-Pilot + nút cập nhật trực tiếp caption Facebook *(Thành viên 4)*

---

## PHỤ LỤC C: NHẬT KÝ SỬ DỤNG AI HỖ TRỢ PHÁT TRIỂN (AI USAGE LOG — MỤC 9)

### Bảng C.1: Nhật ký sử dụng AI hỗ trợ phát triển và phần sinh viên trực tiếp kiểm chứng/tinh chỉnh

| STT | Phân hệ áp dụng | Công cụ AI & Mục đích sử dụng | Tóm tắt nội dung Prompt đầu vào | Phần sinh viên trực tiếp kiểm tra, debug và chỉnh sửa trước khi tích hợp |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Payment Sandbox HMAC-SHA256** (`3.1.1`) | AI Coding Assistant — Gợi ý cấu trúc ký và xác thực chữ ký HMAC trên Node.js. | *"Viết helper ký payload `orderCode|transactionId|amount|gateway|timestamp` bằng HMAC-SHA256 và xác thực chống Timing Attack."* | Thành viên 2 bổ sung kiểm tra độ dài buffer trước `crypto.timingSafeEqual` (tránh crash khi input không phải chuỗi hex), thêm cửa sổ TTL 30 phút và kiểm thử thực tế với chữ ký giả mạo trên Postman. |
| **2** | **Shipping 4 vùng & Voucher Engine** (`3.1.2`, `3.1.3`) | AI Coding Assistant — Sinh nhanh danh sách quận/huyện TP.HCM và khung validate 6 điều kiện. | *"Tạo danh sách 4 vùng phụ phí di chuyển xuất phát từ TP.HCM và hàm `validateVoucherCode` kiểm tra hạn dùng, lượt dùng, đơn tối thiểu, trần giảm."* | Thành viên 2 tự định mức giá sát thị trường studio cưới, bọc thao tác tạo `Order` + tăng `Voucher.usedCount` vào `prisma.$transaction` để chống race condition và thêm chặn `Math.min(discountAmount, subtotal)`. |
| **3** | **6-Attribute Filter, Wishlist & Lightbox** (`3.2`) | AI Coding Assistant — Gợi ý biểu thức lọc từ khóa tiếng Việt và cấu hình `drag="x"` của Framer Motion. | *"Xây dựng bộ lọc kết hợp 6 thuộc tính dịch vụ cưới trên Next.js Client Component và Lightbox hỗ trợ vuốt ngang + zoom 1.75x."* | Thành viên 3 tự khắc phục lỗi `useEffect` reset `currentIndex` trong Lightbox (`186ffa4`), thêm preload ảnh kế tiếp bằng `new Image()`, xử lý `try/catch` cho `localStorage` và sửa lỗi Hydration của đồng hồ đếm ngược. |
| **4** | **AI Wedding Concierge & Social Auto-Pilot** (`3.3.1`) | Google Gemini API (runtime) & AI Assistant — Thiết kế prompt Grounding và Regex xử lý JSON cắt cụt. | *"Thiết kế API `/api/ai/concierge` đối chiếu gói thật từ PostgreSQL và hàm `sanitizeSocialText` bóc tách caption khi JSON bị cắt cụt."* | Thành viên 4 phát hiện lỗi thực tế bài `Blog SEO Auto-Share` vượt hạn mức `postsPerDay` và lỗi thinking tokens làm cụt JSON trên Fanpage; tự xây dựng `findNextAvailableSocialSlot()`, tắt `thinkingBudget: 0`, chốt chặn `hasRawJsonLeak()` và test thực tế trên Graph API. |
| **5** | **Client Proofing & Thiệp Photobooth** (`3.3.2`) | AI Coding Assistant — Tư vấn hiệu ứng CSS kim loại phay xước và thuật toán chia cột Masonry cân bằng. | *"Thiết kế thuật toán Deterministic Masonry lưu tỷ lệ khung hình vào `localStorage` chống chớp khi F5 và chuyển ảnh `.webp` sang `.jpg` bằng `sharp`."* | Thành viên 1 phát hiện và sửa lỗi map nhầm `isFavorite` sang `Photobook` trong modal Admin (`/admin/proofing`), đồng bộ lại toàn bộ biến dữ liệu và kiểm chứng tải ZIP `.JPG` mở tốt trên iPhone Photos & Zalo (`f3f3c1a`). |

---

## PHỤ LỤC D: KIỂM KÊ THƯ VIỆN, FRAMEWORK VÀ API BÊN NGOÀI (SOURCE INVENTORY)

### Bảng D.1: Kiểm kê thư viện mã nguồn mở, framework và dịch vụ API bên ngoài

| Tên thư viện / Dịch vụ | Tác giả / Đơn vị phát triển | Đường dẫn chính thức | Giấy phép (License) | Vai trò trong PlusMoments.vn |
| :--- | :--- | :--- | :---: | :--- |
| **Next.js (`14.2.35`)** | Vercel Inc. | https://nextjs.org | MIT | Framework Full-Stack App Router (SSR, RSC, API Routes). |
| **React & React DOM (`18.x`)** | Meta Platforms Inc. | https://react.dev | MIT | Thư viện xây dựng giao diện thành phần tương tác. |
| **Prisma ORM (`5.22`)** | Prisma Data Inc. | https://www.prisma.io | Apache-2.0 | ORM truy vấn PostgreSQL an toàn kiểu & chống SQLi. |
| **Tailwind CSS** | Tailwind Labs Inc. | https://tailwindcss.com | MIT | Hệ thống styling Utility-First & Responsive Design. |
| **Framer Motion** | Framer B.V. | https://www.framer.com/motion | MIT | Chuyển động 60fps cho Lightbox, Thiệp Photobooth & Modal. |
| **Lucide React** | Lucide Contributors | https://lucide.dev | ISC | Bộ biểu tượng vector nét mảnh chuẩn Quiet Luxury. |
| **Zod** | Colin McDonnell | https://zod.dev | MIT | Kiểm định chặt chẽ schema dữ liệu đầu vào API. |
| **jose** | Filip Skokan | https://github.com/panva/jose | MIT | Ký và xác thực JWT HS256 cho phiên Admin & Customer. |
| **bcryptjs** | Daniel Wirtz | https://github.com/dcodeIO/bcrypt.js | MIT | Băm mật khẩu một chiều an toàn (`saltRounds = 10`). |
| **sharp** | Lovell Fuller | https://sharp.pixelplumbing.com | Apache-2.0 | Xử lý ảnh tốc độ cao & chuyển đổi `.webp` → `.jpg` 95%. |
| **archiver** | Chris Talkington | https://www.archiverjs.com | MIT | Đóng gói nén file `.zip` ảnh `.JPG` cho Khách & Admin. |
| **Nodemailer / Resend** | Andris Reinman / Resend Inc. | https://nodemailer.com | MIT | Hệ thống gửi email xác nhận đặt lịch & đơn hàng 2 chiều. |
| **Google Gemini API** | Google LLC | https://ai.google.dev | Commercial / Free Tier | AI Wedding Concierge, Blog SEO & Social Auto-Pilot. |
| **Meta Graph API** | Meta Platforms Inc. | https://developers.facebook.com | Meta Platform Terms | Đăng bài Fanpage, Auto First Comment & Cập nhật caption. |
