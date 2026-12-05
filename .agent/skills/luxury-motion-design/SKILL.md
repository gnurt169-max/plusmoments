---
name: luxury-motion-design
description: Quy chuẩn thiết kế chuyển động Editorial Luxury & Cinematic Wedding Motion dành riêng cho plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt hiệu ứng cuộn trang, reveal ảnh cưới, typography serif, Hero Ken Burns, nút CTA ánh kim Champagne, header kính mờ, gallery parallax, lightbox và chuyển cảnh trang chuẩn 60fps & Core Web Vitals.
---

# Luxury Motion Design — Editorial & Cinematic Wedding Standard (`plusmoments.vn`)

Skill này định nghĩa bộ tiêu chuẩn chuyển động thống nhất cho toàn bộ giao diện công khai của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**. Mọi hiệu ứng mới hoặc nâng cấp UI đều phải tuân thủ triết lý, bộ 8 hiệu ứng chuẩn, kỷ luật hiệu năng/SEO dưới đây và phối hợp đồng bộ với **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**, **[.agent/skills/luxury-album-exhibition/SKILL.md](../luxury-album-exhibition/SKILL.md)**, **[.agent/skills/bespoke-wedding-invitation/SKILL.md](../bespoke-wedding-invitation/SKILL.md)**, **[.agent/skills/bespoke-invitation-atelier-hub/SKILL.md](../bespoke-invitation-atelier-hub/SKILL.md)**, **[.agent/skills/bespoke-service-tiers-ui/SKILL.md](../bespoke-service-tiers-ui/SKILL.md)**, **[.agent/skills/editorial-journal-showcase/SKILL.md](../editorial-journal-showcase/SKILL.md)** cùng **[.agent/skills/editorial-magazine-hub/SKILL.md](../editorial-magazine-hub/SKILL.md)** và **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)** và **[.agent/skills/wedding-demand-calendar/SKILL.md](../wedding-demand-calendar/SKILL.md)** và **[.agent/skills/luxury-almanac-calendar-ui/SKILL.md](../luxury-almanac-calendar-ui/SKILL.md)**.

---

## 1. Triết Lý Chuyển Động (Motion Philosophy)

### Nhịp điệu & Quán tính điện ảnh
- **Chậm rãi, trầm tĩnh, có trọng lượng (Velvet & Cinematic Inertia):** Mọi chuyển động mang cảm giác như lật trang tạp chí cưới cao cấp hoặc ngắm khung hình phim nhựa 35mm — mượt mà, êm ái và dừng lại đầy kiểm soát.
- **Đường cong gia tốc chuẩn (Mandatory Easing Curves):**
  - **Primary Editorial Ease (Expo / Quint Out):** `cubic-bezier(0.22, 1, 0.36, 1)` — dùng cho hầu hết reveal ảnh, typography, modal, header transition.
  - **Cinematic Drift (Linear / Gentle Sine):** `cubic-bezier(0.37, 0, 0.63, 1)` — dùng cho Hero Ken Burns & shimmer ánh kim.
  - **Micro-interaction Ease:** `cubic-bezier(0.25, 1, 0.5, 1)` — dùng cho magnetic CTA & hover focus.
- **TUYỆT ĐỐI CẤM:** Không dùng hiệu ứng bật nảy (`bounce`, `elastic`, spring quá cứng/nhún kiểu hoạt hình), không lắc/rung gắt, không chớp nháy hoặc trượt quá nhanh gây giật cục.

### Bảng màu thương hiệu PlusMoments (Brand Palette Tokens)
Mọi chuyển động ánh sáng, viền shimmer, màn che curtain và kính mờ phải tôn trọng đúng hệ màu thương hiệu:

| Token | Mã màu | Vai trò trong chuyển động |
| :--- | :--- | :--- |
| **Warm Cream Surface** | `#FAF7F2` | Nền trang chủ đạo, nền kính mờ header (`bg-[#FAF7F2]/88`), màn che curtain reveal |
| **Deep Charcoal Ink** | `#1C1917` | Typography Serif chính, overlay Lightbox (`bg-[#1C1917]/92`), nút CTA nền trầm |
| **Champagne Gold** | `#A68256` | Điểm nhấn viền mảnh, hover link, thanh tiến độ đọc bài |
| **Luminous Champagne** | `#C5A070` | Vệt ánh kim shimmer lướt trên nút CTA, đường kẻ mảnh hairline header |

```ts
// Recommended shared motion tokens (e.g. src/lib/motion-tokens.ts)
export const LUXURY_EASE = [0.22, 1, 0.36, 1] as const;
export const LUXURY_VIEWPORT = { once: true, amount: 0.15 } as const;
export const LUXURY_COLORS = {
  cream: '#FAF7F2',
  charcoal: '#1C1917',
  champagne: '#A68256',
  champagneLight: '#C5A070',
} as const;
```

---

## 2. Bộ 8 Hiệu Ứng Chuẩn Editorial Luxury (Bắt Buộc Chuẩn Hóa)

### 2.1. Cinematic Curtain Image Reveal
Ảnh mới xuất hiện bằng hiệu ứng mở màn che (`clip-path`) kết hợp thu phóng nhẹ `scale(1.08) -> scale(1)` trong **`1.1s`**, tái hiện cảm giác như đang rửa ảnh phim cao cấp trong phòng tối.

- **Thông số chuẩn:**
  - `duration`: `1.1s`
  - `easing`: `cubic-bezier(0.22, 1, 0.36, 1)`
  - Khung ảnh: `clip-path: inset(12% 0% 0% 0%)` → `inset(0% 0% 0% 0%)` kết hợp `opacity: 0.01 -> 1`
  - Ảnh bên trong: `transform: scale(1.08)` → `scale(1)`
- **Lưu ý LCP:** Không áp dụng `opacity: 0` hoặc `clip-path` ẩn cho ảnh **Hero đầu tiên (above-the-fold)**; chỉ áp dụng Curtain Reveal cho ảnh below-the-fold.

```tsx
// Framer Motion pattern
<motion.div
  initial={{ clipPath: 'inset(10% 0% 0% 0%)', opacity: 0.01 }}
  whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
  viewport={{ once: true, amount: 0.15 }}
  transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
  className="overflow-hidden rounded-2xl bg-[#FAF7F2]"
>
  <motion.img
    initial={{ scale: 1.08 }}
    whileInView={{ scale: 1 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
    src={src}
    alt={alt}
    className="w-full h-full object-cover will-change-transform"
  />
</motion.div>
```

---

### 2.2. Editorial Typography Stagger
Tiêu đề Serif lớn (`<h1>`, `<h2>`) xuất hiện theo từng dòng trong khung cắt `overflow-hidden` với chuyển động `translateY(100%) -> 0` và độ trễ **`0.08s`** giữa các dòng.

- **Thông số chuẩn:**
  - Mỗi dòng bọc trong `<span className="block overflow-hidden">`
  - Dòng chữ bên trong trượt từ `translateY(100%)` → `translateY(0%)`
  - `duration`: `0.85s`, `stagger`: `0.08s`, `ease`: `[0.22, 1, 0.36, 1]`
- **SSR/SEO Guardrail:** Văn bản đầy đủ nằm trong đúng thẻ ngữ nghĩa `<h1>`/`<h2>` ngay từ SSR, không dùng `display: none` hay render rỗng chờ client mount.

```tsx
// Editorial line-by-line mask reveal
{lines.map((line, index) => (
  <span key={index} className="block overflow-hidden">
    <motion.span
      className="block"
      initial={{ y: '100%' }}
      whileInView={{ y: '0%' }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.85,
        delay: index * 0.08,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {line}
    </motion.span>
  </span>
))}
```

---

### 2.3. Silky Smooth Scroll (Lenis)
Tích hợp cuộn trang có quán tính mượt như lụa trên **Desktop**, tự động tắt hoặc giữ cuộn gốc trên thiết bị cảm ứng (`touch`) và tôn trọng `prefers-reduced-motion` để luôn đạt **60fps**.

- **Thông số chuẩn (Lenis):**
  - `duration`: `1.2`
  - `easing`: `(t) => Math.min(1, 1.001 - Math.pow(2, -10 * t))` (Expo Out)
  - `smoothWheel`: `true`
  - `touchMultiplier`: tắt smooth touch (`syncTouch: false`) trên mobile/tablet để giữ cảm giác cuộn tự nhiên của iOS/Android và tránh tụt FPS.
  - Bỏ qua các vùng cuộn độc lập trong Modal/Drawer bằng thuộc tính `data-lenis-prevent`.

```tsx
// Desktop-only Lenis provider guard
const isTouchDevice =
  window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const prefersReduced =
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

if (isTouchDevice || prefersReduced) return;
```

---

### 2.4. Subtle Ken Burns Hero
Ảnh nền Hero phóng nhẹ cực chậm **`scale(1.0) -> scale(1.06)` trong `12s`** tạo chiều sâu điện ảnh sống động mà không làm phân tâm khỏi thông điệp chính.

- **Thông số chuẩn:**
  - Keyframe CSS thuần GPU (`transform` only) để không tăng JS bundle và tối ưu **LCP**:
  - `scale(1)` → `scale(1.06)` trong `12s`, `ease-in-out`, `alternate infinite` (hoặc `forwards` một chiều tùy bố cục Hero).
  - Tắt hoàn toàn animation khi `prefers-reduced-motion: reduce`.

```css
@keyframes luxury-ken-burns {
  0% {
    transform: scale(1) translate3d(0, 0, 0);
  }
  100% {
    transform: scale(1.06) translate3d(0, -0.5%, 0);
  }
}

.animate-luxury-ken-burns {
  animation: luxury-ken-burns 12s cubic-bezier(0.37, 0, 0.63, 1) infinite alternate;
  will-change: transform;
}

@media (prefers-reduced-motion: reduce) {
  .animate-luxury-ken-burns {
    animation: none;
  }
}
```

---

### 2.5. Magnetic Champagne CTA & Shimmer Border
Nút bấm hành động chính (Đặt lịch tư vấn, Xem bảng giá, Khám phá bộ sưu tập) mang viền ánh kim Champagne lướt nhẹ khi hover và lực hút từ tính tinh tế **`±4px`** trên Desktop.

- **Thông số chuẩn:**
  - **Magnetic Pull:** Trên `pointer: fine` (chuột desktop), dịch chuyển nút theo con trỏ với biên độ tối đa `clamp(-4px, dx * 0.15, 4px)` và `clamp(-4px, dy * 0.15, 4px)`; khi `onPointerLeave` trả mượt về `(0, 0)` bằng `cubic-bezier(0.22, 1, 0.36, 1)` trong `0.45s`.
  - **Shimmer Border / Sheen:** Dải sáng nghiêng (`linear-gradient(110deg, transparent 25%, rgba(197,160,112,0.45) 50%, transparent 75%)`) quét nhẹ từ trái sang phải trong `0.9s` khi hover.
  - **Màu sắc:** Nền `#1C1917` chữ `#FAF7F2` viền `#A68256`/`#C5A070` (hoặc nút Champagne nền `#A68256` chữ trắng).

```css
.luxury-cta-shimmer {
  position: relative;
  overflow: hidden;
  border: 1px solid rgba(197, 160, 112, 0.55);
}

.luxury-cta-shimmer::after {
  content: '';
  position: absolute;
  inset: 0;
  transform: translateX(-120%) skewX(-18deg);
  background: linear-gradient(
    90deg,
    transparent,
    rgba(197, 160, 112, 0.38),
    transparent
  );
  transition: transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
}

.luxury-cta-shimmer:hover::after {
  transform: translateX(120%) skewX(-18deg);
}
```

---

### 2.6. Frosted Glass Header Transition
Thanh điều hướng trên cùng trong suốt khi đang ở đầu trang trên nền Hero tối/điện ảnh; khi người dùng cuộn xuống quá ngưỡng (`scrollY > 32px`), chuyển mượt sang lớp kính mờ ấm kèm đường kẻ mảnh vàng đồng.

- **Thông số chuẩn:**
  - **Trạng thái Top (trên Hero):** `bg-transparent border-b border-transparent`
  - **Trạng thái Scrolled:** `backdrop-blur-md bg-[#FAF7F2]/88 border-b border-[#C5A070]/30 shadow-[0_8px_30px_rgba(28,25,23,0.06)]`
  - **Transition:** `transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`
  - Dùng `passive: true` trên scroll listener hoặc `IntersectionObserver` với 1 sentinel `1px` ở đầu trang để tránh layout thrashing.

---

### 2.7. Gallery Parallax & Soft Focus Hover
Khu vực trưng bày Bộ Sưu Tập Ảnh Cưới sử dụng chuyển động tương phản nhẹ giữa các cột và hiệu ứng spotlight tinh tế khi di chuột.

- **Thông số chuẩn:**
  - **Desktop 2-Column Parallax Offset:** Trên `lg:` trở lên, cột phải có độ lệch cuộn rất nhẹ (`translateY` lệch khoảng `24px–48px` theo tiến độ cuộn hoặc offset ban đầu `lg:mt-12`) để tạo nhịp tạp chí bất đối xứng sang trọng. Trên mobile (`< 1024px`) tắt hoàn toàn parallax để giữ cuộn mượt 60fps.
  - **Soft Focus Hover (Spotlight Siblings):** Khi hover vào một thẻ Bộ Sưu Tập trong grid (`group/gallery`), các thẻ còn lại giảm nhẹ độ nổi (`opacity: 0.78`, `scale(0.995)`) trong khi thẻ đang hover giữ `opacity: 1` và ảnh phóng nhẹ `scale(1.04)` trong `0.7s ease-[cubic-bezier(0.22,1,0.36,1)]`.

```tsx
// Pure CSS Soft Focus Hover (zero JS re-renders!)
<div className="group/gallery grid grid-cols-1 md:grid-cols-2 gap-8">
  {albums.map((album) => (
    <article
      key={album.id}
      className="transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/gallery:opacity-75 hover:!opacity-100"
    >
      {/* Album card content */}
    </article>
  ))}
</div>
```

---

### 2.8. Page & Modal Velvet Transition
Chuyển trang và mở Lightbox xem ảnh cưới độ phân giải cao sử dụng hiệu ứng tan biến mượt như nhung (`fade + scale`), đi kèm đầy đủ điều khiển bàn phím và vuốt cảm ứng.

- **Thông số chuẩn:**
  - **Overlay Backdrop:** `opacity: 0 -> 1`, nền `#1C1917/92` + `backdrop-blur-md` trong `0.35s`.
  - **Modal / Lightbox Frame:** `opacity: 0, scale: 0.96` → `opacity: 1, scale: 1` trong `0.45s` với `cubic-bezier(0.22, 1, 0.36, 1)`.
  - **Điều hướng bắt buộc cho Lightbox:**
    - Bàn phím: `Escape` (đóng), `ArrowLeft` (ảnh trước), `ArrowRight` (ảnh sau).
    - Cảm ứng: Vuốt ngang (`touchstart` / `touchend` với ngưỡng `>= 48px`) để chuyển ảnh mượt trên điện thoại.
    - Khóa cuộn nền (`overflow: hidden` + `data-lenis-prevent`) khi Lightbox đang mở, và gắn portal ra `document.body` để không bị cắt bởi `overflow: hidden` của container cha.

---

## 3. Kỷ Luật Hiệu Năng & SEO (Performance & Core Web Vitals Guardrails)

Mọi triển khai chuyển động trên `plusmoments.vn` phải vượt qua 4 nguyên tắc bắt buộc sau:

1. **Chỉ Animate Thuộc Tính GPU-Accelerated:**
   - Chỉ được animate `transform`, `opacity`, và `clip-path`.
   - **Cấm** animate `top`, `left`, `width`, `height`, `margin`, `padding`, `background-position` liên tục gây Layout/Paint thrashing và tụt **CLS / INP**.
   - Chỉ gắn `will-change: transform` cho các phần tử đang thực sự chuyển động; không gắn tràn lan lên hàng chục thẻ cùng lúc để tránh ngốn VRAM trên iOS Safari.

2. **Viewport Once & Không Nhấp Nháy (No Reverse-Scroll Flicker):**
   - Mọi phần tử reveal khi cuộn (`whileInView` hoặc `IntersectionObserver`) **BẮT BUỘC** dùng:
     `viewport={{ once: true, amount: 0.15 }}` (tương đương `threshold: 0.15`, `unobserve()` ngay sau khi hiển thị lần đầu).
   - Không ẩn lại phần tử khi người dùng cuộn ngược lên.

3. **SSR-Friendly cho Googlebot & Bảo Vệ LCP:**
   - Toàn bộ nội dung chữ (`<h1>`, `<h2>`, mô tả, bài viết SEO, link điều hướng) và thẻ `<img>` phải tồn tại đầy đủ trong HTML ngay từ **Server-Side Render** lần đầu.
   - Không bao giờ dùng `if (!mounted) return null;` để bọc nội dung chính hoặc tiêu đề SEO.
   - Ảnh Hero LCP đầu tiên phải hiển thị tức thì (`priority={true}`, `fetchPriority="high"`, không chờ `whileInView` hay trễ `opacity: 0`).

4. **Tôn Trọng `prefers-reduced-motion` (Accessibility):**
   - Luôn có fallback tắt chuyển động dịch chuyển/parallax/Ken Burns khi người dùng bật **Reduce Motion** trên macOS/iOS/Windows:
     - Với CSS: bọc trong `@media (prefers-reduced-motion: reduce)` đặt `animation: none !important; transition-duration: 0.01ms !important; transform: none !important;`.
     - Với Framer Motion: bọc root bằng `<MotionConfig reducedMotion="user">` và kiểm tra `useReducedMotion()` trước khi bật parallax/magnetic/stagger.

---

## 4. Checklist Kiểm Duyệt Trước Khi Deploy Motion

- [ ] Easing dùng đúng `cubic-bezier(0.22, 1, 0.36, 1)` (không có hiệu ứng bounce/giật).
- [ ] Bảng màu khớp `#FAF7F2` (kem ấm), `#1C1917` (than trầm), `#A68256` / `#C5A070` (vàng đồng Champagne).
- [ ] Ảnh Hero LCP đầu trang render ngay không bị ẩn bởi reveal delay; chỉ áp dụng Ken Burns CSS nhẹ (`12s`).
- [ ] Tất cả reveal below-the-fold dùng `once: true, amount: 0.15`.
- [ ] Parallax & Magnetic chỉ kích hoạt trên Desktop (`pointer: fine`, `>= 1024px`), giữ 60fps tuyệt đối trên Mobile.
- [ ] Lightbox hỗ trợ `Escape`, `ArrowLeft`, `ArrowRight`, vuốt cảm ứng và không bị tràn `overflow: hidden`.
- [ ] Đã kiểm tra trạng thái `prefers-reduced-motion: reduce` hiển thị sạch, không kẹt `opacity: 0`.
