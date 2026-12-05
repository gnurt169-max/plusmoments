---
name: mobile-luxury-ux
description: Quy chuẩn thiết kế trải nghiệm di động Haute Couture (Mobile < 768px) và Thumb-Zone UX cho plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt Header Mobile 3 điểm cân đối kèm Full-Screen Editorial Menu Drawer (100dvh, chữ Serif đánh số 01-06), thanh lọc vuốt ngang một hàng không rớt dòng (overflow-x-auto no-scrollbar snap-x), thanh Mobile Glass Concierge tự ẩn khi cuộn xuống (env(safe-area-inset-bottom)), tỷ lệ chữ mobile (text-[28px] leading-[1.18]), vùng chạm >= 44px và ảnh cưới chống cắt đầu object-[50%_18%]. Luôn phối hợp đồng bộ với editorial-luxury-ui và luxury-motion-design.
---

# Mobile Luxury UX — Haute Couture Responsive & Thumb-Zone Standard (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ trải nghiệm người dùng trên thiết bị di động (**Mobile `< 768px`**) cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, đảm bảo cảm giác tinh tế, gọn gàng như một ấn phẩm tạp chí cưới trên lòng bàn tay, đồng thời tối ưu thao tác một tay (**Thumb-Zone UX**) và tôn vinh trọn vẹn khung hình cưới.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**
- Lịch Đỏ – Lịch Xanh tra cứu ngày đẹp: **[.agent/skills/wedding-demand-calendar/SKILL.md](../wedding-demand-calendar/SKILL.md)**
- Giao diện Ấn Phẩm Lịch Nghệ Thuật: **[.agent/skills/luxury-almanac-calendar-ui/SKILL.md](../luxury-almanac-calendar-ui/SKILL.md)**

---

## 1. Header Mobile Cân Đối 3 Điểm & Haute Couture Full-Screen Menu Drawer

### 1.1. Mobile Top Bar (`h-16 px-4 md:hidden`)
Tạo sự cân đối thị giác tuyệt đối với **3 điểm neo rõ ràng**, không bị lệch tâm hay chật chội nút bấm:
- **Trái — Nút Menu Tạp Chí Bất Đối Xứng (2 gạch mảnh):**
  - Thay thế biểu tượng hamburger 3 gạch dày thô cứng bằng **2 đường gạch mảnh bất đối xứng** (vạch trên dài `22px`, vạch dưới ngắn `14px`, dày `1.5px`), vùng chạm bắt buộc tối thiểu **`44x44px`** (`w-11 h-11`), ghi rõ `type="button"` và `aria-expanded`.
- **Giữa — Logo `PLUS MOMENTS` Căn Tâm Tuyệt Đối:**
  - Đặt chính xác tại tâm ngang bằng **`absolute left-1/2 -translate-x-1/2`** để không bị kéo lệch bởi độ rộng của nút bên trái hay bên phải.
- **Phải — Nút Tư Vấn Một Chạm Màu Vàng Đồng:**
  - Biểu tượng điện thoại mảnh hoặc pill tinh tế **`Tư Vấn`** màu vàng đồng **`#A68256`** (`min-h-[44px]`), cho phép khách gọi hoặc mở ngay luồng tư vấn chỉ bằng 1 chạm ngón cái tay phải.

```tsx
{/* Reference 3-Point Balanced Mobile Top Bar */}
<div className="relative flex md:hidden items-center justify-between h-16 px-4">
  <button
    type="button"
    onClick={() => setMenuOpen(true)}
    aria-label="Mở trình đơn điều hướng"
    aria-expanded={menuOpen}
    className="w-11 h-11 -ml-2 inline-flex flex-col items-start justify-center gap-1.5 pl-2"
  >
    <span className="w-[22px] h-[1.5px] bg-current rounded-full" />
    <span className="w-[14px] h-[1.5px] bg-current rounded-full" />
  </button>

  <Link
    href="/"
    className="absolute left-1/2 -translate-x-1/2 font-serif tracking-[0.16em] text-base uppercase"
  >
    PLUS MOMENTS
  </Link>

  <Link
    href="/lien-he"
    className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] font-medium text-[#A68256]"
  >
    <Phone className="w-3.5 h-3.5" aria-hidden="true" />
    <span>Tư Vấn</span>
  </Link>
</div>
```

### 1.2. Haute Couture Full-Screen Editorial Menu Drawer (`100dvh`)
- **Không dùng menu xổ xuống nhỏ hẹp kiểu cổ điển** dễ bị cắt khuất hoặc rối mắt trên màn hình điện thoại.
- Khi mở menu, trượt mượt một lớp toàn màn hình **`fixed inset-0 z-50 h-[100dvh] bg-[#FAF7F2] text-[#1C1917]`** (khóa cuộn nền `overflow-hidden` trên `body`, dùng Portal hoặc đặt tách khỏi container có `overflow: hidden` / `backdrop-filter`):
  - **Danh sách trang chính kiểu Mục Lục Tạp Chí (Editorial Index):**
    - Font Serif cỡ lớn **`text-3xl font-normal`**, đánh số thứ tự vàng đồng **`01`**, **`02`**, **`03`**... (VD: `01 — Bộ Sưu Tập`, `02 — Gói Dịch Vụ`, `03 — Thiệp Cưới Online`, `04 — Cẩm Nang Cưới`, `05 — Liên Hệ`).
    - Mỗi dòng mục lục có vùng chạm thoáng `min-h-[52px]`, ngăn cách nhẹ bằng `border-b border-[#A68256]/18`, xuất hiện stagger nhẹ `0.05s` với `LUXURY_EASE`.
  - **Chân Menu (Studio Concierge Footer):**
    - Địa chỉ Studio: **`32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh`** (đọc ưu tiên từ settings, fallback địa chỉ chuẩn).
    - Hotline bấm gọi trực tiếp: **`0901 577 993`** (`tel:0901577993`).
    - Nút CTA toàn chiều rộng nổi bật: **`Đặt Lịch Tư Vấn Concept ✦`** (`/lien-he`) kèm `pb-[calc(1.25rem+env(safe-area-inset-bottom))]`.

---

## 2. Thanh Lọc Vuốt Ngang Mượt Mà (Swipeable Editorial Filter Strip)

- **TUYỆT ĐỐI CẤM trên Mobile (`< 768px`):** Không dùng `flex-wrap` cho thanh lọc danh mục nhiều nút ở Trang chủ, `/bo-suu-tap`, `/bang-gia` hay `/blog` khiến chip lọc rớt xuống 2–3 hàng nặng nề chiếm gần nửa màn hình.
- **Quy chuẩn bắt buộc trên Mobile:**
  - Dùng dải vuốt ngang một hàng duy nhất với **`flex items-center overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 px-4 -mx-4 md:mx-0 md:px-0 md:flex-wrap`**.
  - Mỗi chip/tab lọc gắn **`shrink-0 snap-start min-h-[44px]`** để dễ gạt bằng ngón cái và không bao giờ bị co chữ rớt dòng (`whitespace-nowrap`).

```tsx
{/* Reference Swipeable Mobile Filter Strip */}
<div className="flex items-center overflow-x-auto no-scrollbar snap-x snap-mandatory gap-2.5 px-4 -mx-4 md:mx-0 md:px-0 md:flex-wrap">
  {categories.map((cat) => (
    <button
      key={cat}
      type="button"
      className="shrink-0 snap-start min-h-[44px] px-4 rounded-full whitespace-nowrap text-xs uppercase tracking-[0.14em]"
    >
      {cat}
    </button>
  ))}
</div>
```

---

## 3. Thanh Điều Hướng Ngón Cái Thông Minh (Smart Auto-Hide Mobile Concierge Bar)

- **Thay thế cụm nút nổi tròn góc phải dưới trên Mobile (`< 768px`):**
  - Ẩn thanh nổi dọc bên cạnh (`hidden md:flex`) trên màn hình nhỏ vì các nút tròn nổi góc dưới hay che khuất khuôn mặt/váy cưới trong ảnh Lookbook.
  - Thay bằng **Thanh Glass Concierge Mảnh ở cạnh dưới (`fixed bottom-0 inset-x-0 z-40 md:hidden`)** dùng kính mờ ấm **`bg-[#FAF7F2]/92 backdrop-blur-xl border-t border-[#A68256]/25`** và tôn trọng thanh Home của iOS bằng **`pb-[env(safe-area-inset-bottom)]`**.
- **Cơ chế Tự Ẩn Thông Minh (Auto-Hide on Scroll Down):**
  - Dùng `window.scrollY` listener (`passive: true`, có ngưỡng delta tối thiểu `> 12px` để tránh giật) + bộ hẹn giờ dừng cuộn nhẹ (`~600ms–900ms`):
    - **Khi cuộn xuống:** Trượt ẩn mượt xuống dưới (`translate-y-full opacity-0 pointer-events-none`, `duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]`) để khách chiêm ngưỡng trọn vẹn **100% khung hình cưới toàn màn hình**.
    - **Khi vuốt nhẹ lên hoặc dừng cuộn:** Trượt hiện lại êm ái (`translate-y-0 opacity-100`).
  - **Không hiển thị đè trên trang khách mời mở thiệp cưới (`/thiep-cuoi/[slug]`)** (nơi có đĩa than nhạc nền & RSVP riêng).
- **3 Thao Tác Cốt Lõi Chuẩn Thumb-Zone (tối thiểu `min-h-[44px]` mỗi nút):**
  1. **`Gọi 0901 577 993`** (hoặc hiển thị gọn `Gọi Ngay` + số hotline `tel:0901577993` / từ ContactContext).
  2. **`Chat Zalo`** (mở trực tiếp Zalo OA / số Zalo tư vấn từ ContactContext).
  3. **Nút Chính Vàng Đồng / Đen Than:** **`Tư Vấn Concept ✦`** (`/lien-he` hoặc cuộn tới `#tu-van`).

---

## 4. Nhịp Điệu Chữ, Khoảng Thở & Thẻ Cảm Ứng Trên Mobile

| Yếu tố Mobile (`< 768px`) | Quy chuẩn bắt buộc | Lý do UX/UI |
| :--- | :--- | :--- |
| **Display Serif Heading (`h1` / `h2`)** | **`text-[28px] sm:text-4xl leading-[1.18]`** | Giữ tỉ lệ vàng tạp chí, tránh vỡ chữ quá to chiếm hết màn hình hay ngắt từ xấu |
| **Padding ngang trang** | Thống nhất **`px-5`** (`sm:px-6 lg:px-8`) | Tạo lề trắng thanh thoát, không chạm sát mép màn hình điện thoại |
| **Khoảng cách giữa các Section** | **`py-16`** (`md:py-24 lg:py-32`) | Đủ khoảng thở triển lãm mà không bắt người dùng mobile cuộn quá dài |
| **Vùng chạm tối thiểu (Touch Target)** | **`min-h-[44px]`** & **`min-w-[44px]`** (chuẩn Apple HIG / WCAG) | Tránh bấm nhầm khi thao tác bằng một ngón cái |
| **Tâm lấy nét ảnh cưới (Portrait-Safe)** | Bắt buộc **`object-cover object-[50%_18%]`** | Tuyệt đối không cắt mất đầu cô dâu chú rể trên khung dọc/ngang nhỏ |
| **Chống tràn ngang (Zero Horizontal Overflow)** | Không dùng width cố định vượt `100vw`; bọc `overflow-x-clip` ở root | Ngăn hiện tượng trang bị lắc ngang khi vuốt dọc |
| **Nút CTA toàn chiều rộng trên Mobile** | `w-full sm:w-auto min-h-[48px]` cho CTA chính | Dễ chạm bằng cả tay trái lẫn tay phải |

---

## 5. Checklist Kiểm Duyệt Trải Nghiệm Mobile Luxury UX

- [ ] **Mobile Top Bar (`h-16 px-4`):** Cân đối 3 điểm — nút Menu 2 gạch bất đối xứng bên trái (`44x44px`), Logo `PLUS MOMENTS` căn tâm tuyệt đối (`left-1/2 -translate-x-1/2`), nút `Tư Vấn` màu vàng đồng `#A68256` bên phải.
- [ ] **Full-Screen Menu Drawer (`100dvh`):** Nền `#FAF7F2`, danh mục Serif `text-3xl` đánh số `01`, `02`, `03`..., kèm địa chỉ Studio `32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh`, Hotline `0901 577 993` và nút `Đặt Lịch Tư Vấn Concept ✦`.
- [ ] **Filter Strip vuốt ngang:** Trang chủ, `/bo-suu-tap`, `/blog` đều dùng `overflow-x-auto no-scrollbar snap-x gap-2.5` 1 hàng duy nhất trên mobile, không rớt nhiều dòng.
- [ ] **Auto-Hide Mobile Glass Concierge Bar:** Ẩn nút nổi tròn đè ảnh trên mobile; thanh kính mờ dưới hỗ trợ `env(safe-area-inset-bottom)`, tự ẩn khi cuộn xuống và hiện lại khi cuộn lên/dừng cuộn với 3 nút: Gọi Hotline, Chat Zalo, `Tư Vấn Concept ✦`.
- [ ] **Typography, Spacing & Touch:** Tiêu đề mobile `text-[28px] sm:text-4xl leading-[1.18]`, lề ngang `px-5`, giãn section `py-16`, vùng chạm tối thiểu `44x44px` và 100% ảnh dùng `object-[50%_18%]`.
