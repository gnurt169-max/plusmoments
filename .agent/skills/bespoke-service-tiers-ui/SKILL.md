---
name: bespoke-service-tiers-ui
description: Quy chuẩn thiết kế UX/UI khu vực Gói Dịch Vụ Cưới (Service Packages) trên trang chủ và /bang-gia của plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt bố cục 2 tầng Anti-Cramped (3 cột Core phía trên + 2 thẻ ngang Editorial Haute Couture phía dưới, cấm tuyệt đối ép grid-cols-5), kế thừa quyền lợi thông minh (Progressive Value Inheritance), huy hiệu SIGNATURE chính xác cho gói chủ lực LUXURY, tâm lấy nét ảnh object-[50%_18%], đồng đều chiều cao thẻ (flex flex-col h-full + mt-auto CTA) và nguyên tắc Bespoke không hiển thị bảng giá số. Luôn phối hợp đồng bộ với editorial-luxury-ui và luxury-motion-design.
---

# Bespoke Service Tiers UI — Luxury Wedding Service Packages Standard (`plusmoments.vn`)

Skill này chuẩn hóa kiến trúc thị giác, bố cục và trải nghiệm đọc quyền lợi cho khu vực **Gói Dịch Vụ Cưới (Service Packages)** trên **Trang Chủ (`/`)** và trang **`/bang-gia`** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Trang chi tiết Gói Dịch Vụ `/bang-gia`: **[.agent/skills/bespoke-full-pricing-atelier/SKILL.md](../bespoke-full-pricing-atelier/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Quy Luật Cân Bằng Thị Giác (Anti-Cramped 5-Column Rule)

- **TUYỆT ĐỐI CẤM:** Không bao giờ ép 5 thẻ gói dịch vụ dọc vào cùng 1 hàng ngang (`grid-cols-5` hoặc `xl:grid-cols-5`) trên màn hình Laptop/Desktop. Bề ngang cột dưới `260px` khiến tiêu đề và danh sách quyền lợi bị rớt dòng dày đặc, bí bách, và các thẻ có chiều cao lệch lạc thô kệch.
- **Kiến trúc chuẩn bắt buộc — Bố Cục Tạp Chí Phân Tầng (2-Tier Architectural Grid: 3 Core + 2 Haute Couture):**

### 1.1. Hàng 1 — 3 Gói Nền Tảng (Core Tiers: `grid-cols-1 lg:grid-cols-3 gap-8`)
- Dành cho 3 gói nền tảng đầu tiên: **`TIER 01: CLASSIC`**, **`TIER 02: BASIC`**, **`TIER 03: DELUXE`**.
- **Kết cấu thẻ dọc thanh thoáng:**
  - Khung ảnh đại diện phía trên tỷ lệ `aspect-[4/3]` hoặc `aspect-[4/5]` bo góc tinh tế (`rounded-sm`), tâm lấy nét khuôn mặt **`object-cover object-[50%_18%]`**.
  - Khoảng đệm trong rộng rãi (`p-7 md:p-8`), nền trắng ngà `#FDFBF7`, viền mảnh hairline `1px solid rgba(166, 130, 86, 0.22)` (không đổ bóng đen nặng).
  - Bắt buộc dùng **`flex flex-col h-full`** để cả 3 thẻ trên cùng một hàng có chiều cao bằng nhau tuyệt đối.

### 1.2. Hàng 2 — 2 Gói Thượng Hạng (Haute Couture Tiers: `grid-cols-1 lg:grid-cols-2 gap-8`)
- Dành cho 2 gói cao cấp nhất: **`TIER 04: LUXURY`** (gắn huy hiệu **`✦ SIGNATURE`** chuẩn xác) và **`TIER 05: PREMIUM`**.
- **Kết cấu Thẻ Ngang Editorial (Horizontal Atelier Card):**
  - Bố cục chia 2 cột bên trong mỗi thẻ (`grid-cols-1 sm:grid-cols-12`):
    - **Bên trái (5 cột):** Ảnh chân dung cặp đôi tỷ lệ `aspect-[4/5]` (hoặc `h-full min-h-[340px]`), tâm lấy nét **`object-cover object-[50%_18%]`**, tôn vinh chất ảnh điện ảnh.
    - **Bên phải (7 cột):** Không gian biên tập rộng rãi (`p-7 md:p-9 flex flex-col justify-between`) gồm nhãn `TIER 04` / `TIER 05`, huy hiệu `✦ SIGNATURE` (cho `LUXURY`), tiêu đề Display Serif lớn, dòng kế thừa giá trị, 2–3 đặc quyền đắt giá nhất và nút CTA neo sát đáy.
  - Bề mặt phân tầng tinh tế hơn Hàng 1 (ví dụ nền Champagne mờ `#F3EDE4/75` hoặc viền ánh kim `#A68256/45` cho gói `LUXURY — SIGNATURE`) để tạo điểm nhấn thị giác ngay lập tức mà không dùng màu gắt.

```tsx
// Reference 2-Tier Architectural Grid Pattern
// Tier Row 1: 3 Core Packages (Equal-Height Vertical Cards)
<div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
  {corePackages.map((pkg, idx) => (
    <article key={pkg.id} className="flex flex-col h-full rounded-xl bg-[#FDFBF7] border border-[#A68256]/22 overflow-hidden">
      {/* Portrait-safe image: object-[50%_18%] */}
      <div className="p-7 md:p-8 flex-1 flex flex-col">
        {/* Tier label, Display Serif title, Progressive Value Inheritance */}
        <div className="mt-auto pt-6">
          <button type="button" className="w-full ...">Tư Vấn Gói {pkg.name} ✦</button>
        </div>
      </div>
    </article>
  ))}
</div>

// Tier Row 2: 2 Haute Couture Packages (Horizontal Editorial Cards)
<div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch mt-8 md:mt-10">
  {hautePackages.map((pkg) => (
    <article key={pkg.id} className="grid grid-cols-1 sm:grid-cols-12 h-full rounded-xl bg-[#FDFBF7] border border-[#A68256]/35 overflow-hidden">
      <div className="sm:col-span-5 relative aspect-[4/5] sm:aspect-auto sm:h-full overflow-hidden">
        <img src={pkg.coverImage} alt={pkg.name} className="w-full h-full object-cover object-[50%_18%]" />
      </div>
      <div className="sm:col-span-7 p-7 md:p-8 flex flex-col">
        {/* Signature badge for LUXURY, inherited benefits, 2-3 flagship upgrades, mt-auto CTA */}
      </div>
    </article>
  ))}
</div>
```

---

## 2. Nguyên Tắc Kế Thừa Giá Trị Thông Minh (Progressive Value Inheritance UX)

Để khách hàng chỉ cần lướt mắt 5 giây là nắm ngay sự khác biệt giữa các gói mà không bị ngợp bởi danh sách 10–15 gạch đầu dòng lặp lại:

- **Gói nền tảng (`TIER 01`):** Liệt kê gọn **3–4 quyền lợi cốt lõi** đặc trưng nhất (mỗi dòng tối đa 1–2 câu ngắn gọn, icon `✦` mảnh màu `#A68256`).
- **Từ `TIER 02` trở đi:**
  - Hiển thị ngay dòng dẫn kế thừa tinh tế màu vàng đồng `#A68256`:
    **`✦ Bao gồm toàn bộ quyền lợi gói [Tên gói trước], nâng cấp thêm:`**
  - Chỉ hiển thị trực tiếp **2–3 điểm nâng cấp đắt giá nhất** tạo nên sự khác biệt thực sự của gói đó (loại bỏ các gạch đầu dòng trùng lặp nguyên văn với gói liền dưới).
  - Nếu gói có nhiều quyền lợi chi tiết hơn trong database (`totalFeatures > 3`), hiển thị nút nhỏ thanh lịch: **`Xem toàn bộ {N} quyền lợi ▾`** (mở rộng accordion mượt 60fps hoặc mở modal chi tiết gói khi khách chủ động bấm xem).
- **Quy chuẩn gắn huy hiệu `✦ SIGNATURE`:**
  - Huy hiệu **`✦ SIGNATURE`** (hoặc `MOST CHOSEN`) chỉ được gắn cho **gói chủ lực cao cấp** (`TIER 04: LUXURY` hoặc gói cao cấp được đánh dấu nổi bật đúng trong CMS).
  - **TUYỆT ĐỐI KHÔNG** gắn nhầm huy hiệu `SIGNATURE` vào gói `BASIC` hoặc các gói nền tảng giá thấp làm sai lệch định vị thương hiệu Luxury.

---

## 3. Chuẩn Ảnh, Đồng Đều Chiều Cao & Tư Vấn Bespoke

- **Tâm lấy nét chống cắt đầu bắt buộc:** 100% ảnh đại diện gói dịch vụ sử dụng **`object-cover object-[50%_18%]`** (tuyệt đối cấm `object-center`).
- **Đồng đều chiều cao & neo nút CTA thẳng hàng:**
  - Mọi thẻ trong cùng một hàng đều áp dụng **`flex flex-col h-full`**.
  - Nút CTA **`Tư Vấn Gói [Tên Gói] ✦`** luôn được đẩy xuống sát đáy bằng **`mt-auto pt-6`** để toàn bộ nút trên cùng một hàng thẳng tắp như một đường kẻ thước tạp chí.
- **Zero Numeric Pricing Policy (Bespoke Inquiry Only):**
  - Tuyệt đối **KHÔNG** hiển thị con số tiền VNĐ (`12.000.000đ`, `18tr`...), giá gạch ngang hay nhãn `%` giảm giá trên thẻ gói dịch vụ công khai.
  - Thay bằng trải nghiệm tư vấn cá nhân hóa: bấm **`Tư Vấn Gói [Tên Gói] ✦`** sẽ mở Form / Modal tư vấn đã điền sẵn tên gói hoặc dẫn tới Zalo Concierge của PlusMoments.

---

## 4. Xử Lý Linh Hoạt Số Lượng Gói Từ Database (Dynamic DB Adaptation)

Dữ liệu gói dịch vụ luôn lấy 100% từ PostgreSQL (`ServicePackage`, `published: true`), sắp xếp theo `orderIndex`:
- **Khi có 5 gói:** Hàng 1 = 3 gói đầu (`grid-cols-1 lg:grid-cols-3`), Hàng 2 = 2 gói cao cấp nhất dạng Thẻ Ngang Editorial (`grid-cols-1 lg:grid-cols-2`).
- **Khi có 4 gói:** Hàng 1 = 2 gói đầu (`lg:grid-cols-2`), Hàng 2 = 2 gói cao cấp nhất dạng Thẻ Ngang Editorial (`lg:grid-cols-2`), hoặc 3 + 1 Featured Full-Width Atelier Card (`max-w-4xl mx-auto`).
- **Khi có 3 gói:** 1 hàng `grid-cols-1 lg:grid-cols-3 gap-8` cân đối, nhấn viền ánh kim cho gói chủ lực.
- **Khi có ≥ 6 gói:** Hàng 1 = 3 gói đầu, Hàng 2 = 2 gói cao cấp dạng Thẻ Ngang Editorial, các gói bổ sung xếp lưới `lg:grid-cols-3` bên dưới.

---

## 5. Checklist Kiểm Duyệt Khu Vực Gói Dịch Vụ Cưới

- [ ] Tuyệt đối không dùng `grid-cols-5` hay ép 5 thẻ dọc trên 1 hàng ngang.
- [ ] Áp dụng chuẩn 2 tầng: Hàng 1 gồm 3 gói Core (`lg:grid-cols-3 gap-8`), Hàng 2 gồm 2 gói Haute Couture (`lg:grid-cols-2 gap-8`) dạng Thẻ Ngang Editorial (ảnh trái `4:5`, nội dung phải).
- [ ] Từ Tier 02 trở đi có dòng kế thừa `✦ Bao gồm toàn bộ quyền lợi gói [Gói trước], nâng cấp thêm:` + 2–3 điểm nâng cấp nổi bật + nút `Xem toàn bộ {N} quyền lợi`.
- [ ] Huy hiệu `✦ SIGNATURE` gắn chuẩn xác cho gói chủ lực cao cấp (`LUXURY`), không gắn nhầm vào `BASIC`.
- [ ] Mọi ảnh đại diện gói dùng `object-[50%_18%]`, không cắt đầu cô dâu chú rể.
- [ ] Mọi thẻ cùng hàng dùng `flex flex-col h-full`, nút `Tư Vấn Gói [Tên Gói] ✦` neo thẳng hàng bằng `mt-auto`.
- [ ] Không hiển thị bảng giá số VNĐ hay khuyến mãi `%` trên giao diện công khai.
