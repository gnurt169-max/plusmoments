---
name: albumse-client-proofing
description: Quy chuẩn thiết kế và triển khai hệ thống Quản Lý & Trả Ảnh Khách Hàng (/admin/proofing và cổng khách hàng /tra-anh/[slug] hoặc /proofing/[code]) chuẩn albumse.online với nguồn ảnh kép (Media Library nội bộ + Google Drive Folder) cho plusmoments.vn. Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt biểu mẫu quản trị Zero-Placeholder, quét thư mục Google Drive, màn hình mở khóa mã PIN 6 số, thanh tiến độ chọn Ảnh In Photobook / Ảnh Cổng / Ghi chú Retouch, hiển thị tên file gốc, chốt danh sách và nút Copy Danh Sách Tên File Gốc lọc Lightroom/Finder trong 3 giây. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# AlbumSE-Grade Client Photo Proofing Standard (`albumse-client-proofing`)

Quy chuẩn kiến trúc, giao diện và nghiệp vụ hậu kỳ Studio cho hệ thống **Trả Ảnh & Chọn Ảnh Khách Hàng** của `plusmoments.vn` (`/admin/proofing` và cổng khách hàng `/tra-anh/[slug]` / `/proofing/[code]`), lấy cảm hứng từ quy trình chuẩn mực của `albumse.online` kết hợp thẩm mỹ **Quiet Luxury** (`editorial-luxury-ui`, `mobile-luxury-ux`, `couture-package-lightbox`).

---

## 1. Kỷ Luật Biểu Mẫu Quản Trị `/admin/proofing` (Zero-Placeholder & Dual Media Source)

### 1.1. Kỷ Luật Zero-Placeholder Tuyệt Đối
- **Cấm tuyệt đối thuộc tính `placeholder`** trên toàn bộ ô `<input>` và `<textarea>` trong trang quản trị `/admin/proofing` (tuyệt đối không viết `placeholder="VD: Minh Phương & Hoàng Nam"`, `placeholder="VD: 18/11/2026"`, `placeholder="Nhập link..."`, ...).
- Thay thế bằng **nhãn tiêu đề (`<label>`) rõ ràng, mạch lạc** phía trên từng trường nhập liệu (có thể kèm dòng chú thích hướng dẫn ngắn gọn phía dưới bằng `text-[11px] text-stone-500` nếu cần làm rõ định dạng).

### 1.2. Kiến Trúc Nguồn Ảnh Kép (Dual Media Source)
Biểu mẫu tạo/chỉnh sửa phiên trả ảnh phải hỗ trợ chuyển đổi mượt mà giữa **2 nguồn ảnh song song**:

1. **Chế độ 1 — Kho Lưu Trữ Media Nội Bộ (`MEDIA_LIBRARY`):**
   - Chọn thư mục từ bảng `MediaFolder` trong hệ thống.
   - Hiển thị chính xác tổng số file ảnh và dung lượng ngay trên danh sách chọn (`{count} ảnh • {totalSize}`).
2. **Chế độ 2 — Link Thư Mục Google Drive (`GOOGLE_DRIVE`):**
   - Cho phép dán URL thư mục Google Drive dạng `https://drive.google.com/drive/folders/{FOLDER_ID}` (hoặc link có query `?usp=sharing`).
   - Tự động trích xuất `folderId` bằng regex, gọi API quét toàn bộ file ảnh hợp lệ (`image/jpeg`, `image/png`, `image/webp`) bên trong thư mục đó.
   - Hiển thị **khung xem trước kết quả quét** (tổng số ảnh tìm thấy + 4–6 thumbnail xem trước + thông báo lỗi rõ ràng nếu thư mục chưa bật quyền công khai *"Bất kỳ ai có đường liên kết đều có thể xem"*) trước khi bấm Lưu.
   - Lưu danh sách ảnh (gồm `id`, `fileName` nguyên gốc, `thumbnailUrl`, `fullUrl`) để cổng khách hàng tải mượt mà và luôn hiển thị đúng tên file gốc.

---

## 2. Trải Nghiệm Cổng Trả Ảnh & Chọn Ảnh Khách Hàng Chuẩn `albumse.online`

### 2.1. Màn Hình Mở Khóa Riêng Tư (PIN Unlock Gate)
- Bố cục Quiet Luxury trên nền kem lụa `#FAF7F2` / kính mờ tối sang trọng, hiển thị:
  - Ảnh bìa cặp đôi chuẩn `object-[50%_18%]` chống cắt đầu.
  - Tên cặp đôi (Display Serif), ngày chụp và lời chào riêng tư từ PlusMoments.
  - Ô nhập **Mã PIN 6 số** (`inputMode="numeric"`, `maxLength={6}`) có nút mở khóa rõ ràng.
- Hỗ trợ **Auto-Unlock** nếu khách mở từ liên kết chứa mã PIN / token hợp lệ (`?pin=...`) để tối ưu trải nghiệm 1 chạm qua Zalo.

### 2.2. Thanh Tiến Độ & Bộ Lọc Ghim Trên Cùng (Sticky Selection Counter & Smart Filters)
Ghim cố định ngay dưới Header (`sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#A68256]/25`):

- **3 Chỉ Số Tiến Độ Realtime:**
  1. `📖 Ảnh In Photobook: {selectedPhotobook} / {photobookLimit}`
  2. `🖼️ Ảnh Cổng / Khung Lớn: {selectedFrame} / {frameLimit}`
  3. `✦ Ghi Chú Retouch: {retouchCount} ảnh`
- **Thanh Bộ Lọc Trạng Thái Thông Minh** (vuốt ngang 1 hàng trên mobile `overflow-x-auto no-scrollbar`):
  - `Tất cả ({total})`
  - `Ảnh In Photobook ({selectedPhotobook})`
  - `Ảnh Cổng ({selectedFrame})`
  - `Có Ghi Chú Retouch ({retouchCount})`
  - `Chưa Chọn ({unselectedCount})`

### 2.3. Thao Tác Trực Tiếp Trên Thẻ Ảnh & Trong Lightbox Phóng To
- **Hiển thị Tên File Gốc:** Bên dưới mỗi thẻ ảnh (và trên thanh tiêu đề Lightbox) luôn hiển thị sắc nét tên file gốc (VD: `IMG_8492.JPG`, `DSC03142.JPG`) bằng font `font-mono text-[11px]` để dâu rể và thợ hậu kỳ đối chiếu chính xác 100%.
- **3 Nút Tương Tác Chuẩn Hậu Kỳ** (xuất hiện ở góc thẻ ảnh với vùng chạm ≥ `40x40px` và đồng bộ bên trong Lightbox toàn màn hình chuẩn `couture-package-lightbox`):
  1. **Icon Sách (`In Photobook`):** Bật/tắt chọn ảnh đưa vào Photobook. Nếu vượt `photobookLimit`, hiển thị thông báo nhẹ nhàng (*"Bạn đã chọn vượt {n} ảnh so với hạn mức gói — Studio sẽ ghi nhận ảnh phát sinh khi chốt danh sách"*), **không khóa cứng** để khách vẫn linh hoạt chọn thêm.
  2. **Icon Khung Ảnh (`Ảnh Cổng`):** Bật/tắt chọn ảnh phóng lớn / ép gỗ.
  3. **Icon Bút (`Ghi chú Retouch`):** Mở popover/modal nhỏ để nhập yêu cầu chỉnh sửa riêng cho đúng tấm ảnh đó (VD: *"Chỉnh da mịn tự nhiên, xóa người phía sau"*). Ảnh có ghi chú hiển thị dấu chấm vàng đồng `#A68256` nổi bật.
- **Tự Động Lưu (Auto-Save):** Mọi thay đổi chọn ảnh / ghi chú được đồng bộ ngay về PostgreSQL (debounce nhẹ hoặc optimistic update) để khách không bao giờ mất công chọn dù đóng trình duyệt.

---

## 3. Quy Trình Chốt Danh Sách & Xuất Tên File Lọc Lightroom / Finder (3 Giây)

### 3.1. Chốt Danh Sách Phía Khách Hàng
- Nút hành động nổi bật ở thanh ghim / cuối trang: **`✦ Gửi Xác Nhận Danh Sách Chọn Ảnh Cho Studio`**.
- Khi bấm, hiển thị tóm tắt số lượng đã chọn (`Photobook`, `Ảnh Cổng`, `Ghi chú Retouch`), lưu trạng thái `SUBMITTED` vào PostgreSQL và gửi thông báo về Admin.

### 3.2. Công Cụ Xuất Danh Sách Hậu Kỳ Tại `/admin/proofing`
- Trong chi tiết từng phiên trả ảnh tại `/admin/proofing`, cung cấp nút **`📋 Copy Danh Sách Tên File Gốc`** kèm chế độ tách riêng 3 nhóm:
  1. **Nhóm File In Photobook** (định dạng chuỗi phân tách dấu phẩy hoặc khoảng trắng tương thích trực tiếp với bộ lọc **Lightroom Library Filter → Text → Filename → Contains** và **Windows Explorer / macOS Finder**, VD: `IMG_8492.JPG, IMG_8501.JPG, IMG_8519.JPG`).
  2. **Nhóm File Ảnh Cổng / Khung Lớn**.
  3. **Danh Sách Ảnh Kèm Ghi Chú Retouch** (định dạng từng dòng: `IMG_8492.JPG — Chỉnh da mịn tự nhiên, xóa người phía sau`).

---

## 4. Checklist Kiểm Duyệt Trước Khi Hoàn Tất
- [ ] Toàn bộ `<input>` / `<textarea>` trên `/admin/proofing` **không có thuộc tính `placeholder`**.
- [ ] Hỗ trợ đầy đủ 2 nguồn ảnh: **Media Library nội bộ** (hiện `{count} ảnh • {totalSize}`) và **Google Drive Folder** (quét tự động + preview số ảnh).
- [ ] Cổng khách hàng có màn hình mở khóa **PIN 6 số** (hỗ trợ auto-unlock qua query), thanh ghim đếm realtime `Photobook / Ảnh Cổng / Retouch`, bộ lọc 5 trạng thái, hiển thị **tên file gốc** dưới từng ảnh.
- [ ] Thao tác chọn `Photobook`, `Ảnh Cổng`, nhập `Ghi chú Retouch` hoạt động đồng bộ cả ngoài lưới lẫn trong Lightbox phóng to (tuân thủ `couture-package-lightbox` & `mobile-luxury-ux`).
- [ ] Admin có nút **`📋 Copy Danh Sách Tên File Gốc`** tách 3 nhóm chuẩn lọc Lightroom / Finder / Explorer trong 3 giây.
