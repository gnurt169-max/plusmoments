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
