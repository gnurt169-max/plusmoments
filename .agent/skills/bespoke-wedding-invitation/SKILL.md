---
name: bespoke-wedding-invitation
description: Quy chuẩn thiết kế Thiệp Cưới Điện Tử Cao Cấp (Bespoke Digital Wedding Invitation) chuẩn Haute Couture dành riêng cho plusmoments.vn (/thiep-cuoi/[slug]). Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt trải nghiệm mở phong bì niêm phong sáp 3D (Wax-Seal Envelope), cá nhân hóa tên khách (?guest=), đĩa than nhạc nền, 4 chủ đề giấy mỹ thuật (Silk & Champagne, Imperial Crimson, Noir Velvet, Botanical Sage), cấu trúc 7 chương kể chuyện, RSVP, hộp mừng cưới tinh tế dạng modal và chữ ký thương hiệu PlusMoments. Luôn phối hợp đồng bộ với editorial-luxury-ui và luxury-motion-design.
---

# Bespoke Wedding Invitation — Haute Couture Digital Invitation Standard (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ trải nghiệm thị giác, chuyển động và tương tác cho tính năng **Thiệp Cưới Điện Tử Cao Cấp (`/thiep-cuoi/[slug]`)** của **PlusMoments Wedding Pictures & Films**, mang cảm giác trang trọng như cầm trên tay một tấm thiệp giấy mỹ thuật in ép kim thực thụ.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**
- Trưng bày ảnh cưới Zero-Crop & Cinema Lightbox: **[.agent/skills/luxury-album-exhibition/SKILL.md](../luxury-album-exhibition/SKILL.md)**
- Sinh & trình diễn Thiệp Mẫu từ Album thật: **[.agent/skills/curated-invitation-showcase/SKILL.md](../curated-invitation-showcase/SKILL.md)**
- Trang tổng quan Thiệp Cưới Online (`/thiep-cuoi`): **[.agent/skills/bespoke-invitation-atelier-hub/SKILL.md](../bespoke-invitation-atelier-hub/SKILL.md)**

---

## 1. Trải Nghiệm Mở Phong Bì Niêm Phong Sáp (Interactive Wax-Seal Envelope Opening)

Khi khách mời truy cập `/thiep-cuoi/[slug]`, màn hình đầu tiên là nghi thức mở phong bì trang trọng — **không đẩy khách vào thẳng nội dung thô kệch**:

### 1.1. Cá Nhân Hóa Tên Khách Mời (`?guest=`)
- Đọc tham số URL `?guest=Tên+Khách+Mời` (hỗ trợ cả alias `?to=` nếu cần), decode an toàn và loại bỏ ký tự thừa.
- Hiển thị trang trọng ngay trên mặt phong bì giấy mỹ thuật vân lụa:
  - Dòng eyebrow: `TRÂN TRỌNG KÍNH MỜI` (`10px–11px`, `uppercase tracking-[0.26em]`).
  - Tên khách mời viết bằng font Serif tinh tế (VD: *Anh/Chị Minh Khôi & Gia Đình*). Khi không có tham số `?guest=`, hiển thị mặc định thanh lịch: *Quý Khách & Người Thương*.

### 1.2. Con Dấu Sáp & Chuyển Động Mở 3D (3D Wax-Seal Unsealing)
- **Mặt phong bì:** Họa tiết vân giấy mỹ thuật nhẹ (subtle paper grain overlay, độ mờ thấp 3%–5%), viền gấp phong bì sắc nét (`border hairline`), nằm giữa là **Con dấu sáp (Wax Seal)** dập nổi chữ lồng **Monogram** (2 chữ cái đầu của Cô Dâu & Chú Rể, VD: `M & P`).
- **Tương tác chạm / click vào con dấu sáp:**
  1. Con dấu sáp khẽ nhún tinh tế (`scale: 0.96 -> 1.04`, opacity mờ dần) rồi tách mở.
  2. Nắp phong bì xoay mở mượt theo trục 3D (`rotateX: 0 -> -180deg`, `perspective: 1200px`, `cubic-bezier(0.22, 1, 0.36, 1)` trong `0.85s`).
  3. Tấm thiệp bên trong trượt nhẹ lên trên (`y: 40 -> 0`, `opacity: 0 -> 1`) và chuyển mượt vào **Chương 1 — Bìa Thiệp**.
- **Nhạc nền không lời & Đĩa than xoay (Floating Vinyl Audio Controller):**
  - Ngay trong sự kiện click/tap mở con dấu sáp (thỏa mãn chính sách autoplay của Safari/Chrome mobile), khởi phát nhẹ nhàng bản nhạc nền không lời (fade-in âm lượng êm ái, không giật mình) nếu thiệp có cấu hình `musicUrl`.
  - Góc dưới phải màn hình luôn có nút **Đĩa Than Xoay (Vinyl Disc)** nhỏ gọn (`w-10 h-10 rounded-full`) quay chậm khi đang phát nhạc, cho phép khách chạm 1 lần để tắt/bật bất kỳ lúc nào (tôn trọng `prefers-reduced-motion`).

```tsx
// Reference 3D Wax-Seal Flap Pattern (Framer Motion + LUXURY_EASE)
<motion.div
  style={{ transformOrigin: 'top center', transformStyle: 'preserve-3d' }}
  initial={{ rotateX: 0 }}
  animate={isOpened ? { rotateX: -180 } : { rotateX: 0 }}
  transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
/>
```

---

## 2. Hệ Thống Chủ Đề Thiệp Giấy Mỹ Thuật (Curated Fine-Art Themes)

Tuyệt đối **KHÔNG** dùng màu hồng neon, xanh chói, gradient lòe loẹt hoặc họa tiết hoa văn rườm rà. Chỉ cung cấp 4 bảng màu giấy mỹ thuật chuẩn Haute Couture có độ tương phản WCAG chuẩn mực:

| Theme Key | Tên Chủ Đề | Phong Cách Phù Hợp | Canvas (`bg`) | Bề Mặt Phụ (`surface`) | Chữ Chính (`ink`) | Chữ Phụ (`muted`) | Điểm Nhấn (`accent`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `silk-champagne` | **Silk & Champagne** (Kem Lụa & Vàng Đồng) | Tiệc Luxury hiện đại, khách sạn 5 sao | `#FAF7F2` | `#F3EDE4` | `#1C1917` | `#57534E` | `#A68256` / `#D4B996` |
| `imperial-crimson` | **Imperial Crimson** (Đỏ Son Truyền Thống & Vàng Kim) | Lễ Vu Quy, Lễ Gia Tiên, Áo Dài truyền thống | `#5C161B` | `#4A1115` | `#FBF6EE` | `#E3D2BC` | `#E6C896` / `#C5A059` |
| `noir-velvet` | **Noir Velvet** (Đen Nhung Điện Ảnh & Bạch Kim) | Tiệc tối Black-Tie, Ballroom sang trọng | `#161412` | `#211E1B` | `#F5F0E8` | `#B8B0A4` | `#D6C7B2` / `#A68256` |
| `botanical-sage` | **Botanical Sage** (Xanh Ô-liu Nhạt & Giấy Bông) | Tiệc ngoài trời, Garden & Destination Wedding | `#F2F4EF` | `#E6EAE1` | `#232B24` | `#535E54` | `#7A8B74` / `#A68256` |

```ts
// Recommended Theme Token Map (src/lib/invitation-themes.ts)
export type InvitationThemeKey =
  | 'silk-champagne'
  | 'imperial-crimson'
  | 'noir-velvet'
  | 'botanical-sage';

export interface InvitationThemeTokens {
  label: string;
  canvas: string;
  surface: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  border: string;
  waxSealBg: string;
  waxSealInk: string;
}
```

---

## 3. Cấu Trúc 7 Chương Của Một Tấm Thiệp Hoàn Chỉnh (Editorial Storytelling Flow)

Toàn bộ nội dung thiệp được dẫn dắt theo nhịp kể chuyện 7 chương liên mạch, căn chỉnh tối ưu cho trải nghiệm đọc dọc trên di động (`max-w-xl mx-auto` trên mobile/tablet, thoáng đạt `max-w-3xl` trên desktop) với khoảng thở triển lãm giữa các chương (`py-16 md:py-24`) và viền chỉ mảnh `1px`:

### Chương 1 — Bìa Thiệp & Chữ Lồng Monogram
- **Huy hiệu Monogram:** 2 chữ cái đầu tên Cô Dâu & Chú Rể lồng nghệ thuật trong vòng tròn chỉ mảnh hoặc khung bầu dục cổ điển.
- **Ảnh bìa chính:** Hiển thị trang trọng trong khung vòm (Arch) hoặc khung chữ nhật viền mảnh; **BẮT BUỘC** áp dụng tâm lấy nét an toàn khuôn mặt **`object-cover object-[50%_18%]`** (tuyệt đối cấm `object-center` gây cắt mất đầu).
- **Tên cặp đôi & Ngày trọng đại:** Font Display Serif lớn thanh thoát, kèm ngày cưới định dạng tạp chí giãn chữ rộng (VD: **`SATURDAY • 12 . 12 . 2026`**).

### Chương 2 — Lời Ngỏ & Gia Đình Hai Họ
- Đoạn lời ngỏ ngắn gọn, chân thành giới hạn `max-w-[54ch]`, căn giữa.
- **Bố cục 2 cột cân xứng** (xếp hàng ngang trên `sm:` trở lên, ngăn cách bằng đường kẻ dọc mảnh màu `accent/30`):
  - **Nhà Trai:** Ông / Bà + địa chỉ tinh gọn + *Út Nam / Trưởng Nam: Tên Chú Rể*.
  - **Nhà Gái:** Ông / Bà + địa chỉ tinh gọn + *Út Nữ / Trưởng Nữ: Tên Cô Dâu*.

### Chương 3 — Đồng Hồ Đếm Ngược (Minimalist Countdown)
- Bộ đếm thời gian thực đến ngày giờ tổ chức hôn lễ gồm 4 đơn vị: **Ngày — Giờ — Phút — Giây**.
- Dùng font Serif thanh mảnh cho chữ số (`tabular-nums`), phân cách bằng dấu chấm hoặc đường kẻ dọc siêu mảnh; không đóng hộp màu mè kiểu banner khuyến mãi. Khi đã qua ngày cưới, tự động đổi sang thông điệp ấm áp (VD: *Hành trình hạnh phúc đã bắt đầu*).

### Chương 4 — Hành Trình Yêu & Bộ Ảnh Kỷ Niệm (Lookbook Mini-Gallery)
- Tùy chọn hiển thị các cột mốc câu chuyện tình yêu ngắn (Timeline tối giản 2–4 mốc) nếu cặp đôi nhập dữ liệu.
- **Bộ ảnh cưới kỷ niệm:** Lưới bất đối xứng tinh tế (ảnh ngang rộng xen kẽ cặp ảnh dọc đôi) với **`object-[50%_18%]`** trên thumbnail (hoặc `w-full h-auto` không cắt xén). Bấm vào bất kỳ bức ảnh nào sẽ mở **Velvet Cinema Lightbox** toàn màn hình hỗ trợ vuốt ngang & zoom `1x <-> 2x`.

### Chương 5 — Thời Gian, Địa Điểm & Chỉ Đường 1-Chạm
- Tách thành các thẻ trang nhã riêng biệt cho từng nghi thức mà cặp đôi có tổ chức (ẩn hoàn toàn các mục trống):
  - **Lễ Gia Tiên / Lễ Vu Quy**
  - **Lễ Thành Hôn**
  - **Tiệc Cưới Thân Mật (Reception)**
- Mỗi thẻ hiển thị rõ: Giờ tổ chức, Ngày dương lịch (và âm lịch nếu có), Tên địa điểm, Địa chỉ cụ thể, Dress Code (nếu có — hiển thị bằng các chấm tròn bảng màu tinh tế).
- Tích hợp sẵn 2 hành động 1-chạm trên mỗi thẻ:
  1. **`Mở Google Maps`** (mở trực tiếp link bản đồ chỉ đường).
  2. **`Thêm Vào Lịch (.ics)`** (tạo & tải file `.ics` chuẩn RFC 5545 hoặc link Google Calendar để khách lưu lịch nhắc hẹn ngay lập tức).

### Chương 6 — Xác Nhận Tham Dự (RSVP) & Sổ Lưu Bút Lời Chúc
- **Form RSVP tinh gọn:**
  - Điền sẵn tên khách nếu mở từ link `?guest=`.
  - Chọn trạng thái: **Sẽ Tham Dự** / **Xin Phép Vắng Mặt**.
  - Chọn số lượng khách đi cùng (`1`, `2`, `3`... người) và lựa chọn khách mời phía Nhà Trai / Nhà Gái (nếu cấu hình).
  - Ô ghi chú ngắn (yêu cầu ăn chay / dị ứng thực phẩm / lời nhắn riêng).
  - Nút gửi kiểu **Magnetic Champagne** kèm phản hồi xác nhận tinh tế ngay tại chỗ.
- **Sổ Lưu Bút Lời Chúc (Guestbook Wall):**
  - Khách có thể gửi lời chúc phúc kèm tên, danh sách lời chúc hiển thị mượt mà trên nền bề mặt phụ với font Serif nghiêng thanh lịch.

### Chương 7 — Hộp Mừng Cưới Tinh Tế (Discrete Digital Gift Box)
- **Nguyên tắc tinh tế tuyệt đối:** KHÔNG phơi bày trực tiếp ảnh mã QR ngân hàng to bản lên mặt thiệp chính gây mất thẩm mỹ trang trọng.
- Thay vào đó, đặt một khối lời cảm ơn ngắn gọn ở cuối thiệp kèm nút duy nhất: **`Gửi Lời Chúc & Mừng Cưới ✦`**.
- Chỉ khi khách mời chủ động bấm nút, mở **Modal Hộp Mừng Cưới** (khóa cuộn nền + `data-lenis-prevent`) hiển thị tab chọn **Mừng Cưới Chú Rể** / **Mừng Cưới Cô Dâu**, mã QR VietQR sắc nét, số tài khoản kèm nút **Sao chép STK 1-chạm** và thông báo đã sao chép.

---

## 4. Dấu Ấn Thương Hiệu PlusMoments (Brand Signature)

- Cuối mỗi tấm thiệp luôn có dòng chữ ký thương hiệu tối giản, thanh lịch (kích thước chữ nhỏ `11px–12px`, độ mờ hài hòa với bảng màu chủ đề, không lấn át tên Cô Dâu & Chú Rể):
  - **`Crafted with love by PlusMoments — Wedding Pictures & Films`**
  - Gắn liên kết trỏ về **`https://plusmoments.vn`** (`target="_blank" rel="noopener noreferrer"`), tạo hiệu ứng lan tỏa tự nhiên từ khách mời dự cưới sang khách hàng tiềm năng của studio.

---

## 5. Quy Chuẩn Kỹ Thuật & Hiệu Năng (Technical & Core Web Vitals)

- **Chống cắt đầu tuyệt đối:** Mọi ảnh cặp đôi dạng cover/card trong thiệp sử dụng `object-cover object-[50%_18%]`; ảnh trong Lightbox hiển thị nguyên tỷ lệ `object-contain`.
- **An toàn form & tương tác:** Mọi nút không submit form bắt buộc gắn `type="button"`; modal sử dụng Portal hoặc `fixed inset-0 z-50` kết hợp `data-lenis-prevent` để không bị cắt bởi `overflow: hidden`.
- **Hiển thị dữ liệu thật:** Tuyệt đối ẩn các chương/trường chưa có dữ liệu (ví dụ không có nhạc thì ẩn đĩa than, không có QR thì ẩn nút Hộp Mừng Cưới, không có lễ gia tiên thì chỉ hiện thẻ Tiệc Cưới).
- **SEO & OpenGraph chia sẻ Zalo/Facebook:** Mọi route `/thiep-cuoi/[slug]` phải sinh `generateMetadata` đầy đủ `og:title` (VD: *Thiệp Mời Cưới {Chú Rể} & {Cô Dâu}*), `og:description` kèm ngày cưới, và `og:image` lấy từ ảnh bìa cặp đôi để khi gửi link qua Zalo/Messenger hiển thị thẻ xem trước sang trọng nhất.

---

## 6. Checklist Kiểm Duyệt Thiệp Cưới Điện Tử

- [ ] Có màn mở phong bì giấy mỹ thuật với con dấu sáp Monogram 3D và đọc được tên khách từ `?guest=`.
- [ ] Có điều khiển đĩa than bật/tắt nhạc nền mượt mà (ẩn nếu không cấu hình nhạc).
- [ ] Hỗ trợ chuẩn 4 chủ đề giấy mỹ thuật (`silk-champagne`, `imperial-crimson`, `noir-velvet`, `botanical-sage`), không dùng màu lòe loẹt.
- [ ] Đủ nhịp 7 chương kể chuyện (Bìa Monogram -> Gia đình hai họ -> Countdown -> Gallery & Lightbox -> Thời gian/Maps/`.ics` -> RSVP & Lưu bút -> Hộp Mừng Cưới dạng Modal).
- [ ] Toàn bộ ảnh bìa & ảnh thẻ dùng `object-[50%_18%]`, không cắt mất đầu cô dâu chú rể.
- [ ] Hộp mừng cưới QR thu gọn trong nút `Gửi Lời Chúc & Mừng Cưới ✦`, chỉ mở modal khi bấm.
- [ ] Chân thiệp có chữ ký `Crafted with love by PlusMoments — Wedding Pictures & Films` trỏ về `https://plusmoments.vn`.
