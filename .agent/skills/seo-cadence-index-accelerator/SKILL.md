---
name: seo-cadence-index-accelerator
description: Quy chuẩn nhịp xuất bản Blog tự động (1–2 bài/ngày với Human-Like Jitter khung 09:03–09:18 & 15:05–15:22 giờ Việt Nam), chống trùng lặp chủ đề & từ khóa (Anti-Keyword Cannibalization xoay vòng 6 trụ cột chuyên mục kiểm tra 30 bài gần nhất), và kích hoạt lập chỉ mục Google tức thì (revalidatePath Sitemap, Google Indexing API / IndexNow, và tự động đưa bài Blog vào hàng đợi Social Auto-Pilot sau 45 phút) cho plusmoments.vn. Sử dụng khi nâng cấp Blog Auto-Pilot, cronjob xuất bản bài SEO hoặc tối ưu tốc độ Google Index. Luôn phối hợp đồng bộ với expert-wedding-seo-editorial, blog-unique-media-selector, contextual-vision-editorial và facebook-viral-storytelling.
---

# SEO Cadence & Google Index Accelerator (`plusmoments.vn`)

Skill này chuẩn hóa **nhịp xuất bản Blog tự động an toàn chuẩn thuật toán Google**, **cơ chế chống tự ăn thịt từ khóa (Anti-Keyword Cannibalization)** và **chuỗi tín hiệu kích hoạt Googlebot lập chỉ mục nhanh (Instant Index Signal)** cho hệ thống Blog Auto-Pilot của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Chuẩn biên tập E-E-A-T & Long-Form SEO: **[.agent/skills/expert-wedding-seo-editorial/SKILL.md](../expert-wedding-seo-editorial/SKILL.md)**
- Quy chuẩn chọn ảnh thật không trùng lặp: **[.agent/skills/blog-unique-media-selector/SKILL.md](../blog-unique-media-selector/SKILL.md)**
- Khớp ảnh ngữ cảnh & chú thích tạp chí bằng Gemini Vision: **[.agent/skills/contextual-vision-editorial/SKILL.md](../contextual-vision-editorial/SKILL.md)**
- Tự động chia sẻ Fanpage Zero-Link + First Comment: **[.agent/skills/facebook-viral-storytelling/SKILL.md](../facebook-viral-storytelling/SKILL.md)**
- Kiểm tra & ép Google Index toàn site: **[.agent/skills/google-index-auditor/SKILL.md](../google-index-auditor/SKILL.md)**

---

## 1. Kỷ Luật Nhịp Xuất Bản Vàng (Optimal Crawl & Index Cadence)

### 1.1. Tần Suất Chuẩn & Trần An Toàn Chống *Scaled Content Abuse*
- **Cấu hình mặc định (Giai đoạn xây nền):** **1 bài/ngày** vào khung giờ vàng **09:00 sáng** giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- **Chế độ tăng tốc (Tùy chọn trong `/admin/blog` — Blog Auto-Pilot):** Cho phép Admin bật **2 bài/ngày** vào **2 khung giờ cố định**:
  - Slot 1: **09:00 sáng** (`Asia/Ho_Chi_Minh`)
  - Slot 2: **15:00 chiều** (`Asia/Ho_Chi_Minh`)
- **Trần cứng bắt buộc:** **Tuyệt đối không vượt quá 2 bài/ngày** (kể cả khi cron chạy nhiều lần hoặc bấm kích hoạt lại) nhằm bảo vệ uy tín tên miền khỏi bộ lọc *Google Scaled Content Abuse* và duy trì chất lượng E-E-A-T đồng đều.

### 1.2. Ngẫu Nhiên Hóa Phút Xuất Bản Tự Nhiên (Human-Like Jitter)
- **Cấm đăng đúng chẵn `:00:00` máy móc** mỗi ngày.
- Áp dụng cửa sổ Jitter tự nhiên theo giờ Việt Nam (`Asia/Ho_Chi_Minh`):
  - Khung sáng: xuất bản ngẫu nhiên trong khoảng **`09:03 – 09:18`**
  - Khung chiều: xuất bản ngẫu nhiên trong khoảng **`15:05 – 15:22`**
- Nhờ độ trễ ngẫu nhiên theo từng ngày, dấu thời gian `publishedAt` và `lastmod` trong `sitemap.xml` mang nhịp xuất bản tự nhiên như biên tập viên thật.

---

## 2. Chống Trùng Lặp Chủ Đề & Từ Khóa (Anti-Keyword Cannibalization)

### 2.1. Truy Vấn Bắt Buộc 30 Bài Gần Nhất Trước Khi Sinh Bài
- Trước mọi lượt tạo bài mới trong `src/lib/blog-autopilot.ts`, hệ thống **bắt buộc** truy vấn danh sách `title`, `category`, `slug`, `createdAt` của **30 bài `BlogPost` gần nhất** trong PostgreSQL.
- Truyền trực tiếp danh sách 30 tiêu đề/chủ đề đã xuất bản vào prompt Gemini như danh sách cấm trùng lặp góc tiếp cận và cụm từ khóa chính.

### 2.2. Xoay Vòng Bắt Buộc Qua 6 Trụ Cột Chuyên Mục (7-Day Cooldown)
Không được lặp lại cùng một trụ cột chuyên mục hoặc cùng cụm từ khóa chính trong vòng **7 ngày liên tiếp**. Hệ thống xoay vòng tuần tự & thông minh qua đúng **6 trụ cột chuyên mục** cốt lõi của `plusmoments.vn`:

| STT | Trụ Cột Chuyên Mục (Pillar) | Trọng Tâm Nội Dung & Điều Hướng Nội Bộ |
| :---: | :--- | :--- |
| **01** | **Phóng Sự Cưới & Cảm Xúc Tự Nhiên** | Nghệ thuật bắt khoảnh khắc thật, ánh mắt gia đình, phóng sự cưới không gượng gạo → `/bo-suu-tap` |
| **02** | **Địa Điểm & Ánh Sáng Chụp Ảnh Cưới TP.HCM** | Khung giờ nắng đẹp Sài Gòn, không gian kiến trúc/studio/ngoại cảnh TP.HCM → `/bo-suu-tap` |
| **03** | **Cẩm Nang Lễ Gia Tiên & Áo Dài Truyền Thống** | Nghi thức gia tiên, chọn màu áo dài, sắp xếp bàn thờ & góc chụp gia đình → `/blog`, `/bo-suu-tap` |
| **04** | **Định Hình Concept & Trang Phục Cô Dâu Chú Rể** | Phối váy cưới, veston, bảng màu trang phục hài hòa theo concept Quiet Luxury → `/bang-gia` |
| **05** | **Kinh Nghiệm Chọn Ngày Đẹp & Lên Lịch Trình Cưới** | Lập timeline ngày cưới thong dong, lưu ý mùa cao điểm cưới hỏi → `/lich-cuoi`, `/thiep-cuoi` |
| **06** | **Hậu Trường & Nghệ Thuật Lưu Giữ Ký Ức PlusMoments** | Quy trình làm việc ekip, ánh sáng, màu ảnh điện ảnh & dịch vụ Bespoke → `/bang-gia`, `/lien-he` |

---

## 3. Quy Trình Kích Hoạt Google Index Ngay Sau Khi Xuất Bản (Instant Index Signal)

Ngay sau khi bài viết Blog mới được lưu với trạng thái `published: true` (hoặc chuyển từ nháp sang xuất bản), thực thi đồng bộ chuỗi **3 bước kích hoạt Index**:

1. **Làm mới Cache & Sitemap tức thì (On-Demand ISR Revalidation):**
   - Gọi ngay:
     ```ts
     revalidatePath('/blog');
     revalidatePath(`/blog/${post.slug}`);
     revalidatePath('/blog/[slug]', 'page');
     revalidatePath('/sitemap.xml');
     ```
   - Đảm bảo URL mới xuất hiện ngay lập tức trong `https://plusmoments.vn/sitemap.xml` với thẻ `<lastmod>` mới nhất.

2. **Bắn tín hiệu thông báo URL mới tới Công Cụ Tìm Kiếm (Google Indexing API / IndexNow):**
   - Gọi dịch vụ thông báo URL mới (`https://plusmoments.vn/blog/${post.slug}`) tới **Google Indexing API** (`URL_UPDATED`, nếu đã cấu hình Google Service Account JSON trong `SystemSetting` hoặc `.env`) và/hoặc **IndexNow** / cập nhật trạng thái vào bảng `UrlIndexStatus` (`lastRequestedAt = new Date()`).
   - Mọi lỗi kết nối bên ngoài phải bắt `try/catch` an toàn (non-blocking), không bao giờ làm hỏng quá trình lưu bài Blog.

3. **Kích thích Real-User Click từ Facebook sau 45 phút (Social Traffic Index Booster):**
   - Tự động tạo 1 bản ghi trong hàng đợi **`ScheduledSocialPost` (`Social Auto-Pilot`)** với:
     - `scheduledFor`: `publishedAt + 45 phút` (đủ thời gian để Sitemap & OG metadata ổn định hoàn toàn).
     - `caption`: chuẩn `facebook-viral-storytelling` (**Zero-Link In Caption**, 3-Second Hook, 110–160 từ).
     - `firstComment`: chuẩn **Context-Matched Zero-Template First Comment** (tóm tắt 1 mẹo thực chiến đắt giá nhất trong bài Blog + dẫn link `https://plusmoments.vn/blog/${post.slug}` + Zalo `0901 577 993`).
   - Lượng click thật từ người dùng Facebook truy cập bài viết trong vài giờ đầu là tín hiệu mạnh nhất giúp Googlebot thu thập và lập chỉ mục nhanh.

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Tần suất chuẩn 1–2 bài/ngày (trần cứng 2 bài/ngày):** Mặc định 1 bài/ngày (09:00), cho phép Admin bật 2 bài/ngày (09:00 & 15:00) trong cấu hình Blog Auto-Pilot.
- [ ] **Human-Like Jitter:** Xuất bản tự nhiên trong khung `09:03–09:18` và `15:05–15:22` giờ Việt Nam, không đăng chẵn `:00:00`.
- [ ] **Anti-Keyword Cannibalization:** Truy vấn 30 bài Blog gần nhất trước khi sinh bài; xoay vòng 6 trụ cột chuyên mục, không lặp cùng trụ cột/từ khóa chính trong 7 ngày liên tiếp.
- [ ] **Instant Index Signal (3 lớp):** Gọi `revalidatePath` cho `/blog`, `/blog/[slug]`, `/sitemap.xml` → Ping Google Indexing API / ghi nhận `lastRequestedAt` → Tự động xếp lịch chia sẻ Fanpage vào `ScheduledSocialPost` sau **45 phút** (Zero-Link caption + Context-Matched First Comment).
