---
name: ai-social-comment-copilot
description: Quy chuẩn thiết kế và triển khai hệ thống AI Đọc Ngữ Cảnh Bài Đăng Group & Kéo Khách Về Website (Group-Link-Driven Feed Discovery + Manual Admin Approval) cho plusmoments.vn. Sử dụng khi xây dựng hoặc nâng cấp trang /admin/comment-copilot: kiến trúc 2 cột 35:65 tinh gọn (loại bỏ hoàn toàn form dán thủ công bài đăng/bình luận; Cột trái chỉ gồm 1 ô dán link Facebook Group tự nhận diện tên qua resolve-url + nút Quét Bài Mới / Quét Tất Cả Group; Cột phải hiển thị luồng bài đăng thật của User trong Group kèm phân tích nhu cầu AI, đối chiếu Lịch Đỏ–Xanh, khớp đúng 1 URL BlogPost/Album thật trên plusmoments.vn và câu bình luận soạn sẵn), quy trình duyệt thủ công 3 nút an toàn (Copy Bình Luận & Mở Bài Facebook, Tạo Lại Câu Trả Lời Khác, Bỏ Qua — tuyệt đối không auto-spam Group ngoài) song song với Auto-Reply + Private Reply chính thống trên Fanpage chính chủ. Luôn phối hợp đồng bộ với facebook-viral-storytelling và editorial-luxury-ui.
---

# AI Social Comment Copilot — Group-Link-Driven Feed Discovery & Manual Admin Approval (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc vận hành tinh gọn, kỷ luật tuân thủ chính sách Meta/Facebook và quy trình AI 3 bước giúp **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)** khám phá bài đăng tìm dịch vụ cưới của người dùng từ các **Facebook Group đã gắn link**, khớp chính xác nội dung từ Cẩm Nang Cưới (`/blog`) & Bộ Sưu Tập (`/bo-suu-tap`), và chuyển đổi khách hàng tiềm năng bằng quy trình **duyệt & đăng thủ công có kiểm soát (Human-Approved Only — Zero Auto-Spam)**.

Luôn phối hợp đồng bộ với:
- Quy chuẩn nội dung Fanpage Facebook: **[.agent/skills/facebook-viral-storytelling/SKILL.md](../facebook-viral-storytelling/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**

---

## 1. Kiến Trúc 2 Cột Rõ Ràng (Group Sources Left → User Posts Feed Right)

### 1.1. Loại Bỏ Hoàn Toàn Form Dán Thủ Công Bài Đăng / Comment
- **Không còn** form thủ công *"Phân Tích Nhanh Bài Tìm Thợ & Bình Luận"* bắt Admin phải copy-paste thủ công từng đoạn nội dung bài viết hay từng danh sách comment.
- Toàn bộ trải nghiệm trên Tab 1 của `/admin/comment-copilot` được tinh giản tối đa thành **bố cục 2 cột tỷ lệ 35% : 65%** (`lg:grid-cols-12` → `lg:col-span-4` trái + `lg:col-span-8` phải):

### 1.2. Cột Trái (35% — Nguồn Group Facebook Theo Dõi)
- **Chỉ gồm 1 ô nhập liệu duy nhất:** Dán link **Facebook Group** (`https://www.facebook.com/groups/...`).
  - Ngay khi dán (`onPaste`) hoặc rời ô (`onBlur`), tự động gọi `POST /api/admin/comment-copilot/resolve-url` để nhận diện **Tên Group tiếng Việt tự nhiên** (`og:title` / slug + Gemini AI) và hiển thị sẵn tên để Admin bấm **`+ Thêm Group`** lưu vào danh sách `MonitoredSocialSource`.
- **Danh sách Group đã lưu bên dưới:**
  - Mỗi Group có nút **`Quét Bài Mới`** (kèm trạng thái số bài tìm thấy / cảnh báo lịch sự nếu là Group riêng tư yêu cầu quyền truy cập).
  - Một nút tổng nổi bật ở đầu danh sách: **`✦ Quét Tất Cả Group`** để thu thập bài đăng mới của người dùng từ toàn bộ Group đang theo dõi và đẩy sang cột bên phải.

### 1.3. Cột Phải (65% — Danh Sách Bài Đăng Của User Trong Group & Gợi Ý Kéo Khách)
- Hiển thị trực quan luồng **bài đăng của Facebook User** thu thập được từ các Group đã dán link:
  - **Thông tin bài gốc:** Tên người đăng / Group nguồn, thời điểm phát hiện, nội dung bài đăng gốc của user, và liên kết mở bài gốc trên Facebook.
  - **Phân tích AI ngay bên dưới mỗi bài:**
    1. **Nhãn nhu cầu & Điểm tiềm năng (`Intent Score 1–10`):** Phân loại rõ (`Hỏi Báo Giá & Gói Chụp`, `Tìm Địa Điểm / Concept`, `Hỏi Ngày Đẹp / Lịch Chụp`, `Quan Tâm Chung`). Nếu user có nêu ngày cưới cụ thể (VD `09/01/2027`), tự động đối chiếu trạng thái **Lịch Đỏ – Lịch Xanh (`src/lib/wedding-calendar.ts`)**.
    2. **Nội dung `plusmoments.vn` khớp nhất (Zero-Hallucination URL):** Chọn đúng **1 URL thật** từ bảng `BlogPost` (`published: true`), `Album` (`published: true`) hoặc trang cốt lõi (`/bang-gia`, `/lich-cuoi`, `/bo-suu-tap`, `/thiep-cuoi`).
    3. **Câu bình luận chia sẻ tinh tế do Gemini AI soạn sẵn:** 2–3 câu ngắn gọn, giọng chuyên gia đồng cảm (gọi đúng chi tiết ngày cưới/khu vực của user, chia sẻ giá trị thật trước rồi mới gợi ý nhẹ link tham khảo; cấm tuyệt đối văn phong rao vặt *"Inbox shop báo giá ngay ạ!"* và cấm tự bịa giá số).

---

## 2. Quy Trình Duyệt & Đăng Thủ Công Có Kiểm Soát (Human-Approved Only — Zero Auto-Spam)

### 2.1. Trên Các Group / Cộng Đồng Bên Ngoài
- **Tuyệt đối không tự động bắn bình luận** lên các Group bên ngoài (tránh nguy cơ khóa tài khoản Facebook hoặc chặn tên miền `plusmoments.vn`).
- Mỗi thẻ bài đăng ở cột phải bắt buộc cung cấp đúng **3 nút hành động rõ ràng** để Admin duyệt trong 3 giây:
  1. **`📋 Copy Bình Luận & Mở Bài Facebook ↗`**: Copy câu bình luận (đã cho phép chỉnh sửa trực tiếp) vào clipboard, mở đúng bài đăng của user trên tab Facebook mới để Admin dán bình luận nếu thấy phù hợp, đồng thời tự động đánh dấu trạng thái **`Đã Duyệt / Đã Bình Luận`** (`REPLIED`).
  2. **`✨ Tạo Lại Câu Trả Lời Khác`**: Gọi Gemini AI viết lại câu bình luận theo một góc tiếp cận khác (VD: chuyển từ giọng Studio tư vấn tận tâm sang giọng chia sẻ kinh nghiệm thực tế nhẹ nhàng, hoặc nhấn mạnh khía cạnh ánh sáng/lịch trình khác).
  3. **`Bỏ Qua`**: Đánh dấu `IGNORED` để ẩn ngay các bài không phù hợp hoặc không đúng tệp khách.

### 2.2. Trên Fanpage Chính Chủ (`Plus Moments - Phóng Sự Cưới` — Tab 2)
- Hỗ trợ vận hành chế độ **Auto-Reply & Private Reply chính thống** qua Meta Graph API (`/api/webhooks/facebook`) với Page Access Token hợp lệ:
  - Phản hồi bình luận công khai (`POST /v21.0/{comment-id}/comments`) khi `Intent Score >= 6`.
  - Gửi tin nhắn riêng Messenger (`Private Reply` qua `POST /v21.0/{page-id}/messages` với `recipient: { comment_id }`) khi `Intent Score >= 7`.
  - Chặn tự trả lời chính Page mình và chống xử lý lặp theo `commentId`.

---

## 3. Quy Trình AI Phân Tích 3 Bước (Context-to-Content Matching)

| Bước | Nhiệm vụ | Chuẩn đầu ra |
| :--- | :--- | :--- |
| **Bước 1 — Chấm điểm nhu cầu** | Đọc nội dung bài đăng của user + trích xuất ngày cưới/khu vực (tra cứu `wedding-calendar` nếu có ngày) | `intentScore` (`1–10`) & `intentCategory` (`PRICING` / `CONCEPT_LOCATION` / `AUSPICIOUS_DATE` / `GENERAL`) |
| **Bước 2 — Khớp 1 URL thật** | Đối chiếu với toàn bộ `BlogPost` & `Album` đang xuất bản + `/bang-gia`, `/lich-cuoi`, `/bo-suu-tap`, `/thiep-cuoi` | Đúng 1 `matchedContentUrl` thật 100% tồn tại trên `plusmoments.vn` |
| **Bước 3 — Soạn bình luận tinh tế** | Viết 2–3 câu đồng cảm theo công thức High-Converting Soft Pitch (gọi đúng chi tiết bài đăng + thế mạnh ánh sáng/cảm xúc tự nhiên + 1 link) | `suggestedReply` tự nhiên, không rao vặt, không bịa giá số |

---

## 3.5. Kiến Trúc Real-Time Chrome Extension Group Radar (Chống Chặn Lệch IP Của Meta)

Vì Meta áp dụng **Session IP Binding** (chặn Cookie khi server VPS gửi request từ IP khác với trình duyệt người dùng), toàn bộ việc đọc bài đăng từ Facebook Group được thực hiện **trực tiếp trong trình duyệt Chrome của người dùng** (cùng phiên đăng nhập & IP thật) và bắn dữ liệu real-time về `plusmoments.vn`:

1. **Chrome Extension Manifest V3 (`public/extensions/plusmoments-connector/` — v2.0):**
   - `manifest.json`: quyền `alarms`, `tabs`, `scripting`, `storage`, `notifications` (bỏ hoàn toàn `cookies`).
   - `content.js`: tự chạy trên `https://www.facebook.com/groups/*` và `https://mbasic.facebook.com/groups/*`, **bắt buộc khoanh vùng DOM trong `div[role="main"] div[role="feed"]` (tuyệt đối không quét `document.body`)**, chỉ chọn `[role="article"]` cấp cao nhất (`parentElement.closest('[role="article"]') === null`), loại trừ 100% bình luận (`aria-label` bắt đầu bằng `"Bình luận"` / `"Comment"` / `"Phản hồi"` / `"Reply"`), loại trừ popup Messenger (`[role="dialog"]`, `[data-pagelet="ChatTab"]`, `[role="complementary"]`), chỉ lấy permalink bài viết không chứa `comment_id`/`reply_comment_id`, tự mở `"Xem thêm"` trong phần thân bài và gắn `MutationObserver` vào đúng `feedContainer`.
   - `background.js`: đồng bộ danh sách Group từ `GET /api/admin/comment-copilot/sources` mỗi 2 phút qua `chrome.alarms`, tự quét ngầm luân phiên các Group đã lưu khi bật **Auto-Radar**, và gửi bài mới về `POST /api/admin/comment-copilot/ingest-realtime`.
   - `popup.html` & `popup.js`: hiển thị trạng thái kết nối, công tắc bật/tắt **Radar Real-Time Tự Động**, nút **`⚡ Quét Ngay Bây Giờ`**, bộ đếm hôm nay và log 5 bài gần nhất.
2. **Backend APIs & Live Feed trên `/admin/comment-copilot`:**
   - `GET /api/admin/comment-copilot/download-extension`: đóng gói động file `plusmoments-chrome-connector.zip` kèm sẵn `default-config.json` (tự điền `serverUrl` + `syncToken`).
   - `GET /api/admin/comment-copilot/sources` & `POST /api/admin/comment-copilot/ingest-realtime`: hỗ trợ CORS cho `chrome-extension://` & `https://www.facebook.com`, ghi nhận heartbeat của Extension, lọc trùng, chạy Gemini AI (`intentScore >= 5`) và lưu vào `SocialCommentOpportunity`.
   - Giao diện `/admin/comment-copilot` loại bỏ ô dán Cookie thủ công, hiển thị thẻ **`📡 Trạng Thái Chrome Radar Real-Time`**, tự đồng bộ Live Feed mỗi **3 giây** (giữ nguyên nội dung Admin đang gõ) và gắn nhãn **`✦ MỚI VỪA ĐĂNG`** trong 60 giây đầu cho các bài mới đổ về.
3. **Dự Phòng Không Cài Extension:** Giữ nút kéo-thả **`📌 Bookmarklet Bắt Bài Nhanh`** (`/ingest-browser`) cho bất kỳ thành viên nào muốn bắt bài nhanh trên Chrome/Safari.

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Không còn form dán bài đăng / comment thủ công:** Tab 1 chỉ gồm đúng 2 cột 35:65 (Cột trái: quản lý & quét Group Facebook đã lưu + thẻ Bookmarklet 1-Chạm; Cột phải: luồng bài đăng của User trong Group).
- [ ] **1 ô dán link Group duy nhất ở cột trái:** Tự động nhận diện tên Group qua `/api/admin/comment-copilot/resolve-url`, có nút `Quét Bài Mới` trên từng Group và nút tổng `✦ Quét Tất Cả Group`.
- [ ] **Hỗ trợ cả Read-Only Cookie (`FACEBOOK_GROUP_READER_COOKIE`) lẫn Bookmarklet 1-Chạm (`/ingest-browser`):** Không để raw cookie lộ ở API GET; thông báo rõ khi Cookie hết hạn.
- [ ] **Đủ 3 nút duyệt thủ công trên mỗi thẻ bài ở cột phải:** `📋 Copy Bình Luận & Mở Bài Facebook ↗`, `↻ Viết Lại`, và `Bỏ Qua`.
- [ ] **Zero Auto-Spam trên Group ngoài:** 100% bài đăng từ Group ngoài do Admin duyệt và dán thủ công; Auto-Reply/Private Reply chỉ áp dụng cho Fanpage chính chủ.
- [ ] **100% URL thật & giọng văn chuyên gia:** Không bịa URL, không rao vặt, không bịa giá số, có tích hợp tra cứu Lịch Đỏ–Xanh khi user nhắc tới ngày cưới.
