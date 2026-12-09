# ĐỀ CƯƠNG CHI TIẾT BÁO CÁO ĐỒ ÁN MÔN HỌC (~100 TRANG A4)

**Học phần:** Phát triển ứng dụng Thương mại điện tử (UEH — Đại học Kinh tế TP. Hồ Chí Minh)  
**Giảng viên hướng dẫn:** TS. Nguyễn Mạnh Tuấn  
**Tên đề tài:** **Xây dựng và phát triển nền tảng Thương mại điện tử dịch vụ cưới cao cấp PlusMoments.vn**  
**Hệ thống triển khai:** `https://plusmoments.vn` | **Repository:** `https://github.com/gnurt169-max/plusmoments`  
**Tổng dung lượng mục tiêu:** **100 trang A4** (dao động chuẩn **95 – 105 trang**, font Times New Roman 13pt, giãn dòng 1.3–1.5, lề chuẩn học thuật UEH).

---

## BẢNG PHÂN BỔ DUNG LƯỢNG TỔNG THỂ (100 TRANG)

| Phần / Chương | Nội dung trọng tâm | Đối chiếu yêu cầu môn học | Dự kiến số trang |
| :--- | :--- | :--- | :---: |
| **Phần Mở Đầu** | Trang bìa, Bảng phân công & đánh giá thành viên (%), Lời cảm ơn, Mục lục, Danh mục hình ảnh (≥ 45 hình), Danh mục bảng biểu (≥ 30 bảng), Từ viết tắt | Mục 10 | **6 trang** |
| **Chương 1** | Tổng quan đề tài (Lý do, Mục tiêu, Đối tượng/Phạm vi, Quy trình 8 bước) | Mục 10 | **12 trang** |
| **Chương 2** | Phân tích hệ thống & Core Baseline (Đối sánh ≥ 3 website theo 9 tiêu chí, Tech Stack, ERD 34 bảng, Luồng dữ liệu 2 chiều, Hạn chế & Giải pháp) | Mục 5 & Mục 10 | **20 trang** |
| **Chương 3** | Điều chỉnh, Phát triển mở rộng & Innovation (3 cụm lớn: Mục 6, Mục 7, Mục 8 — mỗi chức năng trình bày đủ **11 tiểu mục chuẩn Mục 10**) | Mục 6, Mục 7, Mục 8 & Mục 10 | **40 trang** |
| **Chương 4** | Bảo mật hệ thống & Kiểm thử phần mềm (6 nhóm lỗ hổng + ≥ 35 Test Cases + Nhật ký sửa lỗi thực tế) | Mục 6 & Mục 10 | **12 trang** |
| **Chương 5** | Kết luận, Hạn chế còn tồn tại & Hướng phát triển | Mục 10 | **4 trang** |
| **TLTK & Phụ Lục** | Tài liệu tham khảo chuẩn APA/IEEE, Phụ lục đóng gói bàn giao (Link GitHub, Live URL, Kịch bản Video Demo, Bảng tổng hợp Commit, Nhật ký AI) | Mục 9 & Mục 10 | **6 trang** |
| **TỔNG CỘNG** | **Toàn văn báo cáo đồ án chuẩn học thuật UEH** | **Mục 5 → Mục 10** | **100 trang** |

---

## PHẦN MỞ ĐẦU (~6 TRANG)

- **Trang bìa chính & Trang bìa phụ (1 trang):** Logo UEH, Khoa Công nghệ thông tin kinh doanh (BIT), Tên đề tài, GVHD: TS. Nguyễn Mạnh Tuấn, Danh sách thành viên (Họ tên, MSSV, Lớp), TP.HCM – 2026.
- **Bảng đánh giá mức độ tham gia & phân công chi tiết từng thành viên (1.5 trang — TIÊU CHÍ QUYẾT ĐỊNH ĐIỂM SỐ THEO MỤC 10):**
  - Bảng phân công theo 6 cột: *STT | Họ tên & MSSV | Vai trò | Module & File mã nguồn phụ trách chính | Commit minh chứng (`git log`) | Tỷ lệ đóng góp (%) & Chữ ký xác nhận*.
  - Gợi ý chia nhóm 4–5 thành viên:
    1. *Trưởng nhóm / Kiến trúc sư hệ thống:* Schema Prisma (`prisma/schema.prisma`), Core Baseline (`/bang-gia`, `/bang-gia/[slug]`), Checkout (`POST /api/checkout`), Deployment & Review.
    2. *Thành viên Backend / Payment & Voucher:* Payment Sandbox HMAC-SHA256 (`src/lib/payment-sandbox.ts`, `/api/payment/sandbox/*`), Shipping (`src/lib/shipping.ts`), Voucher Engine (`src/lib/voucher.ts`, `/admin/vouchers`).
    3. *Thành viên Frontend / UX & Customer Portal:* Giỏ dịch vụ (`CartContext`), Wishlist & Recently Viewed (`WishlistContext`), Tài khoản khách hàng (`/tai-khoan`), Bộ lọc 6 thuộc tính (`/bang-gia`), Seasonal Banner.
    4. *Thành viên Innovation / AI & Admin Analytics:* AI Wedding Concierge (`/api/ai/concierge`, `AiWeddingConciergeWidget`), Thiệp cưới tương tác (`PhotoboothSilverTrayTemplate`), Admin KPI & Charts (`/admin`), Testing & Báo cáo.
- **Lời cảm ơn & Cam đoan tính trung thực học thuật (0.5 trang):** Nêu rõ nguyên tắc sử dụng AI hỗ trợ hợp lệ và phần sinh viên tự thiết kế, kiểm chứng, viết code.
- **Mục lục tự động (1 trang).**
- **Danh mục hình ảnh (1 trang — mục tiêu ≥ 45 hình):** Liệt kê đầy đủ Hình 1.1 đến Hình 4.x (sơ đồ kiến trúc, ERD, giao diện Before/After Desktop 1440px & Mobile 375px, kết quả Postman/DevTools, bảng test).
- **Danh mục bảng biểu (0.5 trang — mục tiêu ≥ 30 bảng) & Danh mục từ viết tắt (0.5 trang):** TMĐT, ERD, RBAC, IDOR, XSS, SQLi, CSRF, HMAC, RAG, SSR, ISR, API, KPI, UX/UI, JWT, ORM.

---

## CHƯƠNG 1: TỔNG QUAN ĐỀ TÀI (~12 TRANG)

### 1.1. Lý do chọn đề tài (~4 trang)
- **1.1.1. Bối cảnh thị trường dịch vụ cưới & chuyển đổi số tại Việt Nam / TP.HCM:** Quy mô ngành cưới hỏi, xu hướng cặp đôi Gen Z/Millennials tìm kiếm gói chụp phóng sự cưới, Pre-Wedding và thiệp cưới điện tử trực tuyến.
- **1.1.2. Vấn đề thực tế của các Studio cưới truyền thống:** Báo giá thiếu minh bạch, quy trình tư vấn thủ công qua inbox chậm trễ, không có giỏ chọn gói/phụ kiện đi kèm, khó theo dõi trạng thái đặt cọc và tiến độ bàn giao album.
- **1.1.3. Nhu cầu số hóa & tính cấp thiết của nền tảng PlusMoments.vn:** Kết hợp thẩm mỹ *Quiet Luxury* với quy trình thương mại điện tử dịch vụ (Service E-Commerce) khép kín từ khám phá $\rightarrow$ lọc đa tiêu chí $\rightarrow$ dự toán/giỏ dịch vụ $\rightarrow$ thanh toán đặt cọc $\rightarrow$ theo dõi bàn giao.
- **1.1.4. Số liệu thống kê & các nghiên cứu liên quan:** Trích dẫn báo cáo thị trường TMĐT Việt Nam (Bộ Công Thương / Statista / Google-Temasek e-Conomy SEA) về hành vi đặt dịch vụ trực tuyến và thanh toán không tiền mặt (VietQR, VNPay, MoMo).

### 1.2. Mục tiêu nghiên cứu & phát triển (~2.5 trang)
- **1.2.1. Mục tiêu nghiệp vụ Thương mại điện tử:** Xây dựng mô hình đặt dịch vụ cưới trọn gói (Nhóm B — Ứng dụng đặt dịch vụ kết hợp hỗ trợ giao dịch), tối ưu tỷ lệ chuyển đổi (CRO) và trải nghiệm cá nhân hóa.
- **1.2.2. Mục tiêu kỹ thuật (đối chiếu 9 mục tiêu cốt lõi học phần):** Kiến trúc Full-Stack Next.js App Router, CSDL quan hệ PostgreSQL (Prisma ORM), tích hợp cổng thanh toán Sandbox ký HMAC-SHA256, Voucher Engine, Shipping/Delivery, Admin KPI/Charts, Bảo mật 6 lớp, Kiểm thử toàn diện và AI Innovation.

### 1.3. Đối tượng & Phạm vi nghiên cứu (~2.5 trang)
- **1.3.1. Đối tượng người dùng hệ thống:**
  - *Khách hàng (Dâu & Rể / Khách vãng lai):* Tra cứu gói dịch vụ, lọc đa thuộc tính, dùng AI tư vấn concept, đặt lịch/checkout, thanh toán cọc, theo dõi tiến độ bàn giao, tạo thiệp cưới online.
  - *Quản trị viên Studio (Admin & 6 vai trò Editor phân quyền RBAC):* Quản lý gói dịch vụ, đơn hàng & giao nhận, voucher, album, blog SEO, khách hàng/leads, và theo dõi biểu đồ doanh thu.
- **1.3.2. Phạm vi chức năng & Phạm vi công nghệ:** Liệt kê ranh giới trong phạm vi (`plusmoments.vn`) và ngoài phạm vi (hệ thống kế toán xuất hóa đơn đỏ trực tiếp).

### 1.4. Phương pháp thực hiện (~3 trang)
- Trình bày sơ đồ và diễn giải chi tiết **Quy trình phát triển 8 bước chuẩn**:
  `1. Requirement Analysis` $\rightarrow$ `2. Market & UX Research` $\rightarrow$ `3. Core Baseline Analysis` $\rightarrow$ `4. System & UI/UX Design` $\rightarrow$ `5. Iterative Development` $\rightarrow$ `6. External API Integration` $\rightarrow$ `7. Security Audit & Testing` $\rightarrow$ `8. Zero-Downtime Deployment`.
- Kèm **Bảng kế hoạch tiến độ dự án (Gantt / Milestone Table)** ánh xạ trực tiếp với lịch sử `git log` của nhóm.

---

## CHƯƠNG 2: PHÂN TÍCH HỆ THỐNG & CORE BASELINE (~20 TRANG — MỤC 5 & MỤC 10)

### 2.1. Phân tích & đối sánh ≥ 03 website dịch vụ cưới / TMĐT tương tự (~5 trang)
- Chọn 03 đối thủ / hệ thống tham chiếu thực tế:
  1. **TuArt Wedding** (hệ thống studio cưới lớn tại Việt Nam — mạnh về quy mô gói & chi nhánh).
  2. **Aloha Studio / Mimosa Wedding** (mạnh về danh mục bảng giá Pre-Wedding & khuyến mãi).
  3. **Klook / Traveloka Experiences** (nền tảng TMĐT đặt dịch vụ chuẩn quốc tế — mạnh về bộ lọc đa thuộc tính, giỏ dịch vụ, checkout, voucher & theo dõi trạng thái đơn).
- **Bảng đối sánh chi tiết theo 9 tiêu chí bắt buộc:** *(1) Layout, (2) Navigation, (3) Product/Service, (4) Search, (5) Filter, (6) Cart, (7) Checkout, (8) Promotion, (9) UX*.
- **Bảng tổng hợp "Nhóm học được gì từ từng website và áp dụng vào PlusMoments.vn như thế nào?"**

### 2.2. Phân tích kiến trúc & Core Baseline — Mục 5 (~12 trang)
- **2.2.1. Kiến trúc tổng thể & Technology Stack (2 trang):**
  - Sơ đồ kiến trúc 3 tầng: Presentation (Next.js 14.2 App Router, React 18, Tailwind CSS, Framer Motion) $\leftrightarrow$ Application/API Layer (Server Components, Route Handlers, `Zod`, `bcryptjs`, `jose` JWT) $\leftrightarrow$ Data Layer (Prisma ORM 5.22 + PostgreSQL).
  - Bảng lý do lựa chọn từng công nghệ.
- **2.2.2. Thiết kế Cơ sở dữ liệu — Sơ đồ ERD & Đặc tả bảng (5 trang):**
  - Sơ đồ **ERD tổng thể** thể hiện các cụm bảng cốt lõi trong `prisma/schema.prisma` (tổng 34 models & 4 enums).
  - Bảng đặc tả chi tiết (Khóa chính PK, Khóa ngoại FK, Kiểu dữ liệu, Ràng buộc, Quan hệ `1-N`, `N-N`) cho các bảng trọng tâm:
    - *Nhóm Dịch vụ & Nội dung:* `ServicePackage`, `PackageAddon`, `ServiceCategory`, `PackageReview`, `Album`, `AlbumMedia`, `BlogPost`, `PricingFaq`.
    - *Nhóm Khách hàng & Giao dịch TMĐT:* `Customer`, `Order` (kèm `OrderStatus`, `DeliveryStatus`), `Voucher` (kèm `VoucherDiscountType`), `LeadBooking`.
    - *Nhóm Mở rộng & Innovation:* `WeddingInvitation`, `InvitationRsvp`, `ScheduledSocialPost`, `SocialCommentOpportunity`, `AdminUser`, `LoginLog`, `SystemSetting`.
- **2.2.3. Phân tích 4 nhóm chức năng Core Baseline & Luồng dữ liệu 2 chiều (5 trang — tham chiếu `docs/CORE_BASELINE_DATA_FLOW.md`):**
  - Bảng ánh xạ đầy đủ **UI File $\leftrightarrow$ API Route / Server Component $\leftrightarrow$ Prisma Model** cho 4 nhóm: *Public Website*, *Product/Service*, *Customer*, *Data Flow*.
  - **Sơ đồ Sequence & Giải thích luồng dữ liệu 2 chiều (`UI → API → Prisma → PostgreSQL` và ngược lại)** cho 3 luồng cốt lõi:
    1. *Luồng Product/Service:* Hiển thị danh sách, lọc/tìm kiếm, trang chi tiết `/bang-gia/[slug]` và gửi đánh giá 1–5 sao (`/api/packages/[slug]/reviews`).
    2. *Luồng Cart (Giỏ dịch vụ):* `CartContext` (`pm_booking_bag_v1`), thêm/sửa/xóa gói & dịch vụ cộng thêm (`PackageAddon`).
    3. *Luồng Checkout & Theo dõi đơn:* `/checkout` $\rightarrow$ `POST /api/checkout` (Server-side Price Verification) $\rightarrow$ `Order` $\rightarrow$ `/tai-khoan` (`GET /api/customer/me`).

### 2.3. Bảng phân tích hạn chế của hệ thống cơ bản & Giải pháp mở rộng của nhóm (~3 trang)
- Bảng 4 cột: *STT | Hạn chế của phiên bản Core Baseline | Tác động nghiệp vụ/UX | Giải pháp mở rộng của nhóm (Ánh xạ sang mục tương ứng tại Chương 3)*.

---

## CHƯƠNG 3: ĐIỀU CHỈNH, PHÁT TRIỂN MỞ RỘNG & INNOVATION (~40 TRANG — MỤC 6, 7, 8 & 10)

> **QUY TẮC TRÌNH BÀY BẮT BUỘC CHO TỪNG CHỨC NĂNG TRONG CHƯƠNG 3 (ĐỦ 11 TIỂU MỤC CHUẨN MỤC 10):**
> Mỗi chức năng con (`3.1.1` đến `3.3.1`) bắt buộc trình bày nhất quán theo 11 bước:
> 1. *Mô tả nghiệp vụ* | 2. *Yêu cầu (Requirement)* | 3. *Thiết kế (UI/UX Wireframe & Flowchart/Sequence)* | 4. *Database Schema* | 5. *Luồng xử lý (Flow)* | 6. *Trích đoạn Source Code thực tế* | 7. *Giải thích chi tiết từng khối code* | 8. *Hình ảnh Before* | 9. *Hình ảnh After* | 10. *Kết quả Testing* | 11. *Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng/chỉnh sửa*.

### 3.1. Các chức năng mở rộng bắt buộc — Mục 6 (~18 trang)
- **3.1.1. Tích hợp Cổng Thanh Toán Sandbox & Xác Thực Callback HMAC-SHA256 (~5 trang):**
  - Nghiệp vụ đặt cọc 30% dịch vụ cưới qua **VNPay Sandbox**, **MoMo Sandbox**, **VietQR**, và **Studio Direct**.
  - Trích & giải thích code: `src/lib/payment-sandbox.ts` (`signSandboxPayload`, `verifySandboxSignature` dùng `crypto.timingSafeEqual`), `POST /api/payment/sandbox/create`, `POST /api/payment/sandbox/callback`, UI mô phỏng 3 kịch bản (*Thành công / Thất bại / Hủy*) trên `src/app/thanh-toan/[orderCode]/page.tsx`.
  - Minh chứng Before/After + Test Cases + Nhật ký AI.
- **3.1.2. Quản lý Vận Chuyển Ấn Phẩm & Phụ Phí Di Chuyển Ngoại Cảnh (~4 trang):**
  - Nghiệp vụ tính phụ phí theo 4 vùng địa lý (`0đ` nội thành TP.HCM $\rightarrow$ `+300k` ngoại thành $\rightarrow$ `+800k` tỉnh lân cận $\rightarrow$ `+1.5tr` ngoại cảnh/toàn quốc) và theo dõi 4 bước bàn giao (`PREPARING → PRINTING_PACKING → SHIPPING → DELIVERED`).
  - Trích & giải thích code: `src/lib/shipping.ts`, cập nhật `Order` trong `POST /api/checkout`, hiển thị tại `/tai-khoan` và cập nhật tại `/admin/orders`.
- **3.1.3. Hệ thống Khuyến Mãi & Mã Giảm Giá Có Điều Kiện (Voucher Engine) (~4.5 trang):**
  - Nghiệp vụ kiểm tra đa tầng: tồn tại, `isActive`, thời hạn `[startDate, endDate]`, lượt dùng `usedCount < usageLimit`, đơn tối thiểu `minOrderAmount`, trần giảm `maxDiscountAmount`, và tăng `usedCount` trong `prisma.$transaction`.
  - Trích & giải thích code: `model Voucher`, `src/lib/voucher.ts`, `POST /api/vouchers/validate`, CRUD `/admin/vouchers`, script seed `scripts/seed-vouchers.mjs` (`WELCOME10`, `VIPWEDDING`, `EXPIRED2025`).
- **3.1.4. Hệ thống Quản Trị & Thống Kê Kinh Doanh (Admin Dashboard KPI & Charts) (~4.5 trang):**
  - 6 thẻ KPI tổng quan, biểu đồ cột kép Doanh thu & Số đơn 6 tháng, Top gói dịch vụ bán chạy nhất, Phân bổ tỷ lệ 6 trạng thái đơn hàng, cùng hệ thống CRUD phân quyền 7 vai trò RBAC.
  - Trích & giải thích code: `src/app/admin/page.tsx`, `src/components/admin/AdminAnalyticsCharts.tsx`, `src/app/admin/orders/page.tsx`, `src/components/admin/AdminSidebar.tsx`.

### 3.2. Nâng cấp Giao diện & Nghiệp vụ chuyên sâu — Mục 7 (~13 trang)
- **3.2.1. Trang Chủ (Home) & Trang Chi Tiết Dịch Vụ (Product Detail) (~3.5 trang):**
  - Banner sự kiện mùa cưới có đồng hồ đếm ngược lấy từ `Voucher` thật (`SeasonalEventBanner.tsx`), thẻ `PackageCard.tsx` hiển thị giá gốc – giá ưu đãi – huy hiệu `-X%`, trang chi tiết `/bang-gia/[slug]` với gợi ý liên quan, Cross-Sell Add-ons và hệ thống Review/Rating 1–5 sao.
- **3.2.2. Tìm Kiếm, Danh Mục & Bộ Lọc ≥ 05 Thuộc Tính Chuyên Biệt (~3.5 trang):**
  - Phân tích cơ chế kết hợp tìm kiếm từ khóa + sắp xếp + **06 thuộc tính lọc đặc thù dịch vụ cưới** (Loại hình dịch vụ, Khoảng ngân sách, Thời lượng chụp, Quy mô Ekip, Bối cảnh/Địa điểm, Đặc quyền giảm giá/file gốc) trong `src/components/pricing/BespokePricingAtelier.tsx`.
- **3.2.3. Giỏ Dịch Vụ (Cart/Checkout) & Hồ Sơ Khách Hàng (Customer Portal) (~3 trang):**
  - Tăng/giảm số lượng, xóa hạng mục, Upsell dịch vụ bổ sung 1 chạm, cập nhật tổng tiền tức thì (`CartContext`, `/checkout`); trang `/tai-khoan` 4 tab: *Đơn Đặt Dịch Vụ*, *Hồ Sơ Cá Nhân*, *Yêu Thích (`Wishlist`)* và *Đã Xem (`Recently Viewed`)* qua `WishlistContext.tsx`.
- **3.2.4. Thiết Kế Responsive & ≥ 03 Hiệu Ứng Tương Tác Chuẩn UX (~3 trang — tham chiếu `docs/SECTION7_UI_UX_SPECIFICATION.md`):**
  - Ảnh chụp đối chiếu **Desktop `1440px` vs Mobile `375px`** cho 6 màn hình chính.
  - Phân tích mục đích UX của 03 hiệu ứng: (1) *Haute Couture Lightbox Zoom/Swipe* (`CouturePackageLightbox.tsx`), (2) *Interactive Photobooth Film-Strip & Vinyl Player* (`PhotoboothSilverTrayTemplate.tsx`), (3) *Real-time 6-Attribute Filter, Upsell Cart & Live Countdown*.

### 3.3. Chức năng Sáng tạo Điểm Cộng — Innovation (Mục 8) (~9 trang — tham chiếu `docs/SECTION8_INNOVATION_SPECIFICATION.md`)
- **3.3.1. Hệ Thống AI Tư Vấn Concept Cưới & Tự Động Hóa Nội Dung Đa Kênh (AI Wedding Concierge & Omnichannel Engine) + Thiệp Cưới Điện Tử Tương Tác:**
  - Trình bày đầy đủ **11 tiểu mục chuẩn Mục 10**, đặc biệt nhấn mạnh:
    - Kiến trúc tích hợp External APIs: **Google Gemini API (`gemini-2.5-flash`)**, **Meta Graph API**, **Nodemailer SMTP / Resend**.
    - Đặc tả chi tiết JSON `Request / Response` của `POST /api/ai/concierge`, cơ chế chống ảo giác AI (Grounding với `ServicePackage` & `Album` thật trong PostgreSQL), xử lý timeout `12s` và fallback `GROUNDED_FALLBACK`.
    - Khối đo lường hiệu quả Innovation trên `/admin` (AI Concierge Leads, Bài SEO Auto-Blog, Social Auto-Pilot / Comment Copilot, Thiệp cưới & RSVP).
    - Bảng định lượng giá trị mang lại cho **Khách hàng** và **Quản trị viên**.

---

## CHƯƠNG 4: BẢO MẬT HỆ THỐNG & KIỂM THỬ (SECURITY & TESTING) (~12 TRANG — MỤC 6 & MỤC 10)

### 4.1. Đánh giá rủi ro & Biện pháp bảo mật ứng dụng Web TMĐT (~5 trang — tham chiếu `docs/SECTION6_EXTENSION_SECURITY_TESTING.md`)
- Trình bày **Lý thuyết lỗ hổng + Giải pháp thực tế trong mã nguồn + Bằng chứng kiểm tra (ảnh chụp HTTP 403/400)** cho đủ 6 nhóm:
  1. **Authentication & Authorization (RBAC):** Tách biệt phiên `pm_admin_session` (7 vai trò RBAC qua `requirePermission`) và `pm_customer_session` (`bcryptjs` + JWT HS256 `httpOnly` cookie).
  2. **IDOR (Insecure Direct Object Reference):** Chống xem trộm đơn hàng tại `GET /api/orders/[orderCode]` (trả `403 Forbidden` khi tài khoản khác truy cập + ẩn PII khách vãng lai).
  3. **XSS (Cross-Site Scripting):** Lọc mã độc bằng `sanitizePlainText()` (`src/lib/security.ts`) kết hợp React auto-escaping trên Review, Ghi chú đơn hàng, Lời chúc RSVP.
  4. **SQL Injection:** 100% truy vấn tham số hóa qua Prisma ORM.
  5. **Price Tampering, Callback Forgery & Input Validation (`Zod`):** Tính lại giá server-side trên `POST /api/checkout`, xác thực chữ ký HMAC-SHA256 trên callback thanh toán, validate mọi payload bằng `Zod`.
  6. **Bảo vệ Secret Keys & Biến môi trường:** Cấu hình `.env` + `.gitignore`, không commit khóa bí mật lên Git.

### 4.2. Kế hoạch & Kết quả Kiểm thử phần mềm (Testing) (~7 trang)
- **4.2.1. Chiến lược & Phạm vi kiểm thử:** Functional Testing, Boundary Testing (Giá trị biên), Negative/Error Testing (Trường hợp lỗi), Security Testing và Responsive Testing (`1440px` / `375px`).
- **4.2.2. Bảng tổng hợp ≥ 35 Test Cases chi tiết** (8 cột: *Mã TC | Phân hệ | Loại Test | Điều kiện tiên quyết | Dữ liệu đầu vào | Kết quả kỳ vọng | Kết quả thực tế | Trạng thái*):
  - *Nhóm Public & 6-Attribute Filter:* TC-01 → TC-06 (6 cases).
  - *Nhóm Product Detail, Review & Wishlist/Recently Viewed:* TC-07 → TC-11 (5 cases).
  - *Nhóm Customer Auth, Cart & Checkout:* TC-12 → TC-17 (6 cases).
  - *Nhóm Voucher (Valid / Max Cap / Min Order / Expired / Limit):* TC-18 → TC-22 (5 cases).
  - *Nhóm Payment Sandbox (Success / Failed / Cancelled / Tampered HMAC) & Shipping:* TC-23 → TC-28 (6 cases).
  - *Nhóm Admin KPI/CRUD & AI Concierge Innovation:* TC-29 → TC-32 (4 cases).
  - *Nhóm Security (IDOR / XSS / RBAC 403 / Price Tampering):* TC-33 → TC-36 (4 cases).
  - *(Tổng: **36 Test Cases**, tỷ lệ Pass: 36/36 = 100%).*
- **4.2.3. Nhật ký các lỗi thực tế nhóm đã phát hiện & khắc phục (Bug Fix Log):** Trích dẫn trực tiếp từ `git log` (VD: sửa điều hướng Lightbox `186ffa4`, proxy HTTP Range cho video Google Drive `e044a68` & `26361d2`, khôi phục email 2 chiều `9bc8084`, lọc chuỗi `fbclid` khỏi ghi chú khách `edb8b8b`, sửa kiểu `CartServiceItem` & cài `zod` trong build).

---

## CHƯƠNG 5: KẾT LUẬN & HƯỚNG PHÁT TRIỂN (~4 TRANG)

### 5.1. Kết quả đạt được (~1.5 trang)
- Bảng đối chiếu tự đánh giá 100% hoàn thành so với các yêu cầu của **Mục 5 (Core Baseline)**, **Mục 6 (Extensions, Security & Testing)**, **Mục 7 (UI/UX & 6-Attribute Filters)** và **Mục 8 (Innovation AI Concierge)**.
- Tổng kết kỹ năng kỹ thuật & làm việc nhóm đạt được sau đồ án.

### 5.2. Hạn chế còn tồn tại (~1 trang)
- Cổng thanh toán đang vận hành ở chế độ Sandbox HMAC + VietQR (cần đăng ký pháp nhân doanh nghiệp để kết nối Merchant Production VNPay/MoMo).
- Wishlist & Recently Viewed lưu ở `localStorage` phía trình duyệt (chưa đồng bộ đa thiết bị qua bảng DB riêng).
- Chưa tích hợp tự động hóa xuất hóa đơn điện tử (e-Invoice) và đồng bộ tồn kho vật tư in ấn Photobook.

### 5.3. Hướng phát triển trong tương lai (~1.5 trang)
- Nâng cấp thanh toán sang cổng Merchant thực tế & hỗ trợ trả góp 0% cho gói cưới cao cấp.
- Đồng bộ Wishlist/Recently Viewed lên PostgreSQL theo `customerId` và bổ sung gợi ý cá nhân hóa bằng Vector Embeddings (Pinecone).
- Phát triển ứng dụng di động (React Native / PWA) cho Ekip chụp ảnh điểm danh lịch chụp và cập nhật trạng thái bàn giao ảnh tức thì.

---

## TÀI LIỆU THAM KHẢO & PHỤ LỤC BÀN GIAO (~6 TRANG — MỤC 9 & MỤC 10)

### A. Tài liệu tham khảo (~1.5 trang — Chuẩn APA)
- Tài liệu chính thức: Next.js 14 App Router Documentation, Prisma ORM & PostgreSQL Documentation, Tailwind CSS, Framer Motion, Google Gemini API Developer Guide, OWASP Top 10 Web Application Security Risks (2021), Báo cáo Thương mại điện tử Việt Nam (Cục TMĐT và Kinh tế số — Bộ Công Thương).

### B. Phụ lục 1 — Thông tin bàn giao & Minh chứng triển khai (Mục 9) (~1.5 trang)
- **Link Source Code (GitHub):** `https://github.com/gnurt169-max/plusmoments`
- **Link Website triển khai thực tế:** `https://plusmoments.vn`
- **Tài khoản kiểm thử (Demo Accounts):** Tài khoản Customer mẫu + Tài khoản Admin mẫu (ghi rõ hướng dẫn đăng nhập để Giảng viên chấm bài).
- **Danh sách các tài liệu kỹ thuật đi kèm trong repo (`docs/`):**
  1. `docs/CORE_BASELINE_DATA_FLOW.md` (Mục 5)
  2. `docs/SECTION6_EXTENSION_SECURITY_TESTING.md` (Mục 6)
  3. `docs/SECTION7_UI_UX_SPECIFICATION.md` (Mục 7)
  4. `docs/SECTION8_INNOVATION_SPECIFICATION.md` (Mục 8)
  5. `docs/FINAL_REPORT_100P_OUTLINE.md` (Đề cương tổng thể 100 trang)

### C. Phụ lục 2 — Kịch bản Video Demo Sản Phẩm (5 – 7 phút) (~1.5 trang)
- `00:00 – 00:45`: Giới thiệu tổng quan `plusmoments.vn`, Hero, Banner sự kiện đếm ngược & Card giá giảm `-X%`.
- `00:45 – 02:00`: Demo `/bang-gia` (tìm kiếm + lọc kết hợp 6 thuộc tính + Lightbox Zoom/Swipe + Lưu Wishlist) và `/bang-gia/[slug]` (Review 1–5 sao, Cross-Sell Add-ons).
- `02:00 – 03:30`: Demo **AI Wedding Concierge** (nhập nhu cầu thực tế $\rightarrow$ AI gợi ý gói + thêm vào giỏ) $\rightarrow$ `/checkout` (áp mã `EXPIRED2025` báo lỗi $\rightarrow$ áp `WELCOME10` giảm tiền $\rightarrow$ chọn khu vực tính phí vận chuyển $\rightarrow$ tạo đơn).
- `03:30 – 04:45`: Demo `/thanh-toan/[orderCode]` (Sandbox HMAC-SHA256: Thất bại $\rightarrow$ Thành công $\rightarrow$ Biên lai) và `/tai-khoan` (4 tab: Đơn hàng + tiến trình bàn giao, Hồ sơ, Wishlist, Đã xem).
- `04:45 – 06:00`: Demo `/thiep-cuoi` (mẫu tương tác *Noir Photobooth & Silver Tray* + RSVP) và `/admin` (KPI, Biểu đồ doanh thu, Phân bổ trạng thái đơn, Quản lý Voucher & Innovation Metrics).

### D. Phụ lục 3 — Checklist 45+ Hình Ảnh & 30+ Bảng Biểu Cần Chụp/Đưa Vào Báo Cáo (~1.5 trang)
- Danh sách phân nhóm ảnh cần chụp màn hình rõ nét (Desktop `1440px` & Mobile `375px`) kèm ghi chú chú thích hình ảnh cho từng chương, giúp cả nhóm ráp báo cáo Word/LaTeX đồng bộ, không sót minh chứng.
