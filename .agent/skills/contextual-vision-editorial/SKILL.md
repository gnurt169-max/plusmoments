---
name: contextual-vision-editorial
description: Quy chuẩn khớp ảnh minh họa theo ngữ cảnh thật bằng Gemini Vision (Multimodal) và viết chú thích ảnh tạp chí (<figcaption>) cho bài viết Cẩm Nang Cưới (/blog/[slug]) và Blog Auto-Pilot của plusmoments.vn. Sử dụng khi chọn ảnh chèn thân bài, gửi ảnh thật vào Gemini Vision để nhận diện đúng nhân vật/bối cảnh/ánh sáng, đồng bộ nội dung đoạn văn dẫn dắt với đúng khung hình hiển thị, viết chú thích 1 câu 15–28 từ chuẩn nhiếp ảnh gia kèm nguồn (Bộ sưu tập: {Tên Album}), cấm tuyệt đối tiền tố máy móc ("Chú thích ánh sáng & cảm xúc —", "Hình ảnh minh họa cho...") và hiển thị khung ảnh tạp chí chuẩn object-[50%_18%] max-h-[540px]. Luôn phối hợp đồng bộ với expert-wedding-seo-editorial, blog-unique-media-selector và editorial-luxury-ui.
---

# Contextual Vision Editorial — Vision-Based Image Matching & Magazine Photo Captions (`plusmoments.vn`)

Skill này chuẩn hóa quy trình **quan sát ảnh thật bằng thị giác (Gemini Multimodal Vision)**, đồng bộ ngữ cảnh giữa đoạn văn với hình ảnh minh họa, và quy chuẩn biên tập chú thích ảnh (`<figcaption>`) đạt đẳng cấp tạp chí cưới Haute Couture cho hệ thống **Blog Auto-Pilot** và trang chi tiết **`/blog/[slug]`** trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Quy chuẩn biên tập bài dài chuẩn chuyên gia E-E-A-T: **[.agent/skills/expert-wedding-seo-editorial/SKILL.md](../expert-wedding-seo-editorial/SKILL.md)**
- Quy chuẩn chọn ảnh thật không trùng lặp: **[.agent/skills/blog-unique-media-selector/SKILL.md](../blog-unique-media-selector/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**

---

## 1. Nguyên Tắc Khớp Ảnh Theo Ngữ Cảnh Thật (Vision-Driven Context Alignment)

### 1.1. Cấm Chèn Ảnh Mù & Chú Thích Rập Khuôn
- **Cấm tuyệt đối** cơ chế chọn ngẫu nhiên URL ảnh từ Album rồi ép vào bài viết kèm chuỗi chú thích mẫu máy móc như *"Chú thích ánh sáng & cảm xúc — Trích từ bộ sưu tập..."*.
- Mọi ảnh minh họa chèn vào thân bài Blog bắt buộc phải đi qua **bước nhận diện nội dung hình ảnh thực tế** trước khi quyết định vị trí đặt ảnh và nội dung mô tả xung quanh.

### 1.2. Quy Trình Quan Sát Bằng Gemini Multimodal Vision
1. Sau khi `blog-unique-media-selector` chọn ra 2–3 ảnh ứng viên chưa trùng lặp (`usageCount === 0`), tải trực tiếp các tệp ảnh thật đó (resize gọn ~640px JPEG base64 qua `loadClusterVisionParts`) và truyền kèm vào **Gemini Multimodal Vision** (hoặc đọc `MediaFile.aiContext` đã được Vision phân tích trước đó).
2. Yêu cầu mô hình xác định chính xác 4 yếu tố đang thực sự hiện diện trong từng khung hình:
   - **Chủ thể & Hành động:** VD: *cận cảnh cô dâu đội khăn voan*, *cô dâu chú rể nắm tay bước đi*, *nghi thức Lễ Gia Tiên trao sính lễ*, *không gian sảnh tiệc ánh nến*.
   - **Chất liệu ánh sáng:** VD: *ánh sáng tán xạ qua cửa sổ*, *nắng xiên giờ vàng cuối chiều*, *ánh đèn ấm không gian tiệc tối*.
   - **Trang phục & Bối cảnh:** VD: *áo dài lụa truyền thống*, *váy cưới satin tối giản*, *kiến trúc Đông Dương*.
   - **Mục `<h2>` phù hợp nhất để chèn ảnh:** Chỉ đặt ảnh ngay dưới đoạn văn/mục `<h2>` có chủ đề trùng khớp trực tiếp với những gì đang diễn ra trong ảnh.

### 1.3. Kỷ Luật Đồng Bộ Tuyệt Đối Giữa Văn Bản & Hình Ảnh (Visual-Text Coherence)
- **Đoạn văn dẫn dắt ngay phía trên** và **chú thích ảnh (`<figcaption>`) ngay phía dưới** bắt buộc phải mô tả đúng sự thật thị giác trong bức ảnh đó:
  - *Đúng chuẩn:* Nếu ảnh là chân dung cô dâu cười rạng rỡ dưới ánh sáng cửa sổ mềm → đoạn văn trên nói về *nghệ thuật bắt trọn thần thái tự nhiên và ánh sáng tôn làn da cô dâu*; chú thích dưới mô tả đúng *ánh sáng tán xạ qua lớp voan cưới và nụ cười rạng rỡ của cô dâu*.
  - *Cấm tuyệt đối:* Viết đoạn văn về *khoảnh khắc cha mẹ rưng rưng lau nước mắt trong lễ rước dâu* rồi lại chèn ảnh *cô dâu cười một mình trong phòng trang điểm*.

---

## 2. Tiêu Chuẩn Viết Chú Thích Ảnh (`<figcaption>`) Đẳng Cấp Tạp Chí

### 2.1. Công Thức Chú Thích Chuẩn Nhiếp Ảnh Gia (15 – 28 Từ)
- **Độ dài & Nhịp điệu:** Đúng **1 câu súc tích (15–28 từ)**, giọng văn nhiếp ảnh gia tinh tế, miêu tả cụ thể **khoảnh khắc thật + chất liệu ánh sáng** nhìn thấy trong khung hình, kết thúc gọn gàng bằng tên bộ sưu tập trong ngoặc đơn: `(Bộ sưu tập: {Tên Album})` hoặc `({Tên Album})`.
- **Ví dụ chú thích đạt chuẩn:**
  - *"Ánh sáng tán xạ dịu nhẹ qua lớp voan cưới giúp giữ trọn nét rạng rỡ tự nhiên và chiều sâu ánh mắt của cô dâu trong khoảnh khắc chuẩn bị (Bản Giao Hưởng Hạnh Phúc: Thu & Nhân)."*
  - *"Khoảnh khắc nắm tay đầy tin tưởng giữa không gian tiệc cưới ấm cúng, nơi cảm xúc chân thật được ưu tiên hơn mọi kiểu tạo dáng cầu kỳ (Bản Giao Hưởng Hạnh Phúc: Thu & Nhân)."*

### 2.2. Danh Sách Tiền Tố Máy Móc Cấm Tuyệt Đối (Caption Sanitizer Blacklist)
Cấm tuyệt đối (và phải lọc bỏ tự động ở lớp hậu xử lý nếu AI vô tình sinh ra) các cụm tiền tố máy móc:
- *"Chú thích ánh sáng & cảm xúc —"* / *"Chú thích ánh sáng và cảm xúc:"*
- *"Chú thích ảnh:"* / *"Caption:"*
- *"Hình ảnh minh họa cho..."* / *"Ảnh minh họa:"*
- *"Ảnh trích từ..."* / *"Trích từ bộ sưu tập..."* (khi đứng đầu câu rời rạc)

---

## 3. Kỷ Luật Khung Hiển Thị Ảnh Trong Thân Bài (`/blog/[slug]`)

- **Ưu tiên tỷ lệ ảnh ngang (`landscape`):** Trong bộ chọn ảnh thân bài Blog, ưu tiên chọn ảnh ngang cân đối để trải rộng hài hòa theo cột chữ tạp chí (`max-w-3xl`).
- **Khung hiển thị chuẩn trên `/blog/[slug]`:**
  - Áp dụng khung hài hòa chống cắt đầu nhân vật:
    ```tsx
    className="w-full max-h-[540px] object-cover object-[50%_18%] rounded-xl"
    ```
  - Tránh ảnh dọc quá cao chiếm hết 2 màn hình gây đứt mạch đọc.
- **Định dạng `<figcaption>`:**
  - Căn giữa tinh tế ngay dưới khung ảnh, chữ in nghiêng Serif thanh mảnh, màu đá ấm **`#78716C`**, khoảng cách thoáng (`mt-3 text-center text-xs sm:text-sm text-[#78716C] italic font-serif max-w-2xl px-4 leading-relaxed`).

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Có bước quan sát ảnh thật (Gemini Multimodal Vision):** Các ảnh minh họa được truyền trực tiếp vào Gemini Vision khi sinh hoặc nâng cấp bài Blog để đảm bảo AI nhìn thấy ảnh thật trước khi viết.
- [ ] **Khớp 100% ngữ cảnh văn bản – hình ảnh:** Đoạn văn dẫn dắt trên ảnh và chú thích dưới ảnh mô tả chính xác nhân vật, hành động và ánh sáng có thật trong ảnh.
- [ ] **Chú thích chuẩn tạp chí (15–28 từ):** 1 câu tinh tế kèm `(Tên Album)` cuối câu; sạch 100% tiền tố máy móc (*"Chú thích ánh sáng & cảm xúc —"*, *"Hình ảnh minh họa cho..."*).
- [ ] **Khung hiển thị hài hòa trên `/blog/[slug]`:** Dùng `max-h-[540px] w-full object-cover object-[50%_18%] rounded-xl` kèm `<figcaption>` in nghiêng `#78716C` căn giữa.
