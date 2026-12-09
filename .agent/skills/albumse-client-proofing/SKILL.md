---
name: albumse-client-proofing
description: Quy chuẩn thiết kế và triển khai hệ thống Quản Lý & Trả Ảnh Khách Hàng (/admin/proofing và cổng khách hàng /tra-anh/[slug] hoặc /proofing/[code]) chuẩn Haute Couture Private Lookbook cho plusmoments.vn: nguồn ảnh kép (Media Library nội bộ + Google Drive Folder), 2 hạn mức Chỉnh Ảnh (Retouch) trước In Photobook (không dùng Ngày cưới / Ảnh cổng), nút Admin Mở Khóa Cho Khách Chọn Lại, ẩn hoàn toàn tên file kỹ thuật & ô tìm kiếm, lưới Masonry bảo toàn tỷ lệ ảnh tự nhiên trên nền lụa ấm #FBF9F5, thanh lọc chữ tối giản gạch chân vàng đồng #A68256, thanh kính mờ nổi Icon-Only (Heart — BookOpen — PenLine, zero text labels), nút Đặt lại lựa chọn, xuất tải file .JPG chất lượng cao và Haute Couture Lightbox. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# Haute Couture Private Lookbook Proofing Standard (`albumse-client-proofing`)

Quy chuẩn kiến trúc, giao diện và nghiệp vụ hậu kỳ Studio cho hệ thống **Trả Ảnh & Chọn Ảnh Khách Hàng** của `plusmoments.vn` (`/admin/proofing` và cổng khách hàng `/tra-anh/[slug]` / `/proofing/[code]`), đạt chuẩn **Haute Couture Private Lookbook** (`editorial-luxury-ui`, `mobile-luxury-ux`, `couture-package-lightbox`).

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
2. **Link Thư Mục Google Drive (`GOOGLE_DRIVE`):** Dán URL thư mục Google Drive công khai, bấm **`Quét Thư Mục`** (`POST /api/admin/proofing/scan-drive`) hiển thị số lượng ảnh hợp lệ + thumbnail xem trước; phục vụ ảnh duyệt nhanh qua proxy cache `/api/media/drive-image/[fileId]`.

### 1.3. Luồng Admin Mở Khóa Cho Khách Chọn Lại (Re-Open Status)
- Khi khách đã bấm chốt (`SUBMITTED` / `COMPLETED`), Admin có nút trực tiếp **`🔓 Mở Khóa Cho Khách Chọn Lại`** gọi `PATCH /api/admin/proofing/[id]` với `{ status: "OPEN" }`.
- **Bảo toàn 100% lựa chọn cũ:** Không xóa `selectionsJson` hay ghi chú Retouch khi mở khóa lại để khách chỉnh sửa, thêm/bớt ảnh và gửi chốt lại mượt mà.

---

## 2. Trải Nghiệm Cổng Khách Hàng `/tra-anh/[slug]` Chuẩn Haute Couture Private Lookbook

### 2.1. Zero Technical Noise & Thẩm Mỹ Triển Lãm
- **Ẩn hoàn toàn chuỗi tên file kỹ thuật** (`.webp`, timestamp, `IMG_xxxx.JPG`...) khỏi lưới ảnh, modal Ghi chú và thanh tiêu đề Lightbox của khách hàng; tên file gốc chỉ lưu ngầm trong database để Admin xuất danh sách lọc Lightroom/Finder.
- **Loại bỏ hoàn toàn ô tìm kiếm tên file** và các dòng hướng dẫn phím tắt thô cứng khỏi giao diện khách hàng.
- **Bảng màu Quiet Luxury:** Nền lụa ấm `#FBF9F5`, thanh Header tinh xảo (`bg-[#161412]/[0.95] backdrop-blur-xl`) với typography Serif thanh mảnh.
- **Thanh lọc dạng chữ tối giản gạch chân vàng đồng:** Thay các nút viên thuốc (pill) thô cứng bằng hệ tab chữ thanh lịch (`Tất Cả`, `Yêu Thích`, `In Photobook`, `Có Ghi Chú`, `Chưa Chọn`) có gạch chân vàng đồng `#A68256` (`border-b-2 border-[#A68256]`) cho tab đang chọn; đặt nút **`↺ Đặt lại tất cả`** gọn gàng ở bên phải (chỉ hiện khi có ≥ 1 lựa chọn và trạng thái `OPEN`, kèm hộp thoại xác nhận).

### 2.2. Lưới Ảnh Masonry / Editorial Lookbook Thoáng Đãng
- **Không nhốt ảnh trong hộp thẻ trắng có viền dày nặng nề.**
- Sử dụng bố cục **Masonry (`columns-2 sm:columns-3 lg:columns-4 gap-5 sm:gap-6`)** giữ nguyên tỷ lệ gốc tự nhiên (`w-full h-auto`) để ảnh đứng và ảnh ngang hòa quyện mềm mại như một ấn phẩm tạp chí cưới, bo góc nhẹ `rounded-lg`.
- **Hiệu ứng chọn tinh tế:** Khi ảnh được chọn *Yêu thích* hoặc *In*, hiển thị đường viền ánh vàng đồng mảnh `ring-1 ring-[#A68256]` cùng chỉ báo tinh tế, không làm rối khung hình.

### 2.3. Thanh Kính Mờ Nổi Icon-Only (`Floating Frosted Glass Pill` — Zero Text Labels)
- **Tuyệt đối không hiển thị chữ chú thích** (`Yêu thích`, `In`, `Ghi chú`) bên dưới thẻ ảnh.
- Đặt **thanh kính mờ nổi (`backdrop-blur-md bg-[#161412]/55 border border-white/15 rounded-full`)** gọn gàng ở góc dưới bên phải (hoặc căn giữa đáy) bên trong khung ảnh, gồm đúng **3 Icon Lucide nét mảnh (`strokeWidth={1.65}`)** theo thứ tự:
  1. **`Heart`** (Yêu thích / Chọn chỉnh ảnh — `title="Yêu thích / Chọn chỉnh ảnh"`): khi active tô đặc sắc đỏ rượu vang trầm `#8B2635` hoặc vàng đồng `#E5C99B`.
  2. **`BookOpen`** (Chọn in Photobook — `title="Chọn in Photobook"`): khi active nổi bật sắc vàng đồng `#A68256` / kem ngà `#FAF7F2`.
  3. **`PenLine`** (Ghi chú Retouch riêng — `title="Ghi chú chỉnh sửa"`): hiển thị chấm tròn vàng đồng `#A68256` nhỏ ở góc icon khi ảnh đã có ghi chú.

### 2.4. Luxury Fullscreen Proofing Lightbox & Tải Ảnh `.JPG` Chất Lượng Cao
- Lightbox nền than trầm `bg-[#12100E]/[0.97] backdrop-blur-2xl`, tiêu đề chỉ hiện số thứ tự (`Ảnh 01 / 101`), hỗ trợ Zoom `1.8x`, vuốt ngang cảm ứng và thanh Floating Glass Dock đồng bộ 3 thao tác (`Heart`, `BookOpen`, ô nhập ghi chú Retouch).
- **Luôn xuất file `.jpg` chất lượng cao (`quality: 95, mozjpeg: true`)** cho cả tải lẻ từng ảnh lẫn tải `.zip` (`PlusMoments-{TenCapDoi}-{SoThuTu}.jpg`), tương thích hoàn hảo với iPhone Photos, Zalo và in ấn.
