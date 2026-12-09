# Đặc Tả Giao Diện & Nghiệp Vụ — Mục 7: Yêu Cầu UI/UX & Tương Tác

**Dự án:** Hệ thống Thương mại điện tử Đặt dịch vụ Chụp ảnh & Quay phim Cưới **PlusMoments (`plusmoments.vn`)**  
**Phạm vi tài liệu:** Tài liệu đối chiếu trực tiếp 7 khu vực chức năng & thiết kế tương tác (Chương 2 & Chương 3 báo cáo đồ án).

---

## 1. Bảng Đối Chiếu 7 Khu Vực Yêu Cầu Giao Diện & Nghiệp Vụ

| Khu vực (Mục 7) | Tiêu chí định lượng & nghiệp vụ | Triển khai thực tế trên `plusmoments.vn` | File mã nguồn minh chứng |
| :--- | :--- | :--- | :--- |
| **1. Home (`/`)** | Slider / Sự kiện / Flash Sale; Gói nổi bật bán chạy; Card Giá, Giá giảm & `% Giảm` | Hero Multi-Slide Ken Burns + Banner **Seasonal Event / Flash Showcase** có đồng hồ đếm ngược thời gian thực lấy từ bảng `Voucher` trong PostgreSQL + nút copy mã giảm giá 1 chạm. Thẻ `PackageCard` hiển thị giá niêm yết (`price`), giá gốc gạch ngang (`originalPrice`) và huy hiệu `-X%` khi có khuyến mãi thật + nút tim lưu Wishlist. | `src/app/(public)/page.tsx`, `src/components/home/SeasonalEventBanner.tsx`, `src/components/packages/PackageCard.tsx` |
| **2. Product Detail (`/bang-gia/[slug]`)** | Chi tiết đầy đủ; Gói liên quan / Dịch vụ thường đặt cùng; Review & Rating | Hiển thị trọn bộ hạng mục bàn giao, giá & `% giảm`, nút **Đặt Gói Ngay / Thêm Vào Giỏ / Lưu Yêu Thích**, khối **Dịch Vụ Thường Đặt Cùng** (Cross-Sell Add-ons thêm 1 chạm vào giỏ), khối **Các Gói Dịch Vụ Liên Quan**, và **Đánh giá 1–5 sao** có điểm trung bình + form gửi đánh giá thực tế. | `src/app/(public)/bang-gia/[slug]/page.tsx`, `src/components/pricing/PackageDetailClient.tsx`, `src/app/api/packages/[slug]/reviews/route.ts` |
| **3. Search / Category (`/bang-gia`)** | Từ khóa, Danh mục, Sắp xếp, **≥ 05 thuộc tính lọc chuyên biệt** | Tích hợp tìm kiếm từ khóa thời gian thực, sắp xếp (Phổ biến / Giá tăng / Giá giảm) và **06 thuộc tính lọc chuyên biệt ngành cưới**: (1) Loại hình dịch vụ / Danh mục, (2) Khoảng ngân sách (`<10tr`, `10–20tr`, `20–35tr`, `>35tr`), (3) Thời lượng chụp (`Nửa ngày`, `1 ngày`, `2 ngày`), (4) Quy mô Ekip (`1 Máy`, `2 Máy + Quay phim`, `Full Ekip Cinema`), (5) Bối cảnh / Địa điểm (`Studio`, `Ngoại cảnh TP.HCM`, `Phim trường`, `Destination`), (6) Đặc quyền (`Đang giảm giá`, `Kèm file gốc`). | `src/components/pricing/BespokePricingAtelier.tsx` |
| **4. Cart & Checkout (`/checkout`)** | Đổi số lượng / Xóa; Voucher; Gợi ý dịch vụ bổ sung; Cập nhật tổng tiền | Giỏ dịch vụ bền vững (`CartContext` + `localStorage`) cho phép tăng/giảm số lượng, xóa hạng mục, gợi ý dịch vụ cộng thêm (Upsell Add-ons 1 chạm từ bảng `PackageAddon`), tính tự động phí vận chuyển/di chuyển theo vùng, kiểm tra mã `Voucher` trực tiếp qua `POST /api/vouchers/validate` và cập nhật tổng dự toán tức thì. | `src/context/CartContext.tsx`, `src/app/(public)/checkout/page.tsx`, `src/app/api/checkout/route.ts` |
| **5. Customer (`/tai-khoan`)** | Hồ sơ cá nhân; Đã xem / Đã đặt; Trạng thái đơn; Wishlist | Giao diện 4 tab đầy đủ: **Đơn Đặt Dịch Vụ** (tiến trình 4 bước xử lý + 4 bước giao nhận ấn phẩm), **Hồ Sơ Cá Nhân** (cập nhật tên, SĐT, địa chỉ, ngày cưới), **Yêu Thích (`Wishlist`)** lưu các gói dịch vụ để so sánh, và **Đã Xem (`Recently Viewed`)** tự động ghi nhận lịch sử xem chi tiết gói. | `src/app/(public)/tai-khoan/page.tsx`, `src/context/WishlistContext.tsx`, `src/app/api/customer/*` |
| **6. Admin (`/admin`)** | CRUD Gói/Danh mục/Voucher; Quản lý đơn; Thống kê doanh số bán chạy & Trạng thái đơn | 6 thẻ KPI (Doanh thu đã thanh toán, Tổng đơn & đơn chờ xử lý, Gói bán chạy nhất, Khách hàng & Leads, Thiệp cưới Online, Voucher), biểu đồ Doanh thu & Đơn hàng 6 tháng, bảng xếp hạng **Top gói bán chạy nhất** kèm **Phân bổ tỷ lệ trạng thái đơn** (`PENDING`, `PAID`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`). | `src/app/admin/page.tsx`, `src/components/admin/AdminAnalyticsCharts.tsx`, `src/app/admin/orders/page.tsx`, `src/app/admin/vouchers/page.tsx` |
| **7. UI/UX & Responsive** | Responsive Desktop `1440px` & Mobile `375px`; ≥ 03 hiệu ứng tương tác có mục đích UX | Thiết kế theo hệ thẩm mỹ **Quiet Luxury** (`#FAF7F2`, `#FDFBF7`, `#A68256`, `#1C1917`), co giãn chuẩn mobile-first, vùng chạm ≥ 44px, tâm lấy nét ảnh chân dung `object-[50%_18%]` và tích hợp 03 hiệu ứng tương tác phục vụ trực tiếp hành vi mua hàng. | Toàn bộ `src/components/**` |

---

## 2. Kiểm Kê ≥ 03 Hiệu Ứng Tương Tác Có Mục Đích UX Thực Tế

1. **Hiệu ứng 1 — Haute Couture Lightbox & Zoom/Swipe Gallery (`CouturePackageLightbox.tsx`):**
   - *Mục đích UX:* Khách hàng đặt dịch vụ ảnh cưới có nhu cầu kiểm tra kỹ độ sắc nét, nước ảnh, ánh sáng và chất liệu váy cưới trước khi ra quyết định chi tiêu giá trị cao.
   - *Cơ chế tương tác:* Chuyển ảnh mượt bằng `Framer Motion` (`crossfade + scale`), hỗ trợ kéo vuốt cảm ứng (`drag="x"`), phóng to soi chi tiết `1.75x` (1-Click Loupe / Double-Click), dải thumbnail tự động căn giữa và nút CTA đặt lịch ngay trong trình xem.

2. **Hiệu ứng 2 — Interactive Photobooth Film-Strip & Vinyl Player (`PhotoboothSilverTrayTemplate.tsx`):**
   - *Mục đích UX:* Nâng cao trải nghiệm cảm xúc cho phân hệ mở rộng **Thiệp Cưới Online**, giúp cặp đôi và khách mời cảm nhận chân thực giá trị độc bản của sản phẩm thay vì một trang văn bản tĩnh.
   - *Cơ chế tương tác:* Chuyển động vật lý nhả dải phim 3 ảnh từ khe máy ảnh kim loại cổ điển, hiệu ứng mở phong bì lụa hiển thị lịch trình & bản đồ, và đĩa than Vinyl xoay tròn đồng bộ với trình phát nhạc HTML5 `<audio>`.

3. **Hiệu ứng 3 — Real-Time Multi-Attribute Filtering, Upsell Cart & Live Countdown (`BespokePricingAtelier.tsx`, `checkout/page.tsx`, `SeasonalEventBanner.tsx`):**
   - *Mục đích UX:* Giảm ma sát trong quá trình so sánh 5 hạng gói dịch vụ và dự toán chi phí cưới — khách hàng nhận phản hồi tức thì (0ms) mà không phải tải lại trang.
   - *Cơ chế tương tác:* Lọc đồng thời 6 thuộc tính dịch vụ cưới, đồng hồ đếm ngược sự kiện mùa cưới cập nhật từng giây, nút thêm nhanh dịch vụ cộng thêm (Upsell) & cập nhật tức thì tạm tính, phí di chuyển theo khu vực và mức giảm từ Voucher.

---

## 3. Khả Năng Tương Thích Đa Thiết Bị (Responsive Design Audit)

- **Desktop (`1440px`):** Bố cục lưới tạp chí 12 cột, thanh điều hướng cố định có badge số lượng Giỏ dịch vụ (`Booking Bag`) và icon Hồ sơ khách hàng (`/tai-khoan`), bảng so sánh gói và biểu đồ Admin hiển thị song song 2 cột rộng rãi.
- **Mobile (`375px / 390px`):** Chuyển đổi sang bố cục 1 cột tối ưu vùng ngón cái (Thumb-Zone), thanh lọc danh mục vuốt ngang `overflow-x-auto`, thẻ đơn hàng Admin tự chuyển từ `<table>` sang dạng Card gọn gàng không tràn ngang (`overflow-x-clip`).
