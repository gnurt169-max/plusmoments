---
name: albumse-client-proofing
description: Quy chuẩn thiết kế và triển khai hệ thống Quản Lý & Trả Ảnh Khách Hàng (/admin/proofing và cổng khách hàng /tra-anh/[slug] hoặc /proofing/[code]) chuẩn Haute Couture Private Lookbook cho plusmoments.vn: nguồn ảnh kép (Media Library nội bộ + Google Drive Folder), 2 hạn mức Chỉnh Ảnh (Retouch) trước In Photobook (không dùng Ngày cưới / Ảnh cổng), nút Admin Mở Khóa Cho Khách Chọn Lại, ẩn hoàn toàn tên file kỹ thuật & ô tìm kiếm, lưới Deterministic Zero-CLS Balanced Column Masonry (cấm CSS columns-*, dùng aspectRatio cố định + cache kích thước localStorage proofing_dims_{projectId} + immutable cache), thanh lọc chữ tối giản gạch chân vàng đồng #A68256, cụm 3 icon kính mờ căn giữa đáy ảnh (Center-Aligned Atelier Glass Dock: Heart — BookOpen — PenLine), nút Đặt lại lựa chọn, xuất tải .JPG chất lượng cao và Haute Couture Lightbox. Luôn phối hợp đồng bộ với editorial-luxury-ui, mobile-luxury-ux và couture-package-lightbox.
---

# Haute Couture Zero-CLS Client Photo Proofing Standard (`albumse-client-proofing`)

Quy chuẩn kiến trúc, hiệu năng hiển thị và thẩm mỹ phòng triển lãm cho hệ thống **Trả Ảnh & Chọn Ảnh Khách Hàng** của `plusmoments.vn` (`/admin/proofing` và cổng khách hàng `/tra-anh/[slug]` / `/proofing/[code]`), đạt chuẩn **Haute Couture Private Lookbook** (`editorial-luxury-ui`, `mobile-luxury-ux`, `couture-package-lightbox`).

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
2. **Link Thư Mục Google Drive (`GOOGLE_DRIVE`):** Dán URL thư mục Google Drive công khai, bấm **`Quét Thư Mục`** (`POST /api/admin/proofing/scan-drive`) hiển thị số lượng ảnh hợp lệ + thumbnail xem trước; phục vụ ảnh duyệt nhanh qua proxy `/api/media/drive-image/[fileId]` kèm header `Cache-Control: public, max-age=31536000, immutable`.

### 1.3. Luồng Admin Mở Khóa Cho Khách Chọn Lại (Re-Open Status)
- Khi khách đã bấm chốt (`SUBMITTED` / `COMPLETED`), Admin có nút trực tiếp **`🔓 Mở Khóa Cho Khách Chọn Lại`** gọi `PATCH /api/admin/proofing/[id]` với `{ status: "OPEN" }`.
- **Bảo toàn 100% lựa chọn cũ:** Không xóa `selectionsJson` hay ghi chú Retouch khi mở khóa lại để khách chỉnh sửa, thêm/bớt ảnh và gửi chốt lại mượt mà.

---

## 2. Kiến Trúc Lưới Ảnh Cố Định Zero-CLS & Căn Giữa Kính Mờ (Client Lookbook)

### 2.1. Zero-CLS Deterministic Balanced Column Masonry + Client Dimension Cache
- **Cấm tuyệt đối dùng CSS `columns-*` thuần túy** (vì trình duyệt tự phân bổ lại ảnh giữa các cột khi ảnh load xong gây nhảy cột và chớp giật mạnh mỗi lần reload).
- **Thuật toán Chia Cột Cố Định (Deterministic Balanced Column Masonry):**
  - Chia ảnh vào mảng cột tường minh (`2` cột trên Mobile `< 768px`, `3` cột trên Tablet `768–1023px`, `4` cột trên Desktop `≥ 1024px`) theo chiều cao tích lũy ngắn nhất (`shortest-column-first`) dựa trên tỷ lệ `width / height` từ DB hoặc cache kích thước trong `localStorage` (`proofing_dims_{projectId}`).
  - Mỗi khung ảnh bắt buộc khai báo sẵn `style={{ aspectRatio: \`${w} / ${h}\` }}` (mặc định `3 / 4` cho ảnh đứng, `4 / 3` cho ảnh ngang nếu chưa có dữ liệu lần đầu; ngay khi `onLoad` lấy `naturalWidth` / `naturalHeight`, lưu vĩnh viễn vào `localStorage` `proofing_dims_{projectId}`).
  - Đặt nền placeholder màu lụa ấm `#EFECE6` để **bố cục giữ nguyên 100% qua mọi lần reload trang và không bao giờ bị nhảy hay chớp hình**.
- **Tối ưu tốc độ tải ảnh:**
  - Bật `loading="eager"` cho **12 ảnh đầu tiên** (above-the-fold), `loading="lazy"` cho các ảnh sau, kèm `decoding="async"`.
  - Proxy ảnh Google Drive (`/api/media/drive-image/[fileId]`) trả về `Cache-Control: public, max-age=31536000, immutable`.

### 2.2. Cụm 3 Icon Căn Giữa Đáy Ảnh (`Center-Aligned Atelier Glass Dock`)
- **Tuyệt đối không hiển thị chữ chú thích** (`Yêu thích`, `In`, `Ghi chú`) và **ẩn hoàn toàn tên file kỹ thuật** (`.webp`, `IMG_...`) cùng ô tìm kiếm trên giao diện khách hàng.
- Đặt cụm **3 Icon (`Heart` — `BookOpen` — `PenLine`)** ở **chính giữa cạnh dưới bên trong khung ảnh** (`bottom-3.5 left-1/2 -translate-x-1/2 z-20`):
  - **Lớp dải gradient mờ siêu nhẹ ở 25% đáy ảnh:** `bg-gradient-to-t from-black/35 via-black/10 to-transparent pointer-events-none` để 3 icon luôn rõ nét ngay cả trên nền váy cưới trắng tinh.
  - **Viên nang kính mờ sang trọng:** `bg-[#161412]/60 backdrop-blur-xl border border-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.28)] rounded-full px-2.5 py-1.5 flex items-center gap-2`.
  - **Kích thước & phản hồi từng nút icon (`strokeWidth={1.6}`):** `w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-all duration-200 active:scale-90`, có thuộc tính `title` (`Yêu thích`, `In Photobook`, `Ghi chú chỉnh sửa`):
    1. **`Heart` active:** Nền đỏ rượu vang trầm `#8B2635`, trái tim tô đặc trắng sáng.
    2. **`BookOpen` active:** Nền vàng đồng `#A68256`, icon sách trắng sắc nét.
    3. **`PenLine` active (có ghi chú):** Nền kem `#FAF7F2`, icon `#1C1917` kèm chấm vàng đồng `#A68256` nhỏ ở góc.

### 2.3. Thanh Lọc Gạch Chân Vàng Đồng, Lightbox & Xuất `.JPG` Chất Lượng Cao
- Nền chính lụa ấm `#FBF9F5`, Header `bg-[#141210]/[0.95] backdrop-blur-2xl` với tên cặp đôi Serif, bộ đếm tạp chí (`♡ X / 60 · 📖 Y / 40`) và nút **`✦ Gửi Chốt Danh Sách`**.
- Thanh lọc chữ tối giản có gạch chân vàng đồng `#A68256` (`Tất cả`, `Yêu thích`, `In Photobook`, `Có ghi chú`, `Chưa chọn`), bên phải là nút **`↺ Đặt lại lựa chọn`** (có hộp thoại xác nhận).
- Lightbox đồng bộ cụm **3 Icon kính mờ căn giữa đáy**, hỗ trợ Zoom `1.8x`, vuốt ngang cảm ứng và tải file `.jpg` chất lượng cao (`quality: 95, mozjpeg: true`, tên sạch `PlusMoments-{TenCapDoi}-{SoThuTu}.jpg`).
