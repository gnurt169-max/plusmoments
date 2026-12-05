---
name: luxury-album-exhibition
description: Quy chuẩn trải nghiệm xem chi tiết Album ảnh cưới chuẩn Bespoke Wedding Lookbook & Exhibition cho plusmoments.vn (/bo-suu-tap/[slug]). Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt trang chi tiết Album: bảo toàn tuyệt đối tỷ lệ ảnh gốc (Zero-Crop w-full h-auto), dàn trang tạp chí bất đối xứng xen kẽ ảnh rộng và cặp ảnh đôi, Velvet Cinema Lightbox toàn màn hình (zoom 1x-2x, touch swipe, dải thumbnail), bài viết SEO Drop Cap và chuyển đổi Next Story. Luôn phối hợp đồng bộ với editorial-luxury-ui và luxury-motion-design.
---

# Luxury Album Exhibition — Bespoke Wedding Lookbook Standard (`plusmoments.vn`)

Skill này chuẩn hóa trải nghiệm thưởng lãm trang chi tiết Album ảnh cưới (`/bo-suu-tap/[slug]`) của **PlusMoments Wedding Pictures & Films**, biến mỗi bộ ảnh cưới thành một cuốn sách ảnh triển lãm cao cấp (Bespoke Print Lookbook).

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nguyên Tắc Bất Khả Xâm Phạm Tỷ Lệ Ảnh Gốc (Zero-Crop Gallery Integrity)

- **TUYỆT ĐỐI KHÔNG ÉP CẮT XÉN (`object-cover` kèm khung chiều cao/aspect cố định)** đối với các bức ảnh bên trong gallery của trang chi tiết Album (`/bo-suu-tap/[slug]`). Bố cục ánh sáng, đường dẫn thị giác và khoảng thở đầu/váy cưới do nhiếp ảnh gia căn chỉnh phải được bảo toàn 100%.
- **Hiển thị nguyên bản:** Mọi bức ảnh trong gallery sử dụng **`w-full h-auto block`** (kèm `width` & `height` thực tế từ server metadata để đảm bảo **CLS = 0** trước khi ảnh tải xong).
- **Phân loại hướng ảnh tự động:** Tách mạch hoặc nhận diện tự động ảnh ngang (`landscape`: `width >= height`) và ảnh dọc (`portrait`: `height > width`) để ghép cặp hài hòa, tuyệt đối không ghép 1 ảnh dọc bên cạnh 1 ảnh ngang trong cùng 1 hàng lưới gây lệch chiều cao thô kệch.

```tsx
// Zero-Crop Natural Aspect Frame Pattern
<figure className="relative overflow-hidden rounded-sm bg-[#F3EDE4] border border-[#A68256]/20 group cursor-pointer">
  <img
    src={photo.url}
    alt={photo.altText || `${albumTitle} - Khoảnh khắc #${index + 1}`}
    width={photo.width || undefined}
    height={photo.height || undefined}
    loading="lazy"
    decoding="async"
    draggable={false}
    className="w-full h-auto block pointer-events-none select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
  />
</figure>
```

---

## 2. Nhịp Điệu Dàn Trang Tạp Chí (Editorial Lookbook Pacing)

### 2.1. Màn Mở Đầu (Editorial Cover & Story Header)
- Căn giữa thoáng đạt trên nền kem lụa `#FAF7F2`:
  1. **Eyebrow Concept:** Nhãn vàng đồng `11px` `uppercase tracking-[0.22em]` kèm biểu tượng `✦` và gạch ngang mảnh `#D4B996`.
  2. **Display Serif Title:** Tên cặp đôi / tiêu đề Album bằng font Serif lớn thanh thoát (`font-normal leading-[1.12] text-[#1C1917]`).
  3. **Metadata Tối Giản:** 1 dòng tinh gọn gồm `Địa điểm • Phong cách • Ekip PlusMoments • Số lượng tác phẩm`.
  4. **Đường phân cách vàng đồng mảnh** (`w-16 h-px bg-[#A68256]/60 mx-auto my-6`) tự vẽ ngang (`scaleX: 0 -> 1`).
  5. **Câu chuyện bộ ảnh (`description`):** Đoạn dẫn mở đầu sâu lắng giới hạn `max-w-[65ch]`, `leading-[1.8]`, màu `#57534E`.

### 2.2. Dàn Trang Xen Kẽ Có Chủ Đích (Rhythmic Editorial Sequence)
Không xếp toàn bộ ảnh thành 1 cột dọc dài đều tăm tắp gây nhàm chán; phải tạo nhịp thở như lật từng trang sách ảnh in cao cấp với khoảng thở rộng **`my-8 md:my-14`**:

- **Khung Tiêu Điểm Khổ Rộng (`max-w-5xl mx-auto`):** Dành cho ảnh ngang điện ảnh (`landscape`) mang tính mở chương hoặc khoảnh khắc đắt giá nhất (Toàn cảnh lễ đường, váy cưới tung bay, khung cảnh thiên nhiên rộng).
- **Cặp Ảnh Đôi Song Song (`grid-cols-1 md:grid-cols-2 gap-6 md:gap-10`):** Ghép 2 ảnh dọc (`portrait` + `portrait`) hoặc 2 ảnh ngang (`landscape` + `landscape`) liên tiếp cùng mạch cảm xúc để tạo nhịp đối thoại thị giác (VD: cận cảnh ánh mắt cô dâu bên cạnh nụ cười chú rể).
- **Khung Chân Dung Đơn Tiêu Điểm (`max-w-2xl mx-auto`):** Khi số lượng ảnh dọc lẻ, khung đơn đặt căn giữa với không gian thở hai bên như tác phẩm treo giữa tường phòng tranh.

```tsx
// Rhythmic Sequence Example: Alternate Wide Hero <-> Balanced Diptych Pair
// 1. Wide Landscape Spread
<div className="max-w-5xl mx-auto my-8 md:my-14">
  {renderNaturalPhoto(heroLandscape)}
</div>

// 2. Paired Portrait Diptych
<div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 my-8 md:my-14 items-start">
  {renderNaturalPhoto(portraitA)}
  {renderNaturalPhoto(portraitB)}
</div>
```

---

## 3. Phòng Trưng Bày Toàn Màn Hình (Velvet Cinema Lightbox)

Bấm vào bất kỳ bức ảnh nào trong bộ sưu tập sẽ mở **Velvet Cinema Lightbox** toàn màn hình với đầy đủ tiện ích soi chi tiết cao cấp:

- **Không gian thị giác:**
  - Nền than trầm ấm **`bg-[#12100E]/96 backdrop-blur-xl`**, khóa cuộn nền (`overflow: hidden` + `data-lenis-prevent`).
  - Hiệu ứng mở/đóng mượt (`fade + scale 0.96 -> 1`, `cubic-bezier(0.22, 1, 0.36, 1)`).
- **Thanh điều khiển trên cùng:**
  - Số thứ tự tác phẩm định dạng 2 chữ số (VD: **`04 / 36`**) bằng font mono màu vàng champagne `#D4B996`, tên Album, nút **Lưu yêu thích**, nút **Phóng to / Thu nhỏ (`1x <-> 2x`)**, và nút đóng **`ESC`**.
- **Trải nghiệm tương tác toàn diện:**
  - **Bàn phím:** `ArrowLeft` (ảnh trước), `ArrowRight` (ảnh sau), `Escape` (đóng).
  - **Cảm ứng di động:** Vuốt ngang (`touch swipe >= 48px`) để chuyển ảnh mượt, chạm đúp (`double-tap`) hoặc chụm/tách ngón (`pinch-to-zoom`) để zoom **`1x <-> 2x`** soi rõ chất liệu ren váy cưới, nước ảnh và biểu cảm.
- **Dải Thumbnail Thanh Lịch Cạnh Dưới:**
  - Thanh cuộn ngang thumbnail thu nhỏ tự động căn giữa ảnh đang xem (`scrollIntoView`), viền vàng đồng `#C5A070` đánh dấu ảnh active để khách nhảy nhanh tới bất kỳ khoảnh khắc nào.

---

## 4. Chuyển Đổi Tinh Tế & Khám Phá Tiếp Nối (Editorial Conversion & Next Story)

### 4.1. Bài Viết Câu Chuyện Bộ Ảnh (`seoArticle`)
- Đặt trên bề mặt trắng ngà `#FDFBF7`, viền mảnh `1px solid rgba(166, 130, 86, 0.22)`, `rounded-xl`.
- Trình bày như bài phỏng vấn / bình luận trên tạp chí cưới cao cấp:
  - Đoạn mở đầu áp dụng **chữ cái đầu thả lớn (`Drop Cap`)** màu vàng đồng `#A68256` (`first-letter:float-left first-letter:font-serif first-letter:text-5xl first-letter:leading-[0.82] first-letter:pr-3 first-letter:pt-1 first-letter:text-[#A68256]`).
  - Các thẻ `<h2>` rõ ràng bằng font Serif, độ rộng cột đọc giới hạn `max-w-[65ch]`, giãn dòng `leading-[1.85]`.

### 4.2. Thẻ Mời Tư Vấn Cá Nhân Hóa (Bespoke Concept Conversion)
- Đặt trang nhã ở cuối trang sau hành trình thưởng lãm (không pop-up thô bạo cắt ngang giữa bộ ảnh):
  - Thông điệp gợi cảm xúc: *"Bạn yêu thích phong cách ánh sáng & cảm xúc của bộ ảnh này?"*
  - Nút CTA **Magnetic Champagne**: **`Đặt Lịch Tư Vấn Concept Tương Tự ✦`** (mở form tư vấn điền sẵn tên Concept/Album hoặc dẫn tới Zalo tư vấn trực tiếp, tuyệt đối không ép bảng giá số).

### 4.3. Khám Phá Bộ Sưu Tập Tiếp Theo (Next Story Teaser)
- Cuối trang luôn có khối **Next Story** hiển thị bộ ảnh tiếp theo (ảnh bìa dùng `object-[50%_18%]` portrait-safe, tên cặp đôi, tiêu đề Serif và hiệu ứng chuyển trang mượt mà) để giữ chân người xem đắm chìm trong thế giới thị giác của PlusMoments.

---

## 5. Checklist Kiểm Duyệt Trang Chi Tiết Album

- [ ] Toàn bộ ảnh trong gallery giữ nguyên tỷ lệ gốc (`w-full h-auto`), không cắt xén đầu/váy cưới.
- [ ] Bố cục có nhịp điệu xen kẽ giữa khung tiêu điểm khổ rộng (`max-w-5xl`) và cặp ảnh đôi song song (`gap-6 md:gap-10`, khoảng thở `my-8 md:my-14`).
- [ ] Cinema Lightbox nền `#12100E/96 backdrop-blur-xl`, hiển thị bộ đếm `04 / 36`, hỗ trợ `←`/`→`/`ESC`, vuốt cảm ứng, zoom `1x <-> 2x` và dải thumbnail cạnh dưới.
- [ ] Bài viết `seoArticle` có Drop Cap vàng đồng `#A68256`, thẻ `<h2>` rõ ràng, cột đọc `max-w-[65ch]`.
- [ ] Có khối mời tư vấn cá nhân hóa (`Đặt Lịch Tư Vấn Concept Tương Tự ✦`) và khối **Next Story** cuối trang.
