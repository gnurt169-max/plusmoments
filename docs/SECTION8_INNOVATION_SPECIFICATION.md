# Đặc Tả Kỹ Thuật Phân Hệ Innovation (Điểm Cộng — Mục 8)

**Tên giải pháp Innovation:** **Hệ Thống AI Tư Vấn Concept Cưới & Tự Động Hóa Nội Dung Đa Kênh (AI Wedding Concierge & Omnichannel Content Engine)** — tích hợp đồng bộ với **Thiệp Cưới Điện Tử Tương Tác & Sổ Lưu Bút Thời Gian Thực** trên `plusmoments.vn`.

---

## 1. Bài Toán Nghiệp Vụ Thực Tế & Giải Pháp Innovation

### 1.1 Điểm nghẽn thực tế của ngành dịch vụ cưới
- **Phía Khách hàng (Cặp đôi dâu rể):** Dịch vụ chụp ảnh/quay phim cưới có cấu trúc phức tạp (lễ gia tiên, tiệc tối, ngoại cảnh, số lượng máy, thiết bị flycam, hậu kỳ). Khách hàng thường mất nhiều ngày nhắn tin qua lại để tìm ra gói dịch vụ khớp ngân sách và hình dung được concept ánh sáng/trang phục phù hợp.
- **Phía Studio (Quản trị viên):** Đội ngũ tư vấn bị quá tải bởi các câu hỏi lặp lại (*"Ngân sách 20 triệu nên chọn gói nào?"*, *"200 khách cần mấy máy?"*), đồng thời tốn nhiều nhân lực để duy trì bài viết SEO Cẩm nang cưới và nội dung Fanpage hàng ngày.

### 1.2 Giải pháp Innovation triển khai thực tế
1. **AI Wedding Concierge (`POST /api/ai/concierge` + `AiWeddingConciergeWidget.tsx`):** Nhận mô tả tự nhiên từ khách hàng, nạp dữ liệu thật từ PostgreSQL (`ServicePackage` & `Album`) làm ngữ cảnh (RAG / Grounded Context), gọi **Google Gemini API (`gemini-2.5-flash`)** trả về gói dịch vụ phù hợp nhất, lịch trình + ánh sáng + trang phục gợi ý, kèm nút **Thêm Gói Vào Giỏ Dịch Vụ** hoặc **Đặt Lịch Tư Vấn Ngay** (pre-fill sẵn gói & nguồn `ai-concierge`).
2. **Omnichannel Content & Notification Automation (`/admin`):**
   - **Auto-Blog & SEO Engine (`/admin/blog`):** Sinh bài viết cẩm nang cưới chuẩn E-E-A-T từ kho ảnh thật và tự động revalidate Sitemap.
   - **Social Auto-Pilot & Comment Copilot (`/admin/social-autopilot`, `/admin/comment-copilot`):** Kết nối **Meta Graph API** tự động lên lịch bài Fanpage, thả bình luận ngữ cảnh và gợi ý phản hồi khách hàng tiềm năng.
   - **Dual Email Automation (`src/lib/mail.ts`):** Tự động gửi email xác nhận chuẩn thương hiệu cho khách và email cảnh báo lead/đơn mới cho Admin qua **Nodemailer SMTP / Resend**.
3. **Interactive Digital Wedding Invitation & Real-time RSVP (`/thiep-cuoi/[slug]`):** Thiệp cưới tương tác 2 màn điện ảnh (*Noir Photobooth & Silver Tray*) kèm sổ lưu bút & xác nhận tham dự lưu trực tiếp vào PostgreSQL.

---

## 2. Kiến Trúc Tích Hợp API & Dịch Vụ Bên Ngoài

```mermaid
flowchart LR
    U["Khách hàng<br/>(AiWeddingConciergeWidget)"] -->|POST /api/ai/concierge| API["Next.js API Route<br/>Zod Validation + XSS Sanitize"]
    API -->|Prisma Query| DB[("PostgreSQL<br/>ServicePackage & Album")]
    DB -->|Grounded Context| API
    API -->|HTTPS + 12s Timeout| GEM["Google Gemini API<br/>(gemini-2.5-flash)"]
    GEM -->|Structured JSON| API
    API -->|Fallback nếu lỗi/hết quota| FB["Deterministic Grounded Matcher"]
    FB --> API
    API -->|JSON Response + CTA Cart/Booking| U

    ADM["Quản trị viên (/admin)"] --> AUTO["Omnichannel Automation"]
    AUTO -->|Meta Graph API| META["Facebook Fanpage & Comments"]
    AUTO -->|Nodemailer SMTP / Resend| MAIL["Dual Email Notifications"]
    AUTO -->|Prisma Metrics| DB
```

---

## 3. Đặc Tả Chi Tiết Request / Response & Cơ Chế Chống Ảo Giác (Grounding)

### 3.1 Endpoint: `POST /api/ai/concierge`

**Request Payload (JSON):**
```json
{
  "prompt": "Tổ chức lễ gia tiên tại TP.HCM và tiệc tối 200 khách, ngân sách khoảng 20 triệu, thích phong cách điện ảnh tự nhiên"
}
```

**Response Payload (HTTP `200 OK`):**
```json
{
  "success": true,
  "data": {
    "provider": "GEMINI_AI",
    "summary": "Với quy mô lễ gia tiên và tiệc tối 200 khách cùng ngân sách khoảng 20 triệu, gói LUXURY là lựa chọn tối ưu giúp ghi trọn cả cảm xúc tự nhiên lẫn góc máy điện ảnh.",
    "recommendedPackage": {
      "id": "cm...",
      "name": "LUXURY",
      "slug": "luxury",
      "category": "WEDDING_DAY",
      "price": 18000000,
      "originalPrice": null,
      "unit": "trọn gói",
      "coverImage": "/uploads/...",
      "reason": "Khớp sát ngân sách 20 triệu, đủ nhân sự phóng sự đa góc máy cho tiệc 200 khách."
    },
    "conceptPlan": {
      "lightingAndMood": "Soft Editorial Daylight cho lễ gia tiên kết hợp Warm Champagne Film cho sảnh tiệc tối.",
      "attireSuggestion": "Áo dài lụa kem ngà cho nghi thức sáng; váy cưới A-line tối giản và Tuxedo cổ điển cho buổi tiệc.",
      "timelineSuggestion": [
        "07:00 – 09:30: Getting Ready & Nghi thức Lễ Gia Tiên",
        "10:00 – 11:00: Bộ ảnh chân dung cặp đôi tại không gian kiến trúc",
        "17:30 – 21:00: Đón khách, First Look & Phóng sự tiệc tối"
      ]
    },
    "referenceAlbum": {
      "title": "Bộ sưu tập thực tế từ PostgreSQL",
      "slug": "bo-suu-tap-mau",
      "concept": "Phóng Sự Cưới",
      "location": "TP. Hồ Chí Minh",
      "coverImage": "/uploads/..."
    }
  }
}
```

### 3.2 Cơ Chế Kiểm Soát Ảo Giác AI (Grounding) & Xử Lý Lỗi (`Error Handling / Fallback`)
1. **Strict Grounding:** Prompt hệ thống ép Gemini chỉ được chọn `recommendedPackageSlug` và `referenceAlbumSlug` từ danh sách bản ghi thật truy vấn từ PostgreSQL. Sau khi parse JSON, backend đối chiếu lại với `packages.find(p => p.slug === ...)` để đảm bảo 100% giá tiền, tên gói và ảnh bìa trả về là dữ liệu thật trong DB.
2. **Bảo vệ đầu vào:** Validate độ dài (6–800 ký tự) bằng `Zod` và lọc XSS qua `sanitizePlainText()`.
3. **Resilient Fallback:** Gọi Gemini với `AbortSignal.timeout(12_000)`. Nếu API key chưa cấu hình, hết quota (HTTP `429`), hoặc mạng lỗi, backend tự động kích hoạt `buildDeterministicFallback()` khớp ngân sách & từ khóa trực tiếp trên dữ liệu PostgreSQL (`provider: "GROUNDED_FALLBACK"`), bảo đảm giao diện khách hàng **không bao giờ bị treo hay báo lỗi trắng**.

---

## 4. Đánh Giá Giá Trị Nghiệp Vụ (Business Value)

| Đối tượng thụ hưởng | Giá trị mang lại thực tế | Chỉ số đo lường trên hệ thống |
| :--- | :--- | :--- |
| **Khách hàng (Dâu & Rể)** | Nhận ngay phương án gói chụp, ánh sáng, trang phục và lịch trình cá nhân hóa trong **< 5 giây** thay vì chờ phản hồi thủ công; bấm **Thêm vào giỏ** hoặc **Đặt lịch** 1 chạm. | Tỷ lệ thêm gói trực tiếp từ AI Concierge vào `CartContext` / `/checkout` |
| **Quản trị viên (Admin Studio)** | Giảm tải câu hỏi tư vấn lặp lại; tự động sản xuất nội dung SEO & Fanpage đều đặn; theo dõi hiệu quả trực quan ngay trên bảng điều khiển `/admin`. | Thẻ **Innovation & AI Omnichannel Automation** trên `/admin` (AI Concierge Leads, Bài SEO đã xuất bản, Bài Social Auto-Pilot, Cơ hội Comment AI, Thiệp cưới & RSVP) |
