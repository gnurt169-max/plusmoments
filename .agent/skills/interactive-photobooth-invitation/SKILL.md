---
name: interactive-photobooth-invitation
description: Quy chuẩn thiết kế và triển khai mẫu thiệp cưới điện tử tương tác cao cấp "Noir Photobooth & Silver Tray" cho plusmoments.vn (/thiep-cuoi/[slug]). Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt trải nghiệm thiệp 2 màn điện ảnh bằng Framer Motion: Màn 1 Máy ảnh lấy liền cổ điển kim loại phay xước (Vintage Brushed-Steel Photobooth Machine trên nền đen nhung #0B0A0A với hiệu ứng flash dịu, thẻ SAVE THE DATE, bảng đinh tán PHOTOS DELIVERED HERE ▼ và trục lăn đôi nhả dải phim 3 khung hình đen trắng trượt mượt kèm nút TAP TO JOIN US / MỞ THIỆP MỜI) và Màn 2 Khay bạc hoàng gia chạm khắc cổ điển (Ornate Silver Tray bày trí Phong bì lụa trắng mở thiệp chính thức Lễ Gia Tiên/Tiệc Cưới/Bản đồ/Dresscode, Đĩa than Vinyl xoay tròn kèm kim đĩa than phát nhạc nền, Dải phim 3 ảnh bấm phóng to và nút XÁC NHẬN THAM DỰ & GỬI LỜI CHÚC mở modal RSVP). Luôn phối hợp đồng bộ với editorial-luxury-ui, luxury-motion-design, mobile-luxury-ux và bespoke-wedding-invitation.
---

# Interactive Photobooth Invitation — "Noir Photobooth & Silver Tray" Standard (`plusmoments.vn`)

Skill này chuẩn hóa thiết kế thị giác, biên đạo chuyển động (`framer-motion`) và kiến trúc tương tác cho mẫu thiệp cưới điện tử cao cấp **"Noir Photobooth & Silver Tray"** trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Quy chuẩn thiệp cưới điện tử: **[.agent/skills/bespoke-wedding-invitation/SKILL.md](../bespoke-wedding-invitation/SKILL.md)**

---

## 1. Cấu Trúc Trải Nghiệm Tương Tác 2 Màn Điện Ảnh (`Framer Motion`)

Toàn bộ trải nghiệm chuyển giữa Màn 1 và Màn 2 được điều phối bằng `<AnimatePresence mode="wait">` với đường cong gia tốc chuẩn **`LUXURY_EASE = [0.22, 1, 0.36, 1]`** (cấm dùng spring bật nảy hoạt hình).

### 1.1. Màn 1 — Máy Ảnh Lấy Liền Cổ Điển (`Vintage Brushed-Steel Photobooth Machine`)
- **Không gian nền:** Đen nhung sâu lắng **`#0B0A0A`** kèm họa tiết chìm tinh tế (subtle radial vignette + grain / damask pattern opacity `0.04–0.06`), chiều cao tối thiểu `min-h-[100dvh]` căn giữa gọn gàng.
- **Đầu màn (Header Typography):**
  - Eyebrow thanh mảnh: **`WE ARE GETTING MARRIED!`** (`text-[10px] sm:text-xs uppercase tracking-[0.28em] text-[#D4B996]`).
  - Tên cô dâu & chú rể bằng font Script thư pháp bay bổng hoặc Serif nghiêng sang trọng (`text-3xl sm:text-5xl text-[#FAF7F2]`).
- **Thân máy ảnh kim loại phay xước (Brushed Stainless Steel / Chrome Metallic):**
  - Dựng sắc nét hoàn toàn bằng **CSS Metallic Gradients + SVG** (hiệu ứng ánh kim phay xước ngang, viền vát nổi sáng-tối, ốc đinh tán 4 góc), chia thành **2 khoang cân đối**:
  1. **Khoang Trái — Màn Hình & Bảng Đinh Tán:**
     - Khung màn hình chính hiển thị ảnh cặp đôi (bắt buộc **`object-cover object-[50%_18%]`** chống cắt đầu).
     - Sau `0.9s` xuất hiện hiệu ứng **nháy đèn flash dịu** (`opacity: 0 -> 0.85 -> 0`, `0.35s`, tự tắt nếu `prefers-reduced-motion`) rồi chuyển mượt sang tấm thiệp **`SAVE THE DATE — {Ngày Cưới}`**.
     - Bên dưới khung màn hình gắn bảng kim loại khắc chìm có 2 đinh tán tròn: **`PHOTOS DELIVERED HERE ▼`**.
  2. **Khoang Phải — Khe Nhả Ảnh & Dải Phim 3 Khung Hình Đen Trắng (`B&W Film Strip`):**
     - Miệng khe nhả ảnh có **trục lăn đôi màu đen bóng** (`bg-gradient-to-b from-[#2A2A2A] via-[#0D0D0D] to-[#222]`).
     - Tự động **in/nhả dải phim Photobooth 3 khung hình đen trắng** (`grayscale contrast-[1.08]`, ảnh bên trong chuẩn `object-cover object-[50%_18%]`) trượt mượt từ trên xuống dưới ra khỏi khe (`initial={{ y: '-105%', opacity: 0.2 }}` → `animate={{ y: '0%', opacity: 1 }}`, `duration: 1.5s`, `ease: [0.22, 1, 0.36, 1]`).
     - Đáy dải phim in chữ ký tinh tế: **`Our Forever Begins — {Tên Dâu & Rể}`**.
- **Nút chuyển màn:** Ngay khi dải phim trượt xong (`onAnimationComplete` hoặc delay `1.6s`), nút hành động viền mảnh sang trọng **`TAP TO JOIN US`** / **`MỞ THIỆP MỜI`** (`border border-[#D4B996]/60 bg-[#141210]/70 hover:bg-[#A68256] text-[#FAF7F2] rounded-full min-h-[44px]`) hiện lên mượt mà.

### 1.2. Màn 2 — Khay Bạc Hoàng Gia & Đĩa Than Phát Nhạc (`Ornate Silver Tray & Vinyl Record`)
- **Chuyển cảnh & Nền:** Chuyển mượt từ Màn 1 sang nền ảnh cưới đen trắng làm mờ nghệ thuật (`grayscale blur-md scale-105 opacity-30` trên nền `#0E0D0D`) tạo chiều sâu như bàn tiệc ánh nến.
- **Khay Bạc Chạm Khắc Hoa Văn Cổ Điển (Ornate Silver Tray):**
  - Đặt ở trung tâm bằng khung viền kim loại bạc ánh xước & hoa văn góc chạm khắc SVG tinh tế (`linear-gradient` bạc xước `#E5E5E5 → #B8B8B8 → #F2F2F2 → #9A9A9A`, lòng khay bóng mờ tinh tế), bày trí **3 vật phẩm tương tác thực**:
  1. **Phong Bì Lụa Trắng (`Save the Date Envelope`):**
     - Chất liệu giấy lụa trắng ngà (`#FAF7F2`), in tên địa điểm, ngày cưới và **con dấu sáp / monogram chữ cái đầu của cặp đôi** (VD: `M & B`).
     - Chạm vào phong bì để mở **Modal / Sheet Thiệp Mời Chính Thức** hiển thị đầy đủ:
       * Lịch trình **Lễ Gia Tiên** & **Tiệc Cưới Nhà Hàng** (giờ, ngày Dương lịch & Âm lịch, địa chỉ).
       * Nút **Chỉ Đường Google Maps** (`target="_blank"`).
       * **Dresscode** (bảng màu trang phục khách mời) và câu chuyện tình yêu ngắn.
  2. **Đĩa Than Vinyl Đen Bóng (`Tap To Play Our Song`):**
     - Đĩa than đen bóng nhiều rãnh đồng tâm (`repeating-radial-gradient`), nhãn tâm đĩa in tên cặp đôi / ảnh nhỏ, kèm nhãn hướng dẫn nhỏ **`TAP TO PLAY OUR SONG`**.
     - Chạm trực tiếp vào đĩa than để **bật/tắt nhạc nền đám cưới** (dùng `HTMLAudioElement` kích hoạt trực tiếp từ thao tác người dùng để tương thích 100% chính sách autoplay của iOS Safari & Chrome Mobile).
     - Khi đang phát nhạc: đĩa xoay tròn mượt mà (`animate-[spin_8s_linear_infinite]`) và **kim đĩa than (tonearm)** xoay gạt nhẹ vào rãnh đĩa (`rotate-0` → `rotate-[24deg]`, `transition-transform duration-700`).
  3. **Dải Phim Photobooth 3 Khung Hình (Interactive Film Strip):**
     - Đặt nghiêng nghệ thuật (`rotate-[4deg]` / `hover:rotate-0`) ở cạnh phải khay bạc.
     - Bấm vào bất kỳ khung ảnh nào trong 3 ảnh để mở **trình xem phóng to toàn màn hình (Lightbox)** sắc nét.
- **Khu vực chuyển đổi dưới khay bạc:**
  - Lời mời chân thành, ấm áp (hỗ trợ cá nhân hóa tên khách mời qua query `?guest=`) kèm nút hành động nổi bật: **`XÁC NHẬN THAM DỰ & GỬI LỜI CHÚC`** (mở trực tiếp Modal RSVP & Sổ lưu bút kết nối API `/api/invitations/[slug]/rsvp` của PlusMoments, cùng tùy chọn Hộp Mừng Cưới tinh tế dạng modal nếu cặp đôi bật).
  - Chân trang giữ chữ ký thương hiệu tinh tế: *Crafted by PlusMoments Atelier*.

---

## 2. Tùy Biến 100% Cho Từng Cặp Đôi & Tối Ưu Mobile First

### 2.1. Dữ Liệu Động Từ Database + Mặc Định Xem Trước Sắc Nét
- Toàn bộ nội dung và media của mẫu **"Noir Photobooth & Silver Tray"** phải nhận động từ dữ liệu thiệp của cặp đôi (không hardcode cố định cho 1 cặp đôi):
  - **5 vị trí ảnh:** `photoboothPhotos[3]` (3 ảnh dải phim), `heroPhoto` (ảnh chính màn hình máy ảnh), `backgroundPhoto` (ảnh nền Màn 2). Tất cả ảnh phải áp dụng tâm lấy nét **`object-[50%_18%]`** để không cắt đầu cô dâu chú rể.
  - **Thông tin sự kiện:** `groomName`, `brideName`, `weddingDate`, `venueName`, `venueAddress`, `mapUrl`, `ceremonyTime`, `receptionTime`, `dressCodeColors`, `invitationMessage`, `musicUrl`, `guestName` (từ `?guest=`).
  - **Bộ dữ liệu mẫu mặc định (Preview Fallback):** Khi cặp đôi chưa tải đủ 3 ảnh photobooth hoặc đang xem bản mẫu, tự động lấy ảnh cưới thật từ kho Album CMS của PlusMoments (tuân thủ Zero-Fake-Image Policy — không dùng ảnh stock giả).

### 2.2. Responsive & Mobile-First (`360px` – `430px`)
- Khung **Vintage Photobooth Machine** (Màn 1) và **Ornate Silver Tray** (Màn 2) phải tự co giãn mượt theo tỷ lệ màn hình trên mọi kích thước điện thoại từ **`360px` đến `430px`** cũng như Tablet/Desktop:
  - Container bao ngoài gắn `overflow-x-clip w-full max-w-full` để tuyệt đối không phát sinh thanh cuộn ngang.
  - Khung Photobooth dùng bố cục linh hoạt (`max-w-[420px] sm:max-w-[540px] w-full mx-auto`), đảm bảo 2 khoang vẫn sắc nét và không bị bóp méo chữ trên màn `360px`.
  - Mọi vật phẩm tương tác (nút `TAP TO JOIN US`, Phong bì, Đĩa than, từng khung dải phim, nút `XÁC NHẬN THAM DỰ`) đều là thẻ `<button type="button">` với `aria-label` rõ ràng và vùng chạm tối thiểu `>= 44x44px`.
  - Áp dụng padding an toàn tai thỏ & thanh cử chỉ iOS/Android (`env(safe-area-inset-top)`, `env(safe-area-inset-bottom)`).

---

## 3. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Màn 1 Photobooth chuẩn cổ điển:** Nền đen nhung `#0B0A0A`, tiêu đề `WE ARE GETTING MARRIED!` + tên cặp đôi font Script/Serif, khung kim loại phay xước 2 khoang, khoang trái có ảnh `object-[50%_18%]` + flash dịu + chuyển sang `SAVE THE DATE` + bảng đinh tán `PHOTOS DELIVERED HERE ▼`, khoang phải có trục lăn đôi nhả dải phim 3 ảnh B&W trượt mượt + chữ ký đáy `Our Forever Begins — {Tên Dâu & Rể}` + nút `TAP TO JOIN US` / `MỞ THIỆP MỜI`.
- [ ] **Màn 2 Silver Tray & Vinyl tương tác thực:** Nền ảnh cưới B&W mờ nghệ thuật, Khay bạc chạm khắc cổ điển ở giữa với đủ 3 vật phẩm tương tác: (1) Phong bì lụa trắng mở Thiệp chính thức (Gia Tiên, Tiệc Cưới, Bản đồ, Dresscode), (2) Đĩa than Vinyl bấm bật/tắt nhạc nền + xoay tròn + kim đĩa than gạt rãnh, (3) Dải phim 3 ảnh đặt nghiêng bấm mở Lightbox phóng to.
- [ ] **RSVP & Sổ Lưu Bút tích hợp:** Nút `XÁC NHẬN THAM DỰ & GỬI LỜI CHÚC` phía dưới khay bạc kết nối trực tiếp modal RSVP của PlusMoments; hỗ trợ `?guest=` cá nhân hóa tên khách mời.
- [ ] **100% Dữ liệu động & Mobile-First (`360px–430px`):** Không tràn ngang (`overflow-x-clip`), không cắt đầu ảnh (`object-[50%_18%]`), tôn trọng `prefers-reduced-motion`, mọi nút tương tác dùng `type="button"` và vùng chạm `>= 44px`.
