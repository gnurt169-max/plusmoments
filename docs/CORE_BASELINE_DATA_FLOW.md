# Báo Cáo Kiến Trúc & Luồng Dữ Liệu — Core Baseline (Mục 5)

**Dự án:** Hệ thống Thương mại điện tử Đặt dịch vụ Chụp ảnh & Quay phim Cưới **PlusMoments (`plusmoments.vn`)**  
**Công nghệ lõi:** Next.js 14 (App Router — React Server Components & Client Components), TypeScript, Tailwind CSS, Prisma ORM, PostgreSQL.

---

## 1. Bảng Đối Chiếu 4 Nhóm Chức Năng Nền Tảng (Core Baseline)

| Nhóm chức năng (Mục 5) | Hạng mục cụ thể | Giao diện (Frontend UI) | Backend (API Route / Server Component) | Cơ sở dữ liệu (Prisma Model / Bảng PostgreSQL) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Public Website** | Trang chủ | `src/app/(public)/page.tsx`, `src/components/home/*` | SSR trực tiếp qua `prisma` trong `page.tsx` | `ServicePackage`, `Album`, `BlogPost`, `Testimonial` |
| | Danh mục & Gói dịch vụ | `src/app/(public)/bang-gia/page.tsx`, `src/components/pricing/BespokePricingAtelier.tsx` | SSR truy vấn `ServicePackage` (`isActive: true`) + `GET /api/packages` | `ServicePackage`, `PackageAddon`, `SiteFaq` |
| | Bộ sưu tập & Thiệp cưới | `src/app/(public)/bo-suu-tap/page.tsx`, `src/app/(public)/thiep-cuoi/page.tsx` | SSR truy vấn `Album`, `WeddingInvitation` | `Album`, `AlbumPhoto`, `WeddingInvitation` |
| | Chi tiết gói dịch vụ | `src/app/(public)/bang-gia/[slug]/page.tsx`, `src/components/pricing/PackageDetailClient.tsx` | SSR truy vấn `ServicePackage` theo `slug` + `PackageReview` + 3 gói liên quan | `ServicePackage`, `PackageReview` |
| | Tìm kiếm, Lọc & Sắp xếp | `src/components/pricing/BespokePricingAtelier.tsx` (tìm theo từ khóa, lọc danh mục, lọc ngân sách, sắp xếp giá tăng/giảm/phổ biến) | Client-side reactive filtering từ dữ liệu SSR chuẩn hóa từ PostgreSQL | `ServicePackage` |
| **2. Product / Service** | Giá gốc, Giá khuyến mãi & `% giảm` | `BespokePricingAtelier.tsx`, `PackageDetailClient.tsx` (hiển thị `originalPrice` gạch ngang & badge `-X%` khi có giá khuyến mãi thật) | `ServicePackage.price` & `ServicePackage.originalPrice` quản trị qua `/admin/packages` | `ServicePackage` (`price`, `originalPrice`, `unit`) |
| | Gói dịch vụ liên quan | `PackageDetailClient.tsx` (khối *"Các Gói Dịch Vụ Gợi Ý Liên Quan"*) | SSR `prisma.servicePackage.findMany({ where: { id: { not }, isActive: true }, take: 3 })` | `ServicePackage` |
| | Đánh giá & Xếp hạng (`Review / Rating`) | `PackageDetailClient.tsx` (điểm trung bình 1–5 sao, danh sách đánh giá, form gửi đánh giá) | `GET/POST /api/packages/[slug]/reviews`, `GET/PATCH/DELETE /api/admin/reviews` (kiểm duyệt Admin) | `PackageReview` (FK `packageId`, `customerId?`, `rating`, `comment`, `isApproved`) |
| **3. Customer** | Đăng ký / Đăng nhập / Đăng xuất | `src/app/(public)/tai-khoan/page.tsx`, `src/components/layout/Header.tsx` | `POST /api/customer/register`, `POST /api/customer/login`, `POST /api/customer/logout`, `src/lib/customer-auth.ts` (bcrypt + JWT HS256 `httpOnly` cookie) | `Customer` (`email`, `passwordHash`, `fullName`, `phone`, `weddingDate`, `address`) |
| | Hồ sơ khách hàng | `src/app/(public)/tai-khoan/page.tsx` (tab Hồ Sơ Cá Nhân) | `GET/PATCH /api/customer/me` | `Customer` |
| | Giỏ dịch vụ (`Booking Bag`) | `src/context/CartContext.tsx`, `Header.tsx` (badge số lượng), `BespokePricingAtelier.tsx`, `PackageDetailClient.tsx` | Lưu bền vững trên `localStorage` (`pm_booking_bag_v1`), đồng bộ đa trang qua React Context | Khớp giá thật từ `ServicePackage` & `PackageAddon` khi Checkout |
| | Thanh toán & Đặt dịch vụ (`Checkout`) | `src/app/(public)/checkout/page.tsx`, `src/app/(public)/thanh-toan/[orderCode]/page.tsx` | `POST /api/checkout` (tính lại tổng tiền từ DB, kiểm tra voucher, tạo `Order`, gửi email 2 chiều) | `Order`, `ServicePackage`, `PackageAddon`, `Customer` |
| | Theo dõi Đơn hàng & Trạng thái đơn | `src/app/(public)/tai-khoan/page.tsx` (tiến trình 4 bước theo thời gian thực) | `GET /api/customer/me` + `POST /api/payment/webhook` + `/admin/orders` | `Order` (`orderCode`, `status`: `PENDING → PAID → IN_PROGRESS → COMPLETED / CANCELLED`) |
| **4. Data Flow** | Tài liệu kiến trúc 2 chiều | `docs/CORE_BASELINE_DATA_FLOW.md` | Minh họa đầy đủ chiều đi (Request/Write) và chiều về (Query/Response/Revalidate) | PostgreSQL qua Prisma ORM |

---

## 2. Kiến Trúc Luồng Dữ Liệu 2 Chiều Tổng Quát

Hệ thống sử dụng mô hình **Full-Stack Next.js App Router** với hai đường truyền dữ liệu rõ ràng:

- **Chiều đọc (Read Path — SSR / GET API):**  
  `PostgreSQL` $\rightarrow$ `Prisma Client` $\rightarrow$ `Next.js Server Component / Route Handler` $\rightarrow$ `JSON / Serialized Props` $\rightarrow$ `Client UI`.
- **Chiều ghi (Write Path — POST / PATCH / DELETE API):**  
  `Client UI (Form / Action)` $\rightarrow$ `fetch('/api/...')` $\rightarrow$ `Validate Input & Auth (JWT Cookie)` $\rightarrow$ `Prisma Transaction / Query` $\rightarrow$ `PostgreSQL` $\rightarrow$ `Email / Webhook (nếu có)` $\rightarrow$ `JSON Response` $\rightarrow$ `Cập nhật UI State`.

---

## 3. Phân Tích Chi Tiết 3 Luồng Dữ Liệu Cốt Lõi

### Luồng 1: Tìm kiếm, Lọc & Sắp xếp Gói Dịch Vụ (`/bang-gia`)

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant UI as BespokePricingAtelier (Client)
    participant SSR as /bang-gia/page.tsx (Server)
    participant DB as PostgreSQL (ServicePackage)

    User->>SSR: Truy cập /bang-gia
    SSR->>DB: prisma.servicePackage.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } })
    DB-->>SSR: Danh sách gói dịch vụ (price, originalPrice, category, features)
    SSR-->>UI: Render HTML + truyền props packages[]
    User->>UI: Nhập từ khóa / Chọn danh mục / Chọn ngân sách / Sắp xếp giá
    UI->>UI: Lọc & sắp xếp tức thì theo searchQuery, categoryFilter, budgetFilter, sortBy
    UI-->>User: Cập nhật danh sách gói dịch vụ + giá niêm yết & % giảm (nếu có)
```

- **Chiều đi (Request):** Khi khách truy cập `/bang-gia`, Server Component đọc toàn bộ danh sách gói đang kích hoạt từ bảng `ServicePackage` trong PostgreSQL.
- **Chiều về & Tương tác:** Dữ liệu được serialize gửi xuống `BespokePricingAtelier`. Khi người dùng gõ từ khóa, chọn danh mục (`Phóng Sự Cưới`, `Pre-Wedding`, ...), lọc phân khúc ngân sách (`< 15 triệu`, `15 – 25 triệu`, `> 25 triệu`) hoặc sắp xếp (`Phổ biến nhất`, `Giá tăng dần`, `Giá giảm dần`), UI phản hồi tức thì với độ trễ 0ms.

---

### Luồng 2: Giỏ Dịch Vụ & Checkout Tạo Đơn Hàng (`/checkout` → `POST /api/checkout`)

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant Cart as CartContext (localStorage)
    participant UI as /checkout/page.tsx
    participant API as POST /api/checkout
    participant DB as PostgreSQL (Order, ServicePackage, PackageAddon)
    participant Mail as Mailer (SMTP/Resend)

    User->>Cart: Bấm "Chọn Gói Vào Giỏ" tại /bang-gia hoặc /bang-gia/[slug]
    Cart-->>UI: Cập nhật danh sách gói + dịch vụ cộng thêm (Add-ons)
    User->>UI: Nhập thông tin liên hệ, ngày cưới, mã voucher (nếu có) & bấm "Xác Nhận Đặt Lịch"
    UI->>API: POST /api/checkout { items[], customerName, phone, email, weddingDate, voucherCode }
    API->>DB: Truy vấn giá gốc từ ServicePackage & PackageAddon (không tin giá từ Client)
    DB-->>API: Đơn giá chính xác từng hạng mục
    API->>API: Tính subtotal, discountAmount (voucher), totalAmount & sinh orderCode (PM-...)
    API->>DB: prisma.order.create({ orderCode, status: 'PENDING', items, customerId, totalAmount })
    DB-->>API: Bản ghi Order mới lưu thành công
    API->>Mail: Promise.allSettled([gửi Email Admin, gửi Email xác nhận Khách hàng])
    API-->>UI: 201 Created { orderCode, totalAmount, paymentUrl }
    UI->>Cart: clearCart()
    UI-->>User: Điều hướng sang /thanh-toan/[orderCode] (hiển thị VietQR / xác nhận đơn)
```

- **Bảo mật tính giá (Server-Side Price Verification):** Client chỉ gửi danh sách `id`, `type` (`package` / `addon`) và `quantity`. Backend `POST /api/checkout` luôn truy vấn lại đơn giá thật trong `ServicePackage` và `PackageAddon` trên PostgreSQL để tính `totalAmount`, ngăn chặn gian lận sửa giá từ phía trình duyệt.
- **Đồng bộ tài khoản:** Nếu khách hàng đang đăng nhập (có cookie `pm_customer_session`), `Order` tự động gắn `customerId` để hiển thị ngay trong lịch sử đơn hàng tại `/tai-khoan`.

---

### Luồng 3: Đăng Nhập Khách Hàng & Theo Dõi Trạng Thái Đơn Hàng (`/tai-khoan`)

```mermaid
flowchart LR
    A["Khách hàng đăng nhập / đăng ký<br/>(/tai-khoan)"] --> B["POST /api/customer/login<br/>hoặc /api/customer/register"]
    B --> C["Xác thực bcrypt + cấp JWT HS256<br/>Cookie httpOnly: pm_customer_session"]
    C --> D["GET /api/customer/me"]
    D --> E["PostgreSQL:<br/>Customer + Order (orderBy createdAt desc)"]
    E --> F["Hiển thị Hồ sơ & Tiến trình Đơn hàng:<br/>PENDING -> PAID -> IN_PROGRESS -> COMPLETED"]
    G["Admin (/admin/orders)<br/>hoặc SePay/Casso Webhook"] --> H["Cập nhật Order.status<br/>trong PostgreSQL"]
    H --> E
```

- **Quy trình chuyển trạng thái đơn (`OrderStatus`):**
  1. `PENDING` (*Chờ xác nhận*): Đơn vừa được khách đặt thành công qua `/checkout`.
  2. `PAID` (*Đã đặt cọc*): Tự động chuyển khi nhận webhook thanh toán VietQR hoặc khi Admin xác nhận đặt cọc.
  3. `IN_PROGRESS` (*Đang thực hiện*): Ekip PlusMoments đang triển khai chụp/quay hoặc hậu kỳ.
  4. `COMPLETED` (*Hoàn thành*): Đã bàn giao trọn vẹn ảnh, phim và ấn phẩm cho dâu rể.
  5. `CANCELLED` (*Đã hủy*): Đơn bị hủy theo yêu cầu.
- **Tự động gộp đơn cũ:** Khi khách từng đặt dịch vụ với tư cách khách vãng lai (Guest Checkout) rồi mới đăng ký tài khoản bằng đúng email đó, `POST /api/customer/register` tự động liên kết các đơn hàng cũ cùng email về tài khoản vừa tạo để khách theo dõi xuyên suốt.

---

## 4. Tóm Tắt Giá Trị Nghiệp Vụ Đạt Được

1. **Đầy đủ chuẩn Thương mại điện tử dịch vụ (Service E-Commerce):** Khép kín toàn bộ hành trình từ khám phá dịch vụ $\rightarrow$ tìm kiếm/lọc/so sánh $\rightarrow$ xem chi tiết & đánh giá thực tế $\rightarrow$ thêm giỏ dịch vụ & thanh toán $\rightarrow$ quản lý hồ sơ & theo dõi trạng thái đơn theo thời gian thực.
2. **Dữ liệu thật 100% từ PostgreSQL:** Không dùng dữ liệu giả lập (mock) ở tầng dịch vụ, giá khuyến mãi, đánh giá hay đơn hàng; mọi thao tác CRUD đều đi qua Prisma ORM và lưu trữ bền vững.
3. **Sẵn sàng mở rộng:** Kiến trúc tách biệt rõ Presentation (`src/components`), Routing/API (`src/app/api`), Auth/Utilities (`src/lib`) và Data Schema (`prisma/schema.prisma`), thuận tiện cho việc bổ sung thanh toán trực tuyến, quản lý lịch ekip hoặc tích hợp CRM.
