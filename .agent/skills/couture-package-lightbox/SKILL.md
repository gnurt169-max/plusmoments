---
name: couture-package-lightbox
description: Quy chuẩn thiết kế và kỹ thuật cho trình xem ảnh toàn màn hình (Interactive Fullscreen Gallery Lightbox) và trình diễn ảnh mẫu trong trang Gói Dịch Vụ (/bang-gia) của plusmoments.vn. Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt Lightbox ảnh cưới trong gói dịch vụ: kiến trúc Zero-Dead-Click tách bạch backdrop (z-0) và controls (z-20 + stopPropagation), chỉ khởi tạo currentIndex khi isOpen chuyển false -> true, preload ảnh liền kề (index - 1, index + 1), nền kính mờ trầm ấm bg-[#141210]/95 backdrop-blur-xl, chuyển động Framer Motion crossfade + scale 0.985 -> 1 (0.32s, ease [0.22,1,0.36,1]) kèm drag="x", tính năng soi chi tiết 1.75x (1-Click Loupe / Double-Click Zoom), dải thumbnail tự căn giữa (scrollIntoView inline center, viền vàng đồng #A68256), và thanh chuyển đổi tinh tế trong Lightbox (chỉ số 04 / 08, huy hiệu ✦ GÓI ..., nút Tư Vấn Gói Này ✦ bên cạnh Đóng (ESC) ✕). Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux, luxury-motion-design và bespoke-full-pricing-atelier.
---

# Couture Package Lightbox — Interactive Fullscreen Gallery & Luxury Showcase (`plusmoments.vn`)

Skill này chuẩn hóa kiến trúc tương tác, hiệu năng hiển thị và thẩm mỹ phòng triển lãm nghệ thuật cho **Trình xem ảnh toàn màn hình (Fullscreen Gallery Lightbox)** tại trang **Gói Dịch Vụ (`/bang-gia`)** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**
- Trang chi tiết Gói Dịch Vụ Bespoke: **[.agent/skills/bespoke-full-pricing-atelier/SKILL.md](../bespoke-full-pricing-atelier/SKILL.md)**

---

## 1. Kỷ Luật Tương Tác & Điều Hướng Tuyệt Đối Chính Xác (Zero-Dead-Click Lightbox Architecture)

### 1.1. Tách Bạch Lớp Nền (`backdrop`) Và Lớp Điều Khiển (`controls`)
Mọi Lightbox phải render qua React Portal (`createPortal(..., document.body)`) với `z-[99999]`, khóa cuộn trang nền (`document.body.style.overflow = 'hidden'` kèm `data-lenis-prevent`) và tách lớp sự kiện tuyệt đối:

- **Lớp Backdrop (`z-0`):** Đặt làm một phần tử độc lập phủ toàn màn hình (`fixed inset-0 z-0`) hoặc bắt `onClick` chỉ đóng khi `e.target === e.currentTarget`.
- **Lớp Controls & Media (`z-20`):** Toàn bộ Top Bar, nút mũi tên `<` / `>`, khung ảnh chính và dải thumbnail bên dưới nằm ở `z-20` với `onClick={(e) => e.stopPropagation()}` đầy đủ.
- **Kỷ luật nút bấm React:** Mọi nút điều hướng, nút zoom, nút thumbnail, nút tư vấn và nút đóng bắt buộc khai báo `type="button"` và `aria-label` rõ ràng để tránh lỗi form submit ngoài ý muốn hoặc nút bấm chết.
- **Đa phương thức điều hướng:**
  1. Bấm nút mũi tên trái/phải (`<` / `>`) — hỗ trợ vòng lặp vô tận (`(prev + 1) % total` và `(prev - 1 + total) % total`).
  2. Bấm trực tiếp vào bất kỳ thumbnail nào trên dải phim bên dưới.
  3. Phím cứng: `ArrowLeft` (ảnh trước), `ArrowRight` (ảnh sau), `Escape` (đóng Lightbox; nếu đang phóng to `1.75x`, có thể thoát zoom trước hoặc đóng thẳng nhất quán).
  4. Vuốt ngang tự nhiên (`drag="x"` / touch swipe) trên cảm ứng và trackpad (tắt kéo chuyển ảnh khi đang ở trạng thái zoom `1.75x`).

```tsx
// Zero-Dead-Click Layering Pattern
<motion.div
  role="dialog"
  aria-modal="true"
  data-lenis-prevent
  className="fixed inset-0 z-[99999] flex flex-col justify-between bg-[#141210]/95 backdrop-blur-xl select-none"
>
  {/* z-0: Dedicated Backdrop Layer */}
  <div
    aria-hidden="true"
    onClick={onClose}
    className="fixed inset-0 z-0 cursor-zoom-out"
  />

  {/* z-20: Top Bar */}
  <header
    onClick={(e) => e.stopPropagation()}
    className="relative z-20 flex items-center justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3"
  >
    {/* Left: 04 / 08 + ✦ GÓI CLASSIC | Right: Zoom + Tư Vấn Gói Này ✦ + Đóng (ESC) ✕ */}
  </header>

  {/* z-20: Main Stage + Left/Right Navigation */}
  <div
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
    className="relative z-20 flex-1 flex items-center justify-center px-3 sm:px-16 overflow-hidden"
  >
    {/* Prev / Next buttons with e.stopPropagation() & type="button" */}
  </div>

  {/* z-20: Auto-Centered Filmstrip */}
  <footer
    onClick={(e) => e.stopPropagation()}
    className="relative z-20 px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]"
  >
    {/* Thumbnail buttons with e.stopPropagation() */}
  </footer>
</motion.div>
```

### 1.2. Chống Lỗi Reset `currentIndex` Khi Đang Duyệt Ảnh
- **TUYỆT ĐỐI KHÔNG** đặt `setCurrentIndex(initialIndex)` trong một `useEffect` phụ thuộc vào `images` hoặc các props hay thay đổi reference mỗi lần re-render của component cha.
- Chỉ đồng bộ `currentIndex = initialIndex` (và reset trạng thái zoom về `false`) **duy nhất tại thời điểm `isOpen` chuyển từ `false` $\rightarrow$ `true`** bằng `useRef` theo dõi trạng thái mở trước đó:

```tsx
const wasOpenRef = useRef(false);

useEffect(() => {
  if (isOpen && !wasOpenRef.current) {
    const safeIdx = Math.max(0, Math.min(initialIndex, Math.max(0, images.length - 1)));
    setCurrentIndex(safeIdx);
    setIsZoomed(false);
  }
  wasOpenRef.current = isOpen;
}, [isOpen, initialIndex, images.length]);
```

### 1.3. Tải Trước Ảnh Liền Kề (Adjacent Image Preloading — 0ms Latency)
Mỗi khi `isOpen` là `true` và `currentIndex` thay đổi, tự động preload ảnh đứng trước (`prevIdx`) và ảnh đứng sau (`nextIdx`) bằng `window.Image` để thao tác chuyển ảnh diễn ra tức thì không khựng hay chớp trắng:

```tsx
useEffect(() => {
  if (!isOpen || images.length <= 1) return;
  const prevIdx = (currentIndex - 1 + images.length) % images.length;
  const nextIdx = (currentIndex + 1) % images.length;

  [images[prevIdx], images[nextIdx]].forEach((src) => {
    if (!src) return;
    const img = new window.Image();
    img.decoding = 'async';
    img.src = src;
  });
}, [isOpen, currentIndex, images]);
```

---

## 2. Thẩm Mỹ Phòng Triển Lãm Nghệ Thuật (Quiet Luxury Gallery UI)

### 2.1. Không Gian Nền Kính Mờ Trầm Ấm
- **Bắt buộc sử dụng nền than trầm ấm kèm kính mờ:** `bg-[#141210]/95 backdrop-blur-xl`.
- **Cấm tuyệt đối** nền đen lạnh gắt `#000000` phẳng làm mất độ sâu ánh sáng và độ ấm màu da trong ảnh cưới.
- Toàn bộ viền điều khiển sử dụng chỉ vàng đồng siêu mảnh (`border-[#A68256]/30`, hover `border-[#A68256]/70`) trên nền kính mờ trầm (`bg-[#1C1917]/75`).

### 2.2. Biên Đạo Chuyển Động Mượt Mà (`Framer Motion`)
- Gói Lightbox trong `<AnimatePresence>` và gói ảnh chính trong `<AnimatePresence mode="wait">`.
- **Chuyển ảnh `crossfade + subtle scale`:**
  ```tsx
  <motion.div
    key={activeSrc}
    initial={{ opacity: 0, scale: 0.985 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.985 }}
    transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
    drag={isZoomed ? false : 'x'}
    dragConstraints={{ left: 0, right: 0 }}
    dragElastic={0.18}
    onDragEnd={(_, info) => {
      if (isZoomed) return;
      if (info.offset.x <= -56 || info.velocity.x <= -400) handleNext();
      else if (info.offset.x >= 56 || info.velocity.x >= 400) handlePrev();
    }}
    className="relative flex items-center justify-center max-w-full max-h-full"
  >
    {/* Ảnh chính bảo toàn tỷ lệ gốc (object-contain) */}
  </motion.div>
  ```
- **Bảo toàn tỷ lệ ảnh gốc bên trong Lightbox:** Ảnh chính luôn dùng `max-h-[72dvh] sm:max-h-[76dvh] max-w-[92vw] sm:max-w-[82vw] w-auto h-auto object-contain` để khách thưởng lãm trọn vẹn bố cục gốc (không cắt xén đầu hay tà váy).

### 2.3. Soi Chi Tiết Cao Cấp (1-Click Loupe & Double-Click Zoom `1.75x`)
- Hỗ trợ bật/tắt phóng to **`1.75x`** bằng 2 cách đồng bộ:
  1. Bấm nút kính lúp (`ZoomIn` `+` / `ZoomOut` `-`) trên thanh Top Bar.
  2. Nhấp đúp (`onDoubleClick`) trực tiếp lên bức ảnh đang xem.
- Chuyển động zoom mượt bằng GPU transform (`transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]`, `scale-[1.75]` khi bật, `scale-100` khi tắt), con trỏ chuột đổi tương ứng `cursor-zoom-in` / `cursor-zoom-out`.
- Tự động reset `isZoomed = false` mỗi khi người dùng chuyển sang ảnh khác.

### 2.4. Dải Thumbnail Tự Động Căn Giữa (Auto-Centered Filmstrip)
- Lưu `ref` theo từng nút thumbnail (`thumbRefs.current[idx]`). Khi `currentIndex` thay đổi, tự động cuộn mượt để ảnh đang chọn luôn nằm đúng trung tâm thanh filmstrip:
  ```tsx
  useEffect(() => {
    if (!isOpen) return;
    const activeThumb = thumbRefs.current[currentIndex];
    if (activeThumb) {
      activeThumb.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  }, [isOpen, currentIndex]);
  ```
- **Thẩm mỹ Thumbnail:**
  - Kích thước gọn đều (`w-14 h-14 sm:w-16 sm:h-16 rounded-lg overflow-hidden shrink-0`), ảnh dùng `object-cover object-[50%_18%]` chống cắt đầu.
  - Ảnh đang chọn (`isActive`): viền vàng đồng phát sáng nhẹ **`border-[#A68256] ring-2 ring-[#A68256]/75 shadow-[0_0_16px_rgba(166,130,86,0.45)] opacity-100 scale-105`**.
  - Ảnh chưa chọn: `border-white/15 opacity-50 hover:opacity-85 transition-all`.
  - Thanh cuộn ngang sạch sẽ: `overflow-x-auto no-scrollbar` căn giữa khi số ảnh ít.

---

## 3. Tích Hợp Chuyển Đổi Tinh Tế Ngay Trong Lightbox (In-Lightbox Couture Conversion)

Thanh tiêu đề phía trên (Top Bar) kết hợp mượt mà giữa thông tin triển lãm và hành động tư vấn Bespoke không xâm lấn:

- **Góc trên bên trái (Exhibition Metadata):**
  1. **Chỉ số ảnh 2 chữ số:** Định dạng `String(currentIndex + 1).padStart(2, '0')} / ${String(images.length).padStart(2, '0')}` (VD: **`04 / 08`**) bằng font Monospace/Serif thanh mảnh màu vàng champagne `#D4B996`, `tracking-[0.2em]`.
  2. **Huy hiệu gói vàng đồng:** **`✦ GÓI {packageName.toUpperCase()}`** (VD: `✦ GÓI CLASSIC`, `✦ GÓI LUXURY`) dạng pill mảnh `bg-[#A68256]/18 border border-[#A68256]/45 text-[#E5C99B] text-[10px] sm:text-[11px] uppercase tracking-[0.18em]`.
- **Góc trên bên phải (Action Cluster):**
  1. **Nút Kính Lúp (`+` / `-`):** Vùng chạm tối thiểu `>= 40px` (Mobile `44x44px`), hiện trạng thái `1.75x` khi đang zoom.
  2. **Nút CTA Chuyển Đổi Tinh Tế — `Tư Vấn Gói Này ✦`:**
     - Màu vàng đồng Champagne sang trọng (`bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.16em] font-medium luxury-cta-shimmer`).
     - Khi bấm: đóng Lightbox và kích hoạt ngay `onConsultPackage(packageName)` để mở `ConsultationModal` đã điền sẵn đúng tên gói khách đang xem.
  3. **Nút Đóng — `Đóng (ESC) ✕`:**
     - Rõ ràng, thanh lịch (`bg-[#1C1917]/80 hover:bg-[#292524] border border-white/15 text-[#FAF7F2] rounded-full`), trên Mobile thu gọn còn biểu tượng `✕` kích thước vùng chạm `44x44px` để không chèn ép nút CTA.
- **Kỷ luật thương hiệu:** Tuyệt đối không hiển thị giá tiền số thô, không chèn dòng giảm giá khuyến mãi, không dùng màu cam gạch/đỏ rực và không nhồi nhiều emoji.

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Zero-Dead-Click Layering:** Render qua `createPortal(..., document.body)`, tách `backdrop` (`z-0`) và toàn bộ controls/stage/filmstrip (`z-20`) kèm `e.stopPropagation()`; mọi nút đều có `type="button"` và `aria-label`.
- [ ] **Điều hướng toàn diện không kẹt:** Bấm `<` / `>`, bấm trực tiếp mọi thumbnail, phím `ArrowLeft` / `ArrowRight` / `Escape`, và kéo vuốt `drag="x"` đều hoạt động trơn tru, không bao giờ tự đóng modal ngoài ý muốn.
- [ ] **Không reset `currentIndex`:** Chỉ khởi tạo `currentIndex` khi `isOpen` chuyển từ `false -> true` qua `wasOpenRef`.
- [ ] **Preload ảnh liền kề:** Tự động preload `index - 1` và `index + 1` khi mở và khi chuyển ảnh để độ trễ chuyển khung hình là 0ms.
- [ ] **Quiet Luxury Aesthetics & Motion:** Nền `bg-[#141210]/95 backdrop-blur-xl`, hiệu ứng `crossfade + scale 0.985 -> 1` (`0.32s`, `ease: [0.22, 1, 0.36, 1]`), ảnh chính `object-contain` bảo toàn tỷ lệ gốc.
- [ ] **Soi chi tiết `1.75x`:** Hoạt động đồng bộ qua nút kính lúp (`+`/`-`) và double-click, tự tắt zoom khi đổi ảnh và tạm khóa `drag="x"` khi đang zoom.
- [ ] **Auto-Centered Filmstrip:** Tự động `scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })`, viền vàng đồng `#A68256` phát sáng nhẹ, ảnh thumbnail chuẩn `object-[50%_18%]`.
- [ ] **In-Lightbox Conversion:** Top Bar hiển thị `04 / 08`, huy hiệu `✦ GÓI ...`, nút `Tư Vấn Gói Này ✦` mở đúng modal tư vấn của gói đang xem, bên cạnh nút `Đóng (ESC) ✕`, tương thích chuẩn Thumb-Zone trên Mobile (`env(safe-area-inset-*)`).
