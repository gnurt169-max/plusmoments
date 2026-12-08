---
name: cinematic-video-modal-mobile
description: Quy chuẩn thiết kế và kỹ thuật cho trình phát video rạp chiếu phim toàn màn hình tối ưu Mobile-First (Cinematic Video Modal) trong khu vực Gói Dịch Vụ & Thước Phim Kỷ Niệm của plusmoments.vn. Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt modal xem video cưới (PREMIUM — Thước Phim Kỷ Niệm, Google Drive/YouTube/Vimeo iframe hoặc HTML5 video): nền rạp chiếu tối sâu bg-[#0F0E0D]/96 backdrop-blur-2xl (cấm nền mờ xuyên sáng), chiều cao chuẩn di động h-[100dvh] kèm khóa cuộn nền, thanh Header trên z-30 với huy hiệu chấm vàng đồng + tiêu đề Serif #FAF7F2 + nút đóng tròn tương phản cao w-10 h-10 bg-white/15 border-white/25, khung video aspect-video rounded-xl border-white/15 không bị badge đè lên thanh điều khiển play/pause/volume/fullscreen, cùng thanh chú thích #D6D3D1 và nút CTA vàng đồng ✦ Tư Vấn Gói Phim Này. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# Cinematic Video Modal Mobile — Mobile-First Cinema Player Standard (`plusmoments.vn`)

Skill này chuẩn hóa trải nghiệm trình chiếu video toàn màn hình (**Cinematic Video Modal** — VD: *PREMIUM — Thước Phim Kỷ Niệm* và các gói phim phóng sự cưới) trên cả **Mobile** lẫn **Desktop** cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Trình xem ảnh toàn màn hình Gói Dịch Vụ: **[.agent/skills/couture-package-lightbox/SKILL.md](../couture-package-lightbox/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nền Rạp Chiếu Tối Sâu & Độ Tương Phản Tuyệt Đối (Cinema-Grade Dark Backdrop)

- **Cấm tuyệt đối nền mờ xuyên sáng:** Không sử dụng `bg-white/20`, `bg-black/40` quá trong suốt hoặc lớp nền để lộ trang sáng bên dưới, gây chìm chữ tiêu đề, chìm chú thích và khó nhìn nút đóng trên điện thoại ngoài trời.
- **Nền chuẩn rạp chiếu phim:** Bắt buộc dùng nền tối sâu trầm ấm kết hợp kính mờ cường độ cao: **`bg-[#0F0E0D]/96 backdrop-blur-2xl`**.
- **Hiển thị chuẩn Viewport di động & Portal:**
  - Render qua React Portal (`createPortal(..., document.body)`) với `z-[99999]` để không bao giờ bị cắt bởi `overflow-hidden` hay stacking context của modal cha.
  - Khung bao ngoài dùng **`fixed inset-0 h-[100dvh] w-full`** (tránh lỗi thanh địa chỉ trình duyệt Mobile che mất nút CTA ở đáy màn hình).
  - Khóa cuộn trang nền khi mở (`document.body.style.overflow = 'hidden'` và gắn `data-lenis-prevent`), khôi phục nguyên trạng khi đóng.
  - Tách bạch lớp `backdrop` (`z-0`, bấm ra ngoài để đóng) với các thanh điều khiển & khung video (`z-30`, kèm `e.stopPropagation()`). Hỗ trợ phím `Escape` để đóng mượt mà (dùng `capture: true` + `e.stopPropagation()` để không đóng nhầm modal cha bên dưới).

---

## 2. Bố Cục Player Chuẩn Tỷ Lệ `16:9` & Không Bị Cắt Thanh Công Cụ Trên Mobile

### 2.1. Thanh Header Trên (`z-30`)
- Bố trí gọn gàng theo vùng an toàn tai thỏ / Dynamic Island:
  `flex items-center justify-between gap-3 px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3`
- **Bên trái (Title & Brand Signature):**
  - Huy hiệu chấm vàng đồng (`w-2 h-2 rounded-full bg-[#A68256] shadow-[0_0_10px_rgba(166,130,86,0.8)] shrink-0`).
  - Tiêu đề gói & thước phim (VD: `PREMIUM — Thước Phim Kỷ Niệm`) bằng font **Serif** màu kem sáng **`#FAF7F2`** rõ nét, xử lý `min-w-0 truncate` (hoặc `line-clamp-1`) để không tràn chữ hay ép nút đóng trên màn hình 360px–390px.
  - Nhãn thương hiệu **`PLUSMOMENTS FILM`** (nếu hiển thị) bắt buộc đặt ngay trên thanh Header này thay vì dán đè lên khung mặt video.
- **Bên phải (High-Contrast Thumb-Friendly Close Button):**
  - Nút đóng hình tròn tương phản cao, dễ chạm bằng ngón cái trên điện thoại:
    `w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer`
  - Bắt buộc khai báo `type="button"` và `aria-label="Đóng trình phát video (ESC)"`.

### 2.2. Khung Video Trung Tâm (`aspect-video w-full`)
- Đặt căn giữa theo cả chiều ngang và chiều dọc trong vùng `flex-1 flex items-center justify-center px-3 sm:px-6 lg:px-10`.
- Khung bọc chuẩn tỷ lệ `16:9` (với video ngang; giữ `max-w-5xl w-full` trên Desktop):
  `relative aspect-video w-full max-w-5xl rounded-xl overflow-hidden bg-black shadow-2xl border border-white/15`
- **Trình phát bên trong:**
  - Với `iframe` (YouTube / Vimeo / Google Drive preview): luôn chiếm trọn `w-full h-full border-0` kèm `allow="autoplay; fullscreen; picture-in-picture"` và `allowFullScreen`.
  - Với thẻ `<video>`: luôn gắn `playsInline controls` và `w-full h-full object-contain`.
- **Kỷ luật Zero-Obstruction Controls:**
  - **TUYỆT ĐỐI KHÔNG** đặt bất kỳ badge, watermark, nhãn `PLUSMOMENTS FILM` hay lớp gradient có nhận sự kiện chuột đè lên thanh điều khiển play/pause/timeline/volume/fullscreen ở cạnh dưới hoặc góc trên của trình phát video.
  - Nếu buộc phải có lớp trang trí mờ trên khung hình, bắt buộc gắn `pointer-events-none` và tránh hoàn toàn vùng 56px đáy & 48px đỉnh của player; khuyến nghị chuyển toàn bộ nhãn trang trí lên Header bar.

### 2.3. Thanh Chú Thích & CTA Chuyển Đổi Phía Dưới (`z-30`)
- Đặt gọn trong vùng an toàn đáy màn hình:
  `px-4 sm:px-6 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-3.5`
- **Văn bản hướng dẫn / chú thích:**
  - Màu kem nhạt độ tương phản cao trên nền tối: `text-xs sm:text-sm text-[#D6D3D1] text-center leading-relaxed max-w-xl`.
  - Ví dụ: *"Xoay ngang điện thoại hoặc bấm biểu tượng toàn màn hình để thưởng thức trọn vẹn chất lượng điện ảnh 4K."*
- **Nút CTA Chuyển Đổi Vàng Đồng Tinh Tế:**
  - Nhãn chuẩn: **`✦ Tư Vấn Gói Phim Này`**
  - Phong cách Quiet Luxury Champagne: `luxury-cta-shimmer min-h-[44px] px-6 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/55 text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer`.
  - Hành động: đóng Video Modal và mở thẳng form tư vấn (`ConsultationModal` hoặc cuộn tới form tư vấn trong `PackageDetailModal`) với đúng gói phim đang xem được chọn sẵn.

---

## 3. Mẫu Cấu Trúc Chuẩn (Reference Pattern)

```tsx
<AnimatePresence>
  {isOpen && (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${packageName} — Thước Phim Kỷ Niệm`}
      data-lenis-prevent
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="fixed inset-0 z-[99999] h-[100dvh] w-full flex flex-col justify-between select-none"
    >
      {/* z-0: Cinema-Grade Dark Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-0 bg-[#0F0E0D]/96 backdrop-blur-2xl"
      />

      {/* z-30: Top Header Bar */}
      <header
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex items-center justify-between gap-3 px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-3 border-b border-white/10"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#A68256] shadow-[0_0_10px_rgba(166,130,86,0.8)] shrink-0"
          />
          <div className="min-w-0">
            <span className="block text-[10px] uppercase tracking-[0.22em] text-[#D4B996] font-medium">
              PLUSMOMENTS FILM
            </span>
            <h3 className="font-serif text-sm sm:text-lg font-normal text-[#FAF7F2] truncate">
              {packageName} — {videoTitle || 'Thước Phim Kỷ Niệm'}
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng trình phát video (ESC)"
          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* z-20: Centered 16:9 Unobstructed Video Stage */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="relative z-20 flex-1 w-full flex items-center justify-center px-3 sm:px-6 lg:px-10 py-3"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="relative aspect-video w-full max-w-5xl rounded-xl overflow-hidden bg-black shadow-2xl border border-white/15"
        >
          {/* iframe hoặc <video playsInline controls className="w-full h-full" /> */}
        </div>
      </div>

      {/* z-30: Footer Caption & Conversion CTA */}
      <footer
        onClick={(e) => e.stopPropagation()}
        className="relative z-30 flex flex-col items-center gap-3.5 px-4 sm:px-6 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <p className="text-xs sm:text-sm text-[#D6D3D1] text-center leading-relaxed max-w-xl">
          Xoay ngang điện thoại hoặc chạm nút toàn màn hình trên trình phát để thưởng thức trọn vẹn chất lượng điện ảnh.
        </p>

        {onConsult && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onConsult();
            }}
            className="luxury-cta-shimmer min-h-[44px] px-6 py-2.5 rounded-full bg-[#A68256] hover:bg-[#8E6D45] border border-[#E5C99B]/55 text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-medium inline-flex items-center justify-center gap-2 shadow-lg transition-colors cursor-pointer"
          >
            <span>✦ Tư Vấn Gói Phim Này</span>
          </button>
        )}
      </footer>
    </motion.div>
  )}
</AnimatePresence>
```

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Nền rạp chiếu tối sâu:** Dùng `bg-[#0F0E0D]/96 backdrop-blur-2xl` (tuyệt đối không nền mờ xuyên sáng), chiều cao `h-[100dvh] w-full`, khóa scroll body (`overflow: hidden` + `data-lenis-prevent`), render qua React Portal (`z-[99999]`).
- [ ] **Header `z-30` chuẩn Mobile Safe-Area:** Có `pt-[max(1rem,env(safe-area-inset-top))]`, bên trái chấm vàng đồng + tiêu đề Serif `#FAF7F2` chống tràn (`truncate`), nhãn `PLUSMOMENTS FILM` nằm trên Header (không đè mặt video), bên phải nút đóng tròn `w-10 h-10 bg-white/15 border-white/25 text-white`.
- [ ] **Khung `aspect-video` sạch 100%:** `rounded-xl overflow-hidden shadow-2xl border border-white/15`, `iframe` hoặc `<video playsInline controls>` chiếm trọn `w-full h-full`, không bị bất kỳ badge/overlay nào chặn thanh play/pause/volume/fullscreen.
- [ ] **Footer chú thích & CTA chuyển đổi:** Văn bản hướng dẫn `text-sm text-[#D6D3D1] text-center leading-relaxed`, padding đáy `pb-[max(1.25rem,env(safe-area-inset-bottom))]`, kèm nút CTA **`✦ Tư Vấn Gói Phim Này`** mở đúng luồng tư vấn cho gói đang xem.
- [ ] **Tương tác an toàn:** Mọi nút gắn `type="button"` và `aria-label`, tách bạch `backdrop` (`z-0`) với `controls` (`z-30` + `e.stopPropagation()`), phím `Escape` đóng modal gọn không ảnh hưởng modal cha.
