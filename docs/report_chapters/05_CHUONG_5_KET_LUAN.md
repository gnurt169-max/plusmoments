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
