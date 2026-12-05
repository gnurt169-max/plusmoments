---
name: bespoke-invitation-atelier-hub
description: Quy chuẩn thiết kế trang tổng quan Thiệp Cưới Online (/thiep-cuoi và /thiep-cuoi-online) chuẩn Split Atelier Showcase cho plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt Hero 60:40 kèm khung điện thoại mô phỏng tương tác trực tiếp dấu sáp 3D và chuyển 4 chất liệu giấy (Silk & Champagne, Imperial Crimson, Noir Velvet, Botanical Sage), bộ sưu tập 4 thiệp mẫu thực tế từ Album CMS chuẩn object-[50%_18%], thanh tra cứu chỉnh sửa thiệp đã tạo gọn gàng và lưới 3x2 gồm 6 đặc quyền tinh hoa. Luôn phối hợp đồng bộ với bespoke-wedding-invitation, curated-invitation-showcase, editorial-luxury-ui và luxury-motion-design.
---

# Bespoke Invitation Atelier Hub — Luxury Wedding Invitation Landing (`/thiep-cuoi`) (`plusmoments.vn`)

Skill này chuẩn hóa kiến trúc UX/UI, bố cục Hero tương tác và luồng chuyển đổi cho trang tổng quan **Thiệp Cưới Online (`/thiep-cuoi` & `/thiep-cuoi-online`)** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, biến trang giới thiệu thành một **Digital Invitation Atelier** sống động nơi cô dâu chú rể có thể chạm mở dấu sáp và thử 4 chất liệu giấy mỹ thuật ngay từ giây đầu tiên.

Luôn phối hợp đồng bộ với:
- Quy chuẩn Thiệp Cưới Haute Couture 7 chương: **[.agent/skills/bespoke-wedding-invitation/SKILL.md](../bespoke-wedding-invitation/SKILL.md)**
- Sinh & trình diễn Thiệp Mẫu từ Album thật: **[.agent/skills/curated-invitation-showcase/SKILL.md](../curated-invitation-showcase/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Nguyên Tắc Bố Cục Hero "Above-The-Fold" Có Điểm Nhấn Thị Giác (Split Atelier Showcase Hero)

- **TUYỆT ĐỐI TRÁNH:** Không đặt **2 khối tiêu đề căn giữa xếp chồng liên tiếp nhau** ở nửa trên màn hình (ví dụ: một Hero căn giữa có 3 nút, ngay bên dưới lại là một tiêu đề section căn giữa khác) gây trống trải, lặp nhịp điệu và thiếu điểm neo thị giác.
- **Kiến trúc chuẩn bắt buộc (Split Editorial Atelier 60% : 40%):**
  - Đặt trực tiếp trên nền kem lụa **`#FAF7F2`** (`grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center`).

### 1.1. Cột Trái — Nội Dung & Hành Động (`lg:col-span-7` ~60%)
- **Nhãn dẫn dắt (Eyebrow):** `✦ BESPOKE DIGITAL INVITATION ATELIER` (`text-[11px] sm:text-xs font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium`).
- **Tiêu đề chính Display Serif có điểm nhấn chữ nghiêng vàng đồng:**
  - `font-serif font-normal text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.12] tracking-tight text-[#1C1917]` kết hợp `<em className="italic font-normal text-[#A68256]">...</em>`.
- **Đoạn mô tả biên tập:** Tinh tế, giàu cảm xúc (`max-w-[54ch] text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.78]`), nhấn mạnh trải nghiệm phong bì niêm phong sáp 3D, cá nhân hóa tên khách mời và quản lý RSVP tinh gọn.
- **Cụm 2 Nút Hành Động Phân Cấp Rõ Ràng (Tối đa 2 nút ở Hero — không nhồi nút phụ thứ 3 gây rối):**
  1. **CTA Chính (Primary Champagne Gold):** **`✨ Tự Thiết Kế Thiệp Ngay (Miễn Phí)`** trỏ về `/thiep-cuoi/tao-moi` (`bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] rounded-full px-7 py-3.5 text-xs uppercase tracking-[0.18em] font-medium` kèm shimmer ánh kim nhẹ).
  2. **CTA Phụ (Secondary Hairline):** **`Khám Phá Thiệp Mẫu ↓`** cuộn mượt (`#bo-suu-tap-mau`) xuống bộ sưu tập thiệp thực tế (`border border-[#A68256]/55 text-[#1C1917] hover:bg-[#1C1917] hover:text-[#FAF7F2] rounded-full px-7 py-3.5 text-xs uppercase tracking-[0.18em] font-medium`).
- **Dải Cam Kết Nhỏ (Subtle Trust Micro-Row):** 3 dấu chấm ngắn gọn dưới cụm nút (`Miễn phí khởi tạo` • `Cá nhân hóa tên từng khách mời` • `Không quảng cáo`).

### 1.2. Cột Phải — Khung Điện Thoại Mô Phỏng Tương Tác Trực Tiếp (`lg:col-span-5` ~40%)
- **Khung iPhone Viền Mảnh Sang Trọng (Refined Bespoke Device Frame):**
  - Tỷ lệ thanh mảnh (`max-w-[320px] sm:max-w-[340px] mx-auto rounded-[2.6rem] p-2.5 bg-[#1C1917] border border-[#A68256]/35 shadow-[0_28px_70px_rgba(28,25,23,0.16)]`), bên trong là màn hình bo góc `rounded-[2.1rem] overflow-hidden aspect-[9/17]`.
  - **Bản Xem Trước Sống (Live Interactive Mini-Preview):**
    1. **Trạng thái Phong Bì Chưa Mở:** Hiển thị mặt phong bì giấy mỹ thuật đổi màu tức thì theo chất liệu giấy đang chọn, dòng `TRÂN TRỌNG KÍNH MỜI — Quý Khách Danh Dự`, nắp phong bì gấp mảnh và **Con Dấu Sáp Monogram** có thể bấm chạm trực tiếp.
    2. **Tương tác Chạm Mở Dấu Sáp 3D:** Khi khách bấm vào dấu sáp, nắp phong bì xoay mở (`rotateX: -180deg`, `LUXURY_EASE`) và lộ ra tấm thiệp bên trong có **ảnh bìa cặp đôi thật từ CMS (`object-[50%_18%]`)**, tên cô dâu chú rể, ngày cưới và nút nhỏ **`Gấp Lại Phong Bì`** (`type="button"`) để thử lại bất cứ lúc nào.
    3. **Bộ Chuyển Nhanh 4 Chất Liệu Giấy Ngay Dưới Khung Điện Thoại (Interactive Paper Swatches):**
       - 4 nút chọn tròn/viền mảnh đại diện cho 4 chủ đề chuẩn của PlusMoments:
         - `silk-champagne` — **Silk & Champagne** (`#FAF7F2` / `#A68256`)
         - `imperial-crimson` — **Imperial Crimson** (`#5C161B` / `#E6C896`)
         - `noir-velvet` — **Noir Velvet** (`#161412` / `#D6C7B2`)
         - `botanical-sage` — **Botanical Sage** (`#F2F4EF` / `#6E7F68`)
       - Chạm đổi chất liệu sẽ chuyển mượt bảng màu phong bì, con dấu sáp, chữ và ảnh bìa mẫu ngay trong khung điện thoại (không reload trang).

---

## 2. Trình Diễn Bộ Sưu Tập Thiệp Mẫu Thực Tế (Curated Real-Wedding Sample Gallery)

Đặt ngay sau Hero với anchor **`id="bo-suu-tap-mau"`**, tuân thủ 100% **Zero-Fake-Image Policy** của skill `curated-invitation-showcase`:

- **Bố Cục Lưới Thẻ Dọc Sang Trọng:**
  - Dùng lưới **2x2 (`grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10`)** hoặc **4 cột thoáng (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-7`)** tùy chiều sâu thông tin, đảm bảo mọi thẻ đồng đều chiều cao (`flex flex-col h-full` + cụm CTA đẩy sát đáy bằng `mt-auto`).
- **Cấu Trúc Từng Thẻ Thiệp Mẫu:**
  1. **Phần Mặt Phong Bì & Ảnh Bìa Cặp Đôi:**
     - Khung dọc thanh thoát (`aspect-[4/5]`), phối nền giấy mỹ thuật & đường viền ép kim đúng theo `templateId` của thiệp (*Silk & Champagne*, *Imperial Crimson*, *Noir Velvet*, *Botanical Sage*).
     - Huy hiệu chữ lồng **Monogram** (con dấu sáp mini tinh tế) + nhãn tên bộ giấy mỹ thuật (`Silk & Champagne`, v.v.).
     - Ảnh bìa cặp đôi thật từ kho Album PlusMoments bắt buộc dùng **`object-cover object-[50%_18%]`** (chống cắt đầu nhân vật).
  2. **Phần Thông Tin Thiệp:**
     - Tên cặp đôi bằng Display Serif (`font-serif text-xl sm:text-2xl text-[#1C1917]`), mô tả ngắn phong cách phù hợp (Tiệc khách sạn 5 sao / Lễ Vu Quy / Tiệc tối Black-Tie / Garden Outdoor).
  3. **Cụm 2 Nút Hành Động Chuẩn (`mt-auto pt-4`):**
     - **Nút 1 — Trải Nghiệm Thật:** **`Mở Thiệp Trải Nghiệm Thật ↗`** mở **`/thiep-cuoi/${sample.slug}?to=Qu%C3%BD+Kh%C3%A1ch+Danh+D%E1%BB%B1`** trong tab mới (`target="_blank" rel="noopener noreferrer"`).
     - **Nút 2 — Khởi Tạo Ngay Theo Mẫu:** **`Dùng Mẫu Này Thiết Kế ✦`** dẫn về **`/thiep-cuoi/tao-moi?theme=${sample.templateId}`** để dựng thiệp với đúng chất liệu giấy khách vừa chọn.

---

## 3. Thanh Quản Lý Thiệp Đã Tạo Gọn Gàng & 6 Đặc Quyền Tinh Hoa

### 3.1. Thanh Tra Cứu & Chỉnh Sửa Thiệp Đã Tạo (Inline Quick Lookup Bar)
- **KHÔNG** nhồi nút `Chỉnh Sửa Thiệp Đã Tạo` vào làm nút thứ 3 gây rối cụm CTA ở Hero.
- Tích hợp thành một **thanh tra cứu mảnh sang trọng** (`bg-[#F3EDE4]/85 border border-[#A68256]/25 rounded-2xl p-5 sm:p-6`) nằm ngay giữa trang (giữa Hero/Mẫu Thiệp và phần Đặc Quyền):
  - Tiêu đề nhỏ: `✦ ĐÃ TẠO THIỆP TẠI PLUSMOMENTS?` — *"Mở lại trang quản trị thiệp, cập nhật lời mời hoặc xem danh sách RSVP của khách."*
  - Ô nhập 1 bước cho phép gõ **đường dẫn slug thiệp** (ví dụ: `minh-anh-gia-huy` hoặc dán nguyên URL `plusmoments.vn/thiep-cuoi/...`) + nút **`Mở Trang Chỉnh Sửa →`** (`type="submit"`) tự động chuẩn hóa slug và điều hướng thẳng tới **`/thiep-cuoi/chinh-sua/${cleanSlug}`** (hỗ trợ cả nút phụ liên kết nhanh hoặc thông báo lỗi nhẹ nhàng nếu bỏ trống).

### 3.2. Lưới 6 Đặc Quyền Tinh Hoa (3x2 Editorial Feature Grid)
Trình bày tối giản chuẩn tạp chí trên nền kem lụa `#FAF7F2` (không hộp bóng đậm lòe loẹt, dùng đường kẻ mảnh `border-t border-[#A68256]/25` hoặc thẻ phẳng `#FDFBF7` viền hairline `border-[#A68256]/20`), bố cục **`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8`**:

1. **01 — Nghi Thức Mở Dấu Sáp 3D:** Phong bì giấy mỹ thuật dập nổi Monogram, xoay mở 3D mượt mà như trao tận tay tấm thiệp in cao cấp.
2. **02 — Cá Nhân Hóa Tên Từng Khách Mời:** Tự động hiển thị trang trọng tên từng vị khách ngay trên mặt phong bì qua đường dẫn riêng (`?to=...` / `?guest=...`).
3. **03 — Nhạc Nền Dương Cầm & Đĩa Than Xoay:** Giai điệu không lời vang lên êm ái ngay khi mở dấu sáp, kèm nút đĩa than tinh tế để bật/tắt tùy ý.
4. **04 — Bản Đồ Chỉ Đường & Lưu Lịch `.ics`:** Tích hợp Google Maps một chạm và tải lịch sự kiện về Apple Calendar / Google Calendar không bỏ lỡ giờ lành.
5. **05 — Quản Lý RSVP & Sổ Lưu Bút Trực Tuyến:** Khách xác nhận tham dự, số lượng người đi cùng và gửi lời chúc mừng lưu giữ trọn đời ngay trong trang quản trị.
6. **06 — Hộp Mừng Cưới QR Tinh Tế:** Thiết kế kín đáo dạng Modal sang trọng tách biệt 2 bên Nhà Trai / Nhà Gái với mã VietQR chuẩn xác, giữ trọn nét thanh lịch của tấm thiệp.

---

## 4. Checklist Kiểm Duyệt Trang `/thiep-cuoi` (Atelier Hub QA)

- [ ] **Hero 60:40 Above-The-Fold:** Không đặt 2 khối tiêu đề căn giữa xếp chồng nhau; cột trái có đúng 2 nút rõ phân cấp (`✨ Tự Thiết Kế Thiệp Ngay (Miễn Phí)` màu vàng đồng + `Khám Phá Thiệp Mẫu ↓`), cột phải có khung điện thoại tương tác chạm mở dấu sáp 3D và chuyển 4 chất liệu giấy ngay tại chỗ.
- [ ] **Thiệp Mẫu Thực Tế:** 100% ảnh lấy từ kho Album thật (Zero-Fake-Image), dùng tâm lấy nét `object-[50%_18%]`, có đủ nút `Mở Thiệp Trải Nghiệm Thật ↗` (`/thiep-cuoi/[slug]?to=Quý+Khách+Danh+Dự`) và `Dùng Mẫu Này Thiết Kế ✦`.
- [ ] **Thanh Chỉnh Sửa Thiệp Đã Tạo:** Đặt gọn dạng thanh tra cứu 1 bước (nhập slug/URL để mở `/thiep-cuoi/chinh-sua/[slug]`), không làm rối cụm nút Hero.
- [ ] **6 Đặc Quyền Tinh Hoa:** Trình bày theo lưới `3x2` tối giản chuẩn tạp chí (không đổ bóng nặng, dùng bảng màu `#FAF7F2` / `#F3EDE4` / `#1C1917` / `#A68256`).
- [ ] **Tương Tác An Toàn:** Mọi nút điều khiển không phải submit đều ghi rõ `type="button"`, chuyển động dùng `LUXURY_EASE = [0.22, 1, 0.36, 1]` mượt 60fps.
