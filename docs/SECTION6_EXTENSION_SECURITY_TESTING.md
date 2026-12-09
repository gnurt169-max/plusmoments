# Báo Cáo Minh Chứng Kỹ Thuật — Mục 6: Các Yêu Cầu Mở Rộng Bắt Buộc, Bảo Mật & Kiểm Thử

**Dự án:** Nền tảng Thương mại điện tử Đặt dịch vụ Chụp ảnh & Quay phim Cưới **PlusMoments (`plusmoments.vn`)**  
**Phạm vi tài liệu:** Minh chứng kỹ thuật cho Chương 3 (Thiết kế & Triển khai) và Chương 4 (Bảo mật & Kiểm thử) theo chuẩn 8 hạng mục Mục 6.

---

## 1. Kiến Trúc & Luồng Xử Lý Các Phân Hệ Mở Rộng

### 1.1 Cổng Thanh Toán Sandbox & Xác Thực Callback HMAC-SHA256 (`Payment`)

Hệ thống hỗ trợ 4 phương thức thanh toán tại `/checkout`: **VNPay Sandbox (`VNPAY_SANDBOX`)**, **MoMo Sandbox (`MOMO_SANDBOX`)**, **Chuyển khoản VietQR (`VIETQR`)**, và **Chốt lịch tại Studio (`STUDIO_DIRECT`)**.

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant UI as /thanh-toan/[orderCode]
    participant CreateAPI as POST /api/payment/sandbox/create
    participant CallbackAPI as POST /api/payment/sandbox/callback
    participant DB as PostgreSQL (Order)

    User->>UI: Chọn kịch bản Sandbox (Thành công / Thất bại / Hủy)
    UI->>CreateAPI: { orderCode, gateway }
    CreateAPI->>CreateAPI: Sinh transactionId + ký HMAC-SHA256(orderCode|txId|amount|gateway|ts)
    CreateAPI->>DB: Cập nhật Order (transactionId, paymentMethod, paymentStatus='PENDING')
    CreateAPI-->>UI: { paymentRequest: { orderCode, transactionId, amount, timestamp, signature } }
    UI->>CallbackAPI: Gửi Payment Response kèm signature + result ('SUCCESS'|'FAILED'|'CANCELLED')
    CallbackAPI->>CallbackAPI: verifySandboxSignature() bằng crypto.timingSafeEqual() + kiểm tra TTL 30 phút
    alt Chữ ký hợp lệ
        CallbackAPI->>DB: Cập nhật Order.status & paymentStatus ('PAID' | 'FAILED' | 'CANCELLED') + paidAt
        CallbackAPI-->>UI: 200 OK + Biên lai giao dịch
    else Chữ ký bị giả mạo
        CallbackAPI-->>UI: 403 Forbidden (Từ chối cập nhật đơn)
    end
```

- **Mã nguồn chính:** `src/lib/payment-sandbox.ts`, `src/app/api/payment/sandbox/create/route.ts`, `src/app/api/payment/sandbox/callback/route.ts`, `src/app/thanh-toan/[orderCode]/page.tsx`.

---

### 1.2 Phí Vận Chuyển Ấn Phẩm & Phụ Phí Di Chuyển Ngoại Cảnh (`Shipping / Delivery`)

Do đặc thù ngành cưới kết hợp dịch vụ ekip tại chỗ và bàn giao ấn phẩm vật lý (Photobook, ảnh cổng ép gỗ, khung hình), hệ thống triển khai:
- **Tính phí tự động theo khu vực (`src/lib/shipping.ts`):**
  - Nội thành TP.HCM: **Miễn phí (`0đ`)**.
  - Ngoại thành TP.HCM (Thủ Đức, Bình Chánh, Nhà Bè, Củ Chi...): **`+300.000đ`**.
  - Tỉnh lân cận (Đồng Nai, Bình Dương, Long An, Vũng Tàu, Tây Ninh): **`+800.000đ`**.
  - Ngoại cảnh / Toàn quốc (Đà Lạt, Phú Quốc, Đà Nẵng, Hà Nội...): **`+1.500.000đ`**.
- **Theo dõi trạng thái giao nhận 4 bước (`DeliveryStatus`):**
  `PREPARING` (*Chờ chuẩn bị*) $\rightarrow$ `PRINTING_PACKING` (*Đang in ấn / đóng gói*) $\rightarrow$ `SHIPPING` (*Đang giao hàng*) $\rightarrow$ `DELIVERED` (*Đã bàn giao*).
- **Đồng bộ 2 chiều:** Admin cập nhật tại `/admin/orders` (`PUT /api/admin/orders`), khách hàng theo dõi trực quan theo thời gian thực tại `/tai-khoan`.

---

### 1.3 Hệ Thống Mã Giảm Giá Có Điều Kiện (`Voucher / Promotion`)

- **Cơ sở dữ liệu (`model Voucher` trong `prisma/schema.prisma`):** Quản lý `code`, `discountType` (`PERCENT` | `FIXED`), `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `startDate`, `endDate`, `usageLimit`, `usedCount`, `applicableTo`, `isActive`.
- **Luồng kiểm tra (`src/lib/voucher.ts` & `POST /api/vouchers/validate`):**
  1. Chuẩn hóa mã chữ hoa & truy vấn PostgreSQL.
  2. Kiểm tra lần lượt: tồn tại $\rightarrow$ `isActive` $\rightarrow$ trong khoảng `[startDate, endDate]` $\rightarrow$ `usedCount < usageLimit` $\rightarrow$ `subtotal >= minOrderAmount` $\rightarrow$ đúng nhóm dịch vụ `applicableTo`.
  3. Tính mức giảm và giới hạn trần `maxDiscountAmount`.
  4. Khi `POST /api/checkout` tạo đơn trong `prisma.$transaction`, tự động tăng `usedCount += 1`.
- **Quản trị CRUD:** `/admin/vouchers` & `/api/admin/vouchers` (tạo mới, bật/tắt, xóa).
- **Dữ liệu mẫu đã seed (`scripts/seed-vouchers.mjs`):** `WELCOME10` (giảm 10%, tối đa 2tr, đơn từ 5tr), `VIPWEDDING` (giảm 1.5tr, đơn từ 15tr), `EXPIRED2025` (đã hết hạn — phục vụ test case lỗi).

---

### 1.4 Bảng Điều Khiển Quản Trị & Biểu Đồ Phân Tích (`Admin Dashboard`)

- **Trang tổng quan `/admin` (`src/app/admin/page.tsx` & `src/components/admin/AdminAnalyticsCharts.tsx`):**
  - **6 Thẻ KPI trực quan:** Tổng doanh thu đã thanh toán, Tổng đơn đặt dịch vụ & số đơn chờ xử lý/bàn giao, Gói dịch vụ bán chạy nhất, Tổng khách hàng & Leads, Thiệp cưới online (lượt xem + RSVP), Số Voucher đang kích hoạt.
  - **2 Biểu đồ phân tích:** Biểu đồ cột kép Doanh thu & Số lượng đơn 6 tháng gần nhất; Biểu đồ tỷ trọng đơn hàng & doanh thu theo từng gói dịch vụ.
- **Đầy đủ CRUD các thực thể cốt lõi:** Gói dịch vụ (`/admin/packages`), Đơn hàng & Giao nhận (`/admin/orders`), Mã giảm giá (`/admin/vouchers`), Bộ sưu tập (`/admin/albums`), Khách hàng/Leads (`/admin/leads`), Người dùng & Phân quyền (`/admin/users`).

---

### 1.5 Chức Năng Mở Rộng Có Giá Trị Nghiệp Vụ & Responsive

- **Chức năng mở rộng độc bản:** **Hệ thống Thiệp Cưới Online Tương Tác & Sổ Lưu Bút / RSVP Điện Tử** (`/thiep-cuoi`, `/thiep-cuoi/[slug]`, `/thiep-cuoi/tao-moi`, `/admin/invitations`) gồm các mẫu thiệp cao cấp (như *Noir Photobooth & Silver Tray* với hiệu ứng nhả dải phim 3 ảnh, đĩa than phát nhạc nền và phong bì lụa mở thiệp). Khách mời xác nhận tham dự & gửi lời chúc lưu trực tiếp vào bảng `InvitationRsvp` trên PostgreSQL.
- **Kiểm tra Responsive:** Toàn bộ trang chủ (`/`), bảng giá (`/bang-gia`), chi tiết gói (`/bang-gia/[slug]`), giỏ dịch vụ (`/checkout`), thanh toán (`/thanh-toan/[orderCode]`), tài khoản (`/tai-khoan`) và bảng quản trị (`/admin`) tương thích hoàn toàn trên cả **Desktop (`1440px`)** lẫn **Mobile (`375px / 390px`)** không vỡ layout, không tràn ngang.

---

## 2. Phân Tích Rủi Ro Bảo Mật & Biện Pháp Khắc Phục (Security Matrix)

| Rủi ro bảo mật | Mức độ | Biện pháp kỹ thuật đã triển khai trong mã nguồn | File minh chứng |
| :--- | :---: | :--- | :--- |
| **Broken Access Control / RBAC** | Cao | Tách biệt hoàn toàn phiên `ADMIN` (`pm_admin_session`) và `CUSTOMER` (`pm_customer_session`). Mọi API `/api/admin/*` đều gọi `requirePermission(...)` trả HTTP `403 Forbidden` nếu thiếu quyền phân hệ. | `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/customer-auth.ts` |
| **IDOR (Xem trộm đơn hàng người khác)** | Cao | `GET /api/orders/[orderCode]` kiểm tra `order.customerId` so với `customerSession.customerId`: trả **HTTP `403`** nếu tài khoản khác cố truy cập; đồng thời ẩn (mask) email, SĐT, địa chỉ đối với truy cập chưa đăng nhập. | `src/app/api/orders/[orderCode]/route.ts` |
| **Price Tampering (Sửa giá từ trình duyệt)** | Cao | `POST /api/checkout` không bao giờ tin giá gửi từ Client; luôn truy vấn lại đơn giá gốc từ `ServicePackage`, `PackageAddon`, `Voucher`, và `calculateShippingFee` trên server. | `src/app/api/checkout/route.ts` |
| **Payment Callback Forgery (Giả mạo Webhook)** | Cao | Callback Sandbox bắt buộc xác thực chữ ký **HMAC-SHA256** bằng `crypto.timingSafeEqual` + kiểm tra hạn phiên 30 phút; từ chối bằng HTTP `403` nếu sai chữ ký. | `src/lib/payment-sandbox.ts`, `src/app/api/payment/sandbox/callback/route.ts` |
| **Stored XSS (Chèn mã độc qua Review/Ghi chú)** | Trung bình | Áp dụng hàm `sanitizePlainText()` loại bỏ thẻ `<script>`, thẻ HTML, thuộc tính `on*=`, giao thức `javascript:` kết hợp `Zod` schema validation trên Checkout & Reviews. | `src/lib/security.ts`, `src/app/api/checkout/route.ts`, `src/app/api/packages/[slug]/reviews/route.ts` |
| **SQL Injection** | Cao | 100% truy vấn dùng **Prisma ORM Parameterized Queries**, tuyệt đối không nối chuỗi SQL thô. | Toàn bộ `src/app/api/**` |
| **Lộ mật khẩu & Secret Keys** | Cao | Mật khẩu băm bằng `bcryptjs` (salt rounds = 10); cookie dùng `httpOnly`, `sameSite: 'lax'`, `secure` trên production; toàn bộ khóa bí mật (`DATABASE_URL`, `JWT_SECRET`, `PAYMENT_SANDBOX_SECRET`, SMTP) lưu qua `.env` (được ignore trong `.gitignore`). | `src/lib/customer-auth.ts`, `.gitignore` |

---

## 3. Bộ Test Cases Kiểm Thử Hệ Thống (Functional, Boundary & Error Cases)

| Mã TC | Phân hệ | Loại Test | Kịch bản & Dữ liệu đầu vào | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- | :---: |
| **TC-01** | Voucher | Functional | Nhập `WELCOME10` với giỏ hàng `12.000.000đ` tại `/checkout` | Hợp lệ: giảm `10% = 1.200.000đ`, cập nhật tổng dự toán chính xác | PASS |
| **TC-02** | Voucher | Boundary (Trần giảm) | Nhập `WELCOME10` với giỏ hàng `30.000.000đ` (10% = 3tr > trần 2tr) | Áp trần `maxDiscountAmount`: chỉ giảm tối đa `2.000.000đ` | PASS |
| **TC-03** | Voucher | Boundary (Đơn tối thiểu) | Nhập `VIPWEDDING` (đơn tối thiểu 15tr) với giỏ hàng `12.000.000đ` | HTTP `400`, báo lỗi: *"chỉ áp dụng cho đơn từ 15.000.000đ trở lên"* | PASS |
| **TC-04** | Voucher | Error (Hết hạn) | Nhập mã `EXPIRED2025` (hết hạn 31/12/2025) | HTTP `400`, báo lỗi: *"Mã EXPIRED2025 đã hết hạn sử dụng"* | PASS |
| **TC-05** | Shipping | Functional | Chọn `TP. Hồ Chí Minh (Nội thành)` rồi đổi sang `Ngoại cảnh / Toàn quốc` | Phí vận chuyển tự động đổi từ `0đ` sang `+1.500.000đ` và cộng vào tổng đơn | PASS |
| **TC-06** | Payment | Functional (Success) | Tại `/thanh-toan/[orderCode]`, bấm **✓ Thanh Toán Thành Công** | Tạo `transactionId`, xác thực HMAC-SHA256 hợp lệ, DB đổi `status = PAID`, hiện biên lai | PASS |
| **TC-07** | Payment | Error (Failed/Cancel) | Bấm **✕ Mô Phỏng Thất Bại** hoặc **⊘ Hủy Giao Dịch** | DB cập nhật `status = FAILED` / `CANCELLED`, hiển thị thông báo & nút thử lại | PASS |
| **TC-08** | Payment | Security (Tampered Sig) | Gửi `POST /api/payment/sandbox/callback` với `signature` giả mạo | Bị từ chối với HTTP `403 Forbidden`, đơn hàng không đổi trạng thái | PASS |
| **TC-09** | Checkout | Security (Price Tamper) | Sửa `items[0].price = 1000` trong request `POST /api/checkout` | Server bỏ qua giá client, tính lại bằng giá gốc trong bảng `ServicePackage` | PASS |
| **TC-10** | Security | IDOR | Tài khoản khách B gọi `GET /api/orders/[orderCode-của-A]` | Bị chặn với HTTP `403 Forbidden` | PASS |
| **TC-11** | Security | Stored XSS | Gửi review chứa `<script>alert(1)</script> Rất đẹp` tại `/bang-gia/[slug]` | Chuỗi `<script>` bị lọc sạch bởi `sanitizePlainText`, chỉ lưu văn bản thuần | PASS |
| **TC-12** | Delivery | Functional | Admin đổi trạng thái giao nhận sang `Đang giao hàng` tại `/admin/orders` | Trang `/tai-khoan` của khách hàng cập nhật tiến trình giao nhận lên bước 3/4 | PASS |
