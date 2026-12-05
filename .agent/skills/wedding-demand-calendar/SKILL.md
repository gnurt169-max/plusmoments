---
name: wedding-demand-calendar
description: Quy chuẩn thiết kế và triển khai tính năng Lịch Đỏ – Lịch Xanh (Tra Cứu Ngày Đẹp & Mức Độ Nhu Cầu Chụp Ảnh Cưới) cho plusmoments.vn. Sử dụng khi xây dựng hoặc nâng cấp thuật toán chuyển đổi Dương lịch - Âm lịch Việt Nam, phân loại 4 cấp độ nhu cầu chuẩn màu Quiet Luxury (Lịch Đỏ #9B2C2C, Lịch Vàng Đồng #B7791F, Lịch Xanh #2F6F5E, Kín Lịch #44403C), công cụ tra cứu ngày đẹp chuyển đổi khách hàng (/lich-cuoi, /lien-he) và trang quản trị năng lực Ekip (/admin/calendar) hỗ trợ ghi đè thủ công (Override). Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và luxury-motion-design.
---

# Wedding Demand Calendar — Lịch Đỏ – Lịch Xanh & Auspicious Date Engine (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc thuật toán, hệ thống màu sắc Quiet Luxury, dữ liệu quản trị và trải nghiệm chuyển đổi hai chiều cho tính năng **Lịch Đỏ – Lịch Xanh (Tra Cứu Ngày Đẹp & Mức Độ Nhu Cầu Chụp Ảnh Cưới)** trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Giao diện Ấn Phẩm Lịch Nghệ Thuật: **[.agent/skills/luxury-almanac-calendar-ui/SKILL.md](../luxury-almanac-calendar-ui/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động & Thumb-Zone UX: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Hệ Thống Phân Loại 4 Cấp Độ Nhu Cầu & Ngày Đẹp (Bespoke Luxury Color Tokens)

Mọi màu sắc trạng thái lịch đều phải trầm ấm, thanh lịch và hài hòa tuyệt đối với nền kem lụa **`#FAF7F2`** cùng vàng đồng Champagne **`#A68256`** của PlusMoments (**tuyệt đối KHÔNG dùng đỏ/xanh/cam neon chói mắt**):

| Cấp độ (`DemandLevel`) | Tên hiển thị | Màu chủ đạo (Dot / Accent) | Nền ô lịch (Tint) | Viền mảnh (Border) | Tiêu chuẩn kích hoạt tự động |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`HIGH_DEMAND`** | **Lịch Đỏ — Ngày Đại Cát / Cao Điểm** | `#9B2C2C` (Deep Ruby) | `#9B2C2C/10` (`#F8ECEC`) | `border-[#9B2C2C]/30` | Ngày Hoàng Đạo đại cát mùa cưới, ngày số đẹp (`14/02`, `08/08`, `09/09`, `10/10`, `11/11`, `12/12`), cuối tuần cao điểm mùa cưới (**Tháng 9 – Tháng 3 Âm lịch**), hoặc ngày đã có **≥ 2 booking** thực tế |
| **`MEDIUM_DEMAND`** | **Lịch Vàng Đồng / Cam — Ngày Đẹp / Nhu Cầu Khá** | `#B7791F` (Burnished Amber) | `#B7791F/10` (`#F8F1E4`) | `border-[#A68256]/40` | Cuối tuần (Thứ 7, Chủ Nhật) ngoài mùa cao điểm, ngày tốt lịch vạn niên, ngày Mùng 1 / Rằm đẹp, hoặc dịp nghỉ lễ Dương lịch (`30/04`, `01/05`, `02/09`, `01/01`) |
| **`LOW_DEMAND`** | **Lịch Xanh — Ngày Thoáng / Ưu Tiên Ekip** | `#2F6F5E` (Deep Jade) | `#2F6F5E/10` (`#EAF2EF`) | `border-[#2F6F5E]/30` | Ngày trong tuần thoáng lịch, ít đông đúc tại phim trường & điểm ngoại cảnh — lý tưởng để chụp Pre-wedding riêng tư và dễ chọn Ekip chủ lực |
| **`FULL`** | **Kín Lịch — Đã Đủ Ekip** | `#44403C` (Smoked Charcoal) | `#44403C/12` (`#EAE7E3`) | `border-[#44403C]/30` | Số booking thực tế chạm ngưỡng tối đa trong ngày (mặc định **`3` ekip/ngày**, Admin tùy chỉnh được) hoặc Admin chủ động khóa ngày nghỉ/kín show |

```ts
export type WeddingDemandLevel =
  | 'HIGH_DEMAND'
  | 'MEDIUM_DEMAND'
  | 'LOW_DEMAND'
  | 'FULL';

export const DEMAND_LEVEL_TOKENS: Record<
  WeddingDemandLevel,
  {
    label: string;
    shortLabel: string;
    hex: string;
    bgClass: string;
    borderClass: string;
    textClass: string;
    dotClass: string;
    advice: string;
  }
> = {
  HIGH_DEMAND: {
    label: 'Lịch Đỏ — Ngày Đại Cát / Cao Điểm',
    shortLabel: 'Lịch Đỏ',
    hex: '#9B2C2C',
    bgClass: 'bg-[#9B2C2C]/[0.09]',
    borderClass: 'border-[#9B2C2C]/30',
    textClass: 'text-[#822424]',
    dotClass: 'bg-[#9B2C2C]',
    advice: 'Ngày đại cát có nhu cầu đặt ekip rất cao — nên giữ lịch sớm từ 1–3 tháng để đảm bảo ekip chủ lực.',
  },
  MEDIUM_DEMAND: {
    label: 'Lịch Vàng Đồng — Ngày Đẹp / Nhu Cầu Khá',
    shortLabel: 'Lịch Cam',
    hex: '#B7791F',
    bgClass: 'bg-[#B7791F]/[0.10]',
    borderClass: 'border-[#A68256]/40',
    textClass: 'text-[#8F5D14]',
    dotClass: 'bg-[#B7791F]',
    advice: 'Ngày đẹp thuận lợi cuối tuần hoặc dịp lễ — phù hợp cả Phóng Sự Cưới lẫn Pre-wedding.',
  },
  LOW_DEMAND: {
    label: 'Lịch Xanh — Ngày Thoáng / Ưu Tiên Ekip',
    shortLabel: 'Lịch Xanh',
    hex: '#2F6F5E',
    bgClass: 'bg-[#2F6F5E]/[0.09]',
    borderClass: 'border-[#2F6F5E]/30',
    textClass: 'text-[#24594B]',
    dotClass: 'bg-[#2F6F5E]',
    advice: 'Ngày trong tuần cực kỳ thoáng đãng — bối cảnh ngoại cảnh và phim trường riêng tư, dễ chọn khung giờ nắng vàng đẹp nhất.',
  },
  FULL: {
    label: 'Kín Lịch — Đã Đủ Ekip',
    shortLabel: 'Kín Lịch',
    hex: '#44403C',
    bgClass: 'bg-[#44403C]/[0.12]',
    borderClass: 'border-[#44403C]/30',
    textClass: 'text-[#44403C]',
    dotClass: 'bg-[#44403C]',
    advice: 'Ngày này ekip PlusMoments đã nhận đủ lịch. Hãy liên hệ Concierge để kiểm tra khung giờ linh hoạt hoặc ngày kề cận.',
  },
};
```

---

## 2. Thuật Toán Quy Đổi Lịch Âm & Gắn Nhãn Tự Động (Vietnamese Lunar & Auspicious Engine)

Xây dựng module thuần TypeScript không phụ thuộc API bên ngoài tại **`src/lib/wedding-calendar.ts`** (chạy đồng nhất trên cả Server lẫn Client với múi giờ chuẩn `UTC+7 / Asia/Ho_Chi_Minh`):

1. **Chuyển đổi Dương lịch ↔ Âm lịch Việt Nam chính xác (Thuật toán Hồ Ngọc Đức / Astronomical New Moon UTC+7):**
   - Trả về đầy đủ: `lunarDay`, `lunarMonth`, `lunarYear`, `isLeapMonth`, chuỗi Can Chi của Năm (`canChiYear`, VD: *Bính Ngọ 2026*), chuỗi Can Chi của Ngày (`canChiDay`), và nhãn ngắn hiển thị trên ô lịch (`1/10 ÂL` khi là Mùng 1, `15/10` khi là Rằm, hoặc số ngày Âm `18`).
2. **Nhận diện Ngày Lễ, Ngày Số Đẹp & Ngày Hoàng Đạo Cưới Hỏi:**
   - **Âm lịch:** Tết Nguyên Đán (`1/1 – 3/1 ÂL`), Rằm Tháng Giêng (`15/1 ÂL`), Giỗ Tổ Hùng Vương (`10/3 ÂL`), Vu Lan (`15/7 ÂL`), Trung Thu (`15/8 ÂL`), ngày Mùng 1 & Rằm, cùng bảng **12 Trực / Ngày Hoàng Đạo** cưới hỏi phổ biến (Thanh Long, Minh Đường, Kim Quỹ, Bảo Quang, Ngọc Đường, Tư Mệnh).
   - **Dương lịch:** Tết Dương Lịch (`01/01`), Valentine (`14/02`), Giải Phóng (`30/04`), Quốc Tế Lao Động (`01/05`), Quốc Khánh (`02/09`), Noel (`24–25/12`), và các **Ngày Số Đẹp** (`08/08`, `09/09`, `10/10`, `11/11`, `12/12`).
   - **Mùa Cưới Cao Điểm:** Xác định tự động các tháng cao điểm cưới hỏi Việt Nam (**Tháng 9, 10, 11, 12, 1, 2, 3 Âm lịch**).
3. **Thứ Tự Ưu Tiên Xếp Hạng (Deterministic Precedence):**
   1. **Admin Manual Override (Cao nhất):** Nếu ngày có bản ghi `CalendarDateOverride` trong PostgreSQL với `statusOverride` (`FULL`, `HIGH_DEMAND`, `MEDIUM_DEMAND`, `LOW_DEMAND`), luôn tôn trọng quyết định của Admin.
   2. **Ngưỡng Năng Lực Ekip Thực Tế (`bookedCount >= maxSlots`):** Tự động chuyển thành **`FULL`** (mặc định `maxSlots = 3`, có thể tùy chỉnh riêng theo ngày).
   3. **Áp Lực Đặt Lịch Thực Tế (`bookedCount >= 2`):** Tự động nâng lên **`HIGH_DEMAND`** (Lịch Đỏ).
   4. **Quy Tắc Lịch Âm & Mùa Cưới:** Ngày số đẹp / Hoàng Đạo đại cát mùa cưới / cuối tuần mùa cưới cao điểm → `HIGH_DEMAND`; Cuối tuần thường / ngày tốt / lễ Dương lịch → `MEDIUM_DEMAND`; Các ngày còn lại trong tuần → `LOW_DEMAND`.

---

## 3. Lưu Trữ Dữ Liệu & Quyền Ghi Đè Thủ Công Trong Prisma (Safe Schema Extension)

Thêm model tùy chỉnh độc lập (không phá vỡ dữ liệu hiện có) trong `prisma/schema.prisma`:

```prisma
model CalendarDateOverride {
  id             String   @id @default(cuid())
  dateKey        String   @unique // Định dạng chuẩn "YYYY-MM-DD" theo Asia/Ho_Chi_Minh
  demandOverride String?  // "HIGH_DEMAND" | "MEDIUM_DEMAND" | "LOW_DEMAND" | "FULL" | null (tự động)
  maxSlots       Int      @default(3) // Số ekip tối đa nhận trong ngày
  promoLabel     String?  // VD: "Ưu đãi Pre-wedding ngày thường", "Ngày nghỉ lễ Studio"
  internalNote   String?  // Ghi chú nội bộ chỉ hiển thị ở /admin/calendar
  updatedBy      String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}
```

- **Tổng hợp Booking Thực Tế:** Khi tải dữ liệu tháng `YYYY-MM`, backend đồng thời truy vấn:
  - Các đơn hàng/đặt cọc (`Order`) hoặc lịch hẹn có `weddingDate` / `shootDate` rơi vào tháng đó.
  - Các khách hàng tiềm năng (`Lead`) có `weddingDate` rơi vào tháng đó (hiển thị riêng thành chỉ số `leadCount` cho Admin nắm nhu cầu thực tế, không tự động khóa slot nếu chưa đặt cọc).

---

## 4. Trải Nghiệm Hai Chiều (Public Conversion Tool & Admin Capacity Planner)

### 4.1. Giao Diện Khách Hàng (`/lich-cuoi`, tích hợp `/lien-he` & Widget Trang Chủ)
- **Bố Cục Tạp Chí Tối Giản (Quiet Luxury Interactive Calendar):**
  - Header chọn Tháng / Năm mượt mà (`‹ Tháng 10, 2026 ›`) kèm thanh **Chú Giải 4 Màu (Legend Strip)** gọn gàng (`Lịch Đỏ`, `Lịch Cam`, `Lịch Xanh`, `Kín Lịch`) và nút lọc nhanh *"Chỉ hiện ngày đẹp / còn trống"*.
  - Lưới lịch 7 cột (`T2` → `CN`): mỗi ô lịch trên Desktop & Mobile đều hiển thị **Ngày Dương lớn (Serif/Sans rõ nét)**, **Ngày Âm nhỏ bên dưới** (`15/10`), chấm màu trạng thái và vùng chạm tối thiểu **`44x44px`** trên di động.
- **Bảng Chi Tiết Ngày Đang Chọn (Interactive Date Dossier Panel):**
  - Khi dâu rể bấm vào một ngày bất kỳ, hiển thị mượt bảng thông tin bên phải (Desktop) hoặc ngay bên dưới (Mobile):
    - Ngày Dương lịch + Ngày Âm lịch đầy đủ + Năm/Ngày Can Chi + Nhãn dịp lễ / Hoàng Đạo.
    - Huy hiệu trạng thái (**Lịch Đỏ / Lịch Vàng Đồng / Lịch Xanh / Kín Lịch**) + lời khuyên đặt lịch chân thành.
    - **Gợi ý Concept chụp phù hợp** theo thời điểm trong năm (VD: Mùa nắng nhẹ Đà Lạt / Ngoại cảnh biển / Studio Hàn Quốc / Phóng Sự Cưới Lễ Gia Tiên).
    - **CTA Chuyển Đổi Trực Tiếp:**
      - Nút chính vàng đồng/than trầm: **`Giữ Lịch Ngày {DD/MM/YYYY} Với PlusMoments ✦`** → mở form tư vấn đã **điền sẵn `weddingDate={DD/MM/YYYY}`** (hoặc chuyển tới `/lien-he?date=YYYY-MM-DD` kèm nút phụ **Nhắn Zalo giữ ngày ngay** tự điền sẵn nội dung tin nhắn).

### 4.2. Trang Quản Trị Năng Lực Ekip (`/admin/calendar`)
- **Tổng Quan Tháng (Monthly Capacity KPIs):** Tổng số ngày Lịch Đỏ, tổng đơn đặt cọc trong tháng, tổng Lead hỏi ngày, và số ngày sắp kín ekip (`≥ 2/3` slot).
- **Lưới Lịch Quản Trị Toàn Tháng:**
  - Mỗi ô ngày hiển thị trực quan:
    - Chấm màu cấp độ nhu cầu hiện tại (cùng icon ghim nếu đang có **Admin Override**).
    - Chỉ số **`Booking: {booked}/{maxSlots}`** (số đơn đặt cọc/show đã chốt) và huy hiệu **`{leadCount} Lead`** đang quan tâm ngày đó.
- **Panel Chỉnh Sửa Nhanh Theo Ngày (1-Click Date Override Drawer):**
  - Bấm vào bất kỳ ngày nào trên lịch Admin để:
    1. Xem danh sách chi tiết **Đơn đặt cọc (`Order`)** và **Khách hỏi lịch (`Lead`)** của đúng ngày đó.
    2. **Ghi đè trạng thái thủ công:** Chuyển sang `Tự động (Thuật toán)`, `Lịch Đỏ (Cao điểm)`, `Lịch Cam (Ngày đẹp)`, `Lịch Xanh (Thoáng)`, hoặc `Kín Lịch (Khóa ngày)`.
    3. Điều chỉnh **`maxSlots` (Số ekip tối đa nhận trong ngày)** — VD tăng lên `4` ekip vào mùa cao điểm hoặc đặt `0` cho ngày nghỉ nội bộ.
    4. Nhập **`promoLabel`** (nhãn hiển thị ra khách hàng, VD *"Ưu đãi tặng thêm 1 trang phục ngày thường"*) và **`internalNote`** (ghi chú nội bộ cho điều phối Ekip).

---

## 5. Checklist Kiểm Duyệt Tính Năng Lịch Đỏ – Lịch Xanh

- [ ] **Hệ màu Quiet Luxury:** Sử dụng đúng 4 mã màu trầm sang trọng (`#9B2C2C`, `#B7791F`, `#2F6F5E`, `#44403C`) trên nền `#FAF7F2` / `#FDFBF7`, không dùng màu neon chói mắt.
- [ ] **Âm lịch Việt Nam chính xác:** Quy đổi đúng Dương ↔ Âm theo múi giờ `Asia/Ho_Chi_Minh` (`UTC+7`), nhận diện đúng Mùng 1, Rằm, Tết Nguyên Đán, Giỗ Tổ, ngày số đẹp và mùa cưới cao điểm (Tháng 9 – Tháng 3 ÂL).
- [ ] **Chuyển đổi khách hàng mượt mà:** Bấm chọn ngày bất kỳ hiện đầy đủ thông tin Âm lịch, gợi ý concept và nút **`Giữ Lịch Ngày {DD/MM/YYYY} Với PlusMoments ✦`** tự động điền sẵn ngày cưới vào form tư vấn/Zalo.
- [ ] **Quản trị Admin đầy đủ (`/admin/calendar`):** Hiển thị đúng số Đơn đặt cọc / Lead theo từng ngày, cho phép Admin ghi đè trạng thái, tùy chỉnh `maxSlots`, thêm nhãn ưu đãi & ghi chú nội bộ lưu trong PostgreSQL.
- [ ] **Chuẩn Mobile Luxury UX:** Ô lịch trên di động đảm bảo vùng chạm `>= 44x44px`, không tràn viền ngang (`overflow-x-clip`), chuyển tháng và xem chi tiết ngày mượt mà bằng một tay.
