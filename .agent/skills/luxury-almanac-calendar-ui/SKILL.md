---
name: luxury-almanac-calendar-ui
description: Quy chuẩn thiết kế giao diện ấn phẩm lịch nghệ thuật cao cấp (Haute Couture Wedding Almanac & Demand Calendar) cho tính năng Lịch Đỏ – Lịch Xanh trên plusmoments.vn. Sử dụng khi nâng cấp hoặc kiểm duyệt hệ màu giấy mỹ thuật Tinted Silk Surface (#FDF4F4, #FAF3E8, #F2F7F5, #EFECE6), chống cắt chữ trong ô lịch (chỉ hiển thị ngày Âm + micro-badge 1-2 từ hoặc ✦), trạng thái Đang Chọn/Hôm Nay tinh tế, bộ chọn nhanh 12 tháng (Month Picker Popover + Mùa Cưới Cao Điểm), danh sách Quick-Pick Ngày Đại Cát trong tháng và thẻ Lịch Vạn Niên Tạp Chí (Bespoke Almanac Inspector với số ngày Serif text-5xl). Luôn phối hợp đồng bộ với wedding-demand-calendar, editorial-luxury-ui, mobile-luxury-ux và luxury-motion-design.
---

# Luxury Almanac Calendar UI — Haute Couture Wedding Almanac Standard (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ thiết kế thị giác, phân cấp bề mặt giấy mỹ thuật và trải nghiệm chọn ngày không ma sát cho tính năng **Lịch Đỏ – Lịch Xanh (`/lich-cuoi`, `/lien-he` và `/admin/calendar`)** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, nâng tầm công cụ tra cứu ngày cưới thành một **Ấn Phẩm Lịch Nghệ Thuật Haute Couture**.

Luôn phối hợp đồng bộ với:
- Thuật toán Âm lịch & 4 cấp độ nhu cầu: **[.agent/skills/wedding-demand-calendar/SKILL.md](../wedding-demand-calendar/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động & Thumb-Zone UX: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Phân Cấp Màu Sắc Tinh Tế Trên Từng Ô Ngày (Tinted Silk Surface System)

Tuyệt đối không để các ô ngày chung một nền trắng đồng loạt rồi chỉ gắn dấu chấm nhỏ xíu khó quan sát. Mỗi trạng thái phải mang một **sắc độ giấy mỹ thuật dịu mắt riêng biệt**, giúp dâu rể liếc mắt **1 giây** là đọc trọn nhịp điệu cả tháng:

| Trạng thái (`DemandLevel`) | Nền giấy mỹ thuật (`bg`) | Viền mảnh (`border`) | Màu số ngày Dương (`ink`) | Dấu hiệu nhận diện |
| :--- | :--- | :--- | :--- | :--- |
| **🔴 Lịch Đỏ (`HIGH`)** — Ngày Đại Cát / Cao Điểm | **`#FDF4F4`** (Hồng phấn trầm ấm) | `border-[#9B2C2C]/25` | **`#8B1E1E`** (Đỏ rượu vang) | Dấu sao vàng đồng **`✦`** hoặc chấm Ruby `#9B2C2C` tinh tế |
| **🟠 Lịch Cam (`MEDIUM`)** — Cuối Tuần / Ngày Tốt | **`#FAF3E8`** (Kem champagne ấm) | `border-[#B7791F]/25` | **`#7C4D12`** (Hổ phách trầm) | Chấm Champagne `#B7791F` |
| **🟢 Lịch Xanh (`LOW`)** — Ngày Thoáng / Ưu Tiên Ekip | **`#F2F7F5`** (Ngọc bích nhạt) | `border-[#2F6F5E]/20` | **`#1E4D40`** (Xanh ngọc trầm) | Chấm Jade `#2F6F5E` |
| **⚫ Đã Kín Lịch (`FULL`)** | **`#EFECE6`** (Xám cát mờ) | `border-[#44403C]/20` | `#78716C` (`line-through opacity-75`) | Gạch mảnh nhẹ hoặc giảm độ tương phản |

### 1.1. Trạng Thái Đang Chọn (`Selected Day`) & Hôm Nay (`Today`)
- **Bỏ kiểu đóng khung pill đen chữ trắng thô cứng** bọc riêng con số ngày hôm nay gây rối mắt và phá vỡ sự thanh thoát của ô lịch.
- **Ngày Đang Chọn (`isSelected`):**
  - Toàn bộ ô chuyển sang nền nhung trầm **`bg-[#1C1917] text-[#FAF7F2]`** kèm viền kép vàng đồng sang trọng **`ring-2 ring-[#A68256] ring-offset-2 ring-offset-[#FDFBF7]`** (số ngày Dương màu `#FAF7F2`, ngày Âm màu `#D4B996`, huy hiệu vàng đồng).
- **Ngày Hôm Nay (`isToday`):**
  - Chỉ gắn một **chấm chỉ báo nhỏ** màu `#A68256` hoặc nhãn siêu mảnh **`Hôm nay`** (`text-[8px] uppercase tracking-[0.14em] text-[#A68256]`), giữ nguyên nền giấy Tinted Silk của ngày đó.

### 1.2. Kỷ Luật Chống Cắt Chữ Trong Ô Lịch (Zero Truncated Gibberish)
- **TUYỆT ĐỐI CẤM:** Không nhồi chuỗi dài như `Hoàng Đạo Đ...`, `Ngày Đại Cát...` bị cắt cụt `...` bên trong ô lịch nhỏ gây nhức mắt.
- **Cấu trúc tối giản 3 điểm trong mỗi ô ngày (`min-h-[60px] sm:min-h-[78px]`):**
  1. **Trên cùng:** Số ngày Dương lịch bằng font Serif rõ nét + chấm/sao `✦` trạng thái ở góc phải.
  2. **Giữa / Dưới:** Ngày Âm lịch ngắn gọn (**`27/10`**, **`1/11`**, **`15/11`**) bằng font mảnh.
  3. **Huy hiệu vi mô (tối đa 1–2 từ, chỉ khi có dịp nổi bật):** **`Đại Cát`**, **`Mùng 1`**, **`Rằm`**, **`Lễ`**, **`Kín`**, hoặc chỉ hiển thị biểu tượng **`✦`** trên màn hình nhỏ.

---

## 2. UX Điều Hướng Nhanh & Danh Sách Ngày Đẹp Trong Tháng (Zero-Friction Discovery)

### 2.1. Thanh Chọn Nhanh 12 Tháng (Interactive Month Picker Popover)
- Bên cạnh hai nút mũi tên tròn mảnh `<` và `>`, tiêu đề **`Tháng 12, 2026 ▾`** phải là một **nút bấm tương tác (`type="button"`)**:
  - Bấm vào sẽ mở bảng chọn nhanh **12 tháng trong năm** (`T1` → `T12`) kèm bộ chuyển năm **`2026` / `2027`** (`type="button"`).
  - Tích hợp thêm dải nút nhảy nhanh 1 chạm tới **Mùa Cưới Cao Điểm** (VD: `Hôm nay`, `Tháng 10`, `Tháng 11`, `Tháng 12`, `Tháng 01/2027`) để dâu rể không phải bấm mũi tên nhiều lần.

### 2.2. Danh Sách "Ngày Đại Cát Nổi Bật Trong Tháng" (Quick-Pick Auspicious Pills)
- Đặt ngay phía dưới lưới lịch (trên nền `#FAF7F2` viền trên hairline `border-t border-[#A68256]/20`), tự động trích xuất **3–5 ngày đẹp nhất** của tháng đang xem (ưu tiên ngày số đẹp `12/12`, ngày Hoàng Đạo đại cát cuối tuần, còn trống Ekip):
  - Hiển thị dưới dạng các thẻ bấm nhanh tinh tế (`overflow-x-auto no-scrollbar snap-x` trên mobile, `flex-wrap` trên desktop):
    - VD: **`✦ 12/12 (4/11 ÂL)`**, **`✦ 19/12 (11/11 ÂL)`**, **`✦ 26/12 (18/11 ÂL)`**.
  - Chạm 1 lần vào thẻ sẽ chọn ngay ngày đó trên lưới lịch và cập nhật tức thì bảng chi tiết **Bespoke Almanac Inspector** bên cạnh.

---

## 3. Bảng Chi Tiết Ngày Dạng Thẻ Lịch Vạn Niên Tạp Chí (Bespoke Almanac Inspector)

Thiết kế cột phải (Desktop `lg:col-span-5`) theo bố cục **Thẻ Lịch Rời Nghệ Thuật (Torn-Page Fine-Art Almanac Card)** trên nền kem cát ấm **`#F3EDE4`** (hoặc `#FDFBF7` viền kép hairline `#A68256/30`):

1. **Đầu Thẻ Lịch Rời (Editorial Date Masthead):**
   - Eyebrow nhỏ: `✦ LỊCH VẠN NIÊN & EKIP PLUSMOMENTS` + huy hiệu trạng thái tinh tế (`Lịch Đỏ`, `Lịch Cam`, `Lịch Xanh`, `Kín Lịch`).
   - **Bố cục 2 cột ngang cân đối:**
     - **Trái:** Con số ngày Dương lịch **cỡ lớn font Serif (`font-serif text-5xl sm:text-6xl leading-none font-normal text-[#1C1917]`)** (VD: `12`).
     - **Phải:** Thứ trong tuần + Tháng/Năm (VD: *Thứ Bảy, Tháng 12 năm 2026*) và khung thông tin **Ngày Âm Lịch & Can Chi** thanh lịch (`Ngày 04/11 Âm lịch • Năm Bính Ngọ • Ngày Giáp Tý`, kèm nhãn `✦ Hoàng Đạo` nếu có).
2. **Thân Thẻ (Concise Studio Insights):**
   - **Tình Trạng Ekip:** Tóm tắt ngắn gọn tình trạng slot & lời khuyên đặt giữ lịch chân thành (không dùng ngôn ngữ hối thúc rẻ tiền).
   - **Gợi Ý Concept & Khung Giờ Đẹp:** Gợi ý bối cảnh (Studio / Ngoại cảnh / Phóng sự cưới) kết hợp khung giờ nắng đẹp phù hợp với mùa & loại ngày đang chọn.
3. **Chân Thẻ (Balanced Dual Conversion CTAs):**
   - Nút chính toàn chiều rộng (`min-h-[48px]`): **`Giữ Lịch Ngày {DD/MM/YYYY} ✦`** (`bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] rounded-full`).
   - Nút phụ cân đối (`min-h-[44px]`): **`Nhắn Zalo Tư Vấn`** (`bg-[#FDFBF7] border border-[#A68256]/45 text-[#1C1917] rounded-full`).

---

## 4. Nâng Cấp Lưới Liền Mạch Hairline, Bộ Lọc Spotlight & Ảnh Concept Thật (Couture Almanac v2)

1. **Lưới Giấy Mỹ Thuật Liền Mạch (`Seamless Hairline Paper Grid`):**
   - Trên trang công khai (`/lich-cuoi`, `/lien-he`), ưu tiên đặt toàn bộ lưới 7 cột trên một mặt giấy kem ngà liền mạch **`bg-[#FDFBF7]`** phân chia bằng đường kẻ hairline siêu mảnh **`border-[#A68256]/15`** (thay vì nhiều hộp bo góc tách rời nhiều màu nền):
     - **`HIGH` (Lịch Đỏ):** Số ngày Serif đỏ rượu `#8B1E1E`, sao 4 cánh `✦` ruby và lớp phủ ánh hồng phấn cực nhẹ `bg-[#8B1E1E]/[0.04]`.
     - **`MEDIUM` (Lịch Cam):** Số ngày `#1C1917` kèm chấm vàng đồng `#A68256`.
     - **`LOW` (Lịch Xanh):** Số ngày `#1C1917` kèm chấm ngọc bích `#2F6F5E`.
     - **`FULL` (Kín Lịch):** Số ngày gạch ngang mờ `text-[#8C8275]/60 line-through`.
   - **Khung chọn trượt mượt (`layoutId="selectedCalendarDay"`):** Ô đang chọn trượt khung nhung trầm `bg-[#1C1917]` viền `#A68256` bằng Framer Motion (`LUXURY_EASE`).
2. **Thanh Chú Thích Kiêm Bộ Lọc Spotlight (`Interactive Spotlight Filter`):**
   - Cho phép khách bấm trực tiếp vào `Tất Cả`, `Lịch Đỏ`, `Lịch Cam`, `Lịch Xanh`, `Chỉ Ngày Còn Trống`; các ngày không thuộc nhóm lọc tự động giảm độ mờ `opacity-30` để làm nổi bật toàn bộ ngày đẹp trong tháng.
3. **Thẻ Chi Tiết Có Ảnh Concept Thật & Chuyển Cảnh `AnimatePresence`:**
   - Đầu cột chi tiết (`lg:col-span-5`) hiển thị banner ảnh cưới thật **`aspect-[21/9]`** lấy từ kho Album CMS (tâm lấy nét **`object-[50%_18%]`**), tự động đổi ảnh theo sắc thái ngày (Lễ Gia Tiên/Phóng Sự Cưới cho Lịch Đỏ, Pre-Wedding lãng mạn cho Lịch Xanh, Studio/Cuối tuần cho Lịch Cam).
   - Chuyển đổi nội dung ngày bằng `<AnimatePresence mode="wait">` (`opacity + y: 8 -> 0`, `0.28s`), hiển thị **Giờ Hoàng Đạo Đẹp**, **Thanh Đo Tình Trạng Ekip (Studio Capacity Indicator)** và nút CTA sạch **`✦ Giữ Lịch Ngày {DD/MM/YYYY}`** (không lặp icon `✨ ✦`).

---

## 5. Checklist Kiểm Duyệt Giao Diện Lịch Nghệ Thuật (Almanac UI QA)

- [ ] **Tinted Silk Surface:** 4 cấp độ ngày dùng đúng 4 sắc giấy dịu mắt (`#FDF4F4`, `#FAF3E8`, `#F2F7F5`, `#EFECE6`) và màu số ngày tương ứng (`#8B1E1E`, `#7C4D12`, `#1E4D40`, `#78716C`).
- [ ] **Selected & Today:** Ngày đang chọn dùng `#1C1917` chữ `#FAF7F2` (hoặc viền kép vàng đồng `#A68256`); ngày Hôm nay không dùng pill đen thô cứng mà dùng chấm/nhãn `Hôm nay` thanh mảnh.
- [ ] **Zero Truncation:** Ô lịch không bao giờ bị cắt cụt chữ `Hoàng Đạo Đ...`; chỉ hiện số ngày Dương, ngày Âm (`27/10`) và micro-badge 1–2 từ (`Đại Cát`, `Mùng 1`, `Rằm`, `Lễ`) hoặc `✦`.
- [ ] **Zero-Friction Navigation:** Tiêu đề `Tháng MM, YYYY ▾` bấm mở bảng chọn 12 tháng + chuyển năm + nút nhảy nhanh Mùa Cưới Cao Điểm; có dải `Quick-Pick Auspicious Pills` liệt kê 3–5 ngày đẹp nhất trong tháng.
- [ ] **Bespoke Almanac Inspector:** Hiển thị số ngày Dương `font-serif text-5xl` bên cạnh Thứ & khung Âm lịch/Can Chi, tình trạng Ekip, gợi ý Concept + khung giờ đẹp và 2 nút hành động cân đối.
