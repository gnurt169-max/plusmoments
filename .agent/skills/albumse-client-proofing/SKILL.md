---
name: albumse-client-proofing
description: Quy chuẩn thiết kế và triển khai hệ thống Quản Lý & Trả Ảnh Khách Hàng (/admin/proofing và cổng khách hàng /tra-anh/[slug] hoặc /proofing/[code]) chuẩn albumse.online với nguồn ảnh kép (Media Library nội bộ + Google Drive Folder), 2 hạn mức Chỉnh Ảnh (Retouch) trước In Photobook (không dùng Ngày cưới / Ảnh cổng), nút Admin Mở Khóa Cho Khách Chọn Lại, và trình xem ảnh Haute Couture Lightbox cho plusmoments.vn. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# AlbumSE-Grade Client Photo Proofing Standard (`albumse-client-proofing`)

Quy chuẩn kiến trúc, giao diện và nghiệp vụ hậu kỳ Studio cho hệ thống **Trả Ảnh & Chọn Ảnh Khách Hàng** của `plusmoments.vn` (`/admin/proofing` và cổng khách hàng `/tra-anh/[slug]` / `/proofing/[code]`), kết hợp quy trình chuẩn mực của `albumse.online` với thẩm mỹ **Quiet Luxury** (`editorial-luxury-ui`, `mobile-luxury-ux`, `couture-package-lightbox`).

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

## 2. Trải Nghiệm Cổng Khách Hàng `/tra-anh/[slug]` & Luxury Proofing Lightbox

### 2.1. Bảng Màu Quiet Luxury Editorial & Độ Tương Phản Cao
- Nền chính kem lụa ấm `#FAF7F2`, thanh Header ghim trên cùng sang trọng `bg-[#161412]/[0.95] backdrop-blur-xl` hiển thị 2 bộ đếm tiến độ chính:
  - **`✦ Chỉnh Ảnh (Retouch): X / {maxRetouch}`** (đứng trước)
  - **`📖 In Photobook: Y / {maxPhotobook}`** (đứng sau)
- Banner thông báo *Đã Chốt Danh Sách* dùng nền kem ấm `#F3ECE1`, viền vàng đồng `#A68256/40`, chữ nâu trầm `#2C241E` sắc nét.
- Hệ thống nút lọc (`Tất Cả`, `✦ Chỉnh Ảnh (X)`, `📖 In Photobook (Y)`, `✎ Có Ghi Chú (Z)`, `Chưa Chọn`): tab đang chọn nền nâu trầm `#1C1917` chữ kem `#FAF7F2`; tab chưa chọn nền trắng `#FFFFFF` viền mảnh `#E5DDD0` chữ `#44403C`.
- Thanh tìm kiếm nhanh theo **tên file gốc** (`IMG_xxxx.JPG`) và dòng mẹo phím tắt: `Mẹo: Nhấp vào ảnh để xem chất lượng cao · Phím R (Chọn Chỉnh Ảnh) · Phím P (In Photobook)`.

### 2.2. Thao Tác Chọn Trên Thẻ Ảnh & Luxury Fullscreen Lightbox
- Trên mỗi thẻ ảnh hiển thị tên file gốc và 3 nút 1 chạm: **`✦ Chỉnh Ảnh`** (đứng trước), **`📖 In Photobook`**, **`✎ Ghi Chú`** (tự động bật `Chỉnh Ảnh` khi có ghi chú Retouch; cảnh báo nhẹ khi vượt hạn mức nhưng không khóa cứng).
- **Luxury Fullscreen Lightbox (`bg-[#12100E]/[0.97] backdrop-blur-2xl`):**
  - Header hiển thị tên file gốc, chỉ số `12 / 101`, tiến độ `✦ Chỉnh Ảnh` & `📖 Photobook`, nút **Zoom `1.8x`** và `ESC ✕`.
  - Hỗ trợ phím tắt `ArrowLeft`, `ArrowRight`, `Escape`, **`R`** (Chỉnh Ảnh), **`P`** (In Photobook) và vuốt ngang cảm ứng trên mobile.
  - Floating Glass Dock ở cạnh dưới tích hợp chọn `✦ Chỉnh Ảnh`, `📖 In Photobook`, và nhập + lưu trực tiếp `Ghi chú Retouch cho tấm này`.

### 2.3. Xuất Danh Sách Tên File Cho Hậu Kỳ (3 Giây)
- Nút Admin **`📋 Xuất Danh Sách Tên File Khách Đã Chọn`** copy sẵn 3 nhóm: `✦ FILE CHỈNH ẢNH / RETOUCH`, `📖 FILE IN PHOTOBOOK`, và `✎ GHI CHÚ RETOUCH CHI TIẾT` để dán thẳng vào Lightroom / Finder / Explorer.
