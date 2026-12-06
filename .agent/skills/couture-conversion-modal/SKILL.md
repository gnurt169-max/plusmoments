---
name: couture-conversion-modal
description: Quy chuẩn thiết kế giao diện và chuyển động cho các cửa sổ tư vấn cao cấp (Post-Album Lookbook Modal, Consultation Concierge Modal) chuẩn Haute Couture trên plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt modal tư vấn: chuyển động framer-motion AnimatePresence mượt mà (backdrop kính mờ ấm #1C1917/55, thẻ trồi nhẹ y:24->0 scale 0.97->1 với cubic-bezier [0.22,1,0.36,1], staggerChildren 0.06), không thanh cuộn thô trên Desktop (Zero-Scrollbar Editorial Card), bố cục Split Visual Concierge 40:60 (Cột trái ảnh bộ sưu tập vừa xem chuẩn object-[50%_18%], Cột phải biểu mẫu tinh gọn 4 trường cốt lõi + ghi chú gập mở), bảng màu kem ngà #FDFBF7 & vàng đồng #A68256, nút CTA ánh kim shimmer, cấm màu cam gạch gắt / cấm chữ giảm giá số tiền thô và chỉ dùng duy nhất 1 ký hiệu ✦. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và luxury-motion-design.
---

# Couture Conversion Modal — Haute Couture Post-Album Concierge & Motion Design (`plusmoments.vn`)

Skill này chuẩn hóa kiến trúc thị giác, trải nghiệm chuyển đổi không xâm lấn và biên đạo chuyển động (`framer-motion`) cho toàn bộ hệ thống **Cửa sổ Tư vấn Cao cấp (Post-Album Lookbook Concierge Modal & Consultation Modal)** trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nghệ Thuật Chuyển Động Mượt Mà (Haute Couture Motion Choreography)

### 1.1. Cấm Bật Pop-up Đột Ngột — Chuẩn `AnimatePresence` + Cubic-Bezier Điện Ảnh
Mọi cửa sổ tư vấn phải được gói trong `<AnimatePresence>` của `framer-motion` (và render qua React Portal `createPortal(..., document.body)` để tránh bị cắt bởi `overflow-hidden` của container cha):

1. **Lớp nền phủ kính mờ ấm (Warm Frosted Backdrop):**
   - Màu & kính mờ: `bg-[#1C1917]/55 backdrop-blur-md`
   - Chuyển động:
     ```tsx
     initial={{ opacity: 0 }}
     animate={{ opacity: 1 }}
     exit={{ opacity: 0 }}
     transition={{ duration: 0.35, ease: 'easeOut' }}
     ```

2. **Thẻ nội dung trồi nhẹ từ dưới lên kèm độ mở tinh tế (Editorial Card Entrance):**
   - Chuyển động:
     ```tsx
     initial={{ opacity: 0, y: 24, scale: 0.97 }}
     animate={{ opacity: 1, y: 0, scale: 1 }}
     exit={{ opacity: 0, y: 16, scale: 0.98 }}
     transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
     ```

3. **Nhịp xuất hiện tuần tự bên trong (`staggerChildren: 0.06`):**
   - Các nhóm phần tử trong cột biểu mẫu (Eyebrow → Tiêu đề Serif → 4 trường nhập liệu → Nút CTA) xuất hiện nối tiếp nhẹ nhàng, không giật cục:
     ```tsx
     const formContainerVariants = {
       hidden: { opacity: 0 },
       visible: {
         opacity: 1,
         transition: { staggerChildren: 0.06, delayChildren: 0.08 },
       },
     };

     const formItemVariants = {
       hidden: { opacity: 0, y: 10 },
       visible: {
         opacity: 1,
         y: 0,
         transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
       },
     };
     ```

### 1.2. Zero-Scrollbar Editorial Card (Vừa Khít 1 Màn Hình)
- **Trên Desktop (`>= 768px`):** Thiết kế mật độ padding và khoảng cách gọn gàng (`max-w-[820px]`, chiều cao thực tế `<= 580px`) để toàn bộ cửa sổ nằm trọn trong 1 khung nhìn mà **không xuất hiện thanh scrollbar thô ở mép phải**.
- **Trên màn hình nhỏ / Mobile (`< 768px`):** Giới hạn `max-h-[92dvh] overflow-y-auto scrollbar-none` (ẩn thanh cuộn thô nhưng vẫn cuộn mượt bằng ngón tay khi bàn phím ảo bật lên), hỗ trợ khóa cuộn nền (`document.body.style.overflow = 'hidden'`), phím `Escape` để đóng và bấm vùng chạm nút đóng `>= 44x44px`.

---

## 2. Bố Cục 2 Cột Trình Diễn (Split Visual Concierge Layout)

### 2.1. Desktop (`md:grid-cols-12` — Tỷ Lệ 40% : 60%)
1. **Cột Trái (`md:col-span-5` ~ 40% chiều rộng — Dải Ảnh Ký Ức Bộ Sưu Tập):**
   - Hiển thị **chính bức ảnh đại diện của Album / Lookbook** mà khách vừa xem xong (hoặc ảnh Editorial chủ lực của PlusMoments nếu mở từ trang khác).
   - Bắt buộc áp dụng tâm lấy nét chống cắt đầu: `w-full h-full object-cover object-[50%_18%]`.
   - Phủ lớp chuyển sắc dịu ở chân ảnh (`bg-gradient-to-t from-[#1C1917]/85 via-[#1C1917]/25 to-transparent`) để nổi bật chữ trắng kem tinh tế:
     - Nhãn nhỏ: `✦ LOOKBOOK INSPIRATION`
     - Tên bộ sưu tập khách đang xem (Font Serif)
     - Lời nhắn cảm xúc: *"Lưu giữ trọn vẹn chất thơ này cho ngày trọng đại của hai bạn"*

2. **Cột Phải (`md:col-span-7` ~ 60% chiều rộng — Biểu Mẫu Tư Vấn Tinh Gọn 4 Trường Cốt Lõi):**
   - Giảm tối đa tải nhận thức — chỉ hiển thị **4 trường quan trọng nhất** trên 1 khung nhìn thoáng sạch:
     1. **Họ Tên Dâu & Rể** (VD: *Minh Anh & Quốc Bảo*)
     2. **Số Điện Thoại / Zalo** (ưu tiên input `type="tel"` hỗ trợ bàn phím số trên mobile)
     3. **Ngày Dự Kiến Cưới** (gọn nhẹ, không bắt buộc cứng nếu khách chưa chốt ngày)
     4. **Concept / Bộ Sưu Tập Đang Xem** (tự động điền sẵn tên Album/Concept khách vừa xem, cho phép sửa nhẹ nếu muốn)
   - **Ghi chú mở rộng tùy chọn (Progressive Disclosure):** Một nút chữ mảnh tinh tế (`+ Thêm ghi chú / mong muốn riêng`) giúp khách có thể mở thêm ô `<textarea>` khi cần, mặc định đóng để giữ form siêu gọn không tràn chiều cao.

### 2.2. Mobile (`< 768px` — Gọn Nhẹ & Thumb-Zone Friendly)
- Thay cột ảnh trái bằng một **dải ảnh đầu thẻ gọn gàng** (`h-32 sm:h-36 w-full` với `object-cover object-[50%_18%]`) hiển thị ảnh bộ sưu tập kèm tên album tinh tế.
- Biểu mẫu 1 cột thoáng mắt, các ô input có chiều cao tối thiểu `44px`, padding đáy an toàn `pb-[max(1.25rem,env(safe-area-inset-bottom))]`.

---

## 3. Kỷ Luật Bảng Màu, Micro-Copy & Ngôn Từ Thương Hiệu PlusMoments

### 3.1. Hệ Màu Haute Couture Quiet Luxury
- **Nền thẻ chính:** Kem ngà ấm **`#FDFBF7`** (tuyệt đối không dùng trắng chói `#FFFFFF` phẳng hay viền xám lạnh).
- **Viền mảnh:** Chỉ vàng đồng hairline **`border border-[#A68256]/30`**, bóng đổ sang trọng nhẹ `shadow-[0_32px_90px_rgba(28,25,23,0.28)]`.
- **Nút CTA chính:**
  - Nền nhung trầm **`#1C1917`** (chữ `#FAF7F2`) hoặc vàng đồng ánh kim **`#A68256`** (hover `#8E6D45`).
  - Hiệu ứng ánh sáng lướt nhẹ (**Champagne Shimmer**) qua nút khi hover (`before:` gradient trắng/vàng đồng trượt mượt bằng GPU `transform`).
  - Mọi nút phụ (đóng modal, mở ghi chú) bắt buộc gắn `type="button"` theo chuẩn an toàn React form.

### 3.2. Kỷ Luật Ngôn Từ & Ký Hiệu (Strict Brand Restraint)
- **Cấm tuyệt đối** màu cam gạch gắt (`bg-orange-500`, `bg-orange-600`), đỏ rực khuyến mãi, hay bất kỳ dòng chữ giảm giá số tiền thô nào (VD: cấm *"Giảm ngay 2.000.000Đ"*, *"Ưu đãi sốc -30%"*, *"Đăng ký ngay kẻo lỡ"*).
- **Dùng duy nhất 1 ký hiệu `✦` tinh tế** ở nhãn dẫn dắt (Eyebrow) — **cấm tuyệt đối** lặp biểu tượng rườm rà như `✨ ✦` hoặc nhồi nhiều emoji.
- **Lời mời Bespoke thanh lịch:** Dùng ngôn ngữ chăm sóc riêng tư (*"Đặt Lịch Tư Vấn Riêng Tư"*, *"Nhận Gợi Ý Concept & Lịch Trống Từ Ekip PlusMoments"*, *"Gửi Yêu Cầu Tư Vấn"*).

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Framer Motion `AnimatePresence`:** Backdrop kính mờ ấm `bg-[#1C1917]/55 backdrop-blur-md` (`0.35s`), thẻ trồi `y: 24 -> 0`, `scale: 0.97 -> 1` (`0.45s`, `ease: [0.22, 1, 0.36, 1]`), nội dung bên trong `staggerChildren: 0.06`.
- [ ] **Zero-Scrollbar trên Desktop:** Toàn bộ modal hiển thị trọn vẹn trong 1 khung nhìn Desktop không có thanh cuộn thô; Mobile dùng `scrollbar-none` mượt mà.
- [ ] **Split 40:60 với ảnh thật bộ sưu tập:** Cột trái hiển thị ảnh Album/Lookbook vừa xem chuẩn `object-[50%_18%]` kèm tên bộ sưu tập và lời nhắn cảm xúc.
- [ ] **Biểu mẫu 4 trường cốt lõi + Ghi chú gập mở:** Tự động điền sẵn Concept/Album đang xem; không nhồi 7–8 ô nhập liệu gây ngợp.
- [ ] **Thuần Quiet Luxury:** Nền `#FDFBF7`, viền `border-[#A68256]/30`, CTA `#1C1917` hoặc `#A68256` có shimmer, không màu cam gạch, không giảm giá số tiền thô, chỉ 1 ký hiệu `✦`.
- [ ] **Tương tác an toàn:** Render qua Portal (`createPortal`), khóa scroll body khi mở, hỗ trợ phím `Escape`, mọi nút không submit đều có `type="button"`.
