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
