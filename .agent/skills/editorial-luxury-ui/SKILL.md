---
name: editorial-luxury-ui
description: Quy chuẩn kiến trúc thị giác Quiet Luxury & Haute Couture Wedding Editorial dành riêng cho plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt bảng màu kem lụa & vàng đồng Champagne, hệ thống chữ tạp chí (Eyebrow, Display Serif, Body Sans), khoảng thở triển lãm, viền mảnh hairline không đổ bóng nặng và lưới ảnh phòng tranh bất đối xứng. Luôn phối hợp đồng bộ với skill luxury-motion-design.
---

# Editorial Luxury UI — Quiet Luxury & Haute Couture Wedding Architecture (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ ngôn ngữ thiết kế giao diện cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**. Mọi trang công khai, section mới hoặc chỉnh sửa UI đều phải tuân thủ 4 trụ cột thị giác dưới đây và phối hợp đồng bộ với `.agent/skills/luxury-motion-design/SKILL.md`, `.agent/skills/luxury-album-exhibition/SKILL.md`, `.agent/skills/bespoke-wedding-invitation/SKILL.md`, `.agent/skills/bespoke-invitation-atelier-hub/SKILL.md`, `.agent/skills/bespoke-service-tiers-ui/SKILL.md`, `.agent/skills/editorial-journal-showcase/SKILL.md`, `.agent/skills/editorial-magazine-hub/SKILL.md`, `.agent/skills/mobile-luxury-ux/SKILL.md`, `.agent/skills/wedding-demand-calendar/SKILL.md` và `.agent/skills/luxury-almanac-calendar-ui/SKILL.md`.

---

## 1. Hệ Thống Bảng Màu Tinh Khiết (Warm Silk & Champagne Palette)

Tuyệt đối tránh trắng tinh `#FFFFFF` chói mắt trên diện tích lớn và tránh hoàn toàn tông xám lạnh (`slate`/`gray` lạnh kiểu SaaS). Mọi bề mặt đều mang sắc ấm của lụa, giấy mỹ thuật và ánh vàng đồng.

| Vai trò | Token | Mã màu | Quy chuẩn sử dụng |
| :--- | :--- | :--- | :--- |
| **Primary Canvas** | Warm Silk Cream | `#FAF7F2` | Nền trang chủ đạo toàn hệ thống |
| **Elevated Ivory** | Warm Ivory | `#FDFBF7` | Bề mặt thẻ nội dung, modal, hộp biểu mẫu thay cho `#FFFFFF` gắt |
| **Secondary Surface** | Warm Sand | `#F3EDE4` | Phân tách chiều sâu giữa các section kế tiếp mà không cần bóng đen |
| **Subtle Champagne Surface** | Soft Champagne | `#EFE7DB` | Khối trích dẫn, bảng so sánh, thanh lọc, nền phụ nổi bật nhẹ |
| **Primary Ink** | Deep Charcoal | `#1C1917` | Tiêu đề chính (`h1`, `h2`, `h3`), nút CTA nền trầm |
| **Body Ink** | Smoked Umber | `#57534E` | Nội dung bài viết, mô tả gói dịch vụ, văn bản đọc dài |
| **Secondary / Eyebrow Ink** | Muted Sand | `#8C8275` | Nhãn phụ, chú thích ảnh, metadata ngày tháng |
| **Metallic Accent** | Champagne Gold | `#A68256` | Nhãn dẫn dắt (`eyebrow`), điểm nhấn nút, gạch chân liên kết (hover `#8E6D45`) |
| **Fine Metallic Highlight** | Pale Champagne | `#D4B996` | Đường kẻ mảnh `1px`, huy hiệu tinh tế, viền thẻ đang chọn |

```css
/* Recommended Semantic CSS Variables */
:root {
  --pm-canvas: #FAF7F2;
  --pm-ivory: #FDFBF7;
  --pm-surface-sand: #F3EDE4;
  --pm-surface-champagne: #EFE7DB;
  --pm-ink-primary: #1C1917;
  --pm-ink-body: #57534E;
  --pm-ink-muted: #8C8275;
  --pm-accent: #A68256;
  --pm-accent-hover: #8E6D45;
  --pm-accent-soft: #D4B996;
  --pm-hairline: rgba(166, 130, 86, 0.22);
}
```

---

## 2. Hệ Thống Chữ Tạp Chí Cao Cấp (Editorial Typography Hierarchy)

Mỗi section phải thể hiện rõ 3 tầng phân cấp chữ chuẩn tạp chí thời trang & cưới cao cấp (Vogue / Harper's Bazaar Editorial):

### 2.1. Nhãn dẫn dắt (Eyebrow Label)
- Font không chân (`font-sans`), viết HOA toàn bộ (`uppercase`), cỡ nhỏ **`11px - 12px`**, giãn chữ rộng **`tracking-[0.22em]`**, màu vàng đồng **`#A68256`**.
- Luôn đi kèm điểm nhấn trang trí mảnh: biểu tượng sao 4 cánh **`✦`** hoặc đường gạch ngang mảnh `w-6 h-px bg-[#D4B996]`.

```tsx
<div className="inline-flex items-center gap-2.5 text-[11px] sm:text-xs font-sans uppercase tracking-[0.22em] font-medium text-[#A68256]">
  <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
  <span>✦ Portfolio Tuyệt Tác</span>
  <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
</div>
```

### 2.2. Tiêu đề chính (Display Serif)
- Dùng font có chân thanh thoát đã cấu hình trong dự án (`Playfair Display` / `Cormorant Garamond` qua `font-serif`).
- Trọng lượng mảnh đến vừa (**`font-normal`** hoặc **`font-medium`** — tuyệt đối tránh `font-extrabold` / `font-black` thô nặng).
- Giãn dòng chặt mang tính kiến trúc (**`leading-[1.12]`**).
- Kết hợp từ khóa đắt giá in nghiêng (**`italic text-[#A68256]`** hoặc `italic font-light`) để tạo chất thơ tạp chí.

```tsx
<h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-normal leading-[1.12] tracking-tight text-[#1C1917]">
  Lưu Giữ Khoảnh Khắc <em className="italic font-normal text-[#A68256]">Vượt Thời Gian</em>
</h2>
```

### 2.3. Văn bản nội dung (Body Sans)
- Màu nâu khói **`#57534E`**, trọng lượng thanh nhẹ (`font-light` hoặc `font-normal`).
- Giãn dòng thoáng (**`leading-[1.75]`**).
- Độ rộng đoạn văn giới hạn tối đa **`max-w-[65ch]`** để nhịp mắt đọc luôn thư thái, sang trọng.

---

## 3. Quy Tắc Khoảng Thở, Viền Mảnh & Không Đổ Bóng Rẻ Tiền (Architectural Spacing & Hairline Borders)

1. **Khoảng thở như phòng triển lãm (Gallery Breathing Room):**
   - Mỗi section lớn trên trang công khai phải có khoảng đệm dọc rộng rãi **`py-24 md:py-32`** để tách biệt nhịp cảm xúc rõ ràng như từng gian trưng bày riêng biệt.
   - Phân tách giữa các section bằng sự luân chuyển bề mặt ấm (`#FAF7F2` ↔ `#F3EDE4` ↔ `#EFE7DB`) kèm đường kẻ mảnh `border-y border-[#A68256]/20`.

2. **Bo góc có tiết chế & Viền mảnh Hairline (No Cheap Drop Shadows):**
   - **Loại bỏ** kiểu bo góc quá tròn kiểu app tiêu dùng (`rounded-3xl`) và bóng đen đậm nặng nề (`shadow-xl`, `shadow-2xl` màu đen gắt).
   - **Thay thế bằng:**
     - **Thẻ nội dung, bảng gói dịch vụ, hộp đánh giá:** `rounded-xl` hoặc `rounded-2xl`, nền `#FDFBF7`, viền mảnh **`border border-[rgba(166,130,86,0.22)]`** (hoặc `border-[#A68256]/22`), bóng cực mảnh nếu cần (`shadow-[0_10px_30px_rgba(28,25,23,0.04)]`).
     - **Khung ảnh nghệ thuật (Editorial Photography):** `rounded-none` hoặc `rounded-sm` để tôn trọn tỷ lệ khung hình như bản in triển lãm, không cắt góc ảnh quá mạnh.
   - Đường phân chia bên trong dùng `1px solid rgba(166, 130, 86, 0.22)` hoặc `border-[#D4B996]/40`.

```tsx
// Quiet Luxury Surface Card Pattern
<article className="bg-[#FDFBF7] rounded-xl border border-[#A68256]/22 p-6 sm:p-8 transition-colors duration-500 hover:border-[#A68256]/45">
  {/* Content */}
</article>
```

---

## 4. Quy Tắc Lưới Ảnh Triển Lãm (Curated Gallery Grid)

- **Không xếp lưới ô vuông đều tăm tắp nhàm chán** (tránh `aspect-square` đồng loạt cho toàn bộ bộ sưu tập).
- **Bất đối xứng có chủ đích (Editorial Rhythm):**
  - Kết hợp tỷ lệ chân dung dọc **`aspect-[4/5]`** xen kẽ khung ngang điện ảnh **`aspect-[16/10]`** (hoặc `3:2`) tạo nhịp điệu thị giác giàu cảm xúc như tạp chí in.
  - Có thể kết hợp khoảng lệch cột tinh tế trên Desktop (`md:mt-10` cho cột xen kẽ) và khoảng cách thoáng (`gap-8 lg:gap-12`).
- **Quy tắc bắt buộc Portrait-Safe Cropping (Chống cắt đầu & khuôn mặt cô dâu chú rể):**
  - **TUYỆT ĐỐI KHÔNG BAO GIỜ dùng `object-center` mặc định** cho ảnh cưới, ảnh bìa Album, ảnh minh họa Blog hay avatar cặp đôi.
  - Luôn đặt tâm lấy nét ưu tiên vùng đầu/khuôn mặt ở 1/3 phía trên bằng **`object-[50%_18%]`** (hoặc `object-[50%_20%]` cho banner ngang rộng).
  - Ưu tiên khung tỷ lệ cân đối cho ảnh bìa Album: **`aspect-[4/5]`** (thẻ đứng) và **`aspect-[4/3]`** hoặc **`aspect-[5/4]`** (thẻ ngang) thay vì `aspect-[16/9]` quá dẹt dễ xén mất đầu người.
  - Trong trang chi tiết Album (`/bo-suu-tap/[slug]`), hiển thị gallery theo **tỷ lệ tự nhiên nguyên bản (`w-full h-auto`)** để bảo toàn 100% bố cục tác phẩm của nhiếp ảnh gia.
- **Chú thích tối giản kiểu phòng tranh (Museum Placard Caption):**
  - Đặt gọn bên dưới khung ảnh: Dòng 1 là Eyebrow siêu nhỏ (`10px - 11px`, `tracking-[0.2em]`, `#8C8275`) ghi Concept / Địa điểm; Dòng 2 là Tiêu đề Serif thanh mảnh (`#1C1917`), tuyệt đối không đè chữ rối rắm lên mặt cô dâu chú rể.

```tsx
// Curated Asymmetric Gallery Pattern
<div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-start">
  {/* Portrait Feature (5 cols, 4:5) */}
  <figure className="md:col-span-5 space-y-3">
    <div className="relative aspect-[4/5] rounded-sm overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20">
      {/* Image */}
    </div>
    <figcaption className="space-y-1">
      <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C8275]">✦ Pre-Wedding • Đà Lạt</p>
      <h3 className="font-serif text-xl font-normal text-[#1C1917]">Bản Giao Hưởng Sương Sớm</h3>
    </figcaption>
  </figure>

  {/* Cinematic Landscape Feature (7 cols, 16:10, subtle vertical gallery offset) */}
  <figure className="md:col-span-7 md:mt-14 space-y-3">
    <div className="relative aspect-[16/10] rounded-sm overflow-hidden bg-[#F3EDE4] border border-[#A68256]/20">
      {/* Image */}
    </div>
    <figcaption className="space-y-1">
      <p className="text-[11px] uppercase tracking-[0.2em] text-[#8C8275]">✦ Phóng Sự Cưới • Sài Gòn</p>
      <h3 className="font-serif text-xl font-normal text-[#1C1917]">Ánh Nhìn Dưới Nắng Chiều</h3>
    </figcaption>
  </figure>
</div>
```

---

## 5. Phối Hợp Đồng Bộ Với `luxury-motion-design`

- Mọi bề mặt, khung ảnh nghệ thuật và thẻ nội dung xây dựng theo skill này phải dùng chuyển động được quy định trong **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**:
  - Easing chuẩn `cubic-bezier(0.22, 1, 0.36, 1)` (Expo/Quint Out).
  - Khung ảnh nghệ thuật `rounded-sm` / `rounded-none` dùng **Cinematic Curtain Image Reveal** (`clip-path` + `scale 1.08 -> 1`, `1.1s`).
  - Tiêu đề Display Serif dùng **Editorial Typography Stagger** (`0.08s`/dòng).
  - Đường kẻ mảnh `#A68256` / `#D4B996` dùng hiệu ứng tự vẽ ngang (`scaleX: 0 -> 1`).

---

## 6. Checklist Kiểm Duyệt Quiet Luxury UI

- [ ] Nền trang dùng `#FAF7F2` / `#FDFBF7`, chuyển nhịp section bằng `#F3EDE4` / `#EFE7DB` (không dùng trắng tinh `#FFFFFF` chói hay xám lạnh).
- [ ] Chữ tuân thủ `#1C1917` (tiêu đề), `#57534E` (nội dung `leading-[1.75]` + `max-w-[65ch]`), `#8C8275` (phụ), `#A68256` (accent).
- [ ] Eyebrow dùng `11px - 12px`, `uppercase`, `tracking-[0.22em]`, kèm `✦` hoặc gạch ngang mảnh `#D4B996`.
- [ ] Tiêu đề Display Serif dùng `font-normal`/`font-medium`, `leading-[1.12]` và điểm xuyết `italic`.
- [ ] Khoảng thở giữa các section đạt `py-24 md:py-32`.
- [ ] Không lạm dụng `rounded-3xl` hay `shadow-xl` tối nặng; dùng `rounded-xl`/`rounded-2xl` (thẻ), `rounded-none`/`rounded-sm` (ảnh nghệ thuật) và viền mảnh `1px solid rgba(166, 130, 86, 0.22)`.
- [ ] Lưới ảnh phòng tranh có nhịp bất đối xứng (`4:5` xen kẽ `4:3` / `16:10`), toàn bộ ảnh bìa cưới dùng **`object-[50%_18%]`** (không dùng `object-center` gây cắt đầu), và ảnh trong chi tiết Album giữ tỷ lệ gốc `w-full h-auto`.
