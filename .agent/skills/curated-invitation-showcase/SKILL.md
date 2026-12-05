---
name: curated-invitation-showcase
description: Quy chuẩn tạo và trình diễn Thiệp Cưới Mẫu (Sample Digital Wedding Invitations) từ kho ảnh Album thật đang xuất bản trong PostgreSQL database của plusmoments.vn. Sử dụng khi viết seed script, API Admin sinh thiệp mẫu tự động hoặc xây dựng khu vực trình diễn mẫu thiệp trên /thiep-cuoi-online: tuân thủ Zero-Fake-Image Policy, ánh xạ tự động Concept Album sang 4 chủ đề giấy mỹ thuật (Imperial Crimson, Silk & Champagne, Noir Velvet, Botanical Sage), tâm lấy nét chống cắt đầu object-[50%_18%] và cơ chế upsert idempotent bằng tiền tố slug mau-thiep-. Luôn phối hợp đồng bộ với bespoke-wedding-invitation và editorial-luxury-ui.
---

# Curated Invitation Showcase — Real-Album Sample Invitations Standard (`plusmoments.vn`)

Skill này chuẩn hóa quy trình sinh tự động, quản trị và trình diễn các **Thiệp Cưới Mẫu thực tế (`/thiep-cuoi/mau-thiep-...`)** dành cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, giúp khách hàng ghé thăm `/thiep-cuoi-online` có thể bấm mở trải nghiệm trực tiếp 4 phong cách thiệp giấy mỹ thuật với chính hình ảnh thật do studio thực hiện.

Luôn phối hợp đồng bộ với:
- Quy chuẩn Thiệp Cưới Haute Couture 7 chương: **[.agent/skills/bespoke-wedding-invitation/SKILL.md](../bespoke-wedding-invitation/SKILL.md)**
- Quy chuẩn trang tổng quan `/thiep-cuoi`: **[.agent/skills/bespoke-invitation-atelier-hub/SKILL.md](../bespoke-invitation-atelier-hub/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Quy Tắc Nguồn Ảnh Thực Tế (Zero-Fake-Image Policy)

- **100% ảnh thật từ kho CMS của PlusMoments:** Mọi thiệp cưới mẫu trên website **bắt buộc phải lấy ảnh thật từ bảng `Album` đang xuất bản (`published: true`) cùng bảng `AlbumMedia` trong PostgreSQL database** của `plusmoments.vn`.
- **TUYỆT ĐỐI CẤM:** Không sử dụng ảnh Unsplash, Pexels, ảnh stock bên ngoài, ảnh AI sinh giả hoặc URL placeholder/hardcode không tồn tại trong kho ảnh của studio.
- **Tuyển chọn khung hình chuẩn Lookbook:**
  - **Ảnh bìa (`coverImage`):** Ưu tiên chọn `album.coverImage` hoặc 1 khung hình cân đối sắc nét nhất từ `album.media`.
  - **Ảnh chân dung (`groomImage` / `brideImage`):** Nếu chọn từ album, ưu tiên khung hình rõ mặt cặp đôi; khi hiển thị bắt buộc giữ tâm lấy nét khuôn mặt **`object-cover object-[50%_18%]`** (tuyệt đối không dùng `object-center` gây cắt mất đầu).
  - **Gallery trong thiệp (`galleryImages`):** Tuyển chọn **6 – 10 khung hình đẹp nhất** từ `album.media` (loại trùng URL với nhau), giữ đúng cấu trúc `{ id, url, width, height, orientation: 'portrait' | 'landscape', caption }` để đảm bảo bố cục tạp chí không cắt xén ảnh.

---

## 2. Quy Tắc Ánh Xạ Chủ Đề Album Sang 4 Giao Diện Giấy Mỹ Thuật (Theme-to-Album Matching)

Khi hệ thống (script seed hoặc nút Admin Generator) quét các `Album` đang xuất bản để sinh đủ bộ 4 thiệp mẫu đại diện cho 4 chất liệu giấy mỹ thuật, áp dụng thuật toán chấm điểm đối chiếu `album.title`, `album.concept`, `album.description` và `album.location`:

| Theme ID (`templateId`) | Tên Chủ Đề | Màu Điểm Nhấn (`themeColor`) | Từ Khóa Nhận Diện Từ Album CMS | Không Gian & Phong Cách Phù Hợp |
| :--- | :--- | :--- | :--- | :--- |
| `imperial-crimson` | **Imperial Crimson** (Đỏ Son Truyền Thống & Vàng Kim) | `#E6C896` | `vu quy`, `gia tiên`, `áo dài`, `sắc đỏ`, `truyền thống`, `ăn hỏi`, `lễ rước dâu`, `đỏ` | Lễ Vu Quy, Lễ Gia Tiên, Áo Dài truyền thống |
| `silk-champagne` | **Silk & Champagne** (Kem Lụa & Vàng Đồng) | `#A68256` | `studio`, `hàn quốc`, `minimal`, `tinh khôi`, `váy trắng`, `classic`, `luxury`, `ballroom`, `tiệc cưới` | Studio Hàn Quốc, Váy cưới trắng tinh khôi, Khách sạn 5 sao |
| `noir-velvet` | **Noir Velvet** (Đen Nhung Điện Ảnh & Bạch Kim) | `#D6C7B2` | `noir`, `tiệc tối`, `đêm`, `black`, `đen trắng`, `b&w`, `vogue`, `điện ảnh`, `fine art`, `tương phản`, `evening` | Tiệc tối sang trọng, Ánh sáng nghệ thuật tương phản, Đen trắng |
| `botanical-sage` | **Botanical Sage** (Xanh Ô-liu Nhạt & Giấy Bông) | `#6E7F68` | `ngoại cảnh`, `sân vườn`, `đà lạt`, `biển`, `rừng`, `thiên nhiên`, `garden`, `outdoor`, `hoa`, `nắng`, `công viên`, `bảo lộc` | Ngoại cảnh, Sân vườn, Ánh sáng tự nhiên |

### Quy tắc dự phòng (Deterministic Fallback — Không Bỏ Trống Theme)
- Nếu một trong 4 chủ đề chưa có album khớp từ khóa mạnh:
  1. Ưu tiên chọn một `Album` xuất bản khác chưa được dùng cho 3 chủ đề còn lại (đảm bảo 4 thiệp mẫu ưu tiên sử dụng 4 bộ ảnh khác nhau nếu studio có ≥ 4 album).
  2. Chỉ tái sử dụng album đã chọn nếu tổng số album xuất bản trong database nhỏ hơn 4 (và vẫn luôn lấy ảnh thật 100% từ PostgreSQL).

```ts
// Reference Theme-to-Album Matching Rules
export const SAMPLE_INVITATION_SLUGS = {
  'silk-champagne': 'mau-thiep-silk-champagne',
  'imperial-crimson': 'mau-thiep-imperial-crimson',
  'noir-velvet': 'mau-thiep-noir-velvet',
  'botanical-sage': 'mau-thiep-botanical-sage',
} as const;
```

---

## 3. Cơ Chế Tạo Mẫu An Toàn & Idempotent (Safe Seed / Admin Generator)

### 3.1. Định Danh Thiệp Mẫu Rõ Ràng
- Tất cả thiệp cưới mẫu bắt buộc sử dụng quy ước tiền tố slug **`mau-thiep-...`** (ví dụ: `mau-thiep-silk-champagne`, `mau-thiep-imperial-crimson`, `mau-thiep-noir-velvet`, `mau-thiep-botanical-sage`), hoặc kết hợp cờ đánh dấu `isSample: true` nếu mở rộng schema.
- **Lợi ích kép:**
  1. Xuất bản công khai (`isPublished: true`) để hiển thị ưu tiên trong khu vực **"Mở Xem Thử 4 Mẫu Thiệp Thực Tế"** trên trang Showcase `/thiep-cuoi-online` (kèm tham số mẫu `?to=Quý+Khách+Trải+Nghiệm` để khách thấy ngay hiệu ứng cá nhân hóa trên phong bì 3D).
  2. Tách biệt hoàn toàn với thiệp thật của khách hàng đặt riêng trong `/admin/invitations` (có nhãn badge `Thiệp Mẫu` riêng và bộ lọc tách biệt).

### 3.2. Idempotent Upsert & Bảo Toàn Dữ Liệu Khách Hàng
- Mọi thao tác sinh/cập nhật thiệp mẫu (CLI script hoặc API Admin `POST /api/admin/invitations/generate-samples`) phải dùng **`prisma.weddingInvitation.upsert({ where: { slug }, ... })`** chỉ nhắm vào đúng các slug `mau-thiep-*`.
- **TUYỆT ĐỐI KHÔNG** xóa, ghi đè hoặc sửa đổi bất kỳ bản ghi `WeddingInvitation` nào không mang tiền tố `mau-thiep-` (thiệp của khách hàng thật).
- Khi chạy lại bộ sinh mẫu:
  - Giữ nguyên `rsvps` hiện có (hoặc chỉ thêm 1–2 lời chúc mẫu tinh tế khi thiệp mẫu mới được tạo lần đầu và chưa có RSVP nào).
  - Cập nhật lại `coverImage`, `galleryImages`, `groomName`/`brideName` (tách tự nhiên từ `album.coupleNames` nếu có) theo ảnh mới nhất từ kho Album CMS.
  - Đặt ngày cưới mẫu luôn nằm trong tương lai (VD: cách ngày hiện tại 60–90 ngày) để **Đồng Hồ Đếm Ngược (Countdown)** trên thiệp mẫu luôn chạy sống động!

---

## 4. Trình Diễn Trên Trang Showcase `/thiep-cuoi-online`

- Trên trang `/thiep-cuoi-online` (và `/thiep-cuoi`), khu vực **4 Mẫu Thiệp Thực Tế** ưu tiên truy vấn các thiệp có `slug: { startsWith: 'mau-thiep-' }` và `isPublished: true`:
  - Mỗi thẻ hiển thị đúng nhãn chủ đề giấy mỹ thuật (`Silk & Champagne`, `Imperial Crimson`, `Noir Velvet`, `Botanical Sage`), ảnh bìa thật lấy nét **`object-[50%_18%]`**, tên cặp đôi/concept và nút **`Mở Phong Bì Trải Nghiệm ✦`** mở thẳng `/thiep-cuoi/mau-thiep-...?to=Quý+Khách+Trải+Nghiệm`.
- Trong `/admin/invitations`: cung cấp nút 1-chạm **"Đồng Bộ 4 Thiệp Mẫu Từ Album CMS"** để Admin làm mới bộ 4 thiệp mẫu bất cứ khi nào đăng thêm bộ ảnh cưới mới đẹp hơn.

---

## 5. Checklist Kiểm Duyệt Thiệp Mẫu Từ Kho Ảnh Thật

- [ ] 100% ảnh `coverImage` và `galleryImages` (6–10 ảnh) đều lấy từ `Album` (`published: true`) trong PostgreSQL; không có URL stock/giả định.
- [ ] Tất cả ảnh bìa & chân dung hiển thị chuẩn **`object-[50%_18%]`**, không cắt mất đầu cô dâu chú rể.
- [ ] Ánh xạ chính xác Concept Album sang đủ 4 chủ đề giấy mỹ thuật (`imperial-crimson`, `silk-champagne`, `noir-velvet`, `botanical-sage`).
- [ ] Thiệp mẫu dùng slug tiền tố `mau-thiep-*` và cơ chế `upsert` idempotent, tuyệt đối không tác động tới thiệp thật của khách hàng.
- [ ] Ngày cưới mẫu (`ceremonyDate`) luôn ở tương lai để đồng hồ đếm ngược hoạt động sống động.
- [ ] Trang `/thiep-cuoi-online` liên kết mở trực tiếp 4 thiệp mẫu kèm tham số `?to=` để khách trải nghiệm nghi thức mở dấu sáp 3D ngay lập tức.
