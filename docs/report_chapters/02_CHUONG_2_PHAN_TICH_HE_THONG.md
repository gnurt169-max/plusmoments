# CHƯƠNG 2: PHÂN TÍCH HỆ THỐNG VÀ CORE BASELINE (MỤC 5)

## 2.1. Phân tích và đối sánh 03 website tương tự theo 9 tiêu chí bắt buộc

Trước khi thiết kế kiến trúc kỹ thuật và giao diện người dùng cho `plusmoments.vn`, nhóm tiến hành khảo sát và đối sánh chuyên sâu **03 nền tảng tiêu biểu** đại diện cho hai nhóm đối chiếu trực tiếp: (1) các thương hiệu dịch vụ cưới hàng đầu tại Việt Nam (**TuArt Wedding** và **Nicole Bridal / Mimosa Wedding**) để học hỏi đặc thù nghiệp vụ cưới hỏi trong nước, và (2) các nền tảng công nghệ dịch vụ chuẩn quốc tế (**Albumse.online** & **Klook Experiences**) để chuẩn hóa cơ chế lọc đa thuộc tính, giỏ dịch vụ, đặt cọc trực tuyến và cổng chọn ảnh hậu kỳ.

### 2.1.1. Tổng quan 03 hệ thống tham chiếu

1. **Hệ thống tham chiếu 1 — TuArt Wedding (`tuart.net`):** Hệ thống studio ảnh cưới quy mô lớn có chi nhánh khắp Bắc – Trung – Nam. Thế mạnh nằm ở kho bộ sưu tập ảnh cưới đồ sộ, độ phủ thương hiệu cao và danh mục gói chụp đa dạng theo địa điểm. Tuy nhiên, website thiên về dạng tin tức/giới thiệu (WordPress), chưa có giỏ dịch vụ, chưa cho phép chọn Add-ons, không có thanh toán đặt cọc trực tuyến và mật độ banner khuyến mãi dày đặc làm giảm cảm giác sang trọng.
2. **Hệ thống tham chiếu 2 — Nicole Bridal / Mimosa Wedding (`nicolebridal.vn` / `mimosawedding.vn`):** Đại diện cho nhóm thương hiệu cưới chú trọng thẩm mỹ váy cưới và gói Pre-Wedding. Điểm mạnh là bố cục hình ảnh thanh lịch, bảng giá trình bày theo từng bài viết chi tiết và bài blog cẩm nang cưới phong phú. Tuy vậy, trải nghiệm vẫn dừng ở mức để lại số điện thoại tư vấn (Lead Form), thiếu bộ lọc đa thuộc tính (ngân sách, quy mô ekip, thời lượng), thiếu cổng tài khoản theo dõi đơn và không có đánh giá sao (`Review/Rating`) gắn trực tiếp vào từng gói.
3. **Hệ thống tham chiếu 3 — Albumse.online & Klook Experiences (`albumse.online` / `klook.com`):** Đại diện cho chuẩn mực công nghệ đặt dịch vụ và hậu kỳ ảnh trực tuyến. Klook xuất sắc về bộ lọc nhiều thuộc tính, giỏ dịch vụ, mã giảm giá (Voucher), tính tổng tiền thời gian thực và theo dõi trạng thái đơn; trong khi Albumse.online là hình mẫu tối ưu cho quy trình cô dâu chú rể mở khóa mã PIN, chọn ảnh chỉnh sửa/in Photobook và ghi chú trực tiếp cho thợ hậu kỳ.

> **[CHÈN HÌNH 2.1: Giao diện trang bảng giá và tư vấn của đối thủ tham chiếu 1 — TuArt Wedding]**
> - **Đường dẫn trang cần chụp:** `https://tuart.net/vi/bang-gia/` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp màn hình khu vực bảng giá dịch vụ và form đăng ký tư vấn, thể hiện rõ bố cục tin tức truyền thống và việc chưa tích hợp giỏ dịch vụ/checkout trực tuyến.
> - **Ghi chú phân tích dưới hình:** *Hình 2.1: Phân tích giao diện và quy trình đặt lịch của nền tảng tham chiếu TuArt Wedding.*

> **[CHÈN HÌNH 2.2: Giao diện danh mục gói chụp và ưu đãi của đối thủ tham chiếu 2 — Nicole Bridal / Mimosa]**
> - **Đường dẫn trang cần chụp:** Trang bảng giá / dịch vụ của `nicolebridal.vn` hoặc `mimosawedding.vn` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp khu vực trình bày danh sách gói chụp và hình ảnh minh họa, làm nổi bật phong cách biên tập ảnh đẹp nhưng thiếu công cụ lọc đa thuộc tính và giỏ đặt dịch vụ.
> - **Ghi chú phân tích dưới hình:** *Hình 2.2: Phân tích trải nghiệm trình bày sản phẩm của đối thủ tham chiếu Nicole Bridal / Mimosa.*

> **[CHÈN HÌNH 2.3: Giao diện bộ lọc đa thuộc tính và chọn ảnh trực tuyến tham chiếu — Albumse.online & Klook]**
> - **Đường dẫn trang cần chụp:** Trang lọc trải nghiệm trên `klook.com` kết hợp giao diện chọn ảnh trên `albumse.online` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp rõ cụm bộ lọc nhiều thuộc tính, luồng Checkout áp voucher (Klook) và giao diện lưới ảnh chọn in/chỉnh sửa trực tuyến (Albumse.online).
> - **Ghi chú phân tích dưới hình:** *Hình 2.3: Mô hình tham chiếu công nghệ lọc đa thuộc tính (Klook) và chọn ảnh hậu kỳ (Albumse.online).*

### 2.1.2. Ma trận đối sánh chi tiết theo 9 tiêu chí bắt buộc

### Bảng 2.1: Ma trận đối sánh 03 nền tảng tham chiếu theo 9 tiêu chí bắt buộc

| Tiêu chí | 1. TuArt Wedding | 2. Nicole Bridal / Mimosa | 3. Albumse.online & Klook | **PlusMoments.vn (Đề xuất)** |
| :--- | :--- | :--- | :--- | :--- |
| **1. Layout** | Dạng blog/báo chí truyền thống, nhiều khối văn bản và banner rực rỡ. | Bố cục tạp chí sáng sủa, khoảng trắng khá tốt nhưng chưa đồng nhất giữa trang dịch vụ và blog. | Giao diện ứng dụng web hiện đại, tập trung mạnh vào lưới thẻ (Card Grid) và thanh công cụ cố định. | **Quiet Luxury Editorial** (`#FAF7F2`, `#A68256`), lưới phòng tranh bất đối xứng, đồng nhất 100% từ Trang chủ đến Cổng trả ảnh. |
| **2. Navigation** | Menu đa cấp nhiều mục con, dễ gây rối trên màn hình di động. | Menu tối giản nhưng thiếu lối tắt giỏ dịch vụ và cổng tài khoản khách hàng. | Thanh điều hướng rõ ràng có badge giỏ hàng, lịch sử đơn và thanh lọc nhanh. | Header tinh giản tích hợp badge **Booking Bag**, icon **Tài khoản `/tai-khoan`**, Full-screen Editorial Drawer trên mobile. |
| **3. Product / Service** | Trình bày bảng giá trong bài viết dài; khó so sánh nhanh quyền lợi giữa các gói. | Có hình ảnh đẹp nhưng thiếu trang chi tiết chuẩn hóa, thiếu Cross-Sell và Review sao. | Thông tin gói cấu trúc hóa rõ ràng (giá gốc, giá giảm, `% giảm`, đánh giá sao, gợi ý liên quan). | Trang chi tiết `/bang-gia/[slug]` đầy đủ hạng mục bàn giao, **Lightbox Zoom 1.75x**, **Cross-Sell Add-ons** và **Review 1–5 sao**. |
| **4. Search** | Tìm kiếm bài viết WordPress cơ bản, chưa tìm trực tiếp theo tên gói/đặc quyền. | Thanh tìm kiếm ẩn hoặc chỉ tìm theo tiêu đề bài blog. | Tìm kiếm từ khóa thời gian thực kèm gợi ý nhanh. | Tìm kiếm tức thì (0ms) trên `/bang-gia` theo tên gói, hạng mục, bối cảnh và hỗ trợ **AI Wedding Concierge** tìm bằng ngôn ngữ tự nhiên. |
| **5. Filter** | Chỉ phân loại thô theo địa điểm chụp (Hà Nội, Đà Nẵng, TP.HCM...). | Lọc đơn cấp theo danh mục sản phẩm/bộ sưu tập. | Lọc kết hợp đa thuộc tính (giá, thời lượng, danh mục, đánh giá) + sắp xếp linh hoạt. | **Bộ lọc kết hợp 06 thuộc tính chuyên biệt ngành cưới** (Danh mục, Ngân sách, Thời lượng, Quy mô Ekip, Bối cảnh, Đặc quyền) + sắp xếp 3 chiều. |
| **6. Cart** | **Không có** (chỉ gọi điện hoặc nhắn tin fanpage). | **Không có** (chỉ điền form tư vấn). | Giỏ dịch vụ hoàn chỉnh, cho phép chọn thêm tùy chọn bổ sung và chỉnh số lượng. | **Booking Bag (`CartContext`)** lưu `localStorage`, chỉnh số lượng/xóa, gợi ý **Upsell Add-ons** 1 chạm. |
| **7. Checkout** | Không hỗ trợ checkout trực tuyến hay tính phụ phí di chuyển tự động. | Không hỗ trợ checkout hay cổng thanh toán trực tuyến. | Checkout đa bước có áp mã giảm giá, tính phí phát sinh và thanh toán cổng điện tử. | Checkout 1 trang bảo mật **Server-side Price Verification**, chọn khu vực tính phụ phí 4 vùng, **Sandbox Payment ký HMAC-SHA256** & VietQR. |
| **8. Promotion** | Đăng bài/banner khuyến mãi thủ công, không tự tính tiền giảm. | Banner ưu đãi mùa cưới tĩnh, khách phải nhắn tin hỏi điều kiện áp dụng. | Mã Voucher kiểm tra tự động theo điều kiện đơn tối thiểu, trần giảm và thời hạn. | **Voucher Engine 6 tầng điều kiện** (`WELCOME10`, `VIPWEDDING`) + **Banner đếm ngược** lấy trực tiếp từ bảng `Voucher` PostgreSQL. |
| **9. UX** | Tốc độ tải ảnh nặng; thiếu tương tác hậu mãi (chọn ảnh/thiệp cưới). | Thẩm mỹ tốt nhưng thiếu cá nhân hóa và tương tác thời gian thực. | UX giao dịch & chọn ảnh cực kỳ mượt mà, rõ ràng trạng thái từng bước. | Tích hợp **03 hiệu ứng UX có mục đích** (Lightbox Zoom, Photobooth Thiệp cưới, Live Filter/Countdown) + **Cổng trả ảnh Masonry Zero-CLS**. |

### 2.1.3. Tổng hợp bài học kinh nghiệm và điểm cải tiến của PlusMoments.vn

### Bảng 2.2: Tổng hợp bài học kinh nghiệm và điểm cải tiến vượt trội của PlusMoments.vn

| Nền tảng tham chiếu | Điểm mạnh nhóm học hỏi | Điểm yếu cần khắc phục | Giải pháp cải tiến áp dụng trên PlusMoments.vn |
| :--- | :--- | :--- | :--- |
| **TuArt Wedding** | Sự đa dạng hạng gói từ cơ bản đến cao cấp và độ phủ thông tin chi tiết từng địa điểm. | Mật độ quảng cáo dày, thiếu tính minh bạch khi cấu hình giá, không có quy trình TMĐT khép kín. | Tái cấu trúc bảng giá theo phong cách *Bespoke Editorial*, giữ trọn 5 phân khúc gói nhưng bổ sung ma trận so sánh có nút gạt *"Chỉ hiện điểm khác biệt"* và giỏ dịch vụ chuẩn TMĐT. |
| **Nicole Bridal / Mimosa** | Ngôn ngữ thị giác tinh tế, tôn vinh ảnh chân dung cưới và cảm xúc thương hiệu cao cấp. | Thiếu tính năng lọc đa thuộc tính, thiếu đánh giá xác thực từ khách hàng và thiếu cá nhân hóa theo ngân sách. | Giữ vững hệ màu *Quiet Luxury* (`#FAF7F2`, `#A68256`), đồng thời tích hợp **6 thuộc tính lọc**, **Review 1–5 sao** và **AI Wedding Concierge** tư vấn gói sát ngân sách trong 5 giây. |
| **Albumse.online & Klook** | Quy trình giao dịch chuẩn xác (Filter → Cart → Voucher → Payment → Tracking) và quy trình chọn ảnh hậu kỳ khoa học. | Giao diện thuần công cụ (utility), thiếu chất thơ nghệ thuật của ngành cưới và tách rời giữa đặt dịch vụ với trả ảnh. | Hợp nhất toàn bộ vòng đời khách hàng trên **1 nền tảng duy nhất**: từ Đặt gói → Thanh toán cọc HMAC → Tạo thiệp cưới tương tác → Chọn ảnh hậu kỳ Zero-CLS & tải file `.JPG`. |

---

## 2.2. Phân tích kiến trúc tổng thể và Core Baseline (Mục 5)

### 2.2.1. Kiến trúc tổng thể 3 tầng và Technology Stack

`PlusMoments.vn` được xây dựng theo kiến trúc **Full-Stack Modular Monolith** trên nền tảng **Next.js 14.2 App Router**, tận dụng ranh giới rõ ràng giữa **React Server Components (RSC)** để kết xuất dữ liệu trực tiếp từ PostgreSQL (tối ưu SEO và bảo mật truy vấn) và **React Client Components** để xử lý các tương tác thời gian thực (bộ lọc 6 thuộc tính, giỏ dịch vụ `CartContext`, Lightbox, trình phát nhạc đĩa than, biểu đồ KPI).

```mermaid
flowchart TB
    subgraph Client["Tầng Trình Diễn (Presentation Layer — Browser / Mobile)"]
        UI["React 18 Client Components<br/>Tailwind CSS + Framer Motion"]
        CTX["Client State Management<br/>CartContext + WishlistContext (localStorage)"]
    end

    subgraph Server["Tầng Ứng Dụng & Nghiệp Vụ (Next.js 14.2 App Router — Node.js)"]
        RSC["React Server Components (SSR)<br/>/, /bang-gia, /bang-gia/[slug], /admin"]
        API["RESTful API Route Handlers (/api/**)<br/>Zod Validation + XSS Sanitize + RBAC/JWT"]
        LIB["Domain Services (src/lib/**)<br/>Payment HMAC, Voucher, Shipping, AI, Mailer"]
    end

    subgraph Data["Tầng Dữ Liệu & Dịch Vụ Ngoài (Data & External Integrations)"]
        PRISMA["Prisma ORM 5.22<br/>Parameterized Queries & Transactions"]
        PG[("PostgreSQL Database<br/>34 Models & 4 Enums")]
        EXT["External APIs<br/>Google Gemini • Meta Graph • Google Drive • SMTP/Resend"]
    end

    UI <--> CTX
    UI <-->|HTTPS JSON / Cookies httpOnly| API
    UI <-->|Initial SSR HTML + Props| RSC
    RSC --> PRISMA
    API --> LIB
    LIB --> PRISMA
    LIB <--> EXT
    PRISMA <--> PG
```

> **[CHÈN HÌNH 2.4: Sơ đồ kiến trúc 3 tầng Full-Stack Next.js App Router — Prisma ORM — PostgreSQL]**
> - **Đường dẫn trang cần chụp:** Xuất hình sắc nét từ sơ đồ kiến trúc 3 tầng ở trên (Mermaid Live / Draw.io).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Rõ nét 3 tầng *Presentation*, *Application/API*, *Data & External Integrations* cùng chiều mũi tên giao tiếp.
> - **Ghi chú phân tích dưới hình:** *Hình 2.4: Kiến trúc tổng thể 3 tầng của nền tảng Thương mại điện tử PlusMoments.vn.*

### Bảng 2.3: Kiến trúc công nghệ (Technology Stack) và lý do lựa chọn kỹ thuật

| Lớp kiến trúc | Công nghệ / Thư viện | Phiên bản | Lý do lựa chọn kỹ thuật |
| :--- | :--- | :---: | :--- |
| **Framework Full-Stack** | Next.js (App Router) & React | `14.2.35` / `18.x` | Hỗ trợ SSR/RSC tối ưu SEO tự nhiên cho ngành cưới, định tuyến phân nhóm `(public)` và `admin`, tích hợp sẵn API Route Handlers. |
| **Ngôn ngữ** | TypeScript | `5.x` | Đảm bảo an toàn kiểu tĩnh (Static Type Safety) xuyên suốt từ Schema Prisma tới API và giao diện React. |
| **Giao diện & Chuyển động** | Tailwind CSS, Framer Motion, Lucide React | `3.x` / `11.x` | Xây dựng hệ thống màu *Quiet Luxury* nhất quán, Responsive mobile-first và chuyển động 60fps cho Lightbox/Thiệp cưới. |
| **Cơ sở dữ liệu & ORM** | PostgreSQL & Prisma ORM | `15+` / `5.22` | Đảm bảo toàn vẹn giao dịch ACID (`prisma.$transaction` khi trừ lượt Voucher/tạo đơn) và chống SQL Injection 100% nhờ truy vấn tham số hóa. |
| **Xác thực & Bảo mật** | `jose` (JWT HS256), `bcryptjs`, `zod`, `crypto` | Chuẩn LTS | Ký phiên đăng nhập `httpOnly` cookie tách biệt Admin/Customer, băm mật khẩu salt 10 vòng, kiểm tra schema đầu vào và ký HMAC-SHA256 cho Payment Callback. |
| **Xử lý Media & Tải file** | `sharp`, `archiver` | Chuẩn LTS | Chuyển đổi ảnh `.webp` sang `.jpg` chất lượng cao (`quality: 95, mozjpeg`) và nén file `.zip` khi khách hàng/Admin tải ảnh hậu kỳ. |
| **Tích hợp AI & Email** | Google Gemini API, Meta Graph API, Nodemailer, Resend | `v1beta` / `v21-24` | Vận hành AI Wedding Concierge, Blog/Social Auto-Pilot và hệ thống email xác nhận 2 chiều có cơ chế fallback an toàn. |

### 2.2.2. Thiết kế Cơ sở dữ liệu — Sơ đồ ERD và Đặc tả chi tiết 34 bảng

Cơ sở dữ liệu PostgreSQL của `plusmoments.vn` được định nghĩa tập trung trong file `prisma/schema.prisma`, bao gồm **34 bảng thực thể (Models)** và **4 kiểu liệt kê (Enums: `AdminRole`, `OrderStatus`, `DeliveryStatus`, `VoucherDiscountType`)**, chia thành 5 cụm nghiệp vụ chính: *(1) Dịch vụ & Thương mại điện tử*, *(2) Bộ sưu tập & Nội dung SEO*, *(3) Khách hàng & Cổng trả ảnh*, *(4) Thiệp cưới điện tử & RSVP*, và *(5) Quản trị RBAC & Tự động hóa AI*.

```mermaid
erDiagram
    Customer ||--o{ Order : "places"
    Customer ||--o{ PackageReview : "writes"
    ServicePackage ||--o{ PackageReview : "receives"
    ServicePackage ||--o{ Order : "booked_in"
    Voucher ||--o{ Order : "applied_to"
    Album ||--o{ AlbumMedia : "contains"
    BlogPost ||--o{ PostImage : "embeds"
    WeddingInvitation ||--o{ InvitationRsvp : "collects"
    MediaFolder ||--o{ MediaFile : "stores"
    MediaFolder ||--o{ ClientGallery : "sources"
    AdminUser ||--o{ LoginLog : "audits"
    MonitoredSocialSource ||--o{ SocialCommentOpportunity : "discovers"

    Customer {
        string id PK
        string email UK
        string passwordHash
        string fullName
        string phone
        string weddingDate
        string address
    }
    ServicePackage {
        string id PK
        string name
        string slug UK
        string category
        int price
        int originalPrice
        string unit
        boolean isFeatured
        boolean isActive
    }
    Order {
        string id PK
        string orderCode UK
        string customerId FK
        string packageId FK
        string voucherId FK
        string voucherCode
        int subtotal
        int discountAmount
        int shippingFee
        int totalAmount
        string paymentMethod
        string paymentStatus
        string transactionId
        OrderStatus status
        DeliveryStatus deliveryStatus
    }
    Voucher {
        string id PK
        string code UK
        VoucherDiscountType discountType
        int discountValue
        int minOrderAmount
        int maxDiscountAmount
        datetime startDate
        datetime endDate
        int usageLimit
        int usedCount
        boolean isActive
    }
    PackageReview {
        string id PK
        string packageId FK
        string customerId FK
        string authorName
        int rating
        string comment
        boolean isApproved
    }
```

> **[CHÈN HÌNH 2.5: Sơ đồ thực thể kết hợp (ERD) tổng thể cơ sở dữ liệu PlusMoments.vn]**
> - **Đường dẫn trang cần chụp:** Xuất ảnh chất lượng cao từ sơ đồ ERD ở trên (hoặc chụp Prisma Studio / dbdiagram.io thể hiện rõ khóa chính PK, khóa ngoại FK và bản số `1-N`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ các quan hệ cốt lõi `Customer — Order — ServicePackage — Voucher — PackageReview` cùng các cụm mở rộng `WeddingInvitation — InvitationRsvp` và `ClientGallery`.
> - **Ghi chú phân tích dưới hình:** *Hình 2.5: Sơ đồ thực thể kết hợp (ERD) cơ sở dữ liệu PostgreSQL của hệ thống PlusMoments.vn.*

### Bảng 2.4: Danh mục tổng hợp 34 bảng (Models) và 4 kiểu liệt kê (Enums) trong `prisma/schema.prisma`

| Cụm phân hệ | Danh sách Models / Enums thực tế | Số lượng | Vai trò nghiệp vụ chính |
| :--- | :--- | :---: | :--- |
| **1. TMĐT & Giao dịch cốt lõi** | `ServicePackage`, `PackageAddon`, `ServiceCategory`, `PackageReview`, `Customer`, `Order`, `Voucher`, `PricingFaq`, `LeadBooking` + Enums: `OrderStatus`, `DeliveryStatus`, `VoucherDiscountType` | 9 models + 3 enums | Vận hành toàn bộ luồng danh mục gói, giá khuyến mãi, đánh giá sao, giỏ hàng/checkout, mã giảm giá, thanh toán Sandbox và giao nhận ấn phẩm. |
| **2. Bộ sưu tập & Blog SEO** | `Album`, `AlbumMedia`, `AlbumConcept`, `BlogPost`, `PostImage`, `BlogCategory`, `Testimonial`, `UrlIndexStatus` | 8 models | Quản lý danh mục ảnh cưới, bài viết Cẩm nang cưới chuẩn E-E-A-T, đánh giá khách hàng và theo dõi lập chỉ mục Google Search Console. |
| **3. Media & Trả ảnh khách hàng** | `MediaFolder`, `MediaFile`, `ClientGallery` | 3 models | Quản lý kho ảnh nội bộ theo thư mục và dự án trả ảnh/chọn ảnh hậu kỳ nguồn kép (Media Library + Google Drive). |
| **4. Thiệp cưới & Lịch cưới** | `WeddingInvitation`, `InvitationRsvp`, `CalendarDayOverride`, `StudioLocation` | 4 models | Vận hành hệ thống Thiệp cưới điện tử tương tác, sổ lưu bút RSVP thời gian thực và Lịch Đỏ – Lịch Xanh tra cứu ngày đẹp. |
| **5. Quản trị & AI Auto-Pilot** | `AdminUser`, `LoginLog`, `SystemSetting`, `HomePageConfig`, `NotificationSetting`, `SocialAutoConfig`, `ScheduledSocialPost`, `BlogAutoConfig`, `MonitoredSocialSource`, `SocialCommentOpportunity` + Enum `AdminRole` | 10 models + 1 enum | Quản trị RBAC 7 vai trò, nhật ký đăng nhập, cấu hình hệ thống/email và hệ sinh thái AI Auto-Pilot (Blog + Fanpage + Comment Copilot). |

### Bảng 2.5: Đặc tả chi tiết bảng `ServicePackage`, `PackageAddon` và `PackageReview`

| Bảng | Tên trường (Column) | Kiểu dữ liệu | Ràng buộc | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- | :--- | :--- |
| **`ServicePackage`** | `id` | `String` | `PK, cuid()` | Khóa chính định danh duy nhất gói dịch vụ. |
| | `name` / `slug` | `String` | `NOT NULL, UNIQUE (slug)` | Tên gói (*CLASSIC, LUXURY, PREMIUM...*) và đường dẫn SEO thân thiện. |
| | `category` | `String` | `NOT NULL` | Nhóm dịch vụ (*Phóng Sự Cưới, Pre-Wedding, Lễ Gia Tiên...*). |
| | `price` / `originalPrice` | `Int` / `Int?` | `NOT NULL` / `Nullable` | Giá niêm yết hiện tại (VNĐ) và giá gốc trước khuyến mãi để tính `% giảm`. |
| | `features` / `deliverables` | `Json` / `String[]` | `NOT NULL` | Danh sách hạng mục nhân sự ekip, sản phẩm bàn giao và đặc quyền hậu kỳ. |
| | `isFeatured` / `isActive` | `Boolean` | `DEFAULT false / true` | Đánh dấu gói nổi bật bán chạy trên Trang chủ và trạng thái kích hoạt. |
| **`PackageAddon`** | `id`, `name`, `price`, `unit` | `String`, `Int` | `PK`, `NOT NULL` | Dịch vụ cộng thêm (Flycam, thêm máy quay, in thêm Photobook) dùng cho Cross-Sell/Upsell. |
| **`PackageReview`** | `id`, `packageId`, `customerId` | `String` | `PK`, `FK → ServicePackage`, `FK? → Customer` | Liên kết đánh giá tới gói dịch vụ và tài khoản khách hàng đã đăng nhập (nếu có). |
| | `rating`, `comment`, `isApproved` | `Int`, `String`, `Boolean` | `1..5`, `DEFAULT true` | Điểm xếp hạng 1–5 sao, nội dung đã lọc XSS và cờ kiểm duyệt của Admin. |

### Bảng 2.6: Đặc tả chi tiết bảng `Customer`, `Order` và `Voucher`

| Bảng | Tên trường (Column) | Kiểu dữ liệu | Ràng buộc | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- | :--- | :--- |
| **`Customer`** | `id`, `email`, `passwordHash` | `String` | `PK`, `UNIQUE (email)` | Thông tin định danh khách hàng và mật khẩu đã băm bằng `bcryptjs` (10 rounds). |
| | `fullName`, `phone`, `weddingDate`, `address` | `String` | `NOT NULL` / `Nullable` | Hồ sơ cặp đôi dâu rể phục vụ tự động điền Checkout và chăm sóc khách hàng. |
| **`Order`** | `id`, `orderCode` | `String` | `PK`, `UNIQUE (orderCode)` | Mã đơn hàng chuẩn hóa dạng `PM-YYYYMMDD-XXXX`. |
| | `customerId`, `packageId`, `voucherId` | `String?` | `FK` | Liên kết tài khoản khách hàng, gói chính và mã khuyến mãi đã áp dụng. |
| | `items` | `Json` | `NOT NULL` | Danh sách chi tiết các gói và dịch vụ cộng thêm (đơn giá xác thực từ server). |
| | `subtotal`, `discountAmount`, `shippingFee`, `totalAmount` | `Int` | `NOT NULL` | Tạm tính, tiền giảm từ Voucher, phụ phí khu vực và tổng thanh toán cuối cùng. |
| | `paymentMethod`, `paymentStatus`, `transactionId`, `paidAt` | `String`, `DateTime?` | `Nullable` | Phương thức (`VNPAY_SANDBOX`, `MOMO_SANDBOX`, `VIETQR`), mã giao dịch và thời điểm thanh toán. |
| | `status`, `deliveryStatus`, `shippingAddress` | `Enum`, `String?` | `DEFAULT PENDING / PREPARING` | Vòng đời xử lý đơn hàng và tiến trình bàn giao 4 bước ấn phẩm cưới. |
| **`Voucher`** | `id`, `code`, `discountType`, `discountValue` | `String`, `Enum`, `Int` | `PK`, `UNIQUE (code)` | Mã ưu đãi chữ hoa, loại giảm (`PERCENT` / `FIXED`) và giá trị giảm. |
| | `minOrderAmount`, `maxDiscountAmount` | `Int`, `Int?` | `DEFAULT 0` | Giá trị đơn hàng tối thiểu và mức trần giảm giá tối đa (VNĐ). |
| | `startDate`, `endDate`, `usageLimit`, `usedCount` | `DateTime`, `Int` | `NOT NULL` | Khoảng thời gian hiệu lực, tổng giới hạn lượt dùng và số lượt đã sử dụng thực tế. |

### Bảng 2.7: Đặc tả chi tiết bảng `WeddingInvitation`, `ClientGallery`, `ScheduledSocialPost` và `AdminUser`

| Bảng | Các trường trọng tâm | Ràng buộc & Quan hệ | Ý nghĩa nghiệp vụ |
| :--- | :--- | :--- | :--- |
| **`WeddingInvitation`** | `id`, `slug`, `template` (`noir-photobooth`...), `groomName`, `brideName`, `weddingDate`, `musicUrl`, `photos` | `PK`, `UNIQUE (slug)`, `1-N` với `InvitationRsvp` | Lưu trữ toàn bộ cấu hình thiệp cưới điện tử tương tác, chủ đề giấy mỹ thuật và nhạc nền. |
| **`ClientGallery`** | `id`, `slug`, `coupleName`, `pinCode`, `sourceType` (`MEDIA_FOLDER` / `GOOGLE_DRIVE`), `driveFolderId`, `retouchLimit`, `photobookLimit`, `status`, `photos` | `PK`, `UNIQUE (slug)`, `FK? → MediaFolder` | Vận hành cổng trả ảnh & chọn ảnh hậu kỳ khách hàng chuẩn Albumse với 2 hạn mức Retouch & Photobook. |
| **`ScheduledSocialPost`** | `id`, `slotIndex`, `scheduledFor`, `caption`, `firstComment`, `imageUrls`, `fbPostId`, `status`, `styleLabel` | `PK`, `INDEX (scheduledFor)` | Quản lý hàng đợi đăng bài Fanpage Facebook tự động, khóa cứng hạn mức `postsPerDay` và lưu `fbPostId` để cập nhật caption trực tiếp. |
| **`AdminUser`** | `id`, `email`, `passwordHash`, `name`, `role` (`AdminRole`), `permissions`, `isActive` | `PK`, `UNIQUE (email)`, `1-N` với `LoginLog` | Quản trị tài khoản nội bộ theo mô hình phân quyền 7 vai trò RBAC kèm nhật ký đăng nhập kiểm toán. |

### 2.2.3. Phân tích 4 nhóm chức năng Core Baseline (Mục 5) và Luồng dữ liệu 2 chiều

Đối chiếu trực tiếp với yêu cầu của **Mục 5 (Core Baseline)**, hệ thống `plusmoments.vn` đã hoàn thiện đồng bộ cả 4 nhóm chức năng nền tảng với 100% dữ liệu thật lưu trữ trên PostgreSQL.

### Bảng 2.8: Bảng ánh xạ 4 nhóm chức năng Core Baseline (Mục 5): UI ↔ API ↔ PostgreSQL

| Nhóm chức năng (Mục 5) | Hạng mục cụ thể | Giao diện (Frontend UI) | Backend (API / Server Component) | Bảng PostgreSQL (Prisma) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Public Website** | Trang chủ, Bảng giá, Bộ sưu tập, Chi tiết gói, Tìm kiếm/Lọc/Sắp xếp | `src/app/(public)/page.tsx`, `bang-gia/page.tsx`, `bang-gia/[slug]/page.tsx`, `BespokePricingAtelier.tsx` | SSR truy vấn Prisma trực tiếp + `GET /api/packages` | `ServicePackage`, `PackageAddon`, `Album`, `BlogPost`, `PricingFaq` |
| **2. Product / Service** | Giá gốc, Giá khuyến mãi & `% giảm`, Gói liên quan, Review & Rating 1–5 sao | `PackageCard.tsx`, `PackageDetailClient.tsx` | `GET/POST /api/packages/[slug]/reviews`, `/api/admin/packages` | `ServicePackage`, `PackageReview` |
| **3. Customer** | Đăng ký/Đăng nhập/Đăng xuất, Hồ sơ, Giỏ dịch vụ, Checkout, Theo dõi trạng thái đơn | `src/app/(public)/tai-khoan/page.tsx`, `checkout/page.tsx`, `CartContext.tsx` | `POST /api/customer/*`, `GET/PATCH /api/customer/me`, `POST /api/checkout` | `Customer`, `Order`, `ServicePackage`, `PackageAddon` |
| **4. Data Flow** | Luồng đọc (Read Path) & Luồng ghi (Write Path) 2 chiều | Toàn bộ tuyến `(public)` và `/admin` | Server Components + Route Handlers + `prisma.$transaction` | PostgreSQL (34 models) |

#### Luồng dữ liệu cốt lõi 1: Tìm kiếm, Lọc và Xem chi tiết Gói dịch vụ (`/bang-gia` → `/bang-gia/[slug]`)

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant UI as BespokePricingAtelier (Client)
    participant SSR as /bang-gia/page.tsx (Server)
    participant DB as PostgreSQL (ServicePackage)

    User->>SSR: Truy cập /bang-gia
    SSR->>DB: prisma.servicePackage.findMany({ where: { isActive: true }, orderBy: { order: 'asc' } })
    DB-->>SSR: Danh sách gói dịch vụ (price, originalPrice, category, features)
    SSR-->>UI: Render HTML SSR + truyền props packages[]
    User->>UI: Nhập từ khóa / Chọn bộ lọc 6 thuộc tính / Sắp xếp giá
    UI->>UI: Lọc & sắp xếp tức thì (0ms) theo state cục bộ
    UI-->>User: Hiển thị kết quả khớp, giá gốc gạch ngang & huy hiệu -X%
```

> **[CHÈN HÌNH 2.6: Sơ đồ tuần tự (Sequence Diagram) Luồng 1: Tìm kiếm, lọc và xem chi tiết gói dịch vụ]**
> - **Đường dẫn trang cần chụp:** Xuất hình sắc nét từ sơ đồ Sequence Luồng 1 ở trên, có thể đặt cạnh ảnh chụp tab Network trên Chrome DevTools của trang `https://plusmoments.vn/bang-gia`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ chiều đi (SSR Query PostgreSQL) và chiều về (render giao diện lọc tức thì không phải reload trang).
> - **Ghi chú phân tích dưới hình:** *Hình 2.6: Sơ đồ tuần tự luồng dữ liệu tìm kiếm, lọc và hiển thị chi tiết gói dịch vụ.*

#### Luồng dữ liệu cốt lõi 2: Giỏ dịch vụ (`CartContext`) và Checkout xác thực giá Server-side

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant Cart as CartContext (localStorage)
    participant UI as /checkout/page.tsx
    participant API as POST /api/checkout
    participant DB as PostgreSQL (Order, ServicePackage, Voucher)
    participant Mail as Mailer (SMTP/Resend)

    User->>Cart: Bấm "Chọn Gói Vào Giỏ" + Thêm Add-ons (Upsell)
    Cart-->>UI: Đồng bộ danh sách hạng mục & tạm tính
    User->>UI: Nhập thông tin, chọn khu vực, nhập Voucher & bấm "Xác Nhận Đặt Lịch"
    UI->>API: POST /api/checkout { items[], province, voucherCode, customerInfo }
    API->>DB: Truy vấn giá gốc từ ServicePackage & PackageAddon (Server-side Verification)
    API->>DB: Kiểm tra Voucher (6 tầng) & tính shippingFee theo province
    API->>DB: prisma.$transaction([create Order, increment Voucher.usedCount])
    DB-->>API: Trả về bản ghi Order (orderCode: PM-...)
    API->>Mail: Promise.allSettled([Email Admin, Email Khách hàng])
    API-->>UI: 201 Created { orderCode, totalAmount }
    UI->>Cart: clearCart() & điều hướng sang /thanh-toan/[orderCode]
```

> **[CHÈN HÌNH 2.7: Sơ đồ tuần tự Luồng 2: Giỏ dịch vụ (`CartContext`) và Checkout xác thực giá server-side]**
> - **Đường dẫn trang cần chụp:** Xuất hình sắc nét từ sơ đồ Sequence Luồng 2 ở trên.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Làm nổi bật bước xác thực giá phía máy chủ (Server-side Price Verification) và khối `prisma.$transaction` đảm bảo toàn vẹn dữ liệu.
> - **Ghi chú phân tích dưới hình:** *Hình 2.7: Sơ đồ tuần tự luồng Giỏ dịch vụ và Checkout tạo đơn hàng bảo mật trên PlusMoments.vn.*

#### Luồng dữ liệu cốt lõi 3: Xác thực Khách hàng JWT và Theo dõi tiến trình Đơn hàng (`/tai-khoan`)

```mermaid
flowchart LR
    A["Khách hàng đăng nhập / đăng ký<br/>(/tai-khoan)"] --> B["POST /api/customer/login<br/>hoặc /api/customer/register"]
    B --> C["Xác thực bcryptjs + cấp JWT HS256<br/>Cookie httpOnly: pm_customer_session"]
    C --> D["GET /api/customer/me"]
    D --> E["PostgreSQL:<br/>Customer + Order (orderBy createdAt desc)"]
    E --> F["Hiển thị Hồ sơ, Wishlist, Đã xem & Tiến trình:<br/>PENDING -> PAID -> IN_PROGRESS -> COMPLETED"]
    G["Admin (/admin/orders)<br/>hoặc Payment Callback"] --> H["Cập nhật Order.status & deliveryStatus"]
    H --> E
```

> **[CHÈN HÌNH 2.8: Sơ đồ luồng dữ liệu Luồng 3: Xác thực khách hàng JWT và theo dõi tiến trình đơn hàng 4 bước]**
> - **Đường dẫn trang cần chụp:** Xuất hình sắc nét từ sơ đồ Flowchart Luồng 3 ở trên.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ cơ chế cấp cookie `httpOnly` `pm_customer_session` và cơ chế đồng bộ 2 chiều giữa cập nhật của Admin với màn hình theo dõi của Khách hàng.
> - **Ghi chú phân tích dưới hình:** *Hình 2.8: Luồng xác thực khách hàng bằng JWT và đồng bộ trạng thái đơn hàng theo thời gian thực.*

---

## 2.3. Phân tích hạn chế của hệ thống cơ bản và định hướng mở rộng

Mặc dù phiên bản Core Baseline (Mục 5) đã giải quyết được chu trình đặt dịch vụ nền tảng, quá trình kiểm thử nghiệp vụ thực tế cho thấy vẫn còn 7 hạn chế lớn cần được mở rộng triệt để trong Chương 3 nhằm đáp ứng trọn vẹn chuẩn mực Thương mại điện tử dịch vụ cưới hiện đại (Mục 6, Mục 7 và Mục 8).

### Bảng 2.9: Phân tích hạn chế của phiên bản Core Baseline và giải pháp mở rộng tại Chương 3

| STT | Hạn chế của phiên bản Core Baseline | Tác động đến nghiệp vụ & UX | Giải pháp mở rộng của nhóm (Chương 3) |
| :-: | :--- | :--- | :--- |
| 1 | Chỉ có hướng dẫn chuyển khoản thủ công, chưa có vòng đời Payment Request/Callback tự động. | Không đối soát được trạng thái giao dịch ngay lập tức; thiếu tính năng kiểm thử kịch bản thất bại/hủy. | Xây dựng **Cổng Thanh Toán Sandbox** (VNPay/MoMo/VietQR) ký xác thực **HMAC-SHA256** (`Mục 3.1.1`). |
| 2 | Chưa tính phụ phí di chuyển ngoại cảnh và chưa có tiến trình theo dõi giao nhận ấn phẩm vật lý. | Khách chụp ngoại thành/đi tỉnh không biết tổng chi phí thật; hay phải nhắn tin hỏi tiến độ in Photobook. | Triển khai **Shipping & Delivery 4 vùng địa lý** + tiến trình bàn giao 4 bước đồng bộ Admin/Customer (`Mục 3.1.2`). |
| 3 | Thiếu cơ chế khuyến mãi có điều kiện (đơn tối thiểu, trần giảm, giới hạn lượt, thời hạn). | Không kích cầu được mùa cưới thấp điểm; dễ bị lạm dụng mã giảm giá nếu kiểm tra thủ công. | Xây dựng **Voucher Engine 6 tầng kiểm tra** trong `prisma.$transaction` + CRUD `/admin/vouchers` (`Mục 3.1.3`). |
| 4 | Trang quản trị chỉ liệt kê bảng dữ liệu thô, thiếu biểu đồ trực quan và phân quyền chi tiết. | Chủ studio khó nắm bắt doanh thu theo tháng, gói bán chạy và rủi ro lộ dữ liệu khi nhân viên dùng chung 1 quyền Admin. | Xây dựng **Admin Dashboard 6 KPI + Biểu đồ 6 tháng** + **RBAC 7 vai trò** (`Mục 3.1.4`). |
| 5 | Trang bảng giá mới lọc cơ bản theo danh mục, chưa có Wishlist và lịch sử đã xem. | Khách khó chọn lọc theo đúng số máy, thời lượng, bối cảnh và khó so sánh lại các gói đã xem. | Nâng cấp **Bộ lọc 6 thuộc tính**, **Banner đếm ngược**, **Wishlist & Recently Viewed** + **03 hiệu ứng UX** (`Mục 3.2`). |
| 6 | Tư vấn concept vẫn phụ thuộc nhân viên trực page; đăng bài SEO/Fanpage tốn nhiều công sức. | Mất khách hàng tiềm năng vào khung giờ tối; khó duy trì tần suất marketing ổn định. | Phát triển **Innovation: AI Wedding Concierge** (Gemini API + Grounding) & **Blog/Social Auto-Pilot** (`Mục 3.3.1`). |
| 7 | Chưa có trải nghiệm hậu mãi số hóa cho khách mời đám cưới và quy trình chọn ảnh hậu kỳ còn thủ công. | Trải nghiệm khách hàng bị đứt quãng sau ngày đặt cọc; chọn ảnh qua link Drive thô gây nhầm lẫn mã file. | Xây dựng **Thiệp cưới tương tác *Noir Photobooth & Silver Tray*** & **Cổng trả ảnh Client Proofing** (`Mục 3.3.2`). |
