---
name: cinematic-video-modal-mobile
description: Quy chuẩn thiết kế và kỹ thuật cho trình phát video rạp chiếu phim toàn màn hình tối ưu Mobile-First (Cinematic Video Modal & Adaptive Cinema Player) trên toàn bộ plusmoments.vn. Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt modal xem video cưới (PREMIUM — Thước Phim Kỷ Niệm, HTML5 video trực tiếp .mp4/.webm/Cloudinary/S3/R2 hoặc Google Drive/YouTube/Vimeo iframe): nền rạp chiếu tối sâu bg-[#0F0E0D]/[0.96] backdrop-blur-2xl (cấm nền mờ xuyên sáng), chiều cao chuẩn di động h-[100dvh] kèm khóa cuộn nền, cấm tuyệt đối kỹ thuật zoom/crop lệch khung (scale-[1.x], -top-12, h-[130%]) lên iframe, kiến trúc trình phát 2 chế độ (HTML5 <video playsInline preload="metadata"> kèm Custom Luxury Cinema HUD với thanh tua vàng đồng & auto-hide 2.5s vs iframe nguyên vẹn w-full h-full border-0 với autoplay=1&rel=0&modestbranding=1&playsinline=1), không bị badge đè lên thanh điều khiển, thanh Header z-30 (PLUSMOMENTS FILM + tên gói + nút đóng tròn w-10 h-10), và Footer z-30 kèm chú thích #D6D3D1 cùng nút CTA ✦ TƯ VẤN GÓI DỊCH VỤ NÀY. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# Cinematic Video Modal Mobile — Zero-Crop & Adaptive Haute Couture Cinema Player (`plusmoments.vn`)

Skill này chuẩn hóa trải nghiệm trình chiếu video phóng to toàn màn hình (**Cinematic Video Modal & Adaptive Cinema Player** — VD: *PREMIUM — Thước Phim Kỷ Niệm* và toàn bộ phim phóng sự cưới) trên cả **Mobile** lẫn **Desktop** cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Trình xem ảnh toàn màn hình Gói Dịch Vụ: **[.agent/skills/couture-package-lightbox/SKILL.md](../couture-package-lightbox/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nền Rạp Chiếu Tối Sâu & Độ Tương Phản Tuyệt Đối (Cinema-Grade Dark Backdrop)

- **Cấm tuyệt đối nền mờ xuyên sáng:** Không sử dụng `bg-white/20`, `bg-black/40` hoặc các opacity không hợp lệ trong Tailwind v3 (như `bg-black/92` không có ngoặc vuông) làm nền trở nên trong suốt, khiến chữ chú thích và nút đóng bị chìm trên trang sáng.
- **Nền chuẩn rạp chiếu phim (Tailwind v3 Safe):** Bắt buộc dùng **`bg-[#0F0E0D]/[0.96] backdrop-blur-2xl`** (kèm `style={{ backgroundColor: 'rgba(15, 14, 13, 0.96)' }}` để bảo đảm độ tối sâu tuyệt đối trên mọi trình duyệt).
- **Hiển thị chuẩn Viewport di động (`100dvh`) & Portal:**
  - Render qua React Portal (`createPortal(..., document.body)`) với `z-[100000]` để không bao giờ bị cắt bởi `overflow-hidden` hay stacking context của modal cha.
  - Khung bao ngoài dùng **`fixed inset-0 h-[100dvh] w-full flex flex-col justify-between p-4 sm:p-8`**.
  - Khóa cuộn trang nền khi mở (`document.body.style.overflow = 'hidden'` và gắn `data-lenis-prevent`), khôi phục nguyên trạng khi đóng.
  - Tách bạch lớp `backdrop` (`z-0`, bấm ra ngoài để đóng) với các thanh điều khiển & khung video (`z-20`/`z-30`, kèm `e.stopPropagation()`). Phím `Escape` bắt ở giai đoạn `capture: true` để đóng gọn Video Modal mà không đóng nhầm modal cha.

---

## 2. Kỷ Luật Zero-Crop Full-Frame Video Rendering (Cấm Zoom/Crop `iframe`)

- **CẤM TUYỆT ĐỐI kỹ thuật zoom/crop lệch khung lên `iframe` trong modal phóng to:**
  - Không bao giờ dùng `scale-[1.x]`, offset âm (`-top-12`, `-bottom-12`), chiều cao vượt khung (`h-[130%]`) hay cắt xén khung hình lên `iframe` Google Drive / YouTube / Vimeo.
  - Lý do: Các mẹo crop đó làm **mất thanh tua (seekbar)**, **cắt nửa dưới nút âm lượng / cài đặt HD / toàn màn hình**, và giữ nguyên lớp phủ tối mờ khi pause của trình nhúng mặc định.
- **Hiển thị 100% khung hình gốc trọn vẹn:**
  - Khung bọc trung tâm chuẩn: **`relative w-full max-w-4xl mx-auto aspect-video rounded-xl overflow-hidden bg-black border border-white/15 shadow-2xl`**.
  - Bên trong khung `aspect-video`, trình phát (`<video>` hoặc `<iframe>`) bắt buộc chiếm đúng **`w-full h-full`** — không biến dạng, không lồng `aspect-[9/16]` xung đột gây cắt cạnh dưới.
- **Kỷ luật Zero-Obstruction:**
  - Tuyệt đối không đặt badge `PLUSMOMENTS FILM` hay lớp trang trí `pointer-events-auto` đè lên mặt video. Nhãn `PLUSMOMENTS FILM` phải đặt gọn gàng trên thanh Header phía trên.

---

## 3. Kiến Trúc Trình Phát Cao Cấp 2 Chế Độ (Adaptive Cinema Player)

Tự động phân nhánh nguồn video để mang lại trải nghiệm rạp chiếu mượt mà nhất trên cả Mobile và Desktop:

### 3.1. Chế Độ A (Ưu Tiên Cao Nhất) — Luồng Video Trực Tiếp (`.mp4`, `.webm`, Cloudinary, S3, R2 & Google Drive Direct Stream)
Sử dụng thẻ HTML5 **`<video playsInline preload="metadata" crossOrigin="anonymous">`** kết hợp **Bộ Điều Khiển Điện Ảnh Độc Quyền của PlusMoments (Custom Luxury Cinema HUD)**:

- **Tự động chuyển đổi Google Drive sang luồng phát trực tiếp (`src/lib/video-url.ts`):**
  - Khi nhận link Google Drive (`/file/d/{FILE_ID}/view` hoặc `/preview`), trích xuất `{FILE_ID}` và ưu tiên thử phát qua `<video>` với 2 nguồn trực tiếp lần lượt:
    1. `https://drive.usercontent.google.com/download?id={FILE_ID}&export=download&confirm=t`
    2. `https://drive.google.com/uc?export=download&id={FILE_ID}`
  - Chỉ khi toàn bộ luồng `<video>` báo lỗi (`onError`, VD: file >100MB bị Google chặn quét virus) mới tự động chuyển mượt sang Chế Độ B (`iframe` fallback).

1. **Khung hình trong trẻo khi tạm dừng (`brightness-100`):**
   - Tuyệt đối không phủ màn đen đục che toàn bộ khung hình khi Pause để dâu rể có thể ngắm trọn màu da, ánh sáng và khung hình cưới.
2. **Nút Play / Pause kính mờ vàng đồng ở trung tâm:**
   - Vòng tròn kính mờ `bg-[#141210]/65 border border-[#D4B996]/50 backdrop-blur-md text-[#FAF7F2]` cỡ `w-16 h-16`, **tự ẩn mượt (`opacity-0 pointer-events-none`) sau 2 giây** khi video đang phát và hiện lại khi chạm màn hình / di chuột.
3. **Thanh Tua Vàng Đồng Mượt Mà (Interactive Gold Seekbar):**
   - Hỗ trợ đồng thời kéo chuột (`pointer` / `mouse`) lẫn chạm vuốt ngón tay (`touch`) trên điện thoại.
   - Track nền `bg-white/20`, phần đã phát màu vàng đồng Champagne **`bg-[#A68256]`** kèm đầu tròn phát sáng `#E5C99B`.
   - Hiển thị thời gian thực dạng Monospace chuẩn: **`00:15 / 01:45`**.
4. **Cụm công cụ đầy đủ, gọn gàng nằm trọn trong khung:**
   - **Bật / Tắt tiếng (`Mute / Unmute`)**, **Tốc độ phát (`1x`/`1.25x`/`1.5x`/`0.75x`)**, và **Phóng to toàn màn hình ngang (`Fullscreen Landscape`)** — tuyệt đối không có bất kỳ nút hay logo nào dẫn ra Google Drive.

### 3.2. Chế Độ B (Fallback) — Nguồn Link Nhúng (`Google Drive /preview`, `YouTube`, `Vimeo`)
- Hiển thị `iframe` ở đúng tỷ lệ chuẩn **`w-full h-full border-0 block`** bên trong khung **`aspect-video min-h-[240px] w-full`** trên mobile (tuyệt đối không scale, không crop).
- **Chặn tuyệt đối nút mở sang Google Drive (`[↗]`) khi fallback Google Drive `iframe`:**
  - Đặt lớp phủ bảo vệ đồng màu nền tối **`absolute top-0 right-0 z-20 w-14 h-14 bg-[#0F0E0D] pointer-events-auto cursor-default`** (chặn `onClick`/`onMouseDown` bằng `stopPropagation` & `preventDefault`) ngay góc trên bên phải khung `iframe` để **che và vô hiệu hóa hoàn toàn nút `[↗]` mở sang trang Google Drive gốc**.
- **Tham số tối ưu từng nền tảng:**
  - **YouTube:** `https://www.youtube.com/embed/{id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`
  - **Vimeo:** `https://player.vimeo.com/video/{id}?autoplay=1&playsinline=1&title=0&byline=0&portrait=0`
  - **Google Drive:** `https://drive.google.com/file/d/{fileId}/preview?vq=hd1080&autoplay=1`

---

## 4. Tối Ưu Không Gian Thị Giác Trên Mobile (`100dvh`)

Trên màn hình dọc điện thoại (`< 640px`), bố cục 3 tầng cân đối theo chiều dọc không bao giờ bị tràn hay che nút:

1. **Tầng Trên — Header Tinh Gọn (`z-30`):**
   - Vùng an toàn đỉnh: `pt-[max(0.25rem,env(safe-area-inset-top))] pb-3 border-b border-white/15`.
   - Bên trái: Chấm vàng đồng `w-2.5 h-2.5 rounded-full bg-[#A68256]` + nhãn `PLUSMOMENTS FILM` (`text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996]`) + tên gói & tiêu đề Serif `#FAF7F2` (`truncate`).
   - Bên phải: Nút đóng tròn tương phản cao `w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center shrink-0`.
2. **Tầng Giữa — Trung Tâm Thị Giác (`z-20`, `flex-1 flex items-center justify-center`):**
   - Khung `aspect-video w-full max-w-4xl mx-auto rounded-xl overflow-hidden bg-black border border-white/15 shadow-2xl`.
3. **Tầng Dưới — Mô Tả & CTA Chuyển Đổi (`z-30`):**
   - Vùng an toàn đáy: `pb-[max(0.5rem,env(safe-area-inset-bottom))]`.
   - Mô tả ngắn rõ nét: `text-xs sm:text-sm text-[#D6D3D1] text-center max-w-md mx-auto leading-relaxed`.
   - Nút CTA vàng đồng sang trọng: **`✦ TƯ VẤN GÓI DỊCH VỤ NÀY`** (`min-h-[44px] px-6 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/55 text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium luxury-cta-shimmer`). Khi bấm: đóng modal video và mở ngay form/modal tư vấn với đúng gói dịch vụ đang xem được chọn sẵn.

---

## 5. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Nền rạp chiếu tối sâu Tailwind v3 Safe:** Dùng `bg-[#0F0E0D]/[0.96] backdrop-blur-2xl` (kèm inline `rgba(15,14,13,0.96)`), `h-[100dvh] w-full`, khóa scroll body (`overflow: hidden` + `data-lenis-prevent`), render qua React Portal.
- [ ] **Zero-Crop 100% Full-Frame:** Tuyệt đối không dùng `scale-[1.x]`, `-top-*`, `h-[130%]` hay badge đè lên `iframe` / `<video>`; khung `aspect-video w-full max-w-4xl` hiển thị trọn vẹn 100% thanh điều khiển.
- [ ] **Adaptive Cinema Player 2 chế độ:**
  - File trực tiếp (`.mp4`/`.webm`/Cloudinary/S3/R2): HTML5 `<video playsInline preload="metadata">` kèm Custom Luxury Cinema HUD (không làm tối khung hình khi pause `brightness-100`, nút Play/Pause giữa tự ẩn sau 2.5s, Interactive Gold Seekbar hỗ trợ touch/mouse kèm `00:42 / 02:15`, Mute/Unmute, Speed, Fullscreen Landscape).
  - Link nhúng (`Google Drive /preview`, `YouTube`, `Vimeo`): `iframe` chuẩn `w-full h-full border-0` kèm `autoplay=1&rel=0&modestbranding=1&playsinline=1` (YouTube) hoặc `vq=hd1080&autoplay=1` (Drive).
- [ ] **Mobile `100dvh` 3 tầng cân đối:** Header (`PLUSMOMENTS FILM` + tên gói + nút `✕` `40x40px`), Video `aspect-video` căn giữa, Footer (mô tả `#D6D3D1` + nút CTA **`✦ TƯ VẤN GÓI DỊCH VỤ NÀY`**).
- [ ] **Tương tác an toàn:** Mọi nút gắn `type="button"` và `aria-label`, phím `Escape` bắt ở `capture: true`, tách bạch `backdrop` (`z-0`) và `controls` (`z-30` + `e.stopPropagation()`).
