---
name: google-index-auditor
description: Quy chuẩn kiểm tra trạng thái lập chỉ mục (Google Index Coverage) toàn site cho plusmoments.vn thông qua Google Search Console URL Inspection API và ép Index hàng loạt qua Google Indexing API. Sử dụng khi xây dựng hoặc nâng cấp trang Admin SEO Index Auditor, thu thập danh sách URL động từ database & sitemap.ts, gọi URL Inspection API (verdict, coverageState, lastCrawlTime, canonical mismatch), lưu lịch sử UrlIndexAudit, quét theo lô chống vượt quota 2.000 lượt/ngày và ép Index hàng loạt cho các URL chưa được Google lập chỉ mục.
---

# Google Index Auditor — Site-Wide Index Coverage & Batch Re-Indexing (`plusmoments.vn`)

Skill này chuẩn hóa kiến trúc kiểm toán lập chỉ mục (Google Index Audit) cho toàn bộ URL công khai của **PlusMoments (`plusmoments.vn`)**, đồng bộ trực tiếp với:
- Hệ thống Google Indexing hiện có: **[src/lib/google-indexing.ts](../../../src/lib/google-indexing.ts)**
- Sitemap chuẩn SEO của hệ thống: **[src/app/sitemap.ts](../../../src/app/sitemap.ts)**

---

## 1. Thu Thập Toàn Bộ URL Thực Tế Từ Hệ Thống (Dynamic URL Inventory)

Mọi phiên kiểm tra Index phải gom đầy đủ 100% URL công khai thực tế từ PostgreSQL và khớp chuẩn Canonical với `src/app/sitemap.ts` (không hardcode danh sách tĩnh lỗi thời), phân loại rõ thành 4 nhóm:

| Nhóm URL (`group`) | Đường Dẫn Chuẩn (`canonicalBaseUrl` = `https://plusmoments.vn`) | Nguồn Truy Vấn Database |
| :--- | :--- | :--- |
| **Core Pages (`CORE`)** | `/`, `/bo-suu-tap`, `/bang-gia`, `/blog` (và `/cam-nang-cuoi`), `/thiep-cuoi-online`, `/lien-he` | Tĩnh theo cấu trúc App Router & `sitemap.ts` |
| **Bộ Sưu Tập (`ALBUM`)** | `/bo-suu-tap/[slug]` | `prisma.album.findMany({ where: { published: true } })` |
| **Cẩm Nang Cưới (`BLOG`)** | `/blog/[slug]` (đồng bộ canonical với `/cam-nang-cuoi/[slug]`) | `prisma.blogPost.findMany({ where: { published: true } })` |
| **Thiệp Cưới Mẫu (`INVITATION`)** | `/thiep-cuoi/[slug]` | `prisma.weddingInvitation.findMany({ where: { isPublished: true } })` (ưu tiên `mau-thiep-*` và thiệp công khai) |

> **Nguyên tắc Canonical nhất quán:** URL đưa đi kiểm tra phải trùng khớp tuyệt đối với thẻ `<link rel="canonical">` và `<loc>` trong `sitemap.xml` (không thừa dấu `/` ở cuối, luôn dùng `https://plusmoments.vn`).

---

## 2. Cơ Chế Kiểm Tra Trạng Thái Index Chính Xác (Google URL Inspection API & Fallback)

### 2.1. Gọi Google Search Console URL Inspection API (Nguồn Chính Xác Nhất)
Sử dụng chính Service Account JSON đang cấu hình trong biến môi trường **`GOOGLE_INDEXING_CREDENTIALS`** (đã được thêm quyền Owner / Full User trên Search Console property `sc-domain:plusmoments.vn`):

- **OAuth2 Scope:** `https://www.googleapis.com/auth/webmasters.readonly` (ký JWT RS256 tương tự cơ chế zero-dependency trong `src/lib/google-indexing.ts`, đổi lấy `access_token` tại `https://oauth2.googleapis.com/token`).
- **Endpoint:** `POST https://searchconsole.googleapis.com/v1/urlInspection/index:inspect`
- **Request Payload:**
```json
{
  "inspectionUrl": "https://plusmoments.vn/bo-suu-tap/sac-do-duyen-dang-ngay-vu-quy",
  "siteUrl": "sc-domain:plusmoments.vn",
  "languageCode": "vi-VN"
}
```

### 2.2. Bóc Tách 4 Thông Số Cốt Lõi Cho Từng URL
Từ `response.inspectionResult.indexStatusResult`, trích xuất chính xác 4 trường:

| Trường Dữ Liệu | Ý Nghĩa & Hiển Thị Trong Admin |
| :--- | :--- |
| **`verdict`** | `PASS` → **Đã Index** (màu xanh ngọc); `NEUTRAL` / `FAIL` / `VERDICT_UNSPECIFIED` → **Chưa Index / Bị Loại Trừ** (màu hổ phách / đỏ). |
| **`coverageState`** | Trạng thái chi tiết từ Googlebot: *"Submitted and indexed"*, *"Discovered - currently not indexed"*, *"Crawled - currently not indexed"*, *"URL is unknown to Google"*, *"Alternate page with proper canonical tag"*... |
| **`lastCrawlTime`** | Thời điểm gần nhất Googlebot thu thập trang (ISO timestamp, hiển thị theo múi giờ Việt Nam `Asia/Ho_Chi_Minh`). |
| **`googleCanonical` vs `userCanonical`** | So sánh trực tiếp 2 giá trị đã chuẩn hóa (bỏ dấu `/` cuối): nếu khác nhau và cả hai đều tồn tại → gắn cờ cảnh báo **`Canonical Mismatch`** để Admin xử lý ngay lập tức. |

### 2.3. Chế Độ Dự Phòng (Fallback Khi Chưa Cấu Hình Hoặc Lỗi Quyền API)
Khi `GOOGLE_INDEXING_CREDENTIALS` chưa được thiết lập hoặc Service Account chưa được cấp quyền trên `sc-domain:plusmoments.vn`, giao diện không được chết trắng mà phải hiển thị rõ hướng dẫn cấp quyền đồng thời cung cấp **2 nút kiểm tra nhanh 1-click** trên mỗi dòng URL:
1. **Mở GSC Inspect:** `https://search.google.com/search-console/inspect?resource_id=sc-domain%3Aplusmoments.vn&id=<encodedUrl>&hl=vi` (dùng sẵn `buildGscInspectUrl` trong `src/lib/google-indexing.ts`).
2. **Kiểm tra trực tiếp trên Google Search (`site:`):** `https://www.google.com/search?q=site%3A<host+path>` để xác nhận nhanh bằng mắt.

---

## 3. Lưu Trữ Kết Quả & Xử Lý Hàng Loạt (Batch Audit & Re-Index)

### 3.1. Mô Hình Database Lưu Lịch Sử (`UrlIndexAudit`)
Lưu kết quả kiểm tra gần nhất của từng URL vào PostgreSQL (`prisma/schema.prisma`) để Admin mở trang là thấy ngay bảng báo cáo tức thì mà không phải tốn quota quét lại từ đầu:

```prisma
model UrlIndexAudit {
  id                  String    @id @default(cuid())
  url                 String    @unique
  urlGroup            String    // "CORE" | "ALBUM" | "BLOG" | "INVITATION"
  label               String?   // Tiêu đề bài viết / Album / Trang
  verdict             String    @default("UNKNOWN") // "PASS" | "NEUTRAL" | "FAIL" | "UNKNOWN" | "ERROR"
  coverageState       String?   // VD: "Submitted and indexed", "Crawled - currently not indexed"
  indexingState       String?
  lastCrawlTime       DateTime?
  userCanonical       String?
  googleCanonical     String?
  canonicalMismatch   Boolean   @default(false)
  lastInspectedAt     DateTime?
  lastIndexRequestedAt DateTime?
  lastError           String?   @db.Text
  createdAt           DateTime  @default(now())
  updatedAt           DateTime  @updatedAt

  @@index([urlGroup])
  @@index([verdict])
  @@index([lastInspectedAt])
}
```

### 3.2. Kỷ Luật Quét Theo Lô (Rate-Limit Safe Batching)
- **Giới hạn chính thức của Google URL Inspection API:** tối đa **2.000 requests/ngày/property** và **600 requests/phút**.
- **Quy tắc bắt buộc khi quét hàng loạt:**
  - Chia nhỏ từng lô **5 – 10 URL/lần** (`batchSize = 5..10`), xử lý tuần tự hoặc đồng thời tối đa 2–3 kết nối kèm khoảng nghỉ `250ms–400ms` giữa các request.
  - Hiển thị thanh tiến trình trực quan (`Đang kiểm tra 12 / 48 URL...`) và nút **Dừng Quét** để Admin kiểm soát hoàn toàn.
  - Ưu tiên quét trước các URL **chưa từng kiểm tra (`lastInspectedAt == null`)** hoặc **đã kiểm tra quá 24 giờ**.

### 3.3. Lọc & Ép Google Index Hàng Loạt (`⚡ Ép Google Index Tất Cả URL Chưa Index`)
- Cung cấp bộ lọc nhanh trên bảng Admin:
  - `Tất Cả` | `Đã Index (PASS)` | `Chưa Index (NEUTRAL/FAIL)` | `Chưa Kiểm Tra` | `Lỗi Canonical`.
  - Lọc theo nhóm nội dung (`Trang Chính`, `Bộ Sưu Tập`, `Cẩm Nang Cưới`, `Thiệp Mẫu`).
- Nút hành động chính: **`⚡ Ép Google Index Tất Cả URL Chưa Index`**
  - Gửi từng lô qua Google Indexing API (`requestGoogleUrlIndex` trong `src/lib/google-indexing.ts`, giới hạn 200 URL/ngày của Google Indexing API — cảnh báo rõ nếu vượt mức và cập nhật `lastIndexRequestedAt` vào `UrlIndexAudit`).
  - Hỗ trợ nút **Ép Index lại 1 URL** và **Kiểm tra lại 1 URL** ngay trên từng hàng.

---

## 4. Checklist Kiểm Duyệt Hệ Thống Google Index Auditor

- [ ] Thu thập đủ 4 nhóm URL công khai thực tế (`CORE`, `ALBUM`, `BLOG`, `INVITATION`) từ PostgreSQL, trùng khớp Canonical với `sitemap.ts`.
- [ ] Ký OAuth2 JWT với scope `webmasters.readonly` từ `GOOGLE_INDEXING_CREDENTIALS` và gọi chuẩn `urlInspection/index:inspect` với `siteUrl: "sc-domain:plusmoments.vn"`.
- [ ] Bóc tách và hiển thị đủ 4 chỉ số: `verdict`, `coverageState`, `lastCrawlTime`, và cảnh báo `googleCanonical !== userCanonical`.
- [ ] Có Fallback 1-click mở GSC Inspect và `site:plusmoments.vn/...` khi chưa có credentials hoặc API báo lỗi quyền.
- [ ] Lưu kết quả bền vững trong bảng `UrlIndexAudit` và quét theo lô 5–10 URL/lần kèm thanh tiến trình, không làm quá tải quota.
- [ ] Có bộ lọc URL `Chưa Index` và nút **`⚡ Ép Google Index Tất Cả URL Chưa Index`** qua Google Indexing API.
