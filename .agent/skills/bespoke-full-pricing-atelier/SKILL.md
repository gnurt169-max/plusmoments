---
name: bespoke-full-pricing-atelier
description: Quy chuẩn thiết kế UX/UI và chuyển đổi cho trang chi tiết Gói Dịch Vụ Cưới (/bang-gia) chuẩn Bespoke Full Pricing Atelier của plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt trang /bang-gia: Editorial Header & cam kết minh bạch, Sticky Tier Jump Bar điều hướng nhanh tới 5 gói + Bảng Đối Chiếu + FAQ, Hồ Sơ Tạp Chí cho từng gói (Editorial Dossier Showcase phân nhóm Nhân sự Ekip / Sản phẩm bàn giao / Đặc quyền hậu kỳ), Ma Trận So Sánh Toàn Diện có nút gạt Chỉ hiện điểm khác biệt, Quy Trình 4 Bước & Editorial FAQ, tâm lấy nét ảnh object-[50%_18%] và cơ chế tư vấn Bespoke không tự bịa giá số. Luôn phối hợp đồng bộ với bespoke-service-tiers-ui, editorial-luxury-ui và luxury-motion-design.
---

# Bespoke Full Pricing Atelier — Service Packages Detail Page Standard (`plusmoments.vn/bang-gia`)

Skill này chuẩn hóa toàn bộ kiến trúc nội dung, thị giác và luồng chuyển đổi cho trang chi tiết **Gói Dịch Vụ Cưới (`/bang-gia`)** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, biến `/bang-gia` thành một **Atelier Tư Vấn Toàn Diện** giải đáp mọi băn khoăn của dâu rể trước khi đặt lịch.

Luôn phối hợp đồng bộ với:
- Quy chuẩn lưới 3+2 & Kế thừa giá trị: **[.agent/skills/bespoke-service-tiers-ui/SKILL.md](../bespoke-service-tiers-ui/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nguyên Tắc Khác Biệt Giữa Trang Chủ (`/`) & Trang Chi Tiết (`/bang-gia`)

| Khía cạnh | Trang Chủ (`/`) — Teaser Showcase | Trang `/bang-gia` — Bespoke Full Pricing Atelier |
| :--- | :--- | :--- |
| **Mục tiêu UX** | Tạo ấn tượng đẳng cấp nhanh trong 5–10 giây, giới thiệu kiến trúc 3+2 | Cung cấp hồ sơ chi tiết từng gói, đối chiếu toàn diện & chốt lịch tư vấn |
| **Trình bày gói** | Lưới 2 tầng `3 Core + 2 Haute Couture`, quyền lợi cô đọng kế thừa | **Hồ Sơ Tạp Chí (Editorial Dossier)** phân nhóm rõ ràng + Sticky Jump Bar |
| **So sánh gói** | Bảng đối chiếu thu gọn dạng Accordion mở theo nhu cầu | **Ma Trận So Sánh Toàn Diện** luôn sẵn sàng + công tắc `Chỉ hiện điểm khác biệt` |
| **Xây dựng niềm tin** | Giới thiệu tổng quan thương hiệu | **Quy trình làm việc 4 bước**, cam kết minh bạch & **Editorial FAQ** chuyên sâu |

---

## 2. Kiến Trúc 5 Chương Của Trang `/bang-gia`

### Chương 1 — Editorial Header & Triết Lý Thiết Kế Gói Riêng
- Nền kem lụa ấm `#FAF7F2`, căn giữa thoáng đạt (`pt-28 md:pt-36 pb-14`):
  - **Eyebrow vàng đồng:** `✦ BESPOKE WEDDING ATELIER • PLUSMOMENTS` (`11px`, `uppercase tracking-[0.24em]`, `#A68256`).
  - **Tiêu đề Display Serif `<h1>`:** Thanh thoát, cỡ chữ `text-3xl sm:text-5xl lg:text-6xl`, `font-normal leading-[1.12]`, màu `#1C1917`.
  - **Cam kết minh bạch 3 trụ cột** (đặt trên dải viền mảnh `border-y border-[#A68256]/22`):
    1. **Minh Bạch Ekip & Hạng Mục** — Rõ ràng số máy chụp, máy quay và sản phẩm bàn giao.
    2. **Không Phát Sinh Chi Phí Ẩn** — Mọi điều khoản thống nhất rõ trước ngày thực hiện.
    3. **Tùy Biến Theo Lịch Trình Riêng** — Linh hoạt cho Lễ Vu Quy, Lễ Thành Hôn, Tiệc Báo Hỷ & Ngoại Cảnh.

### Chương 2 — Thanh Điều Hướng Neo Nhanh (Sticky Tier Jump Bar)
- Thanh kính mờ nhẹ (`sticky top-[68px] md:top-[76px] z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-y border-[#A68256]/20`) trượt ngang mượt trên mobile (`overflow-x-auto scrollbar-none`):
  - Liệt kê các nút neo nhanh tới từng gói theo đúng thứ tự từ DB (`CLASSIC`, `BASIC`, `DELUXE`, `LUXURY` kèm chấm vàng `✦`, `PREMIUM`), ngăn cách bằng đường kẻ dọc mảnh với 2 điểm neo cuối: **`Bảng Đối Chiếu Quyền Lợi`** (`#so-sanh-quyen-loi`) và **`Câu Hỏi Thường Gặp`** (`#faq-cuoi`).
  - Hỗ trợ trạng thái active theo mục đang xem (IntersectionObserver) và cuộn mượt `scroll-mt-36` để không bị Navbar & Jump Bar che khuất tiêu đề gói.

### Chương 3 — Trình Diễn Từng Gói Dạng Hồ Sơ Tạp Chí (Editorial Dossier Showcase)
- Thay vì nhồi nhét tất cả vào thẻ nhỏ, mỗi gói dịch vụ được trình bày như một **Hồ Sơ Ấn Phẩm (Dossier Card)** rộng rãi (`max-w-6xl mx-auto`, xen kẽ ảnh trái/phải theo nhịp tạp chí trên Desktop):
  - **Khung Ảnh Đại Diện (`aspect-[4/5]` hoặc `aspect-[4/3]`):** Bắt buộc dùng tâm lấy nét khuôn mặt **`object-cover object-[50%_18%]`** (tuyệt đối không cắt đầu nhân vật), gắn đúng huy hiệu **`✦ SIGNATURE`** cho gói chủ lực **`LUXURY`** (và **`★ HAUTE COUTURE`** cho **`PREMIUM`**, tuyệt đối không gắn nhầm vào `BASIC`).
  - **Định Vị Đối Tượng Phù Hợp Nhất:** Một dòng dẫn bằng font Serif nghiêng màu `#A68256` (VD: *"Dành cho lễ cưới ấm cúng tại tư gia & sảnh tiệc tinh gọn"*, *"Dành cho lễ Vu Quy – Thành Hôn trọn ngày chuẩn điện ảnh"*...).
  - **Phân Nhóm Quyền Lợi Rõ Ràng (3 Nhóm Chuyên Biệt):** Tự động phân loại toàn bộ quyền lợi thật từ database (`highlightPoints` + `inclusions` + `deliverables`) vào 3 cột/nhóm dễ đọc:
    1. **`Nhân Sự & Thiết Bị Ekip`** (máy chụp truyền thống, máy phóng sự, máy quay phim, flycam, stylist/makeup...).
    2. **`Sản Phẩm Bàn Giao`** (album photobook thiết kế riêng, ảnh cổng pha lê/khung gỗ, file gốc & file chỉnh màu, phim highlight/full...).
    3. **`Đặc Quyền Hậu Kỳ & Trải Nghiệm`** (chỉnh màu điện ảnh riêng, quyền chọn nhạc dựng phim, thiệp cưới online, tư vấn kịch bản ánh sáng...).
    *(Nếu một nhóm không có mục tương ứng trong dữ liệu thật của gói, ẩn gọn nhóm đó — tuyệt đối không tự bịa thêm hạng mục giả.)*
  - **CTA Tư Vấn Điền Sẵn Gói:**
    - Nút chính: **`Nhận Báo Giá & Lịch Trình Gói [Tên Gói] ✦`** (mở `ConsultationModal` điền sẵn `defaultPackage = pkg.name`).
    - Nút phụ tinh tế: **`Chat Zalo Tư Vấn Gói Này`** (mở `https://zalo.me/0901577993` hoặc `settings.zaloUrl` động từ CMS).

### Chương 4 — Ma Trận So Sánh Toàn Diện (`#so-sanh-quyen-loi`)
- Trình bày mở sẵn (hoặc full-width nổi bật trên `#FDFBF7` viền `#A68256/25`) đối chiếu toàn bộ `TIER 01` → `TIER 05` theo các tiêu chí thực tế từ database (máy chụp truyền thống, máy phóng sự, máy quay phim, photobook, quyền chọn nhạc & hậu kỳ...):
  - **Công tắc lọc nhanh **`Chỉ hiện điểm khác biệt`** (Show Differences Only Toggle):** Khi bật, ẩn ngay các tiêu chí giống nhau ở tất cả mọi gói và chỉ giữ lại các dòng tạo ra sự khác biệt nâng cấp — giúp dâu rể quyết định gói phù hợp chỉ trong 10 giây!
  - Đánh dấu trực quan **`✓`** (có bao gồm) và **`✦ Nâng cấp`** (điểm vượt trội mới xuất hiện tại bậc gói đó), cột **`LUXURY — SIGNATURE`** được phủ nền Champagne nhẹ `#F7F0E4/80`.
  - Trên Mobile (`< 768px`): giữ bộ chọn **Đối Đầu 2 Gói** không phải cuộn ngang khó đọc.

### Chương 5 — Quy Trình Làm Việc 4 Bước & Editorial FAQ (`#faq-cuoi`)
- **Quy Trình 4 Bước Tinh Gọn (Nền Warm Sand `#F3EDE4`):**
  1. **`01 • Tư Vấn Concept & Lịch Trình`** — Lắng nghe câu chuyện, chốt timeline Vu Quy / Thành Hôn / Ngoại cảnh và bảng ánh sáng riêng.
  2. **`02 • Chuẩn Bị Trang Phục & Kịch Bản`** — Đồng hành thử váy cưới, gợi ý layout makeup và phân công ekip nhiếp ảnh – quay phim.
  3. **`03 • Ghi Hình & Bắt Trọn Cảm Xúc`** — Tác nghiệp tinh tế, không gượng gạo, dẫn dắt tự nhiên xuyên suốt ngày trọng đại.
  4. **`04 • Hậu Kỳ Thủ Công & Bàn Giao Ấn Phẩm`** — Chỉnh màu từng khung hình, gửi cổng chọn ảnh proofing trực tuyến và hoàn thiện Photobook/Film chuẩn lưu trữ dài lâu.
- **Giải Đáp Thắc Mắc (Editorial FAQ Accordion):**
  - Ưu tiên lấy câu hỏi thật từ bảng `PricingFaq` trong database (kèm fallback các câu hỏi cốt lõi nhất của dâu rể như: *Chính sách di chuyển ngoại tỉnh*, *Quy trình đặt cọc giữ lịch*, *Thời gian bàn giao file & Photobook*, *Khả năng nâng cấp thêm máy/giờ chụp linh hoạt*).
  - Đóng mở mượt bằng Framer Motion `LUXURY_EASE`, không đổ bóng gắt.

---

## 3. Kỷ Luật Thương Hiệu, Giá & Ảnh Cưới

- **Zero Fabricated Pricing:** Tuyệt đối **KHÔNG** tự bịa bảng giá số hay khuyến mãi `%` trên giao diện công khai; giữ chuẩn **Bespoke Consultation** dẫn về form tư vấn có điền sẵn tên gói hoặc Zalo Concierge (`0901 577 993` / `settings.zaloUrl`).
- **Portrait-Safe Images:** 100% ảnh đại diện gói dịch vụ và ảnh minh họa sử dụng **`object-cover object-[50%_18%]`** (tuyệt đối không dùng `object-center`).
- **Dữ liệu thật 100%:** Toàn bộ gói dịch vụ, hình ảnh, danh mục và FAQ lấy từ PostgreSQL (`getCachedPackages`, `PricingFaq`, `SystemSetting`).

---

## 4. Checklist Kiểm Duyệt Trang `/bang-gia`

- [ ] Có Editorial Header với cam kết minh bạch ekip, không chi phí ẩn, tùy biến linh hoạt.
- [ ] Có **Sticky Tier Jump Bar** neo mượt tới từng gói (`CLASSIC` → `PREMIUM`), `Bảng Đối Chiếu Quyền Lợi` và `Câu Hỏi Thường Gặp`.
- [ ] Mỗi gói hiển thị dạng **Editorial Dossier** rộng rãi (ảnh `object-[50%_18%]`, dòng *"Dành cho..."*, quyền lợi phân nhóm Nhân sự Ekip / Sản phẩm bàn giao / Đặc quyền hậu kỳ, nút `Nhận Báo Giá & Lịch Trình Gói [Tên Gói] ✦`).
- [ ] Huy hiệu `✦ SIGNATURE` đặt chuẩn tại `LUXURY` (không đặt nhầm ở `BASIC`).
- [ ] Ma Trận So Sánh Toàn Diện có nút gạt **`Chỉ hiện điểm khác biệt`**, phân biệt `✓` và `✦ Nâng cấp`, hỗ trợ Mobile đối đầu 2 gói.
- [ ] Có khối **Quy Trình Làm Việc 4 Bước** & **Editorial FAQ** accordion mượt mà.
- [ ] Không tự bịa giá số; bấm CTA tự động điền sẵn tên gói vào modal tư vấn hoặc dẫn Zalo Concierge.
