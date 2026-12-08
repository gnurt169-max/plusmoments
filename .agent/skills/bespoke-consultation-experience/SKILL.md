---
name: bespoke-consultation-experience
description: Quy chuẩn thiết kế và kỹ thuật cho Biểu Mẫu Đặt Lịch Tư Vấn Concept Riêng và Email Xác Nhận Khách Hàng chuẩn Haute Couture trên plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt ConsultationForm, ConsultationModal, trang /lien-he, trang cảm ơn, API /api/leads và template email xác nhận khách hàng: kỷ luật Zero Discount Clutter (cấm tuyệt đối "giảm giá 2 triệu", "ưu đãi 2.000.000đ", "bảo lưu ưu đãi"; dùng CTA ✦ GỬI YÊU CẦU TƯ VẤN & NHẬN CATALOG →), Dynamic Package Selector lấy danh sách ServicePackage đang hoạt động từ PostgreSQL (kèm tùy chọn Tư vấn thiết kế Concept riêng (Bespoke) và auto pre-select), tách bạch hoàn toàn dữ liệu tracking ([FBCLID], [GCLID], [UTM]) khỏi trường notes khách hàng, và tiêu chuẩn Bespoke Atelier Email Template ([PlusMoments] Xác nhận yêu cầu tư vấn riêng — {Tên Dâu & Rể}, nền #FAF7F2, viền #A68256, 2 nút ✦ NHẮN ZALO TƯ VẤN NHANH & XEM BỘ SƯU TẬP). Luôn phối hợp đồng bộ với editorial-luxury-ui và mobile-luxury-ux.
---

# Bespoke Consultation Experience — Haute Couture Form & Clean Client Email Standard (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ hành trình tư vấn của dâu rể trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, từ **Biểu Mẫu Đặt Lịch Tư Vấn Concept Riêng** (trang chủ, `/lien-he`, `/bang-gia`, modal *Couture Concierge*) cho tới **API xử lý Lead (`/api/leads`)** và **Email Xác Nhận Khách Hàng**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Trải nghiệm di động Haute Couture: **[.agent/skills/mobile-luxury-ux/SKILL.md](../mobile-luxury-ux/SKILL.md)**
- Cửa sổ tư vấn cao cấp: **[.agent/skills/couture-conversion-modal/SKILL.md](../couture-conversion-modal/SKILL.md)**

---

## 1. Kỷ Luật Ngôn Ngữ Thương Hiệu Haute Couture (Zero Discount Clutter)

- **CẤM TUYỆT ĐỐI mọi từ ngữ khuyến mãi đại trà / giảm giá tiền mặt** trong toàn bộ:
  - Tiêu đề & mô tả biểu mẫu tư vấn (`ConsultationForm`, `ConsultationModal`, `/lien-he`).
  - Nhãn nút CTA, màn hình chúc mừng gửi thành công, trang cảm ơn (`/cam-on`).
  - Tiêu đề email (`subject`) và nội dung email (`html` / `text`) gửi cho khách hàng.
- **Danh sách cụm từ bị cấm hoàn toàn:** `"giảm giá ngay 2 triệu"`, `"ưu đãi 2.000.000đ"`, `"bảo lưu ưu đãi"`, `"giảm sốc"`, `"voucher tiền mặt"`, `"khuyến mãi hôm nay"`.
- **Ngôn ngữ thay thế chuẩn nhà mốt cưới Bespoke:**
  - Tiêu đề / thông điệp dẫn dắt: *"Đặt Lịch Tư Vấn Concept Riêng & Nhận Trọn Bộ Catalog Độc Quyền"*.
  - Nút CTA chính: **`✦ GỬI YÊU CẦU TƯ VẤN & NHẬN CATALOG →`**.
  - Thông điệp sau khi gửi thành công: *"PlusMoments đã tiếp nhận yêu cầu tư vấn của hai bạn và gửi bản xác nhận vào email. Chuyên viên của Atelier sẽ liên hệ trong ít phút để gửi trọn bộ Catalog cùng lịch trình gợi ý riêng."*

---

## 2. Chuẩn Hóa Trường Chọn Gói Dịch Vụ (`Dynamic Package Selector`)

- Trường **`GÓI DỊCH VỤ / CONCEPT QUAN TÂM`** bắt buộc là **danh sách lựa chọn (`<select>` hoặc Interactive Picker)** thay vì ô nhập chữ tự do dễ gõ sai tên gói.
- **Nguồn dữ liệu thật từ PostgreSQL (`ServicePackage`):**
  - Lấy trực tiếp các gói đang kích hoạt (`published: true` / `isActive: true`), sắp xếp theo `orderIndex: 'asc'`.
  - Định dạng hiển thị rõ ràng từng lựa chọn:
    - Nếu gói có giá công khai (`price > 0`): **`{Tên Gói} — {Giá gói định dạng VNĐ}`** (hoặc `{Tên Gói}` nếu ẩn giá theo chính sách Bespoke).
  - Luôn kèm tùy chọn cuối cùng chuẩn mực: **`Tư vấn thiết kế Concept riêng (Bespoke)`**.
- **Tự động Pre-Select theo ngữ cảnh:**
  - Khi khách mở form từ nút *"Nhận Báo Giá Chi Tiết Gói ..."* trên `/bang-gia`, từ nút *"Tư Vấn Gói Này ✦"* trong `CouturePackageLightbox` hoặc *"✦ TƯ VẤN GÓI DỊCH VỤ NÀY"* trong `CinematicVideoModal`, trường chọn gói phải tự động **pre-select đúng gói dịch vụ đó** (khớp theo `slug` hoặc `name`, đồng bộ qua `useEffect` khi `defaultPackage` thay đổi).

---

## 3. Tách Bạch Dữ Liệu Tracking Khỏi Ghi Chú Khách Hàng (Clean Customer Notes)

- **CẤM TUYỆT ĐỐI** nối bất kỳ chuỗi kỹ thuật / tham số quảng cáo nào như `[FBCLID: ...]`, `[GCLID: ...]`, `[UTM: ...]`, `utm_source=...` vào trường **`notes` (Ghi chú riêng)** của khách hàng.
- **Tách bạch dữ liệu sạch ở tầng Backend (`POST /api/leads`):**
  - Trường `notes` chỉ lưu **100% lời nhắn nguyên bản của khách hàng** (hoặc `null` nếu khách để trống).
  - Toàn bộ tham số đo lường quảng cáo (`utmSource`, `utmMedium`, `utmCampaign`, `utmTerm`, `utmContent`, `gclid`, `fbclid`, `sourceUrl`) chỉ lưu vào các cột metadata tracking riêng dành cho Admin Dashboard & Google Ads/Meta Attribution.
- **Hiển thị trong Email gửi khách:**
  - Nếu khách không nhập ghi chú: ẩn hẳn dòng ghi chú trống hoặc hiển thị thanh lịch *"Không có ghi chú thêm"*.
  - Tuyệt đối không bao giờ để rò rỉ chuỗi `[FBCLID: ...]`, `[GCLID: ...]` hay URL kỹ thuật vào email khách hàng.

---

## 4. Tiêu Chuẩn Thiết Kế Email Xác Nhận Khách Hàng (Bespoke Atelier Email Template)

- **Tiêu đề email (`Subject`) tinh tế, không con số giảm giá:**
  - Chuẩn bắt buộc: **`[PlusMoments] Xác nhận yêu cầu tư vấn riêng — {Tên Dâu & Rể}`**.
- **Bố cục chuẩn tạp chí Haute Couture Editorial:**
  - **Hệ màu thương hiệu:** Nền ngoài kem lụa **`#FAF7F2`**, thẻ nội dung trắng ngà **`#FDFBF7`**, viền vàng đồng mảnh **`#D4B996` / `#A68256`**, chữ chính than trầm **`#1C1917`**, chữ nội dung nâu khói **`#57534E`**.
  - **Header tối giản:** `✦ BESPOKE WEDDING ATELIER` — **`PLUSMOMENTS`** (*Wedding Pictures & Films*) trên nền than trầm `#1C1917`, đường chỉ vàng đồng `#A68256`.
  - **Lời chào ấm áp & sang trọng:** Gọi tên cặp đôi bằng font Serif (`Georgia`), xác nhận PlusMoments đã tiếp nhận hồ sơ và chuyên viên Atelier sẽ sớm gửi trọn bộ Catalog độc quyền cùng đề xuất lịch trình riêng.
  - **Bảng tóm tắt thông tin sạch 100% ký tự kỹ thuật:**
    - Họ tên Dâu & Rể, Số điện thoại, Số Zalo nhận Catalog, Ngày dự kiến cưới / chụp, Gói dịch vụ / Concept quan tâm, Ngân sách dự kiến, và Ghi chú riêng (chỉ hiển thị nếu khách có nhập hoặc *"Không có ghi chú thêm"* — tuyệt đối sạch `[FBCLID]`/`[GCLID]`).
  - **2 Nút Hành Động Cân Đối:**
    1. **`✦ NHẮN ZALO TƯ VẤN NHANH`** (nền vàng đồng `#A68256`, chữ `#FAF7F2`, trỏ tới `zaloUrl` chính thức của Studio).
    2. **`XEM BỘ SƯU TẬP`** (nền nhung trầm `#1C1917`, chữ `#FAF7F2`, trỏ tới `/bo-suu-tap`).

---

## 5. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Zero Discount Clutter:** Không còn bất kỳ chuỗi `"giảm giá"`, `"2.000.000đ"`, `"2 triệu"`, `"bảo lưu ưu đãi"` nào trên `ConsultationForm`, `ConsultationModal`, màn hình gửi thành công, tiêu đề email và nội dung email khách hàng.
- [ ] **CTA chuẩn Haute Couture:** Nút gửi dùng **`✦ GỬI YÊU CẦU TƯ VẤN & NHẬN CATALOG →`**.
- [ ] **Dynamic Package Selector:** Trường `GÓI DỊCH VỤ / CONCEPT QUAN TÂM` là `<select>` / Picker lấy dữ liệu thật từ `ServicePackage` trong PostgreSQL, có tùy chọn **`Tư vấn thiết kế Concept riêng (Bespoke)`**, và tự động pre-select đúng gói khi mở từ `/bang-gia` hoặc Lightbox.
- [ ] **Clean Customer Notes:** Backend `POST /api/leads` tuyệt đối không nối `[FBCLID: ...]`, `[GCLID: ...]` hay UTM vào `notes`; email khách hàng sạch 100% chuỗi kỹ thuật.
- [ ] **Bespoke Atelier Email Template:** Subject đúng chuẩn `[PlusMoments] Xác nhận yêu cầu tư vấn riêng — {Tên Dâu & Rể}`, giao diện `#FAF7F2` / `#A68256`, có đủ 2 nút **`✦ NHẮN ZALO TƯ VẤN NHANH`** và **`XEM BỘ SƯU TẬP`**.
