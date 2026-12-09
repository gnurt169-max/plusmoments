---
name: albumse-client-proofing
description: Quy chuẩn thiết kế và triển khai hệ thống Quản Lý & Trả Ảnh Khách Hàng (/admin/proofing và cổng khách hàng /tra-anh/[slug] hoặc /proofing/[code]) chuẩn phòng triển lãm nghệ thuật cho plusmoments.vn: nguồn ảnh kép (Media Library nội bộ + Google Drive Folder), 2 hạn mức Chỉnh Ảnh (Retouch) trước In Photobook (không dùng Ngày cưới / Ảnh cổng), nút Admin Mở Khóa Cho Khách Chọn Lại, ẩn hoàn toàn tên file kỹ thuật & ô tìm kiếm tên file trên UI khách (chỉ giữ số thứ tự tạp chí #01, #02), bộ 3 nút tinh tế Yêu thích — In — Ghi chú, nút Đặt lại lựa chọn có xác nhận và Haute Couture Lightbox. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# Gallery-Grade Client Photo Proofing Standard (`albumse-client-proofing`)

Quy chuẩn kiến trúc, giao diện và nghiệp vụ hậu kỳ Studio cho hệ thống **Trả Ảnh & Chọn Ảnh Khách Hàng** của `plusmoments.vn` (`/admin/proofing` và cổng khách hàng `/tra-anh/[slug]` / `/proofing/[code]`), kết hợp quy trình chọn ảnh thông minh với thẩm mỹ **Quiet Luxury Phòng Triển Lãm** (`editorial-luxury-ui`, `mobile-luxury-ux`, `couture-package-lightbox`).

---

## 1. Kỷ Luật Biểu Mẫu Quản Trị `/admin/proofing` (Zero-Placeholder, Dual Source & 2 Hạn Mức Chuẩn)

### 1.1. Kỷ Luật Zero-Placeholder & Loại Bỏ Trường Thừa
- **Cấm tuyệt đối thuộc tính `placeholder`** trên toàn bộ `<input>` và `<textarea>` của trang `/admin/proofing`; chỉ dùng nhãn tiêu đề (`<label>`) rõ ràng phía trên từng ô.
- **Loại bỏ hoàn toàn** trường `Ngày Chụp / Ngày Cưới` và trường `Hạn Mức Ảnh Cổng / Khung Lớn`.
- **2 Hạn Mức Cốt Lõi (đúng thứ tự trái $\rightarrow$ phải):**
  1. Cột 1 (Trái — đứng trước): **`HẠN MỨC CHỈNH ẢNH (RETOUCH)`** (mặc định `60`).
  2. Cột 2 (Phải — đứng sau): **`HẠN MỨC ẢNH IN PHOTOBOOK`** (mặc định `40`).

### 1.2. Kiến Trúc Nguồn Ảnh Kép (Dual Media Source)
1. **Kho Lưu Trữ Media Nội Bộ (`MEDIA_FOLDER`):** Chọn thư mục từ `MediaFolder`, hiển thị chính xác `{count} ảnh • {formattedSize}`.
2. **Link Thư Mục Google Drive (`GOOGLE_DRIVE`):** Dán URL thư mục Google Drive công khai, bấm **`Quét Thư Mục`** (`POST /api/admin/proofing/scan-drive`) hiển thị số lượng ảnh hợp lệ + thumbnail xem trước; phục vụ ảnh qua proxy cache `/api/media/drive-image/[fileId]`.

### 1.3. Luồng Admin Mở Khóa Cho Khách Chọn Lại (Re-Open Status)
- Khi khách đã bấm chốt (`SUBMITTED` / `COMPLETED`), Admin có nút trực tiếp **`🔓 Mở Khóa Cho Khách Chọn Lại`** gọi `PATCH /api/admin/proofing/[id]` với `{ status: "OPEN" }`.
- **Bảo toàn 100% lựa chọn cũ:** Không xóa `selectionsJson` hay ghi chú Retouch khi mở khóa lại để khách chỉnh sửa, thêm/bớt ảnh và gửi chốt lại mượt mà.

---

## 2. Trải Nghiệm Cổng Khách Hàng `/tra-anh/[slug]` Chuẩn Phòng Triển Lãm (Zero Technical Noise)

### 2.1. Thẩm Mỹ Phòng Triển Lãm Nghệ Thuật (Ẩn Tên File Kỹ Thuật & Bỏ Ô Tìm Kiếm)
- **Ẩn hoàn toàn chuỗi tên file kỹ thuật** (VD: `-022-thu-nhan-1794585255872-6n1p.webp`, `IMG_8492.JPG`...) khỏi lưới ảnh và giao diện của khách hàng; tên file gốc chỉ được lưu ngầm trong dữ liệu để Admin xuất danh sách lọc Lightroom/Finder.
- Khi cần đánh số định vị nhẹ nhàng khi hover hoặc trong Lightbox, chỉ hiển thị **số thứ tự tạp chí thanh mảnh** (`#01`, `#02`, `#03`...).
- **Loại bỏ hoàn toàn ô tìm kiếm tên file** trên giao diện khách hàng để thanh điều hướng tập trung 100% vào trải nghiệm cảm xúc và bộ lọc trực quan.

### 2.2. Bảng Màu Quiet Luxury Editorial & Thanh Lọc Cảm Xúc
- Nền chính kem lụa ấm `#FAF7F2`, thanh Header ghim trên cùng sang trọng `bg-[#161412]/[0.95] backdrop-blur-xl` hiển thị 2 bộ đếm tiến độ:
  - **`♡ Yêu thích (Chỉnh Ảnh): X / {maxRetouch}`** (đứng trước)
  - **`📖 In Photobook: Y / {maxPhotobook}`** (đứng sau)
- Banner thông báo *Đã Chốt Danh Sách* dùng nền kem ấm `#F3ECE1`, viền vàng đồng `#A68256/40`, chữ nâu trầm `#2C241E` sắc nét.
- Hệ thống nút lọc (`Tất Cả`, `♡ Yêu thích (X)`, `📖 In Photobook (Y)`, `✎ Có Ghi Chú (Z)`, `Chưa Chọn`): tab đang chọn nền nâu trầm `#1C1917` chữ kem `#FAF7F2`; tab chưa chọn nền trắng `#FFFFFF` viền mảnh `#E5DDD0` chữ `#44403C`.

### 2.3. Bộ 3 Nút Thao Tác Tinh Tế Trên Từng Khung Ảnh (`Yêu thích — In — Ghi chú`)
Bố trí thanh tác vụ thanh lịch bên dưới (hoặc dạng kính mờ tinh tế ở chân ảnh) theo đúng thứ tự 3 nút cân đối với icon Lucide mảnh (`strokeWidth={1.6}`):

1. **`♡ Yêu thích`** (Icon `Heart` — tính vào hạn mức `Chỉnh Ảnh / Retouch`): Khi chọn chuyển sang nền/viền vàng đồng `#A68256` hoặc đỏ rượu vang trầm `#8B2635` với trái tim tô đặc sang trọng.
2. **`📖 In`** (Icon `BookOpen` — tính vào hạn mức `In Photobook`): Khi chọn chuyển sang nền nâu trầm `#1C1917` viền vàng đồng `#A68256` chữ kem `#FAF7F2`.
3. **`✎ Ghi chú`** (Icon `PenLine` / `MessageSquarePlus`): Mở popover nhập yêu cầu Retouch riêng cho ảnh; khi có ghi chú hiện chấm vàng đồng tinh tế (tự động tính vào hạn mức `Chỉnh Ảnh / Retouch`).

### 2.4. Nút Đặt Lại Tất Cả Lựa Chọn (`Reset All Selections`)
- Đặt nút **`↺ Đặt lại lựa chọn`** ở cuối thanh bộ lọc (chỉ hiển thị/kích hoạt khi khách đã chọn ít nhất 1 ảnh hoặc ghi chú và dự án đang ở trạng thái `OPEN`).
- Luôn mở **hộp thoại xác nhận nhẹ nhàng** trước khi xóa sạch toàn bộ lựa chọn để tránh khách bấm nhầm.

### 2.5. Luxury Fullscreen Proofing Lightbox
- Nền than trầm sâu lắng `bg-[#12100E]/[0.97] backdrop-blur-2xl`, header hiển thị số thứ tự tạp chí (`#12` · `12 / 101`), tiến độ `♡ Yêu thích` & `📖 In Photobook`, nút **Zoom `1.8x`** và `ESC ✕`.
- Hỗ trợ phím tắt `ArrowLeft`, `ArrowRight`, `Escape`, **`R`** (Yêu thích / Chỉnh Ảnh), **`P`** (In Photobook) và vuốt ngang cảm ứng trên mobile.
- Floating Glass Dock ở cạnh dưới đồng bộ bộ 3 thao tác `♡ Yêu thích`, `📖 In`, và ô nhập/lưu trực tiếp `Ghi chú Retouch`.

---

## 3. Xuất Danh Sách Tên File Gốc Cho Hậu Kỳ Tại `/admin/proofing`
- Dù giao diện khách hàng ẩn hoàn toàn tên file kỹ thuật, dữ liệu vẫn lưu chuẩn theo tên file gốc (`selectionsJson`).
- Nút Admin **`📋 Xuất Danh Sách Tên File Khách Đã Chọn`** copy sẵn 3 nhóm: `✦ FILE CHỈNH ẢNH / RETOUCH`, `📖 FILE IN PHOTOBOOK`, và `✎ GHI CHÚ RETOUCH CHI TIẾT` để dán thẳng vào Lightroom / Finder / Explorer trong 3 giây.
