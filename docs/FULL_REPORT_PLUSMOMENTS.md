<div align="center">

**ĐẠI HỌC KINH TẾ TP. HỒ CHÍ MINH (UEH)**  
**TRƯỜNG CÔNG NGHỆ VÀ THIẾT KẾ (CTD)**  
**KHOA CÔNG NGHỆ THÔNG TIN KINH DOANH (BIT)**

---

### BÁO CÁO ĐỒ ÁN MÔN HỌC
### HỌC PHẦN: PHÁT TRIỂN ỨNG DỤNG THƯƠNG MẠI ĐIỆN TỬ

# XÂY DỰNG VÀ PHÁT TRIỂN NỀN TẢNG THƯƠNG MẠI ĐIỆN TỬ DỊCH VỤ CƯỚI CAO CẤP PLUSMOMENTS.VN

**Giảng viên hướng dẫn:** TS. Nguyễn Mạnh Tuấn  
**Nhóm thực hiện:** Nhóm XYZ — Lớp học phần Phát triển Ứng dụng TMĐT  
**Hệ thống triển khai thực tế:** [https://plusmoments.vn](https://plusmoments.vn)  
**Kho mã nguồn (GitHub):** [https://github.com/gnurt169-max/plusmoments](https://github.com/gnurt169-max/plusmoments)

*TP. Hồ Chí Minh, Năm 2026*

</div>

---

## BẢNG PHÂN CÔNG CÔNG VIỆC VÀ ĐÁNH GIÁ MỨC ĐỘ THAM GIA CỦA CÁC THÀNH VIÊN

> *Ghi chú học thuật (theo Mục 10 — Quy chuẩn đánh giá đồ án UEH): Bảng phân công dưới đây ghi nhận trung thực phạm vi đảm nhiệm, đường dẫn mã nguồn trực tiếp, mã commit minh chứng trên hệ thống quản lý phiên bản Git (`git log`) và tỷ lệ đóng góp thực tế của từng thành viên trong nhóm. Toàn bộ thành viên đồng thuận ký tên xác nhận trước khi nộp bài.*

### Bảng 0.1: Bảng phân công nhiệm vụ, sản phẩm bàn giao và tỷ lệ đóng góp thành viên

| STT | Họ và tên / MSSV | Vai trò | Phân hệ & File mã nguồn phụ trách chính | Commit minh chứng (`git log`) | Tỷ lệ đóng góp (%) | Chữ ký xác nhận |
| :-: | :--- | :--- | :--- | :--- | :-: | :-: |
| 1 | **Thành viên 1** *(Trưởng nhóm)*<br/>MSSV: `3122102XXXX` | System Architect & Full-Stack Lead | Thiết kế CSDL 34 bảng (`prisma/schema.prisma`), Core Baseline (`/bang-gia`, `/bang-gia/[slug]`), Luồng Checkout bảo mật server-side (`src/app/api/checkout/route.ts`), Cổng trả ảnh khách hàng (`src/app/(public)/tra-anh/**`, `src/app/admin/proofing/**`), SEO kỹ thuật & Zero-Downtime Deploy (`plusmoments.vn`). | `748df5d`, `4ece408`, `481adfa`, `c5af081`, `bdeb4f8`, `f3f3c1a`, `ba92f84` | **26%** | *(Ký tên)* |
| 2 | **Thành viên 2**<br/>MSSV: `3122102XXXX` | Backend, Payment & Security Engineer | Cổng thanh toán Sandbox ký số HMAC-SHA256 (`src/lib/payment-sandbox.ts`, `src/app/api/payment/sandbox/**`), Phí vận chuyển/ngoại cảnh (`src/lib/shipping.ts`), Voucher Engine (`src/lib/voucher.ts`, `src/app/admin/vouchers/**`), Bảo mật RBAC 7 vai trò, chống IDOR/XSS (`src/lib/security.ts`, `src/lib/rbac.ts`), Mailer 2 chiều (`src/lib/mail.ts`). | `1276b72`, `9bc8084`, `edb8b8b`, `e044a68`, `26361d2` | **25%** | *(Ký tên)* |
| 3 | **Thành viên 3**<br/>MSSV: `3122102XXXX` | Frontend UX/UI & Customer Portal Lead | Hệ thẩm mỹ Quiet Luxury & Responsive (`1440px` / `375px`), Banner sự kiện đếm ngược (`SeasonalEventBanner.tsx`), Bộ lọc 6 thuộc tính (`BespokePricingAtelier.tsx`), Lightbox Zoom/Swipe (`CouturePackageLightbox.tsx`), Giỏ dịch vụ (`CartContext.tsx`), Wishlist & Đã xem (`WishlistContext.tsx`), Hồ sơ khách hàng (`/tai-khoan`). | `f2bc24e`, `186ffa4`, `8d9a255`, `85de32b` | **25%** | *(Ký tên)* |
| 4 | **Thành viên 4**<br/>MSSV: `3122102XXXX` | Innovation AI, Analytics & QA Lead | AI Wedding Concierge (`POST /api/ai/concierge`, `AiWeddingConciergeWidget.tsx`), Social Auto-Pilot & Blog SEO Automation (`src/lib/social-autopilot.ts`, `src/lib/blog-autopilot.ts`), Thiệp cưới tương tác *Noir Photobooth & Silver Tray* (`PhotoboothSilverTrayTemplate.tsx`), Admin Dashboard KPI & Charts (`/admin`), Thiết kế 36 Test Cases & Tổng hợp báo cáo. | `f546f69`, `85957fc`, `a1ac1a6`, `3a4bcd4`, `08ac324` | **24%** | *(Ký tên)* |
| | **TỔNG CỘNG** | **4 Thành viên** | **Toàn bộ hệ thống PlusMoments.vn (34 models, 55+ routes)** | **25+ commits chính thức** | **100%** | |

---

## LỜI CẢM ƠN VÀ CAM ĐOAN TÍNH TRUNG THỰC HỌC THUẬT

### Lời cảm ơn

Để hoàn thành đồ án môn học **Phát triển ứng dụng Thương mại điện tử** với đề tài *"Xây dựng và phát triển nền tảng Thương mại điện tử dịch vụ cưới cao cấp PlusMoments.vn"*, nhóm thực hiện xin gửi lời cảm ơn chân thành và sâu sắc nhất tới **TS. Nguyễn Mạnh Tuấn** — Giảng viên hướng dẫn học phần tại Khoa Công nghệ thông tin kinh doanh, Đại học Kinh tế TP. Hồ Chí Minh (UEH). Những bài giảng thực tiễn về kiến trúc hệ thống Thương mại điện tử, chuẩn hóa luồng nghiệp vụ thanh toán – vận chuyển – khuyến mãi, tư duy bảo mật ứng dụng web và yêu cầu kiểm thử định lượng của Thầy đã là kim chỉ nam giúp nhóm chuyển hóa một website giới thiệu dịch vụ truyền thống thành một nền tảng Thương mại điện tử dịch vụ cưới hoàn chỉnh, có khả năng vận hành thực tế trên môi trường production tại tên miền `https://plusmoments.vn`.

Nhóm cũng xin gửi lời cảm ơn tới quý Thầy Cô Khoa Công nghệ thông tin kinh doanh (UEH), các anh chị nhiếp ảnh gia và đội ngũ vận hành studio cưới đã đóng góp những góc nhìn nghiệp vụ xác thực về quy trình báo giá, đặt cọc, chọn ảnh hậu kỳ và bàn giao ấn phẩm cưới. Cuối cùng, xin cảm ơn tinh thần phối hợp nghiêm túc, trách nhiệm của toàn bộ thành viên trong nhóm suốt quá trình phân tích, lập trình, kiểm thử và hoàn thiện tài liệu báo cáo.

### Cam đoan tính trung thực học thuật

Nhóm thực hiện xin cam đoan rằng toàn bộ hệ thống mã nguồn, cơ sở dữ liệu, tài liệu phân tích thiết kế và kết quả kiểm thử trong báo cáo này là sản phẩm nghiên cứu, thiết kế và triển khai thực tế của nhóm cho học phần Phát triển ứng dụng Thương mại điện tử. Trong quá trình xây dựng dự án, nhóm có sử dụng các công cụ trí tuệ nhân tạo hỗ trợ lập trình (như AI coding assistant và Google Gemini API) đúng phạm vi cho phép của môn học (Mục 9). Mọi đoạn mã gợi ý từ AI đều được từng thành viên tự kiểm tra logic, tái cấu trúc theo kiến trúc Prisma/Next.js của dự án, khắc phục lỗi biên dịch/runtime và kiểm thử thực tế trên hệ thống thật trước khi tích hợp. Toàn bộ quá trình này được ghi chép minh bạch trong **Nhật ký sử dụng AI** ở cuối mỗi phân hệ Chương 3 và **Phụ lục C**.

---

## MỤC LỤC TỔNG QUÁT

- **PHẦN MỞ ĐẦU**
  - Bảng phân công công việc và đánh giá mức độ tham gia của các thành viên
  - Lời cảm ơn và Cam đoan tính trung thực học thuật
  - Mục lục tổng quát
  - Danh mục hình ảnh (46 hình minh họa)
  - Danh mục bảng biểu (32 bảng tổng hợp & đặc tả)
  - Danh mục thuật ngữ và từ viết tắt
- **CHƯƠNG 1: TỔNG QUAN ĐỀ TÀI**
  - 1.1. Lý do chọn đề tài
  - 1.2. Mục tiêu nghiên cứu và phát triển
  - 1.3. Đối tượng và phạm vi nghiên cứu
  - 1.4. Phương pháp thực hiện và quy trình 8 giai đoạn
- **CHƯƠNG 2: PHÂN TÍCH HỆ THỐNG VÀ CORE BASELINE (MỤC 5)**
  - 2.1. Phân tích và đối sánh 03 nền tảng dịch vụ cưới / TMĐT tương tự theo 9 tiêu chí
  - 2.2. Phân tích kiến trúc tổng thể và Core Baseline (Mục 5)
  - 2.3. Phân tích hạn chế của hệ thống cơ bản và định hướng mở rộng
- **CHƯƠNG 3: ĐIỀU CHỈNH, PHÁT TRIỂN MỞ RỘNG VÀ INNOVATION (MỤC 6, 7, 8)**
  - 3.1. Các chức năng mở rộng bắt buộc (Mục 6): Payment Sandbox HMAC, Shipping/Delivery, Voucher Engine, Admin KPI & Charts
  - 3.2. Yêu cầu giao diện và nghiệp vụ chuyên sâu (Mục 7): Home & Product Detail, Search & 6-Attribute Filter, Cart/Checkout & Customer Portal, Responsive & 03 Hiệu ứng UX
  - 3.3. Chức năng sáng tạo điểm cộng — Innovation (Mục 8): AI Wedding Concierge & Omnichannel Content Engine, Thiệp Cưới Điện Tử Tương Tác & Cổng Trả Ảnh Khách Hàng Chuẩn Albumse
- **CHƯƠNG 4: BẢO MẬT HỆ THỐNG VÀ KIỂM THỬ PHẦN MỀM (SECURITY & TESTING)**
  - 4.1. Đánh giá rủi ro và biện pháp bảo mật 6 nhóm lỗ hổng ứng dụng Web TMĐT
  - 4.2. Kế hoạch kiểm thử, 36 Test Cases chi tiết và Nhật ký xử lý lỗi thực tế
- **CHƯƠNG 5: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN**
  - 5.1. Kết quả đạt được
  - 5.2. Hạn chế còn tồn tại
  - 5.3. Hướng phát triển trong tương lai
- **TÀI LIỆU THAM KHẢO VÀ PHỤ LỤC**
  - Tài liệu tham khảo chuẩn APA
  - Phụ lục A: Thông tin triển khai, hướng dẫn cài đặt và tài khoản Demo
  - Phụ lục B: Lịch sử Git Commit và đối chiếu đóng góp thành viên
  - Phụ lục C: Nhật ký sử dụng AI (AI Usage Log — Mục 9)
  - Phụ lục D: Kiểm kê thư viện, API bên ngoài và giấy phép (Source Inventory)

---

## DANH MỤC HÌNH ẢNH (46 HÌNH MINH HỌA)

| Mã hình | Tên tiêu đề hình ảnh | Chương |
| :---: | :--- | :-: |
| **Hình 1.1** | Giao diện tổng quan nền tảng thương mại điện tử dịch vụ cưới PlusMoments.vn (Desktop 1440px) | Chương 1 |
| **Hình 1.2** | Sơ đồ quy trình phát triển hệ thống 8 giai đoạn áp dụng cho PlusMoments.vn | Chương 1 |
| **Hình 1.3** | Biểu đồ tiến độ thực hiện đồ án đối chiếu lịch sử Git Commit thực tế | Chương 1 |
| **Hình 2.1** | Giao diện trang bảng giá và tư vấn của đối thủ tham chiếu 1 — TuArt Wedding | Chương 2 |
| **Hình 2.2** | Giao diện danh mục gói chụp và ưu đãi của đối thủ tham chiếu 2 — Nicole Bridal / Mimosa | Chương 2 |
| **Hình 2.3** | Giao diện bộ lọc đa thuộc tính và chọn ảnh trực tuyến tham chiếu — Albumse.online & Klook | Chương 2 |
| **Hình 2.4** | Sơ đồ kiến trúc 3 tầng Full-Stack Next.js App Router — Prisma ORM — PostgreSQL | Chương 2 |
| **Hình 2.5** | Sơ đồ thực thể kết hợp (ERD) tổng thể cơ sở dữ liệu PlusMoments.vn | Chương 2 |
| **Hình 2.6** | Sơ đồ tuần tự (Sequence Diagram) Luồng 1: Tìm kiếm, lọc và xem chi tiết gói dịch vụ | Chương 2 |
| **Hình 2.7** | Sơ đồ tuần tự Luồng 2: Giỏ dịch vụ (`CartContext`) và Checkout xác thực giá server-side | Chương 2 |
| **Hình 2.8** | Sơ đồ luồng dữ liệu Luồng 3: Xác thực khách hàng JWT và theo dõi tiến trình đơn hàng 4 bước | Chương 2 |
| **Hình 3.1** | *(Before)* Màn hình thanh toán ban đầu chỉ hiển thị chuyển khoản thủ công không có Sandbox Callback | Chương 3 |
| **Hình 3.2** | *(After)* Giao diện thanh toán tích hợp VNPay/MoMo Sandbox, VietQR và 3 nút mô phỏng kết quả | Chương 3 |
| **Hình 3.3** | *(After)* Biên lai xác nhận giao dịch thành công kèm mã `transactionId` và chữ ký xác thực | Chương 3 |
| **Hình 3.4** | *(Before)* Form đặt lịch ban đầu chưa có lựa chọn khu vực địa lý và phụ phí di chuyển | Chương 3 |
| **Hình 3.5** | *(After)* Giao diện chọn Tỉnh/Thành phố – Quận/Huyện tự động tính phụ phí 4 vùng tại `/checkout` | Chương 3 |
| **Hình 3.6** | *(After)* Tiến trình bàn giao ấn phẩm 4 bước đồng bộ giữa `/admin/orders` và `/tai-khoan` | Chương 3 |
| **Hình 3.7** | *(Before)* Giao diện Checkout chưa có ô áp mã giảm giá và quản trị Voucher | Chương 3 |
| **Hình 3.8** | *(After)* Áp dụng thành công mã `WELCOME10` và cảnh báo lỗi chi tiết với mã `EXPIRED2025` | Chương 3 |
| **Hình 3.9** | *(After)* Trang quản trị CRUD Mã giảm giá `/admin/vouchers` với bộ đếm lượt sử dụng thực tế | Chương 3 |
| **Hình 3.10** | *(Before)* Trang quản trị ban đầu chỉ có danh sách số liệu tĩnh dạng văn bản | Chương 3 |
| **Hình 3.11** | *(After)* Bảng điều khiển `/admin` với 6 thẻ KPI tổng quan và thanh điều hướng phân quyền RBAC | Chương 3 |
| **Hình 3.12** | *(After)* Biểu đồ cột kép Doanh thu & Đơn hàng 6 tháng cùng Top gói bán chạy nhất | Chương 3 |
| **Hình 3.13** | *(Before)* Trang chủ chưa có banner sự kiện đếm ngược và thẻ gói chưa hiện giá gốc gạch ngang | Chương 3 |
| **Hình 3.14** | *(After)* Banner sự kiện mùa cưới có đồng hồ đếm ngược lấy từ `Voucher` và nút copy mã 1 chạm | Chương 3 |
| **Hình 3.15** | *(After)* Trang chi tiết gói `/bang-gia/[slug]` với giá `-X%`, Cross-Sell Add-ons và Review 1–5 sao | Chương 3 |
| **Hình 3.16** | *(Before)* Trang `/bang-gia` ban đầu chỉ hiển thị danh sách tĩnh không có bộ lọc thuộc tính | Chương 3 |
| **Hình 3.17** | *(After)* Bộ lọc kết hợp 6 thuộc tính chuyên biệt ngành cưới và sắp xếp tức thì trên `/bang-gia` | Chương 3 |
| **Hình 3.18** | *(Before)* Trang tài khoản ban đầu chỉ có danh sách đơn hàng cơ bản | Chương 3 |
| **Hình 3.19** | *(After)* Giỏ dịch vụ `/checkout` có đổi số lượng, xóa hạng mục và Upsell Add-ons 1 chạm | Chương 3 |
| **Hình 3.20** | *(After)* Cổng khách hàng `/tai-khoan` 4 tab: Đơn hàng, Hồ sơ cá nhân, Yêu thích (Wishlist), Đã xem | Chương 3 |
| **Hình 3.21** | Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Trang chủ và Bảng giá | Chương 3 |
| **Hình 3.22** | Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Checkout và Tài khoản | Chương 3 |
| **Hình 3.23** | Minh họa 03 hiệu ứng UX chủ đạo: Lightbox Zoom 1.75x, Photobooth Film-Strip và Live Countdown | Chương 3 |
| **Hình 3.24** | *(Before)* Quy trình tư vấn thủ công qua form tĩnh chưa có trợ lý AI phân tích nhu cầu | Chương 3 |
| **Hình 3.25** | *(After)* Widget AI Wedding Concierge phân tích ngữ cảnh, đề xuất gói thật kèm nút Thêm vào giỏ | Chương 3 |
| **Hình 3.26** | *(After)* Quản trị Social Auto-Pilot & Blog SEO Auto-Pilot kết nối Gemini API và Meta Graph API | Chương 3 |
| **Hình 3.27** | *(Before)* Mẫu thiệp cưới tĩnh truyền thống và quy trình gửi link Google Drive rời rạc | Chương 3 |
| **Hình 3.28** | *(After)* Thiệp cưới tương tác 2 màn *Noir Photobooth & Silver Tray* (Màn 1 máy ảnh & Màn 2 khay bạc) | Chương 3 |
| **Hình 3.29** | *(After)* Cổng trả ảnh khách hàng `/tra-anh/[slug]` lưới Masonry cố định, 3 icon kính mờ và tải `.JPG` | Chương 3 |
| **Hình 4.1** | Minh chứng kiểm thử phân quyền RBAC: Tài khoản Editor truy cập phân hệ trái phép nhận HTTP `403` | Chương 4 |
| **Hình 4.2** | Minh chứng chống IDOR: Tài khoản B truy cập `GET /api/orders/[orderCode-A]` bị chặn HTTP `403` | Chương 4 |
| **Hình 4.3** | Minh chứng chống Stored XSS: Chuỗi `<script>alert(1)</script>` bị lọc sạch trước khi lưu DB | Chương 4 |
| **Hình 4.4** | Minh chứng chống giả mạo chữ ký HMAC-SHA256 tại `POST /api/payment/sandbox/callback` (HTTP `403`) | Chương 4 |
| **Hình 4.5** | Minh chứng chống sửa giá Price Tampering: Client gửi `price: 1000` nhưng Server tính đúng giá gốc | Chương 4 |
| **Hình 4.6** | Kết quả biên dịch sạch `npm run build` (0 lỗi TypeScript/ESLint, 55/55 route) và kiểm thử thực tế | Chương 4 |

---

## DANH MỤC BẢNG BIỂU (32 BẢNG TỔNG HỢP VÀ ĐẶC TẢ)

| Mã bảng | Tên bảng biểu | Chương |
| :---: | :--- | :-: |
| **Bảng 0.1** | Bảng phân công nhiệm vụ, sản phẩm bàn giao và tỷ lệ đóng góp thành viên | Mở đầu |
| **Bảng 0.2** | Danh mục thuật ngữ chuyên ngành và từ viết tắt | Mở đầu |
| **Bảng 1.1** | So sánh mô hình vận hành Studio cưới truyền thống và nền tảng TMĐT PlusMoments.vn | Chương 1 |
| **Bảng 1.2** | Ánh xạ 9 mục tiêu kỹ thuật học phần vào các phân hệ thực tế của PlusMoments.vn | Chương 1 |
| **Bảng 1.3** | Phân nhóm đối tượng người dùng và quyền hạn chức năng trên hệ thống | Chương 1 |
| **Bảng 1.4** | Kế hoạch tiến độ thực hiện 8 giai đoạn ánh xạ với lịch sử Git Commit | Chương 1 |
| **Bảng 2.1** | Ma trận đối sánh 03 nền tảng tham chiếu theo 9 tiêu chí bắt buộc | Chương 2 |
| **Bảng 2.2** | Tổng hợp bài học kinh nghiệm và điểm cải tiến vượt trội của PlusMoments.vn | Chương 2 |
| **Bảng 2.3** | Kiến trúc công nghệ (Technology Stack) và lý do lựa chọn kỹ thuật | Chương 2 |
| **Bảng 2.4** | Danh mục tổng hợp 34 bảng (Models) và 4 kiểu liệt kê (Enums) trong `prisma/schema.prisma` | Chương 2 |
| **Bảng 2.5** | Đặc tả chi tiết bảng `ServicePackage`, `PackageAddon` và `PackageReview` | Chương 2 |
| **Bảng 2.6** | Đặc tả chi tiết bảng `Customer`, `Order` và `Voucher` | Chương 2 |
| **Bảng 2.7** | Đặc tả chi tiết bảng `WeddingInvitation`, `ClientGallery`, `ScheduledSocialPost` và `AdminUser` | Chương 2 |
| **Bảng 2.8** | Bảng ánh xạ 4 nhóm chức năng Core Baseline (Mục 5): UI ↔ API ↔ PostgreSQL | Chương 2 |
| **Bảng 2.9** | Phân tích hạn chế của phiên bản Core Baseline và giải pháp mở rộng tại Chương 3 | Chương 2 |
| **Bảng 3.1** | Đặc tả 4 phương thức thanh toán và vòng đời trạng thái giao dịch Sandbox | Chương 3 |
| **Bảng 3.2** | Bảng biểu phí vận chuyển ấn phẩm và phụ phí di chuyển ngoại cảnh 4 khu vực | Chương 3 |
| **Bảng 3.3** | Quy tắc kiểm tra 6 tầng điều kiện của Voucher Engine và dữ liệu seed mẫu | Chương 3 |
| **Bảng 3.4** | Danh mục 6 thẻ KPI, biểu đồ thống kê và ma trận 7 vai trò RBAC trong `/admin` | Chương 3 |
| **Bảng 3.5** | Đặc tả 6 thuộc tính lọc chuyên biệt ngành cưới trên trang `/bang-gia` | Chương 3 |
| **Bảng 3.6** | Ma trận kiểm thử Responsive Desktop (`1440px`) và Mobile (`375px`) trên 6 màn hình chính | Chương 3 |
| **Bảng 3.7** | Phân tích mục đích UX và cơ chế kỹ thuật của 03 hiệu ứng tương tác trọng tâm | Chương 3 |
| **Bảng 3.8** | Đặc tả API tích hợp bên ngoài (Gemini API, Meta Graph API, Nodemailer SMTP/Resend) | Chương 3 |
| **Bảng 3.9** | Đánh giá giá trị nghiệp vụ Innovation cho Khách hàng và Quản trị viên Studio | Chương 3 |
| **Bảng 3.10** | So sánh quy trình chọn ảnh truyền thống và Cổng trả ảnh Client Proofing PlusMoments | Chương 3 |
| **Bảng 4.1** | Ma trận đánh giá rủi ro và biện pháp phòng chống 6 nhóm lỗ hổng bảo mật Web TMĐT | Chương 4 |
| **Bảng 4.2** | Bộ 36 Test Cases kiểm thử toàn diện hệ thống (Functional, Boundary, Error, Security, Responsive) | Chương 4 |
| **Bảng 4.3** | Nhật ký các lỗi thực tế phát hiện trong quá trình phát triển và cách khắc phục (`Bug Fix Log`) | Chương 4 |
| **Bảng 5.1** | Bảng tự đánh giá mức độ hoàn thành các hạng mục Mục 5, 6, 7, 8 và 9 | Chương 5 |
| **Bảng A.1** | Danh mục biến môi trường cốt lõi và tài khoản Demo phục vụ chấm bài | Phụ lục |
| **Bảng C.1** | Nhật ký sử dụng AI hỗ trợ phát triển và phần sinh viên kiểm chứng/tinh chỉnh (AI Usage Log) | Phụ lục |
| **Bảng D.1** | Kiểm kê thư viện mã nguồn mở, framework và dịch vụ API bên ngoài (Source Inventory) | Phụ lục |

---

## DANH MỤC THUẬT NGỮ VÀ TỪ VIẾT TẮT

### Bảng 0.2: Danh mục thuật ngữ chuyên ngành và từ viết tắt

| Từ viết tắt | Tiếng Anh đầy đủ | Nghĩa tiếng Việt & Ngữ cảnh sử dụng trong đề tài |
| :---: | :--- | :--- |
| **API** | Application Programming Interface | Giao diện lập trình ứng dụng, cầu nối trao đổi dữ liệu JSON giữa Frontend và Backend. |
| **CLS** | Cumulative Layout Shift | Chỉ số dịch chuyển bố cục tích lũy (Core Web Vitals), dùng đánh giá độ ổn định lưới ảnh. |
| **CRO** | Conversion Rate Optimization | Tối ưu hóa tỷ lệ chuyển đổi từ khách truy cập thành khách đặt lịch/thanh toán cọc. |
| **CRUD** | Create, Read, Update, Delete | 4 thao tác cơ bản tạo, đọc, cập nhật và xóa dữ liệu trên cơ sở dữ liệu. |
| **CSRF** | Cross-Site Request Forgery | Tấn công giả mạo yêu cầu liên trang. |
| **E-E-A-T** | Experience, Expertise, Authoritativeness, Trustworthiness | Bộ tiêu chuẩn đánh giá chất lượng nội dung SEO của Google (Kinh nghiệm, Chuyên môn, Thẩm quyền, Tin cậy). |
| **ERD** | Entity-Relationship Diagram | Sơ đồ thực thể kết hợp mô tả cấu trúc và quan hệ các bảng cơ sở dữ liệu. |
| **HMAC** | Hash-based Message Authentication Code | Mã xác thực thông điệp dựa trên hàm băm mật mã (dùng HMAC-SHA256 ký callback thanh toán). |
| **IDOR** | Insecure Direct Object Reference | Lỗ hổng tham chiếu đối tượng trực tiếp không an toàn (xem trộm đơn hàng người khác). |
| **JWT** | JSON Web Token | Chuẩn mã thông báo JSON có chữ ký số dùng xác thực phiên đăng nhập không trạng thái. |
| **KPI** | Key Performance Indicator | Chỉ số đo lường hiệu suất kinh doanh cốt lõi trên bảng điều khiển quản trị. |
| **ORM** | Object-Relational Mapping | Kỹ thuật ánh xạ hướng đối tượng sang cơ sở dữ liệu quan hệ (Prisma ORM). |
| **PII** | Personally Identifiable Information | Thông tin định danh cá nhân (họ tên, số điện thoại, email, địa chỉ). |
| **RAG** | Retrieval-Augmented Generation | Kỹ thuật truy xuất ngữ cảnh từ CSDL thật để tăng cường độ chính xác và chống ảo giác cho AI. |
| **RBAC** | Role-Based Access Control | Cơ chế kiểm soát truy cập dựa trên vai trò người dùng (7 vai trò trên `/admin`). |
| **RSVP** | Répondez s'il vous plaît | Xác nhận tham dự tiệc cưới và gửi lời chúc trực tuyến trên thiệp cưới điện tử. |
| **SEO** | Search Engine Optimization | Tối ưu hóa công cụ tìm kiếm giúp website đạt thứ hạng cao tự nhiên trên Google. |
| **SQLi** | SQL Injection | Tấn công chèn mã truy vấn SQL độc hại. |
| **SSR** | Server-Side Rendering | Kỹ thuật kết xuất giao diện HTML trực tiếp trên máy chủ (Next.js App Router). |
| **TMĐT** | Thương mại điện tử | Hoạt động giao dịch mua bán sản phẩm/dịch vụ trực tuyến qua Internet. |
| **UX / UI** | User Experience / User Interface | Trải nghiệm người dùng và giao diện người dùng. |
| **XSS** | Cross-Site Scripting | Tấn công chèn mã kịch bản độc hại (JavaScript) vào trình duyệt người dùng khác. |

---

# CHƯƠNG 1: TỔNG QUAN ĐỀ TÀI

## 1.1. Lý do chọn đề tài

### 1.1.1. Bối cảnh thị trường dịch vụ cưới và làn sóng chuyển đổi số tại Việt Nam

Ngành dịch vụ cưới hỏi tại Việt Nam nói chung và TP. Hồ Chí Minh nói riêng đang bước vào giai đoạn chuyển mình mạnh mẽ nhờ sự thay đổi trong hành vi tiêu dùng của thế hệ cặp đôi Gen Z và Millennials (độ tuổi từ 24 đến 34). Theo các báo cáo thị trường tiêu dùng và Thương mại điện tử Việt Nam của Cục Thương mại điện tử và Kinh tế số (Bộ Công Thương) cùng báo cáo *e-Conomy SEA* (Google, Temasek & Bain), tỷ lệ người tiêu dùng tại các đô thị lớn tìm kiếm, so sánh và đặt dịch vụ trực tuyến trước khi đến điểm giao dịch vật lý đã vượt ngưỡng 82%. Đặc biệt, các dịch vụ có giá trị giao dịch trung bình đến cao như du lịch nghỉ dưỡng, tổ chức sự kiện và dịch vụ chụp ảnh – quay phim cưới (từ 10 triệu đến trên 50 triệu đồng mỗi hợp đồng) chứng kiến tốc độ số hóa nhanh chóng về cả khâu tìm hiểu thông tin, dự toán chi phí, thanh toán đặt cọc không tiền mặt (VietQR, ví điện tử MoMo, cổng VNPay) lẫn trải nghiệm hậu mãi trực tuyến.

Trong phân khúc nhiếp ảnh và làm phim cưới cao cấp (Phóng sự cưới, Pre-Wedding nghệ thuật, Lễ Gia Tiên chuẩn *Editorial Luxury*), khách hàng ngày nay không chỉ mua một bộ ảnh lưu niệm đơn thuần mà đang đầu tư cho một trải nghiệm cá nhân hóa trọn vẹn. Họ kỳ vọng có thể xem trực tiếp các bộ sưu tập ảnh gốc sắc nét ngay trên điện thoại, so sánh minh bạch quyền lợi từng gói dịch vụ (số lượng máy chụp/quay, thời lượng tác nghiệp, số lượng ảnh chỉnh sửa chuyên sâu, ấn phẩm Photobook đi kèm), lọc nhanh theo ngân sách và bối cảnh mong muốn, tính toán rõ ràng phụ phí di chuyển ngoại cảnh và nhận xác nhận đặt lịch tức thì.

### 1.1.2. Những hạn chế cốt lõi của mô hình Studio cưới truyền thống

Khảo sát thực tế hơn 15 studio ảnh cưới tại khu vực TP. Hồ Chí Minh cho thấy phần lớn đơn vị vẫn đang vận hành theo mô hình website giới thiệu tĩnh kết hợp tư vấn thủ công qua tin nhắn Facebook Messenger hoặc Zalo. Cách vận hành này tạo ra năm điểm nghẽn nghiêm trọng cả về phía khách hàng lẫn đội ngũ quản trị studio:

1. **Thiếu minh bạch thông tin và công cụ so sánh định lượng:** Bảng giá thường được gửi dưới dạng ảnh tĩnh qua inbox, không có khả năng lọc theo ngân sách, số lượng máy hay thời lượng chụp. Khách hàng mất nhiều thời gian chờ nhân viên trực page phản hồi những câu hỏi lặp lại như *"Ngân sách 20 triệu chụp lễ gia tiên và tiệc tối 200 khách nên chọn gói nào?"*.
2. **Đứt gãy quy trình đặt dịch vụ (Không có Giỏ dịch vụ & Checkout chuẩn TMĐT):** Khách hàng không thể tự chọn gói chính kết hợp các dịch vụ cộng thêm (Add-ons như thêm máy quay phim, flycam, trang điểm thêm buổi, in thêm ảnh cổng), không thể áp mã ưu đãi tự động và không biết trước phụ phí di chuyển khi chụp ngoại thành hoặc đi tỉnh.
3. **Quy trình đặt cọc và theo dõi tiến độ rời rạc:** Việc xác nhận chuyển khoản đặt cọc hoàn toàn thủ công, dễ sai sót đối soát. Sau ngày chụp, cô dâu chú rể không có cổng thông tin tập trung để theo dõi tiến độ hậu kỳ, in ấn và giao nhận ấn phẩm (Photobook, ảnh cổng).
4. **Hạn chế trong khâu trả ảnh và chọn ảnh hậu kỳ:** Nhiều studio vẫn gửi đường dẫn thư mục Google Drive thô với hàng nghìn tên file kỹ thuật khó phân biệt (ví dụ `DSC09482.JPG`), yêu cầu khách tự ghi chú tên file ra tin nhắn hoặc bảng tính Excel để chọn ảnh chỉnh sửa (Retouch) và ảnh in Photobook. Quy trình này gây mệt mỏi cho khách hàng và dễ nhầm lẫn mã file cho thợ hậu kỳ.
5. **Thiếu công cụ tiếp thị tự động và giữ chân khách mời:** Việc viết bài Cẩm nang cưới chuẩn SEO để thu hút lưu lượng tìm kiếm tự nhiên, đăng bài đều đặn lên Fanpage Facebook và cung cấp tiện ích gia tăng như Thiệp cưới điện tử tương tác đòi hỏi nhân sự lớn nếu không có hệ thống tự động hóa tích hợp AI.

### 1.1.3. Nhu cầu số hóa và tính cấp thiết của nền tảng PlusMoments.vn

Xuất phát từ những bài toán thực tiễn nêu trên, nhóm lựa chọn đề tài **"Xây dựng và phát triển nền tảng Thương mại điện tử dịch vụ cưới cao cấp PlusMoments.vn"** — thuộc **Nhóm B (Ứng dụng đặt dịch vụ) kết hợp Nhóm C (Ứng dụng hỗ trợ giao dịch TMĐT)**. Nền tảng hướng tới việc kết hợp thẩm mỹ thị giác cao cấp (*Quiet Luxury & Haute Couture Editorial*) với toàn bộ sức mạnh nghiệp vụ của một hệ thống Thương mại điện tử dịch vụ hiện đại.

### Bảng 1.1: So sánh mô hình vận hành Studio cưới truyền thống và nền tảng TMĐT PlusMoments.vn

| Tiêu chí vận hành | Mô hình Studio cưới truyền thống | Nền tảng TMĐT dịch vụ cưới PlusMoments.vn |
| :--- | :--- | :--- |
| **Khám phá & So sánh gói** | Gửi ảnh bảng giá rời rạc qua inbox; không lọc được theo nhu cầu. | Danh mục chuẩn hóa, tìm kiếm thời gian thực, lọc kết hợp **6 thuộc tính chuyên biệt**, bảng đối chiếu quyền lợi & xem ảnh Lightbox Zoom `1.75x`. |
| **Tư vấn cá nhân hóa** | Chờ nhân viên trực page trả lời thủ công (30 phút – vài giờ). | **AI Wedding Concierge** (Google Gemini API + Grounding DB thật) phân tích yêu cầu và gợi ý gói + lịch trình trong `< 5 giây`. |
| **Dự toán & Đặt dịch vụ** | Tính tay trên giấy/Excel; không có giỏ hàng hay mã giảm giá tự động. | **Booking Bag (Giỏ dịch vụ)**, Cross-Sell Add-ons 1 chạm, **Voucher Engine** 6 tầng điều kiện, tính phụ phí di chuyển 4 vùng tự động. |
| **Thanh toán & Đối soát** | Chuyển khoản thủ công, chụp màn hình gửi nhân viên xác nhận. | Tích hợp **Cổng Thanh Toán Sandbox (VNPay/MoMo/VietQR)** ký xác thực **HMAC-SHA256**, tự động sinh biên lai và cập nhật trạng thái đơn. |
| **Theo dõi & Trả ảnh** | Nhắn tin hỏi tiến độ; ghi tay tên file ảnh từ Google Drive để gửi thợ. | Cổng khách hàng `/tai-khoan` theo dõi 4 bước xử lý & 4 bước giao nhận; **Cổng trả ảnh `/tra-anh/[slug]`** chuẩn Albumse chọn ảnh Retouch/Photobook trực quan và xuất file `.JPG`. |
| **Quản trị & Marketing** | Số liệu rời rạc trên nhiều file bảng tính; đăng bài Fanpage thủ công. | **Admin Dashboard** 6 thẻ KPI + biểu đồ doanh thu 6 tháng, phân quyền **RBAC 7 vai trò**, **Blog SEO & Social Auto-Pilot** và **Thiệp cưới điện tử tương tác**. |

> **[CHÈN HÌNH 1.1: Giao diện tổng quan nền tảng thương mại điện tử dịch vụ cưới PlusMoments.vn (Desktop 1440px)]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/`
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp toàn khung màn hình Desktop độ phân giải `1440px` hiển thị thanh Header (logo PlusMoments, menu điều hướng, biểu tượng Giỏ dịch vụ và Tài khoản), phần Hero Ken Burns, Banner sự kiện mùa cưới có đồng hồ đếm ngược và nút mở widget AI Tư vấn ở góc màn hình. Bật hiển thị ngày/giờ trên thanh taskbar máy tính theo quy định Mục 13.
> - **Ghi chú phân tích dưới hình:** *Hình 1.1: Giao diện trang chủ nền tảng Thương mại điện tử dịch vụ cưới cao cấp PlusMoments.vn.*

---

## 1.2. Mục tiêu nghiên cứu và phát triển

### 1.2.1. Mục tiêu nghiệp vụ Thương mại điện tử

Đề tài hướng tới việc xây dựng một chu trình giao dịch Thương mại điện tử dịch vụ (Service E-Commerce) khép kín, vận hành trực tuyến thực tế 24/7 trên tên miền `https://plusmoments.vn`, giải quyết đồng thời bài toán tăng tỷ lệ chuyển đổi (CRO) cho Studio và nâng cao trải nghiệm minh bạch cho các cặp đôi chuẩn bị cưới:
- Cho phép khách hàng chủ động tra cứu, lọc đa tiêu chí, so sánh gói chụp/quay phim, xem đánh giá thực tế từ các cặp đôi trước và lưu các gói yêu thích để cân nhắc.
- Cung cấp công cụ cấu hình giỏ dịch vụ linh hoạt (gói chính + dịch vụ cộng thêm), áp dụng mã khuyến mãi có điều kiện, tính toán phụ phí địa lý và đặt cọc trực tuyến an toàn.
- Số hóa toàn bộ trải nghiệm sau mua (Post-Purchase Experience) thông qua hồ sơ theo dõi trạng thái đơn/giao nhận ấn phẩm, thiệp cưới điện tử tương tác gửi khách mời và cổng chọn ảnh hậu kỳ trực tuyến.
- Cung cấp hệ thống quản trị tập trung cho Studio với phân quyền chi tiết theo bộ phận, biểu đồ phân tích doanh thu – sản phẩm bán chạy và công cụ AI tự động hóa nội dung đa kênh.

### 1.2.2. Mục tiêu kỹ thuật (Đối chiếu 9 yêu cầu cốt lõi học phần)

### Bảng 1.2: Ánh xạ 9 mục tiêu kỹ thuật học phần vào các phân hệ thực tế của PlusMoments.vn

| STT | Mục tiêu cốt lõi học phần | Kết quả kỹ thuật triển khai trên PlusMoments.vn |
| :-: | :--- | :--- |
| 1 | **Kiến trúc Web Full-Stack chuẩn mực** | Xây dựng trên **Next.js 14.2 (App Router)** kết hợp React Server Components, Client Components, Route Handlers, TypeScript và Tailwind CSS. |
| 2 | **Thiết kế CSDL quan hệ chuẩn hóa** | Triển khai **PostgreSQL** qua **Prisma ORM 5.22** với **34 models và 4 enums** bao phủ trọn vẹn TMĐT, nội dung, khách hàng, thiệp cưới, trả ảnh và tự động hóa AI. |
| 3 | **Hoàn thiện Core Baseline (Mục 5)** | Đầy đủ Public Website, Product/Service (giá gốc, giá giảm, liên quan, review 1–5 sao), Customer (đăng ký/đăng nhập JWT, hồ sơ, giỏ hàng, checkout, theo dõi đơn) và luồng dữ liệu 2 chiều. |
| 4 | **Tích hợp Thanh toán & Vận chuyển (Mục 6)** | Cổng Thanh toán Sandbox (VNPay/MoMo/VietQR) xác thực chữ ký **HMAC-SHA256** chống giả mạo callback + Bộ tính phí vận chuyển/ngoại cảnh 4 khu vực và theo dõi 4 bước bàn giao. |
| 5 | **Xây dựng Voucher Engine & Admin KPI (Mục 6)** | Kiểm tra 6 tầng điều kiện khuyến mãi trong giao dịch nguyên tử (`prisma.$transaction`) + Dashboard 6 KPI, biểu đồ doanh thu 6 tháng, Top gói bán chạy và phân quyền 7 vai trò RBAC. |
| 6 | **Nâng cấp UI/UX & Lọc ≥ 5 thuộc tính (Mục 7)** | Thẩm mỹ *Quiet Luxury*, Responsive Desktop `1440px` / Mobile `375px`, bộ lọc **6 thuộc tính chuyên biệt ngành cưới**, Wishlist/Recently Viewed và **03 hiệu ứng tương tác có mục đích UX**. |
| 7 | **Tích hợp Innovation AI & API ngoài (Mục 8)** | **AI Wedding Concierge** (Google Gemini API + Grounding DB), **Social & Blog Auto-Pilot** (Meta Graph API + Nodemailer/Resend), **Thiệp cưới tương tác** & **Cổng trả ảnh chuẩn Albumse**. |
| 8 | **Bảo mật ứng dụng Web TMĐT (Mục 6)** | Phòng chống đồng bộ 6 nhóm lỗ hổng: RBAC/Auth, IDOR (`403 Forbidden`), Stored XSS (`sanitizePlainText`), SQLi (Prisma), Price Tampering & Callback Forgery (HMAC + Zod), Secret Management. |
| 9 | **Kiểm thử định lượng & Triển khai thật** | Thực thi **36 Test Cases** (Functional, Boundary, Error, Security, Responsive) đạt 100% Pass, build sạch không lỗi và vận hành ổn định tại `https://plusmoments.vn`. |

---

## 1.3. Đối tượng và phạm vi nghiên cứu

### 1.3.1. Đối tượng người dùng hệ thống

Hệ thống `plusmoments.vn` phục vụ ba nhóm đối tượng người dùng chính với ranh giới quyền hạn và trải nghiệm được tách biệt chặt chẽ:

### Bảng 1.3: Phân nhóm đối tượng người dùng và quyền hạn chức năng trên hệ thống

| Nhóm đối tượng | Vai trò trong hệ thống | Các chức năng chính được phép thực hiện |
| :--- | :--- | :--- |
| **1. Khách vãng lai & Cặp đôi chuẩn bị cưới** | `GUEST` / `CUSTOMER` (`pm_customer_session`) | Xem trang chủ, bộ sưu tập, cẩm nang cưới, bảng giá; tìm kiếm & lọc 6 thuộc tính; dùng AI Wedding Concierge; thêm giỏ dịch vụ, áp mã giảm giá, checkout & thanh toán cọc; đăng ký/đăng nhập `/tai-khoan` để quản lý hồ sơ, Wishlist, Đã xem và theo dõi tiến trình đơn/giao nhận; tạo thiệp cưới online; mở khóa bằng mã PIN để chọn ảnh chỉnh sửa/in Photobook và tải ảnh `.JPG` tại `/tra-anh/[slug]`. |
| **2. Khách mời đám cưới** | `INVITATION_GUEST` | Truy cập thiệp cưới điện tử cá nhân hóa (`/thiep-cuoi/[slug]?guest=...`), trải nghiệm hiệu ứng mở phong bì / máy ảnh Photobooth & phát nhạc đĩa than, xem lịch trình – bản đồ và gửi xác nhận tham dự (RSVP) kèm lời chúc trực tiếp vào CSDL. |
| **3. Quản trị viên & Ekip Studio** | `ADMIN` & 6 vai trò `EDITOR_*` (`pm_admin_session`) | Đăng nhập khu vực `/admin` theo phân quyền 2 lớp RBAC (`HOMEPAGE`, `ALBUMS`, `PACKAGES`, `BLOG`, `INVITATIONS`, `CONTACT`); xem KPI & biểu đồ doanh thu; quản trị CRUD Gói dịch vụ, Đơn hàng & trạng thái giao nhận, Mã giảm giá, Đánh giá khách hàng, Dự án trả ảnh (Media/Google Drive), Thiệp cưới, Blog SEO Auto-Pilot và Social Auto-Pilot. |

### 1.3.2. Phạm vi chức năng và phạm vi công nghệ

- **Trong phạm vi triển khai:** Toàn bộ ứng dụng web thương mại điện tử đa thiết bị (Desktop/Tablet/Mobile) gồm 55+ tuyến đường (routes), hệ thống API RESTful bảo mật, cơ sở dữ liệu PostgreSQL, cơ chế thanh toán Sandbox có ký xác thực mật mã HMAC-SHA256 kèm VietQR, hệ thống gửi email tự động 2 chiều, tích hợp Google Gemini API và Meta Graph API, cùng bộ công cụ vận hành trả ảnh khách hàng.
- **Ngoài phạm vi triển khai:** Kết nối trực tiếp cổng thanh toán thương mại có đăng ký pháp nhân doanh nghiệp (Production Merchant Key của VNPay/MoMo), phân hệ kế toán thuế xuất hóa đơn điện tử (e-Invoice) và hệ thống quản lý tồn kho vật tư xưởng in vật lý. Các hạng mục này được đề xuất rõ trong phần hướng phát triển (Chương 5).

---

## 1.4. Phương pháp thực hiện và quy trình 8 giai đoạn

Để bảo đảm chất lượng kỹ thuật, tính nhất quán giữa tài liệu phân tích và mã nguồn thực tế, nhóm áp dụng phương pháp phát triển phần mềm lặp tăng trưởng (Iterative & Incremental Development) chia thành **8 giai đoạn chuẩn**, quản lý mã nguồn tập trung qua Git/GitHub với quy ước commit rõ ràng theo từng module.

```mermaid
flowchart LR
    S1["1. Requirement<br/>Phân tích yêu cầu<br/>Mục 5-8 & Studio"] --> S2["2. Research<br/>Đối sánh ≥ 3 web<br/>9 tiêu chí UX"]
    S2 --> S3["3. Baseline<br/>Thiết kế 34 bảng<br/>Core Baseline"]
    S3 --> S4["4. Design<br/>Quiet Luxury UI<br/>Sequence & ERD"]
    S4 --> S5["5. Development<br/>Payment, Shipping,<br/>Voucher, Portal"]
    S5 --> S6["6. Integration<br/>Gemini AI, Meta API,<br/>Drive Proxy, Mail"]
    S6 --> S7["7. Security & QA<br/>Audit 6 lỗ hổng<br/>36 Test Cases"]
    S7 --> S8["8. Deployment<br/>Zero-Downtime<br/>plusmoments.vn"]
```

> **[CHÈN HÌNH 1.2: Sơ đồ quy trình phát triển hệ thống 8 giai đoạn áp dụng cho PlusMoments.vn]**
> - **Đường dẫn trang cần chụp:** Xuất ảnh sắc nét từ sơ đồ Mermaid quy trình 8 giai đoạn ở trên (hoặc vẽ lại bằng Draw.io / Mermaid Live Editor độ phân giải cao nền sáng).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ mũi tên luồng tuần tự từ Bước 1 (*Requirement*) đến Bước 8 (*Zero-Downtime Deployment*), cỡ chữ rõ nét không bị cắt.
> - **Ghi chú phân tích dưới hình:** *Hình 1.2: Quy trình phát triển hệ thống 8 giai đoạn của đồ án PlusMoments.vn.*

### Bảng 1.4: Kế hoạch tiến độ thực hiện 8 giai đoạn ánh xạ với lịch sử Git Commit

| Giai đoạn | Thời gian | Nội dung công việc trọng tâm | Sản phẩm / Tài liệu bàn giao | Commit minh chứng |
| :-: | :---: | :--- | :--- | :--- |
| **GĐ 1** | Tuần 1 | Khảo sát nghiệp vụ studio cưới, thống nhất phạm vi Nhóm B+C và đặc tả yêu cầu Mục 5–8. | Tài liệu đặc tả yêu cầu nghiệp vụ & phân công nhóm. | Khởi tạo dự án |
| **GĐ 2** | Tuần 2 | Nghiên cứu thị trường, đối sánh 3 nền tảng (*TuArt*, *Nicole/Mimosa*, *Albumse/Klook*) theo 9 tiêu chí. | Ma trận đối sánh 9 tiêu chí & bộ nguyên tắc thiết kế UX. | `docs/FINAL_REPORT_100P_OUTLINE.md` |
| **GĐ 3** | Tuần 3–4 | Thiết kế CSDL 34 bảng (`prisma/schema.prisma`), hoàn thiện luồng Core Baseline (Mục 5). | `docs/CORE_BASELINE_DATA_FLOW.md`, Auth Customer, Cart, Checkout, Reviews. | `748df5d` |
| **GĐ 4** | Tuần 5 | Chuẩn hóa giao diện *Quiet Luxury*, Lightbox Zoom/Swipe, Video Stream Proxy & Consultation Email. | `CouturePackageLightbox`, `/api/media/drive-stream`, Mailer 2 chiều. | `186ffa4`, `26361d2`, `9bc8084`, `edb8b8b` |
| **GĐ 5** | Tuần 6–7 | Triển khai Payment Sandbox HMAC, Shipping 4 vùng, Voucher Engine, Admin KPI/Charts (Mục 6). | `docs/SECTION6_EXTENSION_SECURITY_TESTING.md`, `/admin/vouchers`, `/admin`. | `1276b72` |
| **GĐ 6** | Tuần 8–9 | Hoàn thiện lọc 6 thuộc tính, Wishlist/Recently Viewed, Banner đếm ngược (Mục 7) & Innovation AI/Thiệp cưới/Proofing (Mục 8). | `docs/SECTION7_UI_UX_SPECIFICATION.md`, `docs/SECTION8_INNOVATION_SPECIFICATION.md`, AI Concierge, Noir Photobooth, Client Proofing. | `f2bc24e`, `f546f69`, `85957fc`, `4ece408`, `f3f3c1a` |
| **GĐ 7** | Tuần 10 | Kiểm toán bảo mật 6 lớp (RBAC, IDOR, XSS, SQLi, HMAC, Price Tampering), chạy 36 Test Cases & sửa lỗi thực tế. | Bảng 36 Test Cases (36/36 Pass), sửa lỗi Social Auto-Pilot & SEO Sitemap. | `ba92f84`, `3a4bcd4`, `08ac324` |
| **GĐ 8** | Tuần 11–12 | Biên dịch production (`npm run build`), triển khai Zero-Downtime lên `plusmoments.vn` và hoàn thiện báo cáo 100 trang. | Live site `https://plusmoments.vn`, Báo cáo Word `.docx` & Video Demo. | `HEAD (main)` |

> **[CHÈN HÌNH 1.3: Biểu đồ tiến độ thực hiện đồ án đối chiếu lịch sử Git Commit thực tế]**
> - **Đường dẫn trang cần chụp:** `https://github.com/gnurt169-max/plusmoments/commits/main` (hoặc giao diện terminal chạy `git log --oneline -n 20`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ danh sách các commit tiêu biểu theo mốc thời gian (`748df5d`, `1276b72`, `f2bc24e`, `f546f69`, `f3f3c1a`, `08ac324`) kèm thanh ngày giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 1.3: Lịch sử phát triển và đóng góp mã nguồn thực tế trên kho lưu trữ GitHub của dự án PlusMoments.vn.*

---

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

---

# CHƯƠNG 3: ĐIỀU CHỈNH, PHÁT TRIỂN MỞ RỘNG VÀ INNOVATION (MỤC 6, 7, 8)

> *Ghi chú phương pháp trình bày: Tuân thủ chặt chẽ quy chuẩn học thuật Mục 10, toàn bộ 10 phân hệ thuộc 3 cụm chức năng lớn (Mục 6 — Yêu cầu mở rộng bắt buộc, Mục 7 — Giao diện & Nghiệp vụ chuyên sâu, Mục 8 — Innovation điểm cộng) đều được trình bày thống nhất theo đúng **11 tiểu mục tiêu chuẩn**: (1) Mô tả nghiệp vụ, (2) Yêu cầu, (3) Thiết kế, (4) Database Schema, (5) Luồng xử lý, (6) Source Code thực tế, (7) Giải thích code, (8) Minh họa Before, (9) Minh họa After, (10) Kết quả Testing, và (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng.*

---

## 3.1. Các chức năng mở rộng bắt buộc (Mục 6)

### 3.1.1. Tích hợp Cổng Thanh Toán Sandbox & Xác Thực Callback HMAC-SHA256

#### (1) Mô tả nghiệp vụ
Trong giao dịch dịch vụ cưới có giá trị hợp đồng cao (từ 10 đến 45 triệu đồng), thông lệ ngành là khách hàng đặt cọc giữ lịch ekip (30% hoặc thanh toán theo đợt) ngay sau khi chốt đơn. Phân hệ Thanh toán trên `plusmoments.vn` cho phép khách hàng lựa chọn linh hoạt giữa 4 phương thức: **VNPay Sandbox (`VNPAY_SANDBOX`)**, **MoMo Sandbox (`MOMO_SANDBOX`)**, **Chuyển khoản VietQR (`VIETQR`)**, và **Thanh toán trực tiếp tại Studio (`STUDIO_DIRECT`)**. Đặc biệt, chế độ Sandbox hỗ trợ mô phỏng đầy đủ 3 kịch bản kết quả giao dịch (**Thành công / Thất bại / Hủy giao dịch**) có ký xác thực mật mã **HMAC-SHA256** để kiểm chứng trọn vẹn vòng đời `Payment Request → Callback → Verify → Update Order → Receipt` ngay trong môi trường bảo vệ đồ án.

#### (2) Yêu cầu (Requirement)
- **Yêu cầu chức năng:** Sinh mã giao dịch duy nhất (`transactionId`), lưu trạng thái `PENDING`, gửi yêu cầu thanh toán có chữ ký số, xử lý callback trả về để cập nhật `Order.status` & `Order.paymentStatus` (`PAID`, `FAILED`, `CANCELLED`), lưu thời điểm `paidAt` và hiển thị biên lai điện tử.
- **Yêu cầu phi chức năng & bảo mật:** Chống giả mạo callback (Callback Forgery) bằng `HMAC-SHA256` so sánh hằng thời gian (`crypto.timingSafeEqual`), chống phát lại (Replay Attack) bằng cửa sổ thời gian hiệu lực TTL 30 phút.

#### (3) Thiết kế (UI/UX & Sequence Diagram)

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant UI as /thanh-toan/[orderCode]
    participant CreateAPI as POST /api/payment/sandbox/create
    participant CallbackAPI as POST /api/payment/sandbox/callback
    participant DB as PostgreSQL (Order)

    User->>UI: Chọn cổng (VNPay / MoMo / VietQR) & bấm mô phỏng kết quả
    UI->>CreateAPI: { orderCode, gateway }
    CreateAPI->>CreateAPI: Sinh transactionId + ký HMAC-SHA256(orderCode|txId|amount|gateway|ts)
    CreateAPI->>DB: Cập nhật Order (transactionId, paymentMethod, paymentStatus='PENDING')
    CreateAPI-->>UI: { paymentRequest: { orderCode, transactionId, amount, timestamp, signature } }
    UI->>CallbackAPI: POST Payment Response + signature + result ('SUCCESS'|'FAILED'|'CANCELLED')
    CallbackAPI->>CallbackAPI: verifySandboxSignature() (timingSafeEqual) + check TTL <= 30m
    alt Chữ ký hợp lệ
        CallbackAPI->>DB: Cập nhật Order.status & paymentStatus + paidAt
        CallbackAPI-->>UI: 200 OK + Biên lai điện tử
    else Chữ ký bị giả mạo / Hết hạn
        CallbackAPI-->>UI: 403 Forbidden (Từ chối cập nhật đơn)
    end
```

### Bảng 3.1: Đặc tả 4 phương thức thanh toán và vòng đời trạng thái giao dịch Sandbox

| Phương thức (`paymentMethod`) | Tiền tố `transactionId` | Trạng thái khởi tạo | Trạng thái sau Callback | Cơ chế đối soát |
| :--- | :---: | :---: | :---: | :--- |
| `VNPAY_SANDBOX` | `VNP-...` | `PENDING` | `PAID` / `FAILED` / `CANCELLED` | Ký & xác thực HMAC-SHA256 + TTL 30 phút |
| `MOMO_SANDBOX` | `MOMO-...` | `PENDING` | `PAID` / `FAILED` / `CANCELLED` | Ký & xác thực HMAC-SHA256 + TTL 30 phút |
| `VIETQR` | `VQR-...` | `PENDING` | `PAID` (Webhook/Sandbox) | Mã QR động theo `orderCode` + đối soát tự động |
| `STUDIO_DIRECT` | — | `PENDING` | `PAID` (Admin xác nhận) | Khách đến trực tiếp Studio ký hợp đồng & đặt cọc |

#### (4) Database Schema
Sử dụng trực tiếp các trường giao dịch trên bảng `Order` trong `prisma/schema.prisma`:
- `orderCode String @unique`, `totalAmount Int`, `paymentMethod String`, `paymentStatus String @default("PENDING")`, `transactionId String?`, `paidAt DateTime?`, `status OrderStatus @default(PENDING)`.

#### (5) Luồng xử lý (Flow)
1. Sau khi tạo đơn tại `/checkout`, hệ thống chuyển hướng sang `/thanh-toan/[orderCode]`.
2. Khi khách bấm thanh toán Sandbox, Frontend gọi `POST /api/payment/sandbox/create` → Server truy vấn `Order` từ PostgreSQL, sinh `transactionId`, ký chuỗi `orderCode|transactionId|amount|gateway|timestamp` bằng khóa bí mật `PAYMENT_SANDBOX_SECRET` và trả về `paymentRequest`.
3. Callback `POST /api/payment/sandbox/callback` nhận lại payload cùng kết quả mô phỏng, gọi `verifySandboxSignature()` kiểm tra chữ ký và hạn 30 phút. Nếu hợp lệ mới cho phép cập nhật `Order` trong PostgreSQL và trả về biên lai xác nhận.

#### (6) Trích đoạn Source Code thực tế (`src/lib/payment-sandbox.ts`)

```typescript
import crypto from 'crypto';

export type SandboxGateway = 'VNPAY_SANDBOX' | 'MOMO_SANDBOX' | 'VIETQR';
export type SandboxResult = 'SUCCESS' | 'FAILED' | 'CANCELLED';

function getSandboxSecret(): string {
  return (
    process.env.PAYMENT_SANDBOX_SECRET ||
    process.env.JWT_SECRET ||
    'plusmoments-sandbox-hmac-secret-2026'
  );
}

export function generateSandboxTransactionId(gateway: SandboxGateway): string {
  const prefix =
    gateway === 'VNPAY_SANDBOX' ? 'VNP' : gateway === 'MOMO_SANDBOX' ? 'MOMO' : 'VQR';
  const ts = Date.now().toString().slice(-8);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

export function signSandboxPayload(params: {
  orderCode: string;
  transactionId: string;
  amount: number;
  gateway: string;
  timestamp: number;
}): string {
  const raw = `${params.orderCode}|${params.transactionId}|${params.amount}|${params.gateway}|${params.timestamp}`;
  return crypto.createHmac('sha256', getSandboxSecret()).update(raw).digest('hex');
}

export function verifySandboxSignature(
  params: {
    orderCode: string;
    transactionId: string;
    amount: number;
    gateway: string;
    timestamp: number;
  },
  signature: string
): boolean {
  if (!signature || typeof signature !== 'string') return false;
  const expected = signSandboxPayload(params);
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
```

#### (7) Giải thích chi tiết từng khối code
- **`generateSandboxTransactionId()`**: Tạo mã giao dịch có tiền tố theo từng cổng (`VNP-`, `MOMO-`, `VQR-`) kết hợp 8 chữ số cuối timestamp và 6 ký tự ngẫu nhiên từ `crypto.randomBytes(3)`, tránh hoàn toàn trùng lặp mã giao dịch.
- **`signSandboxPayload()`**: Ghép 5 trường cốt lõi (`orderCode`, `transactionId`, `amount`, `gateway`, `timestamp`) bằng dấu phân cách `|` rồi băm bằng thuật toán `HMAC-SHA256` sử dụng khóa bí mật trong biến môi trường. Bất kỳ hành vi sửa đổi số tiền `amount` hay mã đơn `orderCode` nào đều làm thay đổi hoàn toàn chữ ký.
- **`verifySandboxSignature()`**: So sánh hai buffer chữ ký bằng `crypto.timingSafeEqual()` thay vì toán tử `===` nhằm triệt tiêu lỗ hổng tấn công kênh phụ theo thời gian (Timing Attack).

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.1: (Before) Màn hình thanh toán ban đầu chỉ hiển thị chuyển khoản thủ công không có Sandbox Callback]**
> - **Đường dẫn trang cần chụp:** Phiên bản trước nâng cấp hoặc khu vực chỉ có ảnh QR tĩnh trên trang thanh toán (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện hạn chế trước đây: khách hàng chỉ thấy số tài khoản ngân hàng tĩnh, không có mã giao dịch `transactionId`, không có nút mô phỏng VNPay/MoMo và không tự cập nhật trạng thái đơn. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.1 (Before): Màn hình thanh toán cơ bản trước khi tích hợp Cổng Thanh Toán Sandbox HMAC-SHA256.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.2: (After) Giao diện thanh toán tích hợp VNPay/MoMo Sandbox, VietQR và 3 nút mô phỏng kết quả]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thanh-toan/[orderCode]` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Mở một đơn hàng vừa tạo ở trạng thái `PENDING`, hiển thị rõ lựa chọn cổng VNPay/MoMo Sandbox, mã QR VietQR và 3 nút kịch bản (*✓ Thanh Toán Thành Công*, *✕ Mô Phỏng Thất Bại*, *⊘ Hủy Giao Dịch*). Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.2 (After): Giao diện cổng thanh toán Sandbox hỗ trợ 3 kịch bản kiểm thử trực tiếp.*

> **[CHÈN HÌNH 3.3: (After) Biên lai xác nhận giao dịch thành công kèm mã `transactionId` và chữ ký xác thực]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thanh-toan/[orderCode]` sau khi bấm **✓ Thanh Toán Thành Công**.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị trạng thái `ĐÃ THANH TOÁN (PAID)`, mã giao dịch `VNP-...` / `MOMO-...`, thời gian thanh toán `paidAt` và nút xem đơn trong `/tai-khoan`.
> - **Ghi chú phân tích dưới hình:** *Hình 3.3 (After): Biên lai xác nhận thanh toán thành công sau khi callback xác thực HMAC-SHA256 hợp lệ.*

#### (10) Kết quả Testing
- **TC-06 (Thành công):** Tạo đơn `PM-...`, bấm *Thanh Toán Thành Công* → HTTP `200`, DB cập nhật `status = 'PAID'`, `paidAt` có giá trị, hiển thị biên lai (**PASS**).
- **TC-07 (Thất bại / Hủy):** Bấm *Mô Phỏng Thất Bại* / *Hủy Giao Dịch* → DB cập nhật `FAILED` / `CANCELLED`, hiển thị thông báo rõ ràng và nút thử lại (**PASS**).
- **TC-08 (Bảo mật giả mạo chữ ký):** Gửi `POST /api/payment/sandbox/callback` qua cURL/Postman với `signature: "fake123"` → Server trả HTTP `403 Forbidden`, đơn hàng giữ nguyên `PENDING` (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý khung cấu trúc hàm tạo và xác thực HMAC-SHA256 bằng module `crypto` chuẩn của Node.js.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 2 trực tiếp bổ sung kiểm tra độ dài buffer `a.length !== b.length` trước khi gọi `crypto.timingSafeEqual` (tránh lỗi crash `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH` khi attacker truyền chữ ký không phải chuỗi hex hợp lệ), thêm cơ chế hết hạn TTL 30 phút và kiểm thử thực tế với Postman bằng chữ ký giả mạo.

---

### 3.1.2. Quản lý Vận Chuyển Ấn Phẩm & Phụ Phí Di Chuyển Ngoại Cảnh (Shipping / Delivery)

#### (1) Mô tả nghiệp vụ
Khác với website bán hàng vật lý thông thường, dịch vụ cưới có hai yếu tố logistics song song: (1) **Phụ phí di chuyển ekip & thiết bị** theo khoảng cách địa lý (nội thành TP.HCM, ngoại thành, tỉnh lân cận hay ngoại cảnh Đà Lạt/Phú Quốc) và (2) **Tiến trình sản xuất – đóng gói – vận chuyển ấn phẩm cưới** (Album Photobook, ảnh cổng ép gỗ, hộp USB gỗ) đến tận tay dâu rể sau ngày chụp.

#### (2) Yêu cầu (Requirement)
- Tự động tính phụ phí theo 4 vùng địa lý ngay tại `/checkout` và xác thực lại ở phía server (`POST /api/checkout`).
- Lưu đầy đủ địa chỉ nhận ấn phẩm / địa điểm chụp (`shippingAddress`, `shippingProvince`, `shippingDistrict`, `shippingFee`) vào bảng `Order`.
- Đồng bộ tiến trình giao nhận 4 bước (`PREPARING → PRINTING_PACKING → SHIPPING → DELIVERED`) giữa Admin (`/admin/orders`) và Khách hàng (`/tai-khoan`).

#### (3) Thiết kế (UI/UX & Bảng biểu phí)

### Bảng 3.2: Bảng biểu phí vận chuyển ấn phẩm và phụ phí di chuyển ngoại cảnh 4 khu vực

| Khu vực địa lý (`province`) | Quận/Huyện & Tỉnh thành tiêu biểu | Phụ phí (`shippingFee`) | Nhãn hiển thị UI |
| :--- | :--- | :---: | :--- |
| **TP. Hồ Chí Minh (Nội thành)** | Quận 1, 3, 4, 5, 6, 7, 8, 10, 11, Phú Nhuận, Bình Thạnh, Tân Bình, Tân Phú, Gò Vấp | `0đ` | Miễn phí nội thành TP.HCM (`0đ`) |
| **TP. Hồ Chí Minh (Ngoại thành)** | TP. Thủ Đức, Quận 12, Bình Tân, Bình Chánh, Nhà Bè, Hóc Môn, Củ Chi, Cần Giờ | `+300.000đ` | Ngoại thành TP.HCM (`+300.000đ`) |
| **Tỉnh lân cận** | Đồng Nai (Biên Hòa), Bình Dương (Thủ Dầu Một, Dĩ An), Long An, Vũng Tàu, Tây Ninh | `+800.000đ` | Tỉnh lân cận (`+800.000đ`) |
| **Ngoại cảnh / Toàn quốc** | Đà Lạt, Phú Quốc, Đà Nẵng / Hội An, Nha Trang, Hà Nội và tỉnh thành khác | `+1.500.000đ` | Ngoại cảnh / Toàn quốc (`+1.500.000đ`) |

#### (4) Database Schema
- Enum `DeliveryStatus`: `PREPARING`, `PRINTING_PACKING`, `SHIPPING`, `DELIVERED`.
- Trường trong `Order`: `shippingFee Int @default(0)`, `shippingAddress String?`, `deliveryStatus DeliveryStatus @default(PREPARING)`.

#### (5) Luồng xử lý (Flow)
Tại `/checkout`, khi khách chọn `province` và `district`, hàm `calculateShippingFee(province)` lập tức trả về mức phí tương ứng và cộng vào `totalAmount = subtotal - discountAmount + shippingFee`. Khi submit, `POST /api/checkout` tự gọi lại `calculateShippingFee(province)` trên server (không tin số tiền client gửi). Sau khi đặt cọc, Admin cập nhật `deliveryStatus` tại `/admin/orders` (`PUT /api/admin/orders`), thanh tiến trình 4 bước trên `/tai-khoan` cập nhật theo thời gian thực.

#### (6) Trích đoạn Source Code thực tế (`src/lib/shipping.ts`)

```typescript
export function calculateShippingFee(province?: string | null): {
  fee: number;
  zoneLabel: string;
} {
  if (!province) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  const normalized = province.trim().toLowerCase();
  const matched = SHIPPING_ZONES.find(
    (z) => z.province.toLowerCase() === normalized
  );
  if (matched) {
    return { fee: matched.fee, zoneLabel: matched.label };
  }
  if (normalized.includes('nội thành')) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  if (normalized.includes('ngoại thành')) {
    return { fee: 300_000, zoneLabel: SHIPPING_ZONES[1].label };
  }
  if (
    normalized.includes('đồng nai') ||
    normalized.includes('bình dương') ||
    normalized.includes('long an') ||
    normalized.includes('vũng tàu') ||
    normalized.includes('lân cận')
  ) {
    return { fee: 800_000, zoneLabel: SHIPPING_ZONES[2].label };
  }
  return { fee: 1_500_000, zoneLabel: SHIPPING_ZONES[3].label };
}
```

#### (7) Giải thích chi tiết từng khối code
- Hàm `calculateShippingFee` dùng chung cho cả Frontend (`/checkout`) và Backend (`POST /api/checkout`), bảo đảm kết quả tính phí hiển thị và lưu database khớp tuyệt đối 100%.
- Ngoài so khớp chính xác tên `province` trong hằng số `SHIPPING_ZONES`, hàm còn hỗ trợ đối sánh mờ theo từ khóa địa phương (`nội thành`, `ngoại thành`, `bình dương`, `đồng nai`...) giúp an toàn ngay cả khi dữ liệu nhập từ nhiều nguồn khác nhau.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.4: (Before) Form đặt lịch ban đầu chưa có lựa chọn khu vực địa lý và phụ phí di chuyển]**
> - **Đường dẫn trang cần chụp:** Khu vực tổng tiền trước khi bổ sung Shipping (hoặc chụp mô tả trạng thái chưa có dòng `Phí vận chuyển / Di chuyển`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy tổng tiền chỉ bằng giá gói, chưa có ô chọn Tỉnh/Thành phố, Quận/Huyện và không hiện tiến trình bàn giao ấn phẩm.
> - **Ghi chú phân tích dưới hình:** *Hình 3.4 (Before): Quy trình đặt dịch vụ trước khi tích hợp tính phụ phí khu vực và theo dõi giao nhận.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.5: (After) Giao diện chọn Tỉnh/Thành phố – Quận/Huyện tự động tính phụ phí 4 vùng tại `/checkout`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chọn khu vực *Ngoại cảnh / Tỉnh thành khác (Đà Lạt...)*, thể hiện dòng **Phí di chuyển & giao ấn phẩm: `+1.500.000đ`** tự động cộng vào Tổng dự toán. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.5 (After): Bộ tính phụ phí di chuyển & vận chuyển ấn phẩm tự động 4 khu vực tại `/checkout`.*

> **[CHÈN HÌNH 3.6: (After) Tiến trình bàn giao ấn phẩm 4 bước đồng bộ giữa `/admin/orders` và `/tai-khoan`]**
> - **Đường dẫn trang cần chụp:** Ghép song song màn hình `/admin/orders` (Admin đổi sang `Đang giao hàng`) và `/tai-khoan` (Khách thấy bước 3/4 sáng lên).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ 4 mốc `Chuẩn bị → In ấn / Đóng gói → Đang giao hàng → Đã bàn giao` khớp nhau 100%.
> - **Ghi chú phân tích dưới hình:** *Hình 3.6 (After): Đồng bộ trạng thái giao nhận ấn phẩm cưới theo thời gian thực giữa Admin và Khách hàng.*

#### (10) Kết quả Testing
- **TC-05 (Tính phí 4 vùng):** Đổi lần lượt từ Nội thành TP.HCM (`0đ`) → Ngoại thành (`+300k`) → Tỉnh lân cận (`+800k`) → Ngoại cảnh (`+1.500k`), tổng tiền cập nhật tức thì và lưu chính xác vào PostgreSQL (**PASS**).
- **TC-12 (Đồng bộ DeliveryStatus):** Admin chuyển trạng thái sang `SHIPPING` tại `/admin/orders`, khách tải lại `/tai-khoan` thấy tiến trình đạt bước 3/4 (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ lập danh sách nhanh các quận/huyện TP.HCM và tỉnh lân cận dưới dạng mảng TypeScript `SHIPPING_ZONES`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Nhóm tự định nghĩa bậc giá sát thực tế chi phí di chuyển ekip cưới tại TP.HCM, tự thiết kế enum `DeliveryStatus` 4 giai đoạn hậu kỳ/bàn giao đặc thù ngành cưới và chạy `prisma db push` + kiểm thử đối chiếu server-side.

---

### 3.1.3. Hệ thống Khuyến Mãi & Mã Giảm Giá Có Điều Kiện (Voucher Engine)

#### (1) Mô tả nghiệp vụ
Để hỗ trợ các chiến dịch kích cầu mùa cưới (Early Bird, ưu đãi cặp đôi mới, ưu đãi gói VIP), hệ thống triển khai **Voucher Engine** chuẩn Thương mại điện tử: hỗ trợ cả hai loại giảm giá là **giảm theo phần trăm có trần tối đa (`PERCENT` + `maxDiscountAmount`)** và **giảm số tiền cố định (`FIXED`)**, đi kèm bộ kiểm tra **6 tầng điều kiện** chặt chẽ và giao diện quản trị CRUD tại `/admin/vouchers`.

#### (2) Yêu cầu (Requirement)
- Kiểm tra tuần tự 6 điều kiện: (1) Tồn tại mã, (2) Đang kích hoạt `isActive`, (3) Trong thời hạn `[startDate, endDate]`, (4) Còn lượt sử dụng `usedCount < usageLimit`, (5) Đạt đơn tối thiểu `subtotal >= minOrderAmount`, (6) Khớp nhóm dịch vụ `applicableTo`.
- Đảm bảo tính nguyên tử (Atomicity): khi tạo đơn thành công tại `POST /api/checkout`, việc tạo `Order` và tăng `Voucher.usedCount += 1` phải nằm trong cùng một `prisma.$transaction`, tránh vượt quá giới hạn lượt dùng khi có nhiều khách đặt đồng thời.

#### (3) Thiết kế (Quy tắc 6 tầng & Dữ liệu kiểm thử mẫu)

### Bảng 3.3: Quy tắc kiểm tra 6 tầng điều kiện của Voucher Engine và dữ liệu seed mẫu

| Mã Voucher (`code`) | Loại giảm (`discountType`) | Giá trị & Trần giảm | Đơn tối thiểu | Thời hạn & Trạng thái | Mục đích nghiệp vụ / Kiểm thử |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`WELCOME10`** | `PERCENT` | `10%` (tối đa `2.000.000đ`) | `5.000.000đ` | Còn hạn, `isActive: true` | Test giảm % hợp lệ và test biên trần giảm `maxDiscountAmount`. |
| **`VIPWEDDING`** | `FIXED` | `1.500.000đ` | `15.000.000đ` | Còn hạn, `isActive: true` | Test giảm cố định và test biên không đạt đơn tối thiểu (`minOrderAmount`). |
| **`EXPIRED2025`** | `PERCENT` | `15%` | `0đ` | Hết hạn `31/12/2025` | Test kịch bản lỗi mã hết hạn (`400 Bad Request`). |

#### (4) Database Schema
- Enum `VoucherDiscountType`: `PERCENT`, `FIXED`.
- Model `Voucher`: `id`, `code @unique`, `description`, `discountType`, `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `startDate`, `endDate`, `usageLimit`, `usedCount`, `applicableTo`, `isActive`.

#### (5) Luồng xử lý (Flow)
Khách nhập mã tại `/checkout` → gọi `POST /api/vouchers/validate` với `{ code, subtotal, categories }` → hàm `validateVoucherCode()` chạy qua 6 tầng kiểm tra và trả về `{ valid, discountAmount, finalSubtotal }` hoặc thông báo lỗi tiếng Việt tường minh. Khi bấm chốt đơn, `POST /api/checkout` gọi lại `validateVoucherCode()` lần 2 trên server để chống gian lận rồi ghi `voucherId`, `voucherCode`, `discountAmount` vào `Order` và tăng `usedCount` trong `prisma.$transaction`.

#### (6) Trích đoạn Source Code thực tế (`src/lib/voucher.ts`)

```typescript
export async function validateVoucherCode(params: {
  code: string;
  subtotal: number;
  categories?: string[];
}): Promise<VoucherValidationResult> {
  const cleanCode = String(params.code || '').trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(params.subtotal) || 0));

  const voucher = await prisma.voucher.findUnique({ where: { code: cleanCode } });
  if (!voucher) {
    return { valid: false, error: `Mã giảm giá "${cleanCode}" không tồn tại trong hệ thống.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (!voucher.isActive) {
    return { valid: false, error: `Mã "${cleanCode}" hiện đang tạm ngưng áp dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  const now = new Date();
  if (now < voucher.startDate) {
    return { valid: false, error: `Mã "${cleanCode}" chưa đến thời gian áp dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (now > voucher.endDate) {
    return { valid: false, error: `Mã "${cleanCode}" đã hết hạn sử dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    return { valid: false, error: `Mã "${cleanCode}" đã hết lượt sử dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (voucher.minOrderAmount > 0 && subtotal < voucher.minOrderAmount) {
    const formattedMin = new Intl.NumberFormat('vi-VN').format(voucher.minOrderAmount);
    return { valid: false, error: `Mã "${cleanCode}" chỉ áp dụng cho đơn từ ${formattedMin}đ trở lên.`, discountAmount: 0, finalSubtotal: subtotal };
  }

  let discountAmount =
    voucher.discountType === 'PERCENT'
      ? Math.floor((subtotal * voucher.discountValue) / 100)
      : voucher.discountValue;

  if (voucher.maxDiscountAmount && voucher.maxDiscountAmount > 0) {
    discountAmount = Math.min(discountAmount, voucher.maxDiscountAmount);
  }
  discountAmount = Math.min(discountAmount, subtotal);

  return { valid: true, voucher, discountAmount, finalSubtotal: Math.max(0, subtotal - discountAmount) };
}
```

#### (7) Giải thích chi tiết từng khối code
- Mọi mã nhập vào được chuẩn hóa `trim().toUpperCase()` giúp khách gõ `welcome10` hay `WELCOME10` đều khớp chính xác.
- Thứ tự kiểm tra tuân thủ nguyên tắc *Fail-Fast* (kiểm tra tồn tại → trạng thái bật/tắt → thời gian hiệu lực → giới hạn lượt → đơn tối thiểu → phạm vi áp dụng) để trả về thông điệp lỗi rõ nguyên nhân nhất cho người dùng.
- Phép chặn kép `Math.min(discountAmount, voucher.maxDiscountAmount)` và `Math.min(discountAmount, subtotal)` bảo đảm số tiền giảm không bao giờ vượt trần quy định hoặc làm âm tổng giá trị đơn hàng.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.7: (Before) Giao diện Checkout chưa có ô áp mã giảm giá và quản trị Voucher]**
> - **Đường dẫn trang cần chụp:** Trạng thái Checkout ban đầu trước khi tích hợp Voucher (hoặc bảng tổng kết chưa có dòng `Giảm giá Voucher`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Minh họa thiếu vắng công cụ nhập mã ưu đãi tự động.
> - **Ghi chú phân tích dưới hình:** *Hình 3.7 (Before): Màn hình đặt dịch vụ trước khi xây dựng Voucher Engine.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.8: (After) Áp dụng thành công mã `WELCOME10` và cảnh báo lỗi chi tiết với mã `EXPIRED2025`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Ghép 2 trạng thái: (a) Nhập `WELCOME10` hiện huy hiệu xanh giảm `-1.200.000đ` và cập nhật tổng tiền; (b) Nhập `EXPIRED2025` hiện cảnh báo đỏ *"Mã EXPIRED2025 đã hết hạn sử dụng"*. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.8 (After): Trải nghiệm kiểm tra và áp dụng mã giảm giá có điều kiện tại `/checkout`.*

> **[CHÈN HÌNH 3.9: (After) Trang quản trị CRUD Mã giảm giá `/admin/vouchers` với bộ đếm lượt sử dụng thực tế]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin/vouchers` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị danh sách 3 mã (`WELCOME10`, `VIPWEDDING`, `EXPIRED2025`), cột số lượt đã dùng (`usedCount / usageLimit`), trạng thái kích hoạt và form tạo mã mới.
> - **Ghi chú phân tích dưới hình:** *Hình 3.9 (After): Giao diện quản trị CRUD Voucher tại `/admin/vouchers`.*

#### (10) Kết quả Testing
- **TC-01 (`WELCOME10` trên đơn 12tr):** Giảm đúng `1.200.000đ` (**PASS**).
- **TC-02 (Trần giảm trên đơn 30tr):** 10% là 3tr nhưng bị chặn trần đúng `2.000.000đ` (**PASS**).
- **TC-03 (`VIPWEDDING` trên đơn 12tr < 15tr):** HTTP `400`, báo lỗi đơn tối thiểu 15.000.000đ (**PASS**).
- **TC-04 (`EXPIRED2025`):** HTTP `400`, báo lỗi hết hạn sử dụng (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ viết nhanh khung API CRUD `/api/admin/vouchers` và script seed 3 mã mẫu `scripts/seed-vouchers.mjs`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 2 trực tiếp đưa thao tác tăng `usedCount` vào `prisma.$transaction` trong `POST /api/checkout` để phòng chống race condition, đồng thời bổ sung lớp chặn `Math.min(discountAmount, subtotal)` tránh trường hợp đơn nhỏ hơn mức giảm cố định gây âm tiền.

---

### 3.1.4. Hệ thống Quản Trị & Dashboard Thống Kê Kinh Doanh (Admin KPI & Charts + RBAC)

#### (1) Mô tả nghiệp vụ
Để ban quản trị Studio nắm bắt tức thì sức khỏe kinh doanh mà không cần xuất Excel thủ công, hệ thống xây dựng bảng điều khiển tập trung tại `/admin` gồm **6 thẻ KPI cốt lõi**, **2 biểu đồ phân tích doanh thu & tỷ trọng gói bán chạy**, khối **Innovation & Omnichannel Metrics**, đi kèm mô hình phân quyền chi tiết **7 vai trò RBAC** (1 `ADMIN` tổng + 6 nhóm quyền `EDITOR` theo từng phân hệ).

#### (2) Yêu cầu (Requirement)
- Thống kê 100% từ dữ liệu thực trên PostgreSQL: Doanh thu đã thanh toán (`PAID`/`COMPLETED`), Tổng đơn hàng & đơn chờ xử lý, Gói dịch vụ bán chạy nhất, Tổng khách hàng/Leads, Lượt xem/RSVP Thiệp cưới, và Số Voucher đang chạy.
- Hiển thị biểu đồ cột kép **Doanh thu & Số đơn 6 tháng gần nhất** và **Phân bổ tỷ lệ 6 trạng thái đơn hàng**.
- Bảo vệ 2 lớp RBAC: ẩn menu không có quyền trên Sidebar (`AdminSidebar.tsx`) và chặn trực tiếp mọi truy cập URL/API trái phép bằng `requirePermission()` trả HTTP `403 Forbidden`.

#### (3) Thiết kế (KPI & Ma trận phân quyền RBAC)

### Bảng 3.4: Danh mục 6 thẻ KPI, biểu đồ thống kê và ma trận 7 vai trò RBAC trong `/admin`

| Nhóm hiển thị / Vai trò | Nội dung chi tiết triển khai | Nguồn dữ liệu / Route bảo vệ |
| :--- | :--- | :--- |
| **6 Thẻ KPI Tổng quan** | (1) Doanh thu đã thanh toán, (2) Tổng đơn & Đơn chờ xử lý/bàn giao, (3) Top gói bán chạy nhất, (4) Khách hàng & Leads mới, (5) Thiệp cưới Online & RSVP, (6) Voucher đang hoạt động. | Truy vấn tổng hợp SSR trong `src/app/admin/page.tsx` (`Promise.all`) |
| **Biểu đồ phân tích** | Biểu đồ cột kép Doanh thu & Số đơn 6 tháng gần nhất + Thanh tiến độ tỷ trọng 6 trạng thái đơn (`PENDING`, `PAID`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`). | `src/components/admin/AdminAnalyticsCharts.tsx` |
| **RBAC 7 Vai trò** | `ADMIN` (toàn quyền) + 6 nhóm `EDITOR`: `HOMEPAGE`, `ALBUMS`, `PACKAGES`, `BLOG`, `INVITATIONS`, `CONTACT`. | `src/lib/rbac.ts`, `src/components/admin/AdminSidebar.tsx` |

#### (4) Database Schema
Tổng hợp truy vấn chéo trên các bảng `Order`, `ServicePackage`, `Customer`, `LeadBooking`, `Voucher`, `WeddingInvitation`, `InvitationRsvp`, `BlogPost`, `ScheduledSocialPost`, `AdminUser`, `LoginLog`.

#### (5) Luồng xử lý (Flow)
Khi Quản trị viên truy cập `/admin`, Server Component `src/app/admin/page.tsx` kiểm tra phiên `pm_admin_session` (JWT HS256), chạy song song nhóm truy vấn `Promise.all` qua Prisma để tính KPI, nhóm doanh thu theo 6 tháng gần nhất (theo múi giờ Việt Nam), đếm top gói bán chạy từ `Order.items` và truyền xuống `AdminAnalyticsCharts` để render biểu đồ tương tác.

#### (6) Trích đoạn Source Code thực tế (`src/lib/rbac.ts` & `src/app/admin/page.tsx`)

```typescript
// Trích đoạn kiểm tra quyền 2 lớp RBAC tại Server Route & API
export async function requirePermission(permission: AdminPermission) {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false as const, status: 401, error: 'Chưa đăng nhập quản trị.' };
  }
  if (session.role === 'ADMIN') {
    return { ok: true as const, session };
  }
  const perms = Array.isArray(session.permissions) ? session.permissions : [];
  if (!perms.includes(permission)) {
    return {
      ok: false as const,
      status: 403,
      error: `Tài khoản không có quyền truy cập phân hệ ${permission}.`,
    };
  }
  return { ok: true as const, session };
}
```

#### (7) Giải thích chi tiết từng khối code
- `requirePermission()` là chốt chặn bảo mật phía máy chủ cho toàn bộ API `/api/admin/*`. Ngay cả khi nhân viên có vai trò `EDITOR_BLOG` cố tình gọi thẳng `GET /api/admin/orders` hoặc `DELETE /api/admin/vouchers` bằng Postman, hệ thống vẫn trả về HTTP `403 Forbidden`.
- Trong `src/app/admin/page.tsx`, việc gom toàn bộ truy vấn thống kê vào `Promise.all` giúp giảm thời gian tải trang Dashboard xuống dưới 300ms thay vì chạy tuần tự từng câu lệnh SQL.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.10: (Before) Trang quản trị ban đầu chỉ có danh sách số liệu tĩnh dạng văn bản]**
> - **Đường dẫn trang cần chụp:** Mô tả hoặc chụp giao diện bảng danh sách đơn thuần chưa có 6 thẻ KPI và biểu đồ cột 6 tháng.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện sự thiếu trực quan khi chưa có biểu đồ doanh thu và phân bổ trạng thái đơn.
> - **Ghi chú phân tích dưới hình:** *Hình 3.10 (Before): Khu vực quản trị trước khi nâng cấp Dashboard KPI và Biểu đồ phân tích.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.11: (After) Bảng điều khiển `/admin` với 6 thẻ KPI tổng quan và thanh điều hướng phân quyền RBAC]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp phần trên của Dashboard hiển thị đầy đủ 6 thẻ KPI (Doanh thu, Đơn hàng, Gói bán chạy, Khách hàng, Thiệp cưới, Voucher) và thanh Sidebar bên trái. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.11 (After): Bảng điều khiển quản trị `/admin` với 6 thẻ KPI trực quan.*

> **[CHÈN HÌNH 3.12: (After) Biểu đồ cột kép Doanh thu & Đơn hàng 6 tháng cùng Top gói bán chạy nhất]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin` (cuộn xuống khu vực biểu đồ, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ biểu đồ cột kép 6 tháng, bảng xếp hạng Top gói bán chạy và thanh tỷ lệ 6 trạng thái đơn hàng.
> - **Ghi chú phân tích dưới hình:** *Hình 3.12 (After): Biểu đồ phân tích doanh thu 6 tháng, Top gói bán chạy và phân bổ trạng thái đơn.*

#### (10) Kết quả Testing
- **TC-29 (Dashboard KPI):** Tạo mới 1 đơn hàng và hoàn tất thanh toán Sandbox → tải lại `/admin`, thẻ Doanh thu và biểu đồ tháng hiện tại tự động tăng tương ứng chính xác đến từng đồng (**PASS**).
- **TC-35 (RBAC 403):** Đăng nhập tài khoản `EDITOR_BLOG`, truy cập `/admin/users` hoặc gọi `/api/admin/vouchers` → bị chặn HTTP `403 Forbidden` và hiển thị trang thông báo quyền thân thiện (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý bố cục responsive grid cho 6 thẻ KPI và biểu đồ SVG/CSS nhẹ không phụ thuộc thư viện nặng.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 4 trực tiếp viết logic tổng hợp doanh thu chỉ tính các đơn có `status IN ('PAID', 'IN_PROGRESS', 'COMPLETED')` (loại trừ đơn `CANCELLED` và `FAILED` để tránh ảo doanh thu) và kiểm tra đối khớp số liệu trực tiếp với PostgreSQL.

---

## 3.2. Yêu cầu giao diện và nghiệp vụ chuyên sâu (Mục 7)

### 3.2.1. Trang Chủ (Home) & Trang Chi Tiết Dịch Vụ (Product Detail)

#### (1) Mô tả nghiệp vụ
Trang chủ (`/`) là điểm chạm thương hiệu đầu tiên dẫn dắt cảm xúc cặp đôi theo phong cách tạp chí cưới cao cấp (*Quiet Luxury*), đồng thời tối ưu chuyển đổi bằng **Banner Sự Kiện Mùa Cưới có đồng hồ đếm ngược thời gian thực** (lấy trực tiếp từ `Voucher` đang kích hoạt) và khu vực **Gói Dịch Vụ Nổi Bật & Bán Chạy** hiển thị rõ giá niêm yết, giá gốc gạch ngang và huy hiệu `-X%` khi có khuyến mãi thật. Khi khách bấm vào từng gói để vào trang chi tiết (`/bang-gia/[slug]`), hệ thống trình bày đầy đủ hạng mục bàn giao, thư viện ảnh Lightbox, khối **Dịch vụ thường đặt cùng (Cross-Sell Add-ons)**, **Các gói liên quan** và **Hệ thống đánh giá 1–5 sao (`Review / Rating`)**.

#### (2) Yêu cầu (Requirement)
- Banner sự kiện mùa cưới lấy dữ liệu động từ PostgreSQL (`Voucher` còn hạn) kèm đồng hồ đếm ngược từng giây và nút sao chép mã 1 chạm.
- Thẻ `PackageCard` tự động tính `% giảm` bằng công thức $\text{Math.round}(((\text{originalPrice} - \text{price}) / \text{originalPrice}) \times 100)$ chỉ khi `originalPrice > price` (tuyệt đối không gán khuyến mãi giả).
- Trang `/bang-gia/[slug]` hiển thị điểm đánh giá trung bình, tổng số lượt đánh giá và cho phép khách gửi đánh giá 1–5 sao lưu trực tiếp vào bảng `PackageReview`.

#### (3) Thiết kế (UI/UX)
- Bảng màu chuẩn *Quiet Luxury*: nền kem lụa `#FAF7F2`, bề mặt cát ấm `#F3EDE4`, điểm nhấn vàng đồng Champagne `#A68256`, chữ than trầm `#1C1917`.
- Tâm lấy nét ảnh chân dung cưới cố định `object-[50%_18%]` giúp không bao giờ bị cắt đầu cô dâu chú rể trên mọi tỷ lệ khung hình.

#### (4) Database Schema
Truy vấn trực tiếp trên các bảng `ServicePackage`, `PackageAddon`, `PackageReview`, `Voucher`, `Album`, `BlogPost`, `Testimonial`.

#### (5) Luồng xử lý (Flow)
`src/app/(public)/page.tsx` (SSR) truy vấn `Voucher` nổi bật còn hạn và `ServicePackage` (`isActive: true`) truyền xuống `SeasonalEventBanner` và `PackageCard`. Tại `/bang-gia/[slug]/page.tsx`, Server Component tải chi tiết gói, 3 gói liên quan, danh sách `PackageAddon` và các `PackageReview` đã duyệt (`isApproved: true`); khi khách gửi đánh giá, Frontend gọi `POST /api/packages/[slug]/reviews` (validate bằng `Zod` + lọc XSS bằng `sanitizePlainText()`).

#### (6) Trích đoạn Source Code thực tế (`src/components/packages/PackageCard.tsx`)

```tsx
const hasDiscount =
  typeof pkg.originalPrice === 'number' && pkg.originalPrice > pkg.price;
const discountPercent = hasDiscount
  ? Math.round(((pkg.originalPrice! - pkg.price) / pkg.originalPrice!) * 100)
  : 0;

return (
  <div className="flex flex-col h-full bg-[#FDFBF7] border border-[#E7E0D6] rounded-xl overflow-hidden">
    <div className="relative aspect-[4/3] overflow-hidden">
      <img
        src={pkg.coverImage}
        alt={pkg.name}
        className="w-full h-full object-cover object-[50%_18%]"
      />
      {hasDiscount && discountPercent > 0 && (
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#8B2635] text-[#FAF7F2] text-xs font-semibold">
          -{discountPercent}%
        </span>
      )}
    </div>
    <div className="p-5 flex flex-col flex-1">
      <h3 className="font-serif text-xl text-[#1C1917]">{pkg.name}</h3>
      <div className="mt-2 flex items-baseline gap-2.5">
        <span className="text-lg font-bold text-[#A68256]">
          {formatVnd(pkg.price)}
        </span>
        {hasDiscount && (
          <span className="text-sm text-stone-400 line-through">
            {formatVnd(pkg.originalPrice!)}
          </span>
        )}
      </div>
    </div>
  </div>
);
```

#### (7) Giải thích chi tiết từng khối code
- Biến `hasDiscount` kiểm soát chặt điều kiện `pkg.originalPrice > pkg.price` nhằm tuân thủ nguyên tắc hiển thị minh bạch: chỉ khi Admin thiết lập giá gốc cao hơn giá bán thực tế thì huy hiệu `-X%` và giá gốc gạch ngang mới xuất hiện.
- Class `flex flex-col h-full` kết hợp `flex-1` giúp toàn bộ thẻ gói dịch vụ trên cùng một hàng luôn có chiều cao đồng đều, nút CTA căn thẳng tắp đáy thẻ.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.13: (Before) Trang chủ chưa có banner sự kiện đếm ngược và thẻ gói chưa hiện giá gốc gạch ngang]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang chủ trước khi nâng cấp Mục 7 (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khu vực đầu trang thiếu banner sự kiện có đồng hồ đếm ngược và thẻ gói chưa có nút tim Wishlist / huy hiệu `-X%`.
> - **Ghi chú phân tích dưới hình:** *Hình 3.13 (Before): Trang chủ và thẻ gói dịch vụ trước khi bổ sung Banner đếm ngược và huy hiệu giảm giá.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.14: (After) Banner sự kiện mùa cưới có đồng hồ đếm ngược lấy từ `Voucher` và nút copy mã 1 chạm]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ `SeasonalEventBanner` với đồng hồ đếm ngược `Ngày : Giờ : Phút : Giây` chạy thực tế, mã `WELCOME10` và nút sao chép mã 1 chạm. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.14 (After): Banner sự kiện mùa cưới đếm ngược thời gian thực liên kết trực tiếp với bảng `Voucher`.*

> **[CHÈN HÌNH 3.15: (After) Trang chi tiết gói `/bang-gia/[slug]` với giá `-X%`, Cross-Sell Add-ons và Review 1–5 sao]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/bang-gia/luxury` (hoặc slug gói bất kỳ đang hoạt động, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị giá gói, nút *Thêm vào giỏ* & *Lưu yêu thích*, khối *Dịch vụ thường đặt cùng (Cross-Sell)* và khu vực đánh giá 1–5 sao kèm điểm trung bình.
> - **Ghi chú phân tích dưới hình:** *Hình 3.15 (After): Trang chi tiết gói dịch vụ `/bang-gia/[slug]` đầy đủ Cross-Sell Add-ons và Review 1–5 sao.*

#### (10) Kết quả Testing
- **TC-07 (Hiển thị giá & `% giảm`):** Gói có `originalPrice = 20.000.000`, `price = 18.000.000` hiển thị đúng huy hiệu `-10%` và giá gạch ngang; gói không có `originalPrice` chỉ hiển thị giá niêm yết (**PASS**).
- **TC-08 (Gửi Review 1–5 sao):** Khách gửi đánh giá 5 sao tại `/bang-gia/[slug]` → lưu bảng `PackageReview`, điểm trung bình tự động cập nhật ngay lập tức (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý logic bộ đếm `setInterval` an toàn tránh hydration mismatch trong Next.js SSR cho `SeasonalEventBanner`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 tự viết điều kiện chỉ mount đồng hồ đếm ngược sau `useEffect` (`mounted === true`) để triệt tiêu cảnh báo Hydration của React 18 và kiểm tra trực tiếp trên Console trình duyệt.

---

### 3.2.2. Tìm Kiếm, Danh Mục & Bộ Lọc ≥ 05 Thuộc Tính Chuyên Biệt (Search & 6-Attribute Filter)

#### (1) Mô tả nghiệp vụ
Để vượt tiêu chuẩn tối thiểu 05 thuộc tính lọc của Mục 7, trang `/bang-gia` (`BespokePricingAtelier.tsx`) triển khai **bộ lọc kết hợp 06 thuộc tính đặc thù của ngành nhiếp ảnh cưới** song song với ô tìm kiếm từ khóa thời gian thực và bộ sắp xếp 3 tiêu chí (*Phổ biến nhất*, *Giá tăng dần*, *Giá giảm dần*).

#### (2) Yêu cầu (Requirement)
- Lọc đồng thời theo phép giao (`AND`) giữa từ khóa tìm kiếm và 6 thuộc tính chuyên biệt; hiển thị ngay số lượng gói khớp (`Tìm thấy X / Y gói dịch vụ`) và nút **Xóa bộ lọc** 1 chạm.
- Hỗ trợ vuốt ngang mượt mà trên màn hình di động (`overflow-x-auto no-scrollbar`) không vỡ dòng.

#### (3) Thiết kế (Đặc tả 6 thuộc tính lọc chuyên biệt)

### Bảng 3.5: Đặc tả 6 thuộc tính lọc chuyên biệt ngành cưới trên trang `/bang-gia`

| STT | Thuộc tính lọc | Các giá trị lựa chọn thực tế | Ý nghĩa nghiệp vụ với cô dâu chú rể |
| :-: | :--- | :--- | :--- |
| 1 | **Loại hình dịch vụ / Danh mục** | Tất cả, Phóng Sự Cưới, Pre-Wedding, Lễ Gia Tiên, Quay Phim Cưới | Chọn đúng loại hình lễ hoặc bộ ảnh cần thực hiện. |
| 2 | **Khoảng ngân sách** | `< 10 triệu`, `10 – 20 triệu`, `20 – 35 triệu`, `> 35 triệu` | Lọc nhanh các gói phù hợp kế hoạch tài chính của cặp đôi. |
| 3 | **Thời lượng tác nghiệp** | Nửa ngày (1 buổi), 1 ngày trọn vẹn, 2 ngày (Gia tiên + Tiệc) | Khớp đúng lịch trình tổ chức đám cưới thực tế. |
| 4 | **Quy mô Ekip** | 1 Máy ảnh, 2 Máy + Quay phim, Full Ekip Cinema (Đa góc máy) | Đảm bảo đủ nhân sự cho quy mô từ 100 đến 500+ khách mời. |
| 5 | **Bối cảnh / Địa điểm** | Studio, Ngoại cảnh TP.HCM, Phim trường, Destination (Đà Lạt/Biển) | Lựa chọn đúng không gian ánh sáng và phong cách mong muốn. |
| 6 | **Đặc quyền đi kèm** | Đang có ưu đãi giảm giá (`-X%`), Giao toàn bộ file gốc chất lượng cao | Dễ dàng săn gói đang khuyến mãi hoặc gói bàn giao full file RAW/JPG. |

#### (4) Database Schema
Truy vấn từ bảng `ServicePackage` (`category`, `price`, `originalPrice`, `features`, `deliverables`, `isFeatured`, `order`).

#### (5) Luồng xử lý (Flow)
Dữ liệu `packages[]` được SSR nạp từ PostgreSQL và chuẩn hóa thuộc tính (`useMemo`). Khi người dùng tương tác bất kỳ bộ lọc nào trong 6 thuộc tính hoặc nhập từ khóa, mảng `filteredPackages` được tính toán lại tức thì trong `< 1ms` (0ms độ trễ mạng) và tự động sắp xếp theo `sortBy`.

#### (6) Trích đoạn Source Code thực tế (`src/components/pricing/BespokePricingAtelier.tsx`)

```tsx
const filteredPackages = useMemo(() => {
  const q = searchQuery.trim().toLowerCase();
  const list = packages.filter((pkg) => {
    const haystack = `${pkg.name} ${pkg.subtitle || ''} ${pkg.category || ''} ${(pkg.features || []).join(' ')}`.toLowerCase();
    if (q && !haystack.includes(q)) return false;
    if (categoryFilter !== 'ALL' && pkg.category !== categoryFilter) return false;
    if (budgetFilter === 'UNDER_10' && pkg.price >= 10_000_000) return false;
    if (budgetFilter === '10_20' && (pkg.price < 10_000_000 || pkg.price > 20_000_000)) return false;
    if (budgetFilter === '20_35' && (pkg.price < 20_000_000 || pkg.price > 35_000_000)) return false;
    if (budgetFilter === 'OVER_35' && pkg.price <= 35_000_000) return false;
    if (durationFilter !== 'ALL' && !matchesDuration(haystack, durationFilter)) return false;
    if (crewFilter !== 'ALL' && !matchesCrew(haystack, crewFilter)) return false;
    if (locationFilter !== 'ALL' && !matchesLocation(haystack, locationFilter)) return false;
    if (onlyDiscount && !(pkg.originalPrice && pkg.originalPrice > pkg.price)) return false;
    return true;
  });

  if (sortBy === 'PRICE_ASC') return [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'PRICE_DESC') return [...list].sort((a, b) => b.price - a.price);
  return list;
}, [packages, searchQuery, categoryFilter, budgetFilter, durationFilter, crewFilter, locationFilter, onlyDiscount, sortBy]);
```

#### (7) Giải thích chi tiết từng khối code
- Sử dụng `useMemo` để memoize kết quả lọc kết hợp 6 thuộc tính + sắp xếp, tránh tính toán dư thừa khi các state UI khác (như mở Lightbox hay mở modal tư vấn) thay đổi.
- Không mutate trực tiếp mảng gốc mà tạo bản sao `[...list].sort(...)` để tuân thủ nguyên lý bất biến (Immutability) của React.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.16: (Before) Trang `/bang-gia` ban đầu chỉ hiển thị danh sách tĩnh không có bộ lọc thuộc tính]**
> - **Đường dẫn trang cần chụp:** Phiên bản bảng giá tĩnh trước khi bổ sung thanh tìm kiếm và 6 thuộc tính lọc.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Minh họa người dùng phải cuộn thủ công đọc từng gói để tự so sánh ngân sách và ekip.
> - **Ghi chú phân tích dưới hình:** *Hình 3.16 (Before): Trang bảng giá trước khi tích hợp bộ lọc kết hợp 6 thuộc tính chuyên biệt.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.17: (After) Bộ lọc kết hợp 6 thuộc tính chuyên biệt ngành cưới và sắp xếp tức thì trên `/bang-gia`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/bang-gia` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Bật thanh bộ lọc nâng cao thể hiện rõ cả 6 thuộc tính lọc, đang chọn kết hợp (VD: Ngân sách `10–20 triệu` + Sắp xếp `Giá tăng dần`) cùng nhãn số lượng gói khớp. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.17 (After): Hệ thống tìm kiếm và bộ lọc kết hợp 6 thuộc tính chuyên biệt ngành cưới tại `/bang-gia`.*

#### (10) Kết quả Testing
- **TC-01 đến TC-06 (Search & 6-Attribute Filter):** Kiểm thử riêng từng thuộc tính và lọc kết hợp nhiều thuộc tính + sắp xếp tăng/giảm dần + nút *Đặt lại bộ lọc* đều trả kết quả chính xác 100% (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý biểu thức đối sánh từ khóa tiếng Việt có dấu cho các thuộc tính thời lượng và quy mô ekip.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 hiệu chỉnh lại các ngưỡng ngân sách (`<10tr`, `10–20tr`, `20–35tr`, `>35tr`) khớp với 5 gói dịch vụ thật trong DB của PlusMoments và bổ sung trạng thái *Empty State* kèm nút *"Xóa tất cả bộ lọc"* khi không có gói nào trùng khớp.

---

### 3.2.3. Giỏ Dịch Vụ (Cart/Checkout) & Hồ Sơ Khách Hàng (Customer Portal)

#### (1) Mô tả nghiệp vụ
Phân hệ Giỏ dịch vụ (`Booking Bag` — `CartContext.tsx`) cho phép khách hàng gom gói chính và các dịch vụ bổ sung (`PackageAddon`), điều chỉnh số lượng, xóa hạng mục, nhận gợi ý **Upsell dịch vụ bổ sung 1 chạm** ngay tại `/checkout` và xem tổng tiền cập nhật tức thì. Song song đó, cổng khách hàng `/tai-khoan` tổ chức khoa học thành **4 tab chuyên biệt**: *(1) Đơn Đặt Dịch Vụ*, *(2) Hồ Sơ Cá Nhân*, *(3) Yêu Thích (`Wishlist`)* và *(4) Đã Xem (`Recently Viewed`)*.

#### (2) Yêu cầu (Requirement)
- Giỏ dịch vụ, Wishlist và Đã xem lưu bền vững qua `localStorage` (`pm_booking_bag_v1`, `pm_wishlist_v1`, `pm_recently_viewed_v1`) và đồng bộ ngay số lượng lên badge Header.
- Hồ sơ khách hàng bảo mật bằng cookie `httpOnly` `pm_customer_session` (JWT HS256); cho phép cập nhật tên, SĐT, ngày cưới, địa chỉ (`PATCH /api/customer/me`).

#### (3) Thiết kế (UI/UX)
- Trên Header luôn hiện icon Giỏ dịch vụ có badge số lượng vàng đồng `#A68256` và icon Tài khoản.
- Tại `/checkout`, bố cục 2 cột (60:40): cột trái nhập thông tin dâu rể, khu vực giao nhận, chọn phương thức thanh toán; cột phải là **Bảng dự toán đơn hàng + Khối Upsell Add-ons + Ô nhập Voucher**.

#### (4) Database Schema
Sử dụng bảng `Customer`, `Order`, `ServicePackage`, `PackageAddon` kết hợp trạng thái client `CartContext` & `WishlistContext`.

#### (5) Luồng xử lý (Flow)
Khi khách truy cập `/bang-gia/[slug]`, `WishlistContext` tự động gọi `trackViewed(pkg)` lưu tối đa 8 gói vừa xem gần nhất. Bấm biểu tượng Trái tim sẽ toggle lưu vào `Wishlist`. Bấm *Thêm vào giỏ* cập nhật `CartContext` và tăng badge Header. Tại `/tai-khoan`, người dùng đăng nhập qua `POST /api/customer/login` rồi gọi `GET /api/customer/me` để tải lịch sử đơn hàng và hồ sơ từ PostgreSQL.

#### (6) Trích đoạn Source Code thực tế (`src/context/WishlistContext.tsx`)

```tsx
const toggleWishlist = useCallback((item: SavedPackageItem) => {
  setWishlist((prev) => {
    const exists = prev.some((p) => p.id === item.id);
    const next = exists ? prev.filter((p) => p.id !== item.id) : [item, ...prev];
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
    return next;
  });
}, []);

const trackViewed = useCallback((item: SavedPackageItem) => {
  setRecentlyViewed((prev) => {
    const filtered = prev.filter((p) => p.id !== item.id);
    const next = [item, ...filtered].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    return next;
  });
}, []);
```

#### (7) Giải thích chi tiết từng khối code
- `toggleWishlist` loại bỏ trùng lặp theo `item.id` và đưa gói mới thích lên đầu mảng, đồng thời đồng bộ tức thì xuống `localStorage`.
- `trackViewed` áp dụng chiến lược *LRU (Least Recently Used)* giới hạn tối đa 8 mục gần nhất, giúp khách hàng quay lại so sánh các gói vừa xem mà không làm phình bộ nhớ trình duyệt.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.18: (Before) Trang tài khoản ban đầu chỉ có danh sách đơn hàng cơ bản]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang `/tai-khoan` trước khi bổ sung 2 tab `Yêu Thích (Wishlist)` và `Đã Xem (Recently Viewed)`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khách chưa lưu được danh sách so sánh gói và chưa xem lại được lịch sử duyệt dịch vụ.
> - **Ghi chú phân tích dưới hình:** *Hình 3.18 (Before): Cổng tài khoản khách hàng trước khi mở rộng Wishlist và Lịch sử đã xem.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.19: (After) Giỏ dịch vụ `/checkout` có đổi số lượng, xóa hạng mục và Upsell Add-ons 1 chạm]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị giỏ có 1 gói chính + 1 Add-on đã thêm từ khối gợi ý Upsell, nút `+/-` chỉnh số lượng và tổng tiền cập nhật theo thời gian thực.
> - **Ghi chú phân tích dưới hình:** *Hình 3.19 (After): Giỏ dịch vụ và khối gợi ý Upsell dịch vụ bổ sung 1 chạm tại `/checkout`.*

> **[CHÈN HÌNH 3.20: (After) Cổng khách hàng `/tai-khoan` 4 tab: Đơn hàng, Hồ sơ cá nhân, Yêu thích (Wishlist), Đã xem]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/tai-khoan` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Đã đăng nhập tài khoản Customer, hiển thị rõ thanh 4 tab (*Đơn Đặt Dịch Vụ*, *Hồ Sơ Cá Nhân*, *Yêu Thích*, *Đã Xem*) cùng các gói đã lưu. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.20 (After): Giao diện Cổng khách hàng `/tai-khoan` 4 tab đầy đủ.*

#### (10) Kết quả Testing
- **TC-09 & TC-10 (Wishlist & Recently Viewed):** Bấm tim lưu 2 gói và xem chi tiết 3 gói → mở `/tai-khoan`, cả 2 tab *Yêu Thích* và *Đã Xem* hiển thị chính xác, reload trang vẫn giữ nguyên (**PASS**).
- **TC-14 (Chỉnh số lượng & Upsell):** Tăng số lượng Add-on từ 1 lên 2, tổng tiền cập nhật ngay và khớp với số tiền tạo đơn tại `POST /api/checkout` (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý khung Context provider kết hợp `Wishlist` và `RecentlyViewed` trong cùng một provider gọn nhẹ.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 kiểm tra và xử lý trường hợp `JSON.parse(localStorage.getItem(...))` gặp chuỗi lỗi bằng `try/catch` an toàn, đồng thời tự viết luồng tự động gộp đơn hàng Guest Checkout cũ cùng email khi khách đăng ký tài khoản mới.

---

### 3.2.4. Thiết Kế Responsive Đa Thiết Bị & ≥ 03 Hiệu Ứng Tương Tác Có Mục Đích UX

#### (1) Mô tả nghiệp vụ
Hơn 72% cặp đôi tìm kiếm dịch vụ cưới và mở thiệp cưới trên điện thoại thông minh. Do đó toàn bộ `plusmoments.vn` tuân thủ nghiêm ngặt quy chuẩn thiết kế **Mobile-First Responsive** (`Desktop 1440px` ↔ `Mobile 375px/390px`) kết hợp **03 hiệu ứng tương tác có mục đích UX rõ ràng** thay vì hiệu ứng trang trí gây nặng trang.

#### (2) Yêu cầu (Requirement)
- Không tràn ngang (`overflow-x-clip`), vùng chạm tối thiểu `44×44px` trên di động, bảng Admin tự chuyển thành dạng thẻ (Card) trên màn hình nhỏ.
- Triển khai tối thiểu 03 hiệu ứng tương tác phục vụ trực tiếp quyết định mua hàng và trải nghiệm thương hiệu, đạt mượt 60fps.

#### (3) Thiết kế (Ma trận Responsive & 03 Hiệu ứng UX)

### Bảng 3.6: Ma trận kiểm thử Responsive Desktop (`1440px`) và Mobile (`375px`) trên 6 màn hình chính

| Màn hình | Bố cục Desktop (`1440px`) | Bố cục Mobile (`375px / 390px`) | Trạng thái |
| :--- | :--- | :--- | :-: |
| **1. Trang chủ (`/`)** | Header ngang 6 mục + Grid 3 cột Core & 2 cột Haute Couture | Header 3 điểm cân đối + Full-Screen Drawer `100dvh`, xếp 1 cột thoáng | PASS |
| **2. Bảng giá (`/bang-gia`)** | Bộ lọc 6 thuộc tính 2 hàng + Bảng so sánh toàn diện | Thanh lọc vuốt ngang `snap-x` 1 hàng, thẻ gói 1 cột không cắt đầu ảnh | PASS |
| **3. Chi tiết gói (`/bang-gia/[slug]`)** | Split 2 cột ảnh/thông tin + Lightbox toàn màn hình | Xếp dọc ưu tiên ảnh + CTA cố định vùng ngón cái, Lightbox hỗ trợ vuốt ngang | PASS |
| **4. Checkout (`/checkout`)** | Bố cục 2 cột 60:40 (Form trái — Tóm tắt & Voucher phải) | Xếp 1 cột liên mạch, tóm tắt đơn & tổng tiền dễ kiểm tra | PASS |
| **5. Tài khoản (`/tai-khoan`)** | 4 tab ngang + bảng lịch sử đơn chi tiết | Tab vuốt ngang gọn gàng, tiến trình 4 bước co giãn vừa màn hình | PASS |
| **6. Quản trị (`/admin/orders`)** | Bảng dữ liệu đầy đủ 8 cột + Biểu đồ 2 cột | Tự động chuyển sang danh sách Card đơn hàng gọn nhẹ, không vỡ bảng | PASS |

### Bảng 3.7: Phân tích mục đích UX và cơ chế kỹ thuật của 03 hiệu ứng tương tác trọng tâm

| STT | Tên hiệu ứng tương tác | File mã nguồn | Mục đích UX thực tế | Cơ chế kỹ thuật |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Haute Couture Lightbox Zoom 1.75x & Touch Swipe** | `CouturePackageLightbox.tsx` | Giúp dâu rể soi rõ nước ảnh, ánh sáng, chi tiết váy cưới trước khi quyết định chi tiêu hàng chục triệu đồng. | `Framer Motion` (`crossfade + scale`, `drag="x"`), preload ảnh `index ± 1`, 1-Click Loupe Zoom `1.75x`, dải thumbnail tự căn giữa. |
| **2** | **Interactive Photobooth Film-Strip & Vinyl Player** | `PhotoboothSilverTrayTemplate.tsx` | Tạo khoảnh khắc xúc động khi khách mời mở thiệp cưới, thể hiện đẳng cấp độc bản của sản phẩm. | Chuyển cảnh 2 màn bằng `AnimatePresence`, mô phỏng nhả dải phim 3 ảnh từ trục lăn máy ảnh và đĩa than xoay đồng bộ `<audio>`. |
| **3** | **Real-Time 6-Attribute Filter, Upsell Cart & Live Countdown** | `BespokePricingAtelier.tsx`, `SeasonalEventBanner.tsx` | Giảm tối đa ma sát khi so sánh gói và dự toán chi phí; phản hồi tức thì `0ms` không phải tải lại trang. | `useMemo` reactive filtering, đồng hồ đếm ngược 1s chuẩn Hydration, cập nhật tức thì tổng tiền khi thêm Add-ons/Voucher. |

#### (4) Database Schema
Phục vụ trực tiếp dữ liệu từ `ServicePackage`, `PackageAddon`, `Voucher`, `WeddingInvitation`.

#### (5) Luồng xử lý (Flow)
Hệ thống sử dụng Tailwind Breakpoints (`sm:`, `md:`, `lg:`, `xl:`) kết hợp `Framer Motion` chuẩn gia tốc *cubic-bezier* `[0.22, 1, 0.36, 1]` và chỉ animate các thuộc tính GPU-accelerated (`transform`, `opacity`) giúp duy trì 60fps ổn định ngay cả trên thiết bị di động tầm trung.

#### (6) Trích đoạn Source Code thực tế (`src/components/pricing/CouturePackageLightbox.tsx`)

```tsx
// Chuyển ảnh mượt crossfade + scale kết hợp vuốt ngang trên mobile và soi chi tiết 1.75x
<motion.div
  key={currentPhoto.url}
  initial={{ opacity: 0, scale: 0.985 }}
  animate={{ opacity: 1, scale: isZoomed ? 1.75 : 1 }}
  exit={{ opacity: 0, scale: 0.985 }}
  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
  drag={isZoomed ? false : 'x'}
  dragConstraints={{ left: 0, right: 0 }}
  onDragEnd={(_, info) => {
    if (info.offset.x < -50) handleNext();
    else if (info.offset.x > 50) handlePrev();
  }}
  onClick={(e) => {
    e.stopPropagation();
    setIsZoomed((z) => !z);
  }}
  className="relative z-20 cursor-zoom-in"
/>
```

#### (7) Giải thích chi tiết từng khối code
- Tách bạch lớp nền đóng modal (`backdrop` ở `z-0`) và khu vực điều khiển/ảnh (`z-20` có `e.stopPropagation()`), khắc phục triệt để lỗi bấm nhầm tự đóng Lightbox.
- Khi ở chế độ thường (`isZoomed === false`), `drag="x"` cho phép người dùng vuốt ngang ngón tay quá ngưỡng `50px` để chuyển sang ảnh kế tiếp/trước đó cực mượt.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.21: Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Trang chủ và Bảng giá]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` và `https://plusmoments.vn/bang-gia` (chụp song song Desktop `1440px` và Chrome DevTools Mobile `375px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chứng minh bố cục co giãn gọn gàng, không vỡ chữ, không có thanh cuộn ngang. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.21: Minh chứng tương thích đa thiết bị (Desktop 1440px vs Mobile 375px) trên Trang chủ và Bảng giá.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.22: Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Checkout và Tài khoản]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` và `https://plusmoments.vn/tai-khoan` (Desktop `1440px` vs Mobile `375px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy biểu mẫu Checkout, giỏ hàng và 4 tab tài khoản hiển thị sắc nét, dễ chạm bằng một tay trên điện thoại.
> - **Ghi chú phân tích dưới hình:** *Hình 3.22: Minh chứng Responsive Desktop & Mobile trên luồng Checkout và Cổng Khách hàng.*

> **[CHÈN HÌNH 3.23: Minh họa 03 hiệu ứng UX chủ đạo: Lightbox Zoom 1.75x, Photobooth Film-Strip và Live Countdown]**
> - **Đường dẫn trang cần chụp:** Ghép 3 ảnh chụp thực tế từ `/bang-gia` (đang mở Lightbox), `/thiep-cuoi/mau-thiep-noir-photobooth` (dải phim 3 ảnh) và `/` (đồng hồ đếm ngược).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ tính tương tác trực tiếp phục vụ trải nghiệm khách hàng.
> - **Ghi chú phân tích dưới hình:** *Hình 3.23: Tổng hợp 03 hiệu ứng tương tác UX thực tế trên nền tảng PlusMoments.vn.*

#### (10) Kết quả Testing
- Kiểm thử qua Chrome DevTools Responsive Mode (`1440×900`, `768×1024`, `390×844`, `375×812`) trên toàn bộ 6 tuyến đường chính: 0 lỗi tràn ngang, Lightbox chuyển ảnh bằng phím mũi tên, nút `<`/`>`, thumbnail và vuốt tay đều chính xác 100% (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Tư vấn thông số `dragConstraints` và hàm `scrollIntoView({ inline: 'center' })` cho dải thumbnail trong Lightbox.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 phát hiện và sửa lỗi trước đây `useEffect` reset lại `currentIndex` khi mở ảnh trong Lightbox (commit `186ffa4`), đồng thời thêm cơ chế preload ảnh `index - 1` và `index + 1` bằng `new Image()`.

---

## 3.3. Chức năng sáng tạo điểm cộng — Innovation (Mục 8)

### 3.3.1. Hệ Thống AI Tư Vấn Concept Cưới & Tự Động Hóa Nội Dung Đa Kênh (AI Wedding Concierge & Omnichannel Content Engine)

#### (1) Mô tả nghiệp vụ
Đây là phân hệ **Innovation (Mục 8)** mang tính đột phá cao nhất của đồ án, giải quyết đồng thời hai bài toán tốn kém nhất của ngành cưới: (1) **AI Wedding Concierge** giúp cô dâu chú rể nhập nhu cầu bằng ngôn ngữ tự nhiên (ngân sách, số khách, phong cách) và nhận ngay phương án gói chụp, ánh sáng, trang phục, lịch trình kèm nút **Thêm gói vào giỏ dịch vụ** trong dưới 5 giây; và (2) **Omnichannel Content Engine** giúp quản trị viên tự động viết bài Cẩm nang cưới SEO chuẩn E-E-A-T, lập lịch đăng bài Fanpage Facebook (kèm bình luận đầu tiên gắn link website chuẩn Zero-Link) và gợi ý phản hồi khách hàng qua **Google Gemini API** và **Meta Graph API**.

#### (2) Yêu cầu (Requirement)
- Tích hợp thực sự với các API bên ngoài (**Google Gemini API**, **Meta Graph API**, **Nodemailer SMTP / Resend**), không phải giao diện giả lập (mockup).
- **Chống ảo giác AI (Strict Grounding):** Mọi gói dịch vụ, giá tiền và album mẫu AI đề xuất bắt buộc phải đối khớp 100% với bản ghi thật trong PostgreSQL.
- **Xử lý lỗi an toàn (Error Handling & Resilient Fallback):** Timeout 12 giây, có bộ khớp xác định (`GROUNDED_FALLBACK`) khi hết quota API, và bộ làm sạch `sanitizeSocialText()` ngăn tuyệt đối chuỗi JSON bị cắt cụt rò rỉ lên Fanpage Facebook.

#### (3) Thiết kế (Kiến trúc tích hợp External APIs & Đặc tả JSON)

```mermaid
flowchart LR
    U["Khách hàng<br/>(AiWeddingConciergeWidget)"] -->|POST /api/ai/concierge| API["Next.js API Route<br/>Zod + XSS Sanitize"]
    API -->|Prisma Query| DB[("PostgreSQL<br/>ServicePackage & Album")]
    DB -->|Grounded Context| API
    API -->|HTTPS + 12s Timeout| GEM["Google Gemini API<br/>(gemini-2.5-flash / 3.x)"]
    GEM -->|Structured JSON| API
    API -->|Fallback nếu lỗi/429| FB["Deterministic Grounded Matcher"]
    FB --> API
    API -->|JSON Response + CTA Cart| U

    ADM["Admin (/admin)"] --> AUTO["Blog SEO & Social Auto-Pilot"]
    AUTO -->|Meta Graph API v21/v24| META["Facebook Fanpage & First Comment"]
    AUTO -->|Nodemailer / Resend| MAIL["Dual Email Notifications"]
```

### Bảng 3.8: Đặc tả API tích hợp bên ngoài (Gemini API, Meta Graph API, Nodemailer SMTP/Resend)

| Dịch vụ ngoài | Endpoint / Giao thức | Mục đích tích hợp thực tế | Cơ chế xử lý lỗi & Bảo vệ |
| :--- | :--- | :--- | :--- |
| **Google Gemini API** | `POST .../models/{model}:generateContent` (`responseMimeType: application/json`, `thinkingBudget: 0`) | AI Wedding Concierge (`POST /api/ai/concierge`), Blog SEO Auto-Pilot, Social Auto-Pilot Caption & First Comment. | `AbortSignal.timeout(12000–26000)`, Grounding đối chiếu DB, `GROUNDED_FALLBACK`, bộ lọc `sanitizeSocialText()` chống JSON cắt cụt. |
| **Meta Graph API** | `POST /v24.0/{pageId}/photos`, `/feed`, `/v21.0/{postId}/comments`, `/{postId}` | Tự động đăng lưới ảnh Fanpage (Zero-Link), thả bình luận đầu tiên gắn URL và cập nhật lại caption bài đã đăng. | Tự động đổi Page Access Token, khóa cứng hạn mức `postsPerDay`, chốt chặn `hasRawJsonLeak()` từ chối đăng nếu chuỗi lỗi. |
| **Nodemailer / Resend** | SMTP TLS / REST API | Gửi email 2 chiều (Email xác nhận chuẩn thương hiệu cho khách + Email cảnh báo đơn/lead mới cho Admin). | Hợp nhất cấu hình DB `SystemSetting` + fallback `.env`, gửi bất đồng bộ bằng `Promise.allSettled`. |

### Bảng 3.9: Đánh giá giá trị nghiệp vụ Innovation cho Khách hàng và Quản trị viên Studio

| Đối tượng thụ hưởng | Giá trị mang lại thực tế | Chỉ số đo lường trên `/admin` |
| :--- | :--- | :--- |
| **Khách hàng (Dâu & Rể)** | Nhận tư vấn gói chụp, ánh sáng, trang phục & timeline cá nhân hóa trong `< 5 giây` bất kể ngày đêm; thêm gói gợi ý vào giỏ chỉ với 1 chạm. | Số lượt tư vấn AI Concierge chuyển đổi thành đơn hàng / Leads (`source: 'ai-concierge'`). |
| **Quản trị viên Studio** | Giảm 70% thời gian trả lời câu hỏi lặp lại; duy trì đều đặn bài SEO & 3 bài Fanpage/ngày đúng khung giờ vàng mà không sợ đăng quá hạn mức hay lỗi caption. | Khối **Innovation & Omnichannel Metrics** trên `/admin` (AI Leads, Bài SEO, Social Auto-Pilot, RSVP). |

#### (4) Database Schema
Sử dụng `ServicePackage`, `Album` (ngữ cảnh Grounding), `LeadBooking`, `BlogPost`, `BlogAutoConfig`, `SocialAutoConfig`, `ScheduledSocialPost`, `MonitoredSocialSource`, `SocialCommentOpportunity`.

#### (5) Luồng xử lý (Flow)
Khách nhập mô tả (ví dụ: *"Lễ gia tiên TP.HCM + tiệc tối 200 khách, ngân sách 20 triệu"*) → `POST /api/ai/concierge` kiểm tra `Zod` + `sanitizePlainText()` → truy vấn toàn bộ `ServicePackage` (`isActive: true`) và `Album` thật từ PostgreSQL làm ngữ cảnh RAG → gọi Gemini API ép trả về JSON theo schema → đối chiếu `recommendedPackageSlug` với mảng gói thật từ DB → trả JSON hoàn chỉnh kèm nút **Thêm gói vào giỏ dịch vụ** (`CartContext`).

#### (6) Trích đoạn Source Code thực tế (`src/lib/facebook-editorial-engine.ts` — Bộ bảo vệ `sanitizeSocialText`)

```typescript
export function hasRawJsonLeak(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return true;
  if (/^\s*\{\s*"(?:caption|firstComment|firstCommentLead)"\s*:/i.test(trimmed)) return true;
  if (/"caption"\s*:\s*"/i.test(trimmed)) return true;
  if (/"firstComment(?:Lead)?"\s*:\s*"/i.test(trimmed)) return true;
  return false;
}

export function sanitizeSocialText(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';
  let working = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  let wasTruncatedJson = false;

  if (working.startsWith('{') || /"caption"\s*:/i.test(working)) {
    let extracted = '';
    try {
      const parsed = JSON.parse(working);
      if (parsed && typeof parsed.caption === 'string' && parsed.caption.trim()) {
        extracted = parsed.caption.trim();
      }
    } catch {
      wasTruncatedJson = true;
      const match = working.match(/"caption"\s*:\s*"([\s\S]*?)(?:"\s*,|"\s*\}|$)/);
      if (match && match[1]) {
        extracted = unescapeJsonStringFragment(match[1]);
      }
    }
    if (extracted) working = extracted;
  }

  if (working.includes('\\n')) working = unescapeJsonStringFragment(working);
  working = working.replace(/^"+|"+$/g, '').trim();
  working = trimTruncatedTrailingSentence(working, wasTruncatedJson);
  return stripLinksFromFacebookCaption(working);
}
```

#### (7) Giải thích chi tiết từng khối code
- Trong quá trình vận hành thật trên Fanpage `Plus Moments - Phóng Sự Cưới`, nhóm phát hiện sự cố thực tế: khi Gemini dùng hết `maxOutputTokens` cho bước suy luận (*thinking*), chuỗi JSON bị cắt cụt giữa câu và rò rỉ nguyên văn `{ "caption": "...` lên Facebook.
- Hàm `sanitizeSocialText()` kết hợp cấu hình `maxOutputTokens: 4096`, `thinkingConfig: { thinkingBudget: 0 }`, `responseSchema` và chốt chặn `hasRawJsonLeak()` ngay trước khi gọi Meta Graph API đã giải quyết dứt điểm 100% sự cố này, đồng thời bổ sung nút **`Cập Nhật Lại Caption Trên FB`** (`POST /v21.0/{fbPostId}`) để sửa trực tiếp bài đã đăng mà không mất ảnh hay lượt thích.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.24: (Before) Quy trình tư vấn thủ công qua form tĩnh chưa có trợ lý AI phân tích nhu cầu]**
> - **Đường dẫn trang cần chụp:** Form liên hệ tĩnh cơ bản (chưa có widget AI Wedding Concierge nổi và chưa có đồng bộ lịch Social Auto-Pilot).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khách phải tự đọc hết bảng giá và chờ nhân viên nhắn lại.
> - **Ghi chú phân tích dưới hình:** *Hình 3.24 (Before): Quy trình tư vấn thủ công trước khi triển khai AI Wedding Concierge.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.25: (After) Widget AI Wedding Concierge phân tích ngữ cảnh, đề xuất gói thật kèm nút Thêm vào giỏ]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` hoặc `/bang-gia` (mở widget AI Wedding Concierge, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Nhập câu hỏi mẫu *"Lễ gia tiên TP.HCM và tiệc tối 200 khách, ngân sách 20 triệu"*, hiển thị kết quả AI đề xuất gói thật (`LUXURY`), phương án ánh sáng/trang phục, lịch trình 3 mốc và nút **Thêm gói vào giỏ dịch vụ**. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.25 (After): Trợ lý AI Wedding Concierge kết nối Google Gemini API với dữ liệu Grounding từ PostgreSQL.*

> **[CHÈN HÌNH 3.26: (After) Quản trị Social Auto-Pilot & Blog SEO Auto-Pilot kết nối Gemini API và Meta Graph API]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin/social-autopilot` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị hàng đợi 3 bài/ngày khớp đúng khung giờ vàng, nút *Đồng Bộ Lại Lịch Hôm Nay*, *Cập Nhật Lại Caption Trên FB* và khung bình luận đầu tiên tự động.
> - **Ghi chú phân tích dưới hình:** *Hình 3.26 (After): Hệ thống Social Auto-Pilot tự động hóa nội dung Fanpage đa kênh tích hợp Meta Graph API.*

#### (10) Kết quả Testing
- **TC-31 (AI Concierge Grounding):** Nhập nhu cầu 20 triệu → trả HTTP `200`, `provider: "GEMINI_AI"`, giá gói khớp 100% bảng `ServicePackage`, bấm *Thêm vào giỏ* cập nhật `CartContext` ngay lập tức (**PASS**).
- **TC-32 (Fallback khi ngắt API key):** Tạm vô hiệu hóa `GEMINI_API_KEY` → tự động chuyển `provider: "GROUNDED_FALLBACK"`, vẫn gợi ý đúng gói theo ngân sách, giao diện không bao giờ treo (**PASS**).
- **Test Social Auto-Pilot (Commits `3a4bcd4`, `08ac324`):** Khóa cứng hạn mức 3 bài/ngày kể cả khi có `Blog SEO Auto-Share`; thử đưa chuỗi JSON cắt cụt qua `sanitizeSocialText()` → trích xuất sạch 100%, không rò rỉ dấu ngoặc JSON (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ thiết kế cấu trúc prompt Grounding cho Gemini và các regex trích xuất JSON khi bị cắt cụt.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 4 trực tiếp phát hiện 2 lỗi vận hành thực tế trên production: (1) bài `Blog SEO Auto-Share` cộng cứng `+45p` làm vượt quá `postsPerDay` và (2) thinking tokens cắt cụt JSON caption; nhóm đã tự thiết kế `findNextAvailableSocialSlot()`, `rebalanceTodaySocialSchedule()` và `sanitizeSocialText()`, kiểm chứng `npm run build` sạch 100% và push lên nhánh `main`.

---

### 3.3.2. Thiệp Cưới Điện Tử Tương Tác (*Noir Photobooth & Silver Tray*) & Cổng Trả Ảnh Khách Hàng Chuẩn Albumse (`/tra-anh/[slug]`)

#### (1) Mô tả nghiệp vụ
Để khép kín hoàn toàn hành trình trải nghiệm sau khi đặt dịch vụ cưới, `plusmoments.vn` xây dựng thêm hai tiện ích giá trị gia tăng độc bản:
1. **Thiệp Cưới Điện Tử Tương Tác (`/thiep-cuoi/[slug]`):** Nổi bật với mẫu tương tác 2 màn điện ảnh **"Noir Photobooth & Silver Tray"** — Màn 1 mô phỏng máy ảnh lấy liền kim loại phay xước tự động nhả dải phim 3 khung hình đen trắng; Màn 2 là khay bạc hoàng gia bày phong bì lụa mở thiệp chính thức, đĩa than Vinyl xoay tròn phát nhạc nền và biểu mẫu xác nhận tham dự (RSVP) kèm lời chúc lưu trực tiếp vào PostgreSQL.
2. **Cổng Trả Ảnh & Chọn Ảnh Khách Hàng (`/tra-anh/[slug]` & `/admin/proofing`):** Lấy cảm hứng từ chuẩn mực `albumse.online` kết hợp thẩm mỹ *Haute Couture Private Lookbook*. Admin tạo dự án từ **nguồn ảnh kép** (Kho Media nội bộ hoặc dán link thư mục **Google Drive**), thiết lập 2 hạn mức thực tế là **Chỉnh Ảnh (Retouch)** và **In Photobook**. Khách hàng mở khóa bằng mã PIN, duyệt ảnh trên lưới **Deterministic Zero-CLS Masonry** (không chớp giật khi F5), chọn trực tiếp bằng cụm **3 icon kính mờ căn giữa đáy ảnh (`Heart — BookOpen — PenLine`)** và tải ảnh lẻ hoặc ZIP ở định dạng **`.JPG` chất lượng cao** (tự động chuyển đổi từ `.webp` bằng `sharp`).

#### (2) Yêu cầu (Requirement)
- Thiệp cưới hỗ trợ cá nhân hóa tên khách qua tham số URL (`?guest=Anh+Minh`), lưu RSVP thời gian thực vào `InvitationRsvp`.
- Cổng trả ảnh ẩn hoàn toàn tên file kỹ thuật (`.webp`) trên giao diện khách nhưng vẫn giữ nguyên tên file gốc để Admin copy danh sách cho thợ Photoshop; cho phép Admin bấm **Mở Khóa Cho Khách Chọn Lại** khi cần điều chỉnh.

#### (3) Thiết kế (So sánh quy trình trả ảnh)

### Bảng 3.10: So sánh quy trình chọn ảnh truyền thống và Cổng trả ảnh Client Proofing PlusMoments

| Tiêu chí | Gửi link Google Drive thủ công | Cổng Trả Ảnh PlusMoments (`/tra-anh/[slug]`) |
| :--- | :--- | :--- |
| **Nguồn ảnh đầu vào** | Phải tự tải và quản lý phân tán. | Hỗ trợ **nguồn kép**: Kho Media nội bộ + Quét thư mục Google Drive công khai. |
| **Trải nghiệm chọn ảnh** | Khách phải ghi tay mã file `DSC01234.JPG` gửi qua Zalo, rất dễ nhầm. | Bấm trực tiếp 3 icon kính mờ căn giữa đáy ảnh (**Yêu thích / In Photobook / Ghi chú Retouch**) kèm bộ đếm hạn mức tự động. |
| **Độ ổn định hiển thị** | Lưới ảnh nhảy cột khi tải, hiển thị rối mắt các chuỗi tên file kỹ thuật. | **Deterministic Cached Masonry** (cache tỷ lệ ảnh `localStorage`), ẩn tên file kỹ thuật, không chớp giật (`Zero-CLS`). |
| **Định dạng tải về** | File `.webp` khó lưu vào iPhone hoặc gửi in. | Tự động chuyển đổi sang **`.JPG` chất lượng 95% (`mozjpeg`)** bằng `sharp` cho cả tải lẻ lẫn tải ZIP (cả Khách và Admin). |

#### (4) Database Schema
Sử dụng `WeddingInvitation`, `InvitationRsvp`, `ClientGallery`, `MediaFolder`, `MediaFile`.

#### (5) Luồng xử lý (Flow)
- **Thiệp cưới:** `/thiep-cuoi/[slug]` đọc `WeddingInvitation` theo `slug` → nếu `template === 'noir-photobooth'` sẽ render `PhotoboothSilverTrayTemplate` → khách điền RSVP gọi `POST /api/invitations/[slug]/rsvp` lưu vào PostgreSQL.
- **Cổng trả ảnh:** Khách truy cập `/tra-anh/[slug]` → nhập PIN (`POST /api/proofing/[code]/verify`) → thao tác chọn `isFavorite` (Retouch), `isPhotobook` (In), `retouchNote` lưu tự động qua `POST /api/proofing/[code]/select` → bấm *Gửi Chốt Danh Sách* (`POST /api/proofing/[code]/submit`) → Admin xem kết quả đồng bộ 100% tại `/admin/proofing` và tải ZIP `.JPG` qua `GET /api/proofing/[code]/download`.

#### (6) Trích đoạn Source Code thực tế (Chuyển đổi `.webp` sang `.jpg` chất lượng cao bằng `sharp` khi tải ảnh)

```typescript
// Trích đoạn từ src/app/api/proofing/[code]/download/route.ts
import sharp from 'sharp';

async function convertBufferToHighQualityJpg(rawBuffer: Buffer): Promise<Buffer> {
  return await sharp(rawBuffer)
    .jpeg({ quality: 95, mozjpeg: true })
    .toBuffer();
}

function buildCleanJpgFilename(coupleName: string, index: number): string {
  const safeCouple = coupleName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'PlusMoments';
  return `PlusMoments-${safeCouple}-${String(index + 1).padStart(3, '0')}.jpg`;
}
```

#### (7) Giải thích chi tiết từng khối code
- `sharp(rawBuffer).jpeg({ quality: 95, mozjpeg: true })` chuyển đổi nhanh các ảnh `.webp` lưu trong kho nội bộ sang định dạng `.jpg` tương thích 100% với iPhone Photos, Zalo và máy in phòng Lab trong khi vẫn tối ưu dung lượng nhờ bộ mã hóa `mozjpeg`.
- `buildCleanJpgFilename()` chuẩn hóa tên cặp đôi không dấu kết hợp số thứ tự 3 chữ số (`PlusMoments-Thu-Nhan-001.jpg`), giúp khách hàng nhận được bộ file gọn gàng, chuyên nghiệp.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.27: (Before) Mẫu thiệp cưới tĩnh truyền thống và quy trình gửi link Google Drive rời rạc]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang trả ảnh cũ còn hiển thị tên file `.webp` thô, thanh tìm kiếm kỹ thuật và chưa có mẫu thiệp tương tác Photobooth.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Làm nổi bật độ nhiễu thị giác trước khi chuẩn hóa sang *Haute Couture Private Lookbook*.
> - **Ghi chú phân tích dưới hình:** *Hình 3.27 (Before): Giao diện trả ảnh trước khi ẩn tên file kỹ thuật và thiết kế cụm 3 icon kính mờ.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.28: (After) Thiệp cưới tương tác 2 màn *Noir Photobooth & Silver Tray* (Màn 1 máy ảnh & Màn 2 khay bạc)]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thiep-cuoi/mau-thiep-noir-photobooth` (ghép song song Màn 1 máy ảnh nhả dải phim 3 khung hình và Màn 2 Khay bạc + Đĩa than Vinyl + Phong bì lụa).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Bật nhạc đĩa than xoay tròn và mở phong bì hiển thị thông tin Lễ Gia Tiên / Tiệc Cưới. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.28 (After): Trải nghiệm thiệp cưới tương tác 2 màn Noir Photobooth & Silver Tray.*

> **[CHÈN HÌNH 3.29: (After) Cổng trả ảnh khách hàng `/tra-anh/[slug]` lưới Masonry cố định, 3 icon kính mờ và tải `.JPG`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/tra-anh/[slug]` và modal kết quả tại `/admin/proofing` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị lưới ảnh Masonry thoáng đãng không có tên file `.webp`, cụm 3 icon kính mờ (`Heart`, `BookOpen`, `PenLine`) căn giữa đáy ảnh và bộ đếm tiến độ Retouch/Photobook trên thanh Header.
> - **Ghi chú phân tích dưới hình:** *Hình 3.29 (After): Cổng trả ảnh khách hàng chuẩn Haute Couture Lookbook và đồng bộ kết quả trên `/admin/proofing`.*

#### (10) Kết quả Testing
- **Test Thiệp cưới (Commits `85957fc`, `a1ac1a6`):** Mở thiệp `noir-photobooth` trên Desktop & Mobile, trải nghiệm nhả dải phim → mở khay bạc → phát nhạc đĩa than → gửi RSVP thành công vào bảng `InvitationRsvp` (**PASS**).
- **Test Cổng trả ảnh (Commits `c5af081`, `bdeb4f8`, `f3f3c1a`):** Chọn 3 ảnh Yêu thích (Retouch) và 2 ảnh In Photobook → F5 reload trang không chớp giật cột → modal Admin `/admin/proofing` đồng bộ chính xác 3 Retouch & 2 Photobook → tải ZIP về kiểm tra toàn bộ file bên trong là `.jpg` sắc nét (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý hiệu ứng CSS kim loại phay xước (brushed stainless steel) và thuật toán chia cột Masonry cân bằng theo chiều cao.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 1 tự phát hiện lỗi ban đầu modal Admin map nhầm biến `isFavorite` sang `Ảnh In Photobook` và tải ZIP vẫn trả file `.webp`; nhóm đã đồng bộ lại 100% biến dữ liệu giữa trang khách và Admin, loại bỏ hoàn toàn nhãn `Ảnh Cổng` cũ và áp dụng chuyển đổi `.JPG` bằng `sharp` cho cả hai phía (commit `f3f3c1a`).

---

# CHƯƠNG 4: BẢO MẬT HỆ THỐNG VÀ KIỂM THỬ PHẦN MỀM (SECURITY & TESTING)

## 4.1. Đánh giá rủi ro và biện pháp bảo mật ứng dụng Web Thương mại điện tử

Trong một nền tảng Thương mại điện tử dịch vụ cưới xử lý trực tiếp thông tin định danh cá nhân (PII: họ tên, số điện thoại, email, địa chỉ nhà riêng), giao dịch đặt cọc tài chính và dữ liệu ảnh riêng tư của khách hàng, bảo mật không phải là hạng mục bổ sung sau cùng mà được tích hợp ngay từ tầng kiến trúc (*Security by Design*). Nhóm đã rà soát toàn bộ codebase `plusmoments.vn` theo chuẩn **OWASP Top 10 (2021)** và triển khai phòng thủ chiều sâu (Defense in Depth) cho **6 nhóm lỗ hổng trọng yếu**.

### Bảng 4.1: Ma trận đánh giá rủi ro và biện pháp phòng chống 6 nhóm lỗ hổng bảo mật Web TMĐT

| STT | Nhóm lỗ hổng bảo mật | Mức độ rủi ro | Biện pháp kỹ thuật triển khai trong mã nguồn | File mã nguồn minh chứng |
| :-: | :--- | :-: | :--- | :--- |
| **1** | **Broken Access Control (Auth & RBAC)** | Rất cao | Tách biệt hoàn toàn phiên `ADMIN` (`pm_admin_session`) và `CUSTOMER` (`pm_customer_session`) bằng JWT HS256 (`httpOnly`, `sameSite: 'lax'`, `secure`). Bảo vệ 2 lớp RBAC 7 vai trò: lọc Sidebar UI + chặn API phía server bằng `requirePermission()` trả HTTP `403`. | `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/customer-auth.ts`, `src/components/admin/AdminSidebar.tsx` |
| **2** | **IDOR (Xem trộm đơn hàng người khác)** | Cao | `GET /api/orders/[orderCode]` đối chiếu `order.customerId` với `customerSession.customerId`: trả **HTTP `403 Forbidden`** khi tài khoản B truy cập đơn của tài khoản A; đồng thời che mờ (mask) email, SĐT, địa chỉ đối với truy cập chưa đăng nhập. | `src/app/api/orders/[orderCode]/route.ts` |
| **3** | **Stored XSS (Chèn mã độc JavaScript)** | Cao | Lọc toàn bộ trường văn bản tự do (Review gói, Ghi chú đặt lịch, Địa chỉ, Lời chúc RSVP, Prompt AI) qua `sanitizePlainText()` (xóa `<script>`, thẻ HTML, `on*=`, `javascript:`) kết hợp cơ chế tự động escape của React JSX. | `src/lib/security.ts`, `src/app/api/checkout/route.ts`, `src/app/api/packages/[slug]/reviews/route.ts` |
| **4** | **SQL Injection (SQLi)** | Rất cao | 100% thao tác truy vấn CSDL đi qua **Prisma ORM Parameterized Queries**; tuyệt đối không sử dụng nội suy chuỗi SQL thô (`$queryRawUnsafe`). | Toàn bộ `src/app/api/**` và `src/lib/**` |
| **5** | **Price Tampering, Callback Forgery & Input Validation** | Rất cao | `POST /api/checkout` luôn tính lại đơn giá thật từ `ServicePackage`, `PackageAddon`, `Voucher`, `calculateShippingFee` phía server; Callback thanh toán xác thực **HMAC-SHA256** (`crypto.timingSafeEqual` + TTL 30p); mọi payload API kiểm định bằng **Zod**. | `src/app/api/checkout/route.ts`, `src/lib/payment-sandbox.ts`, `src/app/api/payment/sandbox/callback/route.ts` |
| **6** | **Lộ mật khẩu & Secret Management** | Cao | Băm mật khẩu bằng `bcryptjs` (`saltRounds = 10`); toàn bộ khóa bí mật (`DATABASE_URL`, `JWT_SECRET`, `PAYMENT_SANDBOX_SECRET`, `GEMINI_API_KEY`, `FB_ACCESS_TOKEN`, `SMTP_PASS`) quản lý qua `.env` (chặn commit trong `.gitignore`). | `src/lib/customer-auth.ts`, `.gitignore`, `.env.example` |

### 4.1.1. Phân tích chi tiết cơ chế bảo vệ và minh chứng kiểm thử bảo mật

1. **Xác thực & Phân quyền 2 lớp RBAC (`pm_admin_session` vs `pm_customer_session`):**
   - Mật khẩu của cả Quản trị viên (`AdminUser`) và Khách hàng (`Customer`) đều được băm một chiều bằng `bcryptjs` với `saltRounds = 10`, không bao giờ lưu dạng văn bản thuần (plaintext).
   - Phiên đăng nhập sử dụng JSON Web Token (thuật toán `HS256` qua thư viện `jose`) lưu trong cookie gắn cờ `httpOnly: true` (chống JavaScript phía trình duyệt đọc trộm token nếu xảy ra XSS), `sameSite: 'lax'` (hạn chế tấn công CSRF) và `secure: true` trên HTTPS production.
   - Tài khoản Khách hàng không thể dùng cookie `pm_customer_session` để truy cập `/admin`, và nhân viên Editor (`EDITOR_BLOG`, `EDITOR_ALBUMS`...) bị chặn HTTP `403` ngay tại API nếu gọi vào phân hệ ngoài quyền được cấp.

> **[CHÈN HÌNH 4.1: Minh chứng kiểm thử phân quyền RBAC: Tài khoản Editor truy cập phân hệ trái phép nhận HTTP `403`]**
> - **Đường dẫn trang cần chụp:** Trình duyệt truy cập `/admin/users` (hoặc Postman gọi `GET /api/admin/vouchers`) bằng tài khoản có vai trò `EDITOR_BLOG`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ mã phản hồi `HTTP 403 Forbidden` và thông báo *"Tài khoản không có quyền truy cập phân hệ..."*. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.1: Minh chứng cơ chế phòng vệ phân quyền RBAC 2 lớp chặn truy cập trái phép bằng HTTP 403.*

2. **Phòng chống IDOR (Insecure Direct Object Reference) trên đơn hàng:**
   - Trong `src/app/api/orders/[orderCode]/route.ts`, hệ thống kiểm tra quyền sở hữu trước khi trả về dữ liệu đơn hàng: nếu `order.customerId` tồn tại và khác `customerSession.customerId` (và người gọi không phải Admin), API lập tức trả HTTP `403 Forbidden`. Nếu người gọi là khách vãng lai chưa đăng nhập mở đúng link đơn vừa đặt, thông tin nhạy cảm (`email`, `phone`, `address`) được tự động che mờ dạng `0901***993` và `n***@gmail.com`.

> **[CHÈN HÌNH 4.2: Minh chứng chống IDOR: Tài khoản B truy cập `GET /api/orders/[orderCode-A]` bị chặn HTTP `403`]**
> - **Đường dẫn trang cần chụp:** Chrome DevTools Network tab hoặc Postman gọi `GET https://plusmoments.vn/api/orders/PM-...` khi đang đăng nhập bằng tài khoản Customer B.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị Status `403 Forbidden` và JSON `{ "error": "Bạn không có quyền xem đơn hàng này." }`. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.2: Minh chứng ngăn chặn lỗ hổng IDOR khi tài khoản khác cố tình truy vấn mã đơn hàng.*

3. **Phòng chống Stored XSS & SQL Injection:**
   - Hàm `sanitizePlainText()` trong `src/lib/security.ts` thực thi trước khi ghi bất kỳ nội dung người dùng nào vào PostgreSQL: loại bỏ hoàn toàn cặp thẻ `<script>...</script>`, toàn bộ thẻ HTML `<[^>]+>`, giao thức `javascript:` và các thuộc tính sự kiện `on\w+=`.
   - Mọi truy vấn CSDL thông qua Prisma Client (`prisma.order.findUnique`, `prisma.voucher.findUnique`, `prisma.packageReview.create`) đều tự động biên dịch thành câu lệnh SQL tham số hóa (`$1, $2...`) tại driver PostgreSQL, loại trừ hoàn toàn nguy cơ SQL Injection.

> **[CHÈN HÌNH 4.3: Minh chứng chống Stored XSS: Chuỗi `<script>alert(1)</script>` bị lọc sạch trước khi lưu DB]**
> - **Đường dẫn trang cần chụp:** Form gửi đánh giá tại `https://plusmoments.vn/bang-gia/[slug]` và phản hồi JSON trong tab Network sau khi gửi chuỗi `<script>alert(1)</script> Rất hài lòng`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị hộp thoại không bật `alert(1)` và chuỗi lưu về chỉ còn văn bản sạch `"Rất hài lòng"`. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.3: Minh chứng bộ lọc `sanitizePlainText()` triệt tiêu mã độc Stored XSS trên đánh giá dịch vụ.*

4. **Chống Giả mạo Callback thanh toán (HMAC-SHA256) & Chống Sửa giá (Price Tampering):**
   - Mọi request tới `POST /api/payment/sandbox/callback` phải kèm chữ ký `signature` khớp chính xác với chuỗi ký bởi khóa bí mật trên máy chủ qua `crypto.timingSafeEqual()`.
   - Trong `POST /api/checkout`, mọi trường `price` client gửi lên đều bị bỏ qua; backend đọc trực tiếp `ServicePackage.price` và `PackageAddon.price` từ PostgreSQL rồi tính lại `subtotal`, `discountAmount`, `shippingFee` và `totalAmount`.

> **[CHÈN HÌNH 4.4: Minh chứng chống giả mạo chữ ký HMAC-SHA256 tại `POST /api/payment/sandbox/callback` (HTTP `403`)]**
> - **Đường dẫn trang cần chụp:** Postman / Terminal `curl` gửi payload callback tới `/api/payment/sandbox/callback` với `signature` bị sửa đổi 1 ký tự.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị phản hồi `HTTP 403 Forbidden` kèm thông báo *"Chữ ký xác thực giao dịch không hợp lệ"*. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.4: Minh chứng hệ thống từ chối callback thanh toán bị giả mạo chữ ký HMAC-SHA256.*

> **[CHÈN HÌNH 4.5: Minh chứng chống sửa giá Price Tampering: Client gửi `price: 1000` nhưng Server tính đúng giá gốc]**
> - **Đường dẫn trang cần chụp:** Chrome DevTools / Postman gửi `POST /api/checkout` có chèn giả mạo `items[0].price = 1000`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị JSON trả về `totalAmount` vẫn tính chính xác theo đơn giá thật trong bảng `ServicePackage` (VD: `18.000.000đ`). Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.5: Minh chứng cơ chế Server-side Price Verification chống sửa giá từ trình duyệt.*

---

## 4.2. Kế hoạch và kết quả Kiểm thử phần mềm (Testing)

### 4.2.1. Chiến lược và phạm vi kiểm thử

Nhóm thực hiện kiểm thử hộp đen (Black-box Testing) kết hợp kiểm thử tích hợp API (Integration Testing) trên cả môi trường phát triển (`localhost:3000`) và môi trường triển khai thực tế (`https://plusmoments.vn`), bao phủ đủ 5 nhóm kịch bản:
1. **Functional Testing (Kiểm thử chức năng):** Xác minh các luồng nghiệp vụ chính hoạt động đúng đặc tả.
2. **Boundary Value Testing (Kiểm thử giá trị biên):** Kiểm tra các ngưỡng ranh giới (trần giảm tối đa Voucher, đơn hàng tối thiểu, hạn mức số bài đăng/ngày, hạn mức chọn ảnh Retouch/Photobook).
3. **Negative / Error Testing (Kiểm thử ngoại lệ):** Nhập sai mật khẩu, mã giảm giá hết hạn, thanh toán thất bại/hủy, ngắt kết nối Gemini API.
4. **Security Testing (Kiểm thử bảo mật):** Giả mạo chữ ký HMAC, sửa giá Checkout, tấn công IDOR, chèn chuỗi XSS, vượt quyền RBAC.
5. **Responsive & Build Testing:** Kiểm tra hiển thị `1440px` / `375px` và biên dịch production (`npm run build`).

### 4.2.2. Bảng tổng hợp 36 Test Cases kiểm thử toàn diện hệ thống

### Bảng 4.2: Bộ 36 Test Cases kiểm thử toàn diện hệ thống (Tỷ lệ đạt: 36/36 = 100% PASS)

| Mã TC | Phân hệ | Loại Test | Điều kiện tiên quyết | Dữ liệu đầu vào / Thao tác | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :-: |
| **TC-01** | Public / Search | Functional | Mở `/bang-gia` | Nhập từ khóa `"LUXURY"` vào ô tìm kiếm | Chỉ hiển thị gói có chứa từ khóa `"LUXURY"` trong `< 1ms` | Hiển thị đúng gói `LUXURY` | **PASS** |
| **TC-02** | Public / Filter | Functional | Mở `/bang-gia` | Chọn Ngân sách `10–20 triệu` | Chỉ hiển thị các gói có `price` trong `[10tr, 20tr]` | Lọc chính xác, cập nhật bộ đếm gói | **PASS** |
| **TC-03** | Public / Filter | Functional | Mở `/bang-gia` | Kết hợp 3 thuộc tính: Danh mục + Quy mô Ekip + Bối cảnh | Trả về tập giao (`AND`) khớp đồng thời cả 3 tiêu chí | Khớp chính xác 100% | **PASS** |
| **TC-04** | Public / Filter | Boundary | Đang lọc không có gói khớp | Chọn kết hợp thuộc tính không tồn tại gói | Hiển thị Empty State thân thiện + nút *Xóa bộ lọc* | Hiện thông báo & reset sạch khi bấm | **PASS** |
| **TC-05** | Public / Sort | Functional | Mở `/bang-gia` | Chọn sắp xếp *Giá tăng dần* rồi *Giá giảm dần* | Danh sách gói đổi thứ tự đúng theo trường `price` | Thứ tự tăng/giảm chuẩn xác | **PASS** |
| **TC-06** | Lightbox UX | Functional | Mở Lightbox ảnh gói | Bấm `<`/`>`, bấm thumbnail, nhấn `ArrowRight`, vuốt ngang | Chuyển ảnh tức thì, tự căn giữa thumbnail, click ảnh zoom `1.75x` | Hoạt động mượt cả 4 cách điều hướng | **PASS** |
| **TC-07** | Product Detail | Functional | Gói có `originalPrice > price` | Mở `/bang-gia/[slug]` | Hiện giá bán, giá gốc gạch ngang và huy hiệu `-X%` chính xác | Tính đúng `% giảm` từ DB | **PASS** |
| **TC-08** | Review/Rating | Functional | Mở `/bang-gia/[slug]` | Chọn 5 sao, nhập bình luận hợp lệ, bấm Gửi | HTTP `201`, lưu `PackageReview`, cập nhật điểm sao trung bình | Hiển thị ngay review mới & điểm TB | **PASS** |
| **TC-09** | Wishlist | Functional | Mở `/bang-gia` | Bấm icon Trái tim trên 2 gói → mở tab *Yêu Thích* tại `/tai-khoan` | Hiển thị đúng 2 gói đã lưu, F5 không bị mất | Lưu bền vững qua `localStorage` | **PASS** |
| **TC-10** | Recently Viewed | Boundary | Đã xem 10 gói khác nhau | Mở tab *Đã Xem* tại `/tai-khoan` | Chỉ giữ tối đa 8 gói xem gần nhất theo thứ tự mới nhất trước | Giới hạn đúng 8 mục (LRU) | **PASS** |
| **TC-11** | Home Banner | Functional | Có Voucher còn hạn trong DB | Mở trang chủ `/` | Hiện `SeasonalEventBanner` đếm ngược từng giây + copy mã 1 chạm | Đếm ngược mượt, không lỗi Hydration | **PASS** |
| **TC-12** | Customer Auth | Functional | Chưa có tài khoản | Đăng ký mới tại `/tai-khoan` với email & mật khẩu hợp lệ | Băm `bcryptjs`, tạo `Customer`, cấp cookie `httpOnly` | Đăng nhập tự động vào `/tai-khoan` | **PASS** |
| **TC-13** | Customer Auth | Error | Đã có tài khoản A | Đăng nhập sai mật khẩu | HTTP `401`, báo lỗi *"Email hoặc mật khẩu không chính xác"* | Trả đúng HTTP `401` & thông báo | **PASS** |
| **TC-14** | Cart & Upsell | Functional | Đang ở `/checkout` | Thêm 1 Add-on từ khối Upsell, tăng số lượng từ 1 → 2 | Tổng tạm tính tăng đúng bằng `2 × addon.price` | Cập nhật tức thì, khớp DB | **PASS** |
| **TC-15** | Cart Remove | Boundary | Giỏ có 1 mục duy nhất | Bấm nút Xóa hạng mục | Giỏ trống, hiện gợi ý quay lại `/bang-gia`, vô hiệu hóa nút đặt | Hiển thị trạng thái giỏ trống hợp lý | **PASS** |
| **TC-16** | Checkout | Functional | Giỏ có gói `18.000.000đ` | Điền đủ thông tin hợp lệ & bấm *Xác Nhận Đặt Lịch* | HTTP `201`, tạo `Order` (`PM-...`), gửi email 2 chiều, xóa giỏ | Chuyển sang `/thanh-toan/PM-...` | **PASS** |
| **TC-17** | Guest Merge | Functional | Đã đặt đơn Guest bằng email X | Đăng ký tài khoản mới bằng đúng email X | Tự động liên kết các đơn cũ cùng email về `customerId` mới | Đơn cũ hiện ngay trong `/tai-khoan` | **PASS** |
| **TC-18** | Voucher | Functional | Giỏ `12.000.000đ` | Áp mã `WELCOME10` (10%, trần 2tr, tối thiểu 5tr) | Giảm đúng `1.200.000đ`, tổng còn `10.800.000đ` | Khớp cả UI lẫn Server | **PASS** |
| **TC-19** | Voucher | Boundary | Giỏ `30.000.000đ` | Áp mã `WELCOME10` (10% = 3tr > trần 2tr) | Bị chặn trần `maxDiscountAmount`: chỉ giảm tối đa `2.000.000đ` | Giảm đúng `2.000.000đ` | **PASS** |
| **TC-20** | Voucher | Boundary | Giỏ `12.000.000đ` | Áp mã `VIPWEDDING` (tối thiểu `15.000.000đ`) | HTTP `400`, báo lỗi đơn tối thiểu `15.000.000đ` | Báo lỗi rõ ràng, không trừ tiền | **PASS** |
| **TC-21** | Voucher | Error | Giỏ `12.000.000đ` | Áp mã `EXPIRED2025` (hết hạn 31/12/2025) | HTTP `400`, báo lỗi *"Mã EXPIRED2025 đã hết hạn sử dụng"* | Chặn chính xác | **PASS** |
| **TC-22** | Voucher | Boundary | Mã có `usageLimit = 1`, `usedCount = 1` | Áp mã đã hết lượt dùng | HTTP `400`, báo lỗi *"đã hết lượt sử dụng"* | Chặn chính xác | **PASS** |
| **TC-23** | Payment Sandbox | Functional | Đơn `PENDING` tại `/thanh-toan/[code]` | Chọn VNPay Sandbox → bấm *✓ Thanh Toán Thành Công* | Sinh `VNP-...`, xác thực HMAC hợp lệ, DB đổi `PAID`, hiện biên lai | Cập nhật `PAID` & hiện biên lai | **PASS** |
| **TC-24** | Payment Sandbox | Error | Đơn `PENDING` | Bấm *✕ Mô Phỏng Thất Bại* | DB đổi `FAILED`, hiện cảnh báo & nút thử thanh toán lại | Hoạt động đúng kịch bản | **PASS** |
| **TC-25** | Payment Sandbox | Error | Đơn `PENDING` | Bấm *⊘ Hủy Giao Dịch* | DB đổi `CANCELLED`, ghi nhận hủy giao dịch | Hoạt động đúng kịch bản | **PASS** |
| **TC-26** | Payment Security | Security | Payload callback hợp lệ | Sửa 1 ký tự trong `signature` rồi gửi `/api/payment/sandbox/callback` | Bị từ chối HTTP `403 Forbidden`, đơn hàng không đổi trạng thái | Trả `403`, DB giữ nguyên `PENDING` | **PASS** |
| **TC-27** | Shipping Fee | Functional | Đang ở `/checkout` | Đổi khu vực từ Nội thành TP.HCM sang Ngoại cảnh/Toàn quốc | Phí đổi từ `0đ` sang `+1.500.000đ` và cộng vào tổng thanh toán | Tính đúng cả Frontend & Backend | **PASS** |
| **TC-28** | Delivery Sync | Functional | Admin mở `/admin/orders` | Đổi `deliveryStatus` sang `SHIPPING` (Đang giao hàng) | Trang `/tai-khoan` của khách cập nhật tiến trình lên bước 3/4 | Đồng bộ chính xác 100% | **PASS** |
| **TC-29** | Admin Dashboard | Functional | Có đơn mới vừa thanh toán | Tải lại `/admin` | 6 thẻ KPI & biểu đồ Doanh thu 6 tháng tăng tương ứng | Khớp 100% với PostgreSQL | **PASS** |
| **TC-30** | Social Auto-Pilot | Boundary | Cấu hình `postsPerDay = 3` | Xuất bản thêm bài Blog SEO Auto-Share + bấm kiểm tra lịch | Tổng bài trong ngày không vượt 3; bài dư tự dời sang ngày mai | Khóa cứng đúng 3 bài/ngày | **PASS** |
| **TC-31** | AI Concierge | Functional | Mở widget AI Concierge | Nhập *"Lễ gia tiên + tiệc 200 khách, ngân sách 20 triệu"* | Trả gói thật từ DB (`GEMINI_AI`), timeline + nút *Thêm vào giỏ* | Gợi ý chuẩn xác trong `< 4s` | **PASS** |
| **TC-32** | AI Fallback | Error | Vô hiệu hóa `GEMINI_API_KEY` | Gửi cùng prompt tư vấn trên | Tự động kích hoạt `GROUNDED_FALLBACK`, không treo/lỗi trắng | Trả kết quả fallback chuẩn | **PASS** |
| **TC-33** | Security / IDOR | Security | Đăng nhập tài khoản Customer B | Gọi `GET /api/orders/[orderCode-của-A]` | Bị chặn HTTP `403 Forbidden` | Trả `403`, không lộ PII | **PASS** |
| **TC-34** | Security / XSS | Security | Form Review `/bang-gia/[slug]` | Gửi `<script>alert(1)</script> Ảnh rất đẹp` | Mã `<script>` bị xóa sạch bởi `sanitizePlainText` | Chỉ lưu `"Ảnh rất đẹp"`, 0 alert | **PASS** |
| **TC-35** | Security / RBAC | Security | Đăng nhập tài khoản `EDITOR_BLOG` | Truy cập `/admin/users` hoặc gọi `GET /api/admin/vouchers` | Bị chặn HTTP `403 Forbidden` bởi `requirePermission()` | Chặn 2 lớp UI & API thành công | **PASS** |
| **TC-36** | Security / Price | Security | Gửi `POST /api/checkout` | Sửa `items[0].price = 1000` trong JSON body | Server bỏ qua giá client, tính lại bằng giá gốc trong `ServicePackage` | `totalAmount` tính đúng giá gốc | **PASS** |

### 4.2.3. Nhật ký các lỗi thực tế nhóm đã phát hiện và khắc phục (Bug Fix Log)

Quá trình kiểm thử thực tế trên thiết bị di động (iPhone Safari / Android Chrome) và vận hành trực tiếp trên `plusmoments.vn` đã giúp nhóm phát hiện và xử lý triệt để nhiều sự cố kỹ thuật chuyên sâu, được ghi nhận đầy đủ trong lịch sử Git:

### Bảng 4.3: Nhật ký các lỗi thực tế phát hiện trong quá trình phát triển và cách khắc phục (`Bug Fix Log`)

| STT | Mô tả sự cố thực tế phát hiện | Nguyên nhân gốc rễ | Giải pháp khắc phục đã triển khai | Commit minh chứng |
| :-: | :--- | :--- | :--- | :---: |
| 1 | Nút `<`/`>` và dải thumbnail trong Package Lightbox không chuyển được ảnh. | Xung đột sự kiện click với lớp `backdrop` đóng modal và `useEffect` reset lại `currentIndex`. | Tách bạch `backdrop (z-0)` và `controls (z-20 + stopPropagation)`, chỉ khởi tạo index khi mở modal + preload ảnh liền kề. | `186ffa4` |
| 2 | Video phim cưới Google Drive dung lượng lớn (`> 100MB`) bị đen màn hình và mất thanh tua trên mobile. | Trình duyệt mobile chặn CORS/Range streaming trực tiếp từ Drive; file lớn trả trang HTML cảnh báo virus. | Xây dựng HTTP Range Streaming Proxy `/api/media/drive-stream/[fileId]` tự bóc token xác nhận file lớn, cache URL CDN 30 phút và giới hạn mảnh `2MB`. | `e044a68`, `2dce3a4`, `26361d2` |
| 3 | Biểu mẫu đặt lịch tư vấn không gửi email 2 chiều và bị dính chuỗi `[FBCLID]` vào ghi chú khách. | Lệch tên trường payload giữa Frontend/Backend và nối chuỗi tracking vào `notes`. | Hợp nhất cấu hình SMTP DB + fallback `.env`, tách bạch dữ liệu tracking khỏi `notes`, chuyển ô chọn gói sang `<select>` động từ PostgreSQL. | `9bc8084`, `edb8b8b` |
| 4 | Modal kết quả `/admin/proofing` lệch số liệu chọn ảnh và xuất file ZIP vẫn ở định dạng `.webp`. | Map chéo `isFavorite` sang `Photobook` và tải thẳng file `.webp` gốc chưa chuyển đổi. | Đồng bộ 100% trường `isFavorite` (Retouch) & `isPhotobook`, dùng `sharp` chuyển toàn bộ ảnh tải lẻ & ZIP sang `.JPG` chất lượng 95%. | `c5af081`, `f3f3c1a` |
| 5 | Social Auto-Pilot vượt hạn mức 3 bài/ngày (lên 5 bài) và rò rỉ chuỗi JSON cắt cụt `{"caption":...` lên Fanpage Facebook. | `Blog SEO Auto-Share` cộng cứng `+45p` bỏ qua `postsPerDay`; Gemini tiêu tốn `maxOutputTokens` vào thinking tokens làm cắt ngang JSON. | Khóa cứng `getActiveSocialSlots()` & `findNextAvailableSocialSlot()`; tăng `maxOutputTokens: 4096`, tắt `thinkingBudget: 0`, thêm `sanitizeSocialText()`, chốt chặn `hasRawJsonLeak()` và nút cập nhật trực tiếp caption FB. | `3a4bcd4`, `08ac324` |

> **[CHÈN HÌNH 4.6: Kết quả biên dịch sạch `npm run build` (0 lỗi TypeScript/ESLint, 55/55 route) và kiểm thử thực tế]**
> - **Đường dẫn trang cần chụp:** Terminal chạy lệnh `npm run build` trong thư mục dự án `/Users/trunglnm/PlusMoments`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ dòng `✓ Compiled successfully`, `✓ Linting and checking validity of types`, `✓ Generating static pages (55/55)` và danh sách route không có lỗi. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 4.6: Minh chứng biên dịch production thành công 100% không lỗi TypeScript/ESLint trên toàn bộ 55 tuyến đường.*

---

# CHƯƠNG 5: KẾT LUẬN VÀ HƯỚNG PHÁT TRIỂN

## 5.1. Kết quả đạt được

Sau quá trình phân tích nghiệp vụ chuyên sâu, thiết kế kiến trúc hệ thống, lập trình tăng trưởng và kiểm thử nghiêm ngặt, nhóm đã xây dựng và triển khai thành công **Nền tảng Thương mại điện tử dịch vụ cưới cao cấp PlusMoments.vn** vận hành ổn định trên môi trường thực tế tại [https://plusmoments.vn](https://plusmoments.vn). Hệ thống đạt được các kết quả định lượng nổi bật sau:

- **Quy mô kỹ thuật & Kiến trúc:** Ứng dụng Full-Stack Next.js 14.2 (App Router) với **55+ tuyến đường (routes)** công khai và quản trị, **34 bảng thực thể và 4 kiểu liệt kê (Enums)** trên PostgreSQL quản lý bằng Prisma ORM 5.22, biên dịch `npm run build` sạch 100% không lỗi TypeScript/ESLint.
- **Khép kín toàn diện chu trình Thương mại điện tử dịch vụ cưới:** Từ khám phá bộ sưu tập & lọc kết hợp **6 thuộc tính chuyên biệt**, tư vấn cá nhân hóa bằng **AI Wedding Concierge** trong `< 5 giây`, cấu hình giỏ dịch vụ + Upsell Add-ons, áp mã **Voucher 6 tầng điều kiện**, tính phụ phí di chuyển 4 khu vực, thanh toán đặt cọc qua **Cổng Thanh Toán Sandbox ký số HMAC-SHA256**, theo dõi tiến trình bàn giao ấn phẩm 4 bước, cho tới trải nghiệm hậu mãi độc bản là **Thiệp cưới điện tử tương tác *Noir Photobooth & Silver Tray*** và **Cổng trả ảnh khách hàng chuẩn Albumse** xuất file `.JPG`.
- **Bảo mật chiều sâu & Kiểm thử định lượng:** Triển khai phòng chống đồng bộ 6 nhóm lỗ hổng Web TMĐT trọng yếu (RBAC 7 vai trò, chống IDOR, chống Stored XSS, chống SQLi, Server-side Price Verification & HMAC-SHA256, quản lý Secret Keys) và vượt qua **36/36 Test Cases (tỷ lệ đạt 100%)**.

### Bảng 5.1: Bảng tự đánh giá mức độ hoàn thành các hạng mục Mục 5, 6, 7, 8 và 9

| Hạng mục yêu cầu học phần | Nội dung cốt lõi đã hoàn thiện trên PlusMoments.vn | Tài liệu / Minh chứng đối chiếu | Mức độ hoàn thành |
| :--- | :--- | :--- | :-: |
| **Mục 5 — Core Baseline** | Đầy đủ Public Website, Product/Service (giá giảm, liên quan, review 1–5 sao), Customer Portal (JWT, hồ sơ, giỏ, checkout, theo dõi đơn) và luồng dữ liệu 2 chiều. | `docs/CORE_BASELINE_DATA_FLOW.md`, Commit `748df5d` | **100%** |
| **Mục 6 — Mở rộng, Bảo mật & Kiểm thử** | Payment Sandbox HMAC-SHA256, Shipping 4 vùng & Delivery 4 bước, Voucher Engine 6 tầng, Admin 6 KPI & Biểu đồ 6 tháng, Bảo mật 6 lớp, 36 Test Cases. | `docs/SECTION6_EXTENSION_SECURITY_TESTING.md`, Commit `1276b72` | **100%** |
| **Mục 7 — Giao diện & Nghiệp vụ** | Banner đếm ngược động, Card `-X%`, Bộ lọc **6 thuộc tính**, Upsell Cart, Cổng khách hàng 4 tab (Wishlist & Đã xem), Responsive `1440px`/`375px`, **03 hiệu ứng UX**. | `docs/SECTION7_UI_UX_SPECIFICATION.md`, Commit `f2bc24e` | **100%** |
| **Mục 8 — Innovation (Điểm cộng)** | **AI Wedding Concierge** (Gemini API + Grounding DB), **Blog SEO & Social Auto-Pilot** (Meta Graph API + Email 2 chiều), **Thiệp cưới tương tác** & **Cổng trả ảnh Client Proofing**. | `docs/SECTION8_INNOVATION_SPECIFICATION.md`, Commits `f546f69`, `85957fc`, `f3f3c1a`, `08ac324` | **100%** |
| **Mục 9 & 10 — Đóng gói & Trung thực** | Triển khai Live URL `plusmoments.vn`, GitHub repo đầy đủ lịch sử commit, Nhật ký sử dụng AI minh bạch và Báo cáo hoàn chỉnh chuẩn UEH. | `docs/FULL_REPORT_PLUSMOMENTS.md`, `docs/NhomXYZ.docx` | **100%** |

---

## 5.2. Hạn chế còn tồn tại

Bên cạnh những kết quả nổi bật đạt được, nhóm thẳng thắn nhìn nhận 03 hạn chế kỹ thuật và nghiệp vụ của phiên bản hiện tại để làm cơ sở cải tiến ở các giai đoạn tiếp theo:

1. **Cổng thanh toán đang ở chế độ Sandbox & VietQR:** Do yêu cầu thủ tục pháp nhân doanh nghiệp để cấp khóa kết nối Merchant Production của VNPay và MoMo, hệ thống hiện vận hành cổng Sandbox ký số HMAC-SHA256 hoàn chỉnh về mặt kiến trúc kết hợp mã chuyển khoản VietQR động.
2. **Đồng bộ Wishlist & Lịch sử đã xem đa thiết bị:** Dữ liệu *Yêu thích (`Wishlist`)* và *Đã xem (`Recently Viewed`)* hiện lưu bền vững tại `localStorage` của trình duyệt nhằm đạt tốc độ phản hồi 0ms cho cả khách vãng lai; tuy nhiên nếu khách đổi từ điện thoại sang máy tính khác thì danh sách này chưa tự đồng bộ qua PostgreSQL.
3. **Chưa tự động hóa xuất hóa đơn điện tử (e-Invoice) & quản lý kho vật tư xưởng in:** Hệ thống mới dừng ở biên lai xác nhận đặt cọc và theo dõi 4 bước bàn giao ấn phẩm, chưa kết nối API hóa đơn điện tử của cơ quan thuế hay tồn kho bìa album vật lý.

---

## 5.3. Hướng phát triển trong tương lai

Để đưa `plusmoments.vn` trở thành hệ sinh thái Thương mại điện tử dịch vụ cưới toàn diện ở quy mô doanh nghiệp, nhóm đề xuất 04 định hướng nâng cấp dài hạn:

1. **Kết nối Merchant Production & Hỗ trợ Trả góp 0%:** Chuyển đổi cấu hình cổng Sandbox sang khóa Merchant chính thức của VNPay, MoMo và tích hợp thanh toán thẻ tín dụng trả góp 0% kỳ hạn 6–12 tháng cho các gói cưới cao cấp trên 25 triệu đồng.
2. **Đồng bộ Wishlist/Recently Viewed lên PostgreSQL & Cá nhân hóa bằng Vector Embeddings:** Lưu trữ hành vi xem và yêu thích theo `customerId` kết hợp cơ sở dữ liệu vector (Pinecone) để AI tự động đề xuất bộ ảnh và gói dịch vụ theo đúng gu màu ảnh của từng cặp đôi.
3. **Ứng dụng di động (PWA / React Native) cho Ekip tác nghiệp & Thợ hậu kỳ:** Cho phép nhiếp ảnh gia xem lịch chụp theo ngày, điểm danh tác nghiệp, tải nhanh ảnh nháp lên Cổng trả ảnh và nhận thông báo ngay khi cô dâu chú rể chốt danh sách ảnh Retouch/Photobook.
4. **Tích hợp Hóa đơn điện tử (e-Invoice) & Quản trị lịch rảnh Ekip theo thời gian thực:** Nâng cấp tính năng *Lịch Đỏ – Lịch Xanh* (`/lich-cuoi`) kết nối trực tiếp với lịch bận của từng tổ máy (nhiếp ảnh, quay phim, trang điểm) để tự động khóa slot khi nhận đặt cọc thành công.

---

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
