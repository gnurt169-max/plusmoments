---
name: ai-social-comment-copilot
description: Quy chuẩn thiết kế và triển khai hệ thống AI Đọc Ngữ Cảnh Bình Luận & Điều Hướng Khách Về Website (AI Social Comment Copilot) cho plusmoments.vn. Sử dụng khi xây dựng hoặc nâng cấp luồng phản hồi bình luận Fanpage chính chủ (Auto-Reply + Private Reply qua Messenger Graph API) và luồng AI Social Listening 1-Click Human-in-the-Loop cho cộng đồng bên ngoài (cấm tuyệt đối bot spam rải link), quy trình 3 bước chấm điểm Intent Score 1–10 (HỎI_BÁO_GIÁ_GÓI, TÌM_ĐỊA_ĐIỂM_CONCEPT, HỎI_NGÀY_ĐẸP_LỊCH_CHỤP, KHÔNG_CÓ_NHU_CẦU), truy xuất đúng 1 URL BlogPost/Album thực tế khớp nhất trên plusmoments.vn và sinh câu phản hồi giọng chuyên gia đồng cảm 2–3 câu không rao vặt. Luôn phối hợp đồng bộ với facebook-viral-storytelling và editorial-luxury-ui.
---

# AI Social Comment Copilot — Contextual Comment Analysis & Safe Lead Engagement (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc, kỷ luật tuân thủ chính sách Meta/Facebook và quy trình AI 3 bước giúp **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)** đọc hiểu ngữ cảnh bình luận trên mạng xã hội, khớp chính xác nội dung từ Cẩm Nang Cưới (`/blog`) & Bộ Sưu Tập (`/bo-suu-tap`), và chuyển đổi khách hàng tiềm năng một cách văn minh, an toàn tuyệt đối cho thương hiệu.

Luôn phối hợp đồng bộ với:
- Quy chuẩn nội dung Fanpage Facebook: **[.agent/skills/facebook-viral-storytelling/SKILL.md](../facebook-viral-storytelling/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**

---

## 1. Nguyên Tắc Tuân Thủ Chính Sách Facebook & An Toàn Thương Hiệu

### 1.1. Trên Fanpage Chính Chủ (`Plus Moments - Phóng Sự Cưới`)
- Được phép vận hành chế độ **Auto-Reply & Private Reply chính thống** thông qua Meta Graph API với Page Access Token hợp lệ:
  1. **Phản hồi bình luận công khai (`POST /v21.0/{comment-id}/comments`):** Giải đáp nhanh, lịch sự, đồng cảm và gợi ý đường dẫn bài viết/bộ ảnh hữu ích trên `plusmoments.vn`.
  2. **Gửi tin nhắn riêng (`Private Reply` qua `POST /v21.0/{page-id}/messages` với `recipient: { comment_id }`):** Chỉ kích hoạt cho các bình luận có nhu cầu cao (`Intent Score >= 7`, đặc biệt nhóm `HỎI_BÁO_GIÁ_GÓI` hoặc `HỎI_NGÀY_ĐẸP_LỊCH_CHỤP`) để chăm sóc 1:1 tinh tế trong Messenger.
  3. **Chống trùng lặp (Idempotency):** Luôn lưu `commentId` đã xử lý trong database để đảm bảo không bao giờ trả lời lặp 2 lần cho cùng một bình luận.

### 1.2. Trên Các Fanpage / Hội Nhóm / Cộng Đồng Bên Ngoài (1-Click Human-in-the-Loop Copilot)
- **Cấm tuyệt đối:** Dùng bot tự động quét và rải link hàng loạt lên các group hoặc Fanpage khác (dễ bị Facebook đánh dấu spam, khóa tài khoản quản trị hoặc chặn tên miền `plusmoments.vn`).
- **Quy chuẩn vận hành an toàn (`Human-in-the-Loop`):**
  1. **Luồng nhập liệu URL-First Auto-Detect:** Ô dán link Facebook luôn đặt lên vị trí số 1; ngay khi người dùng dán (`onPaste`) hoặc rời ô (`onBlur`), hệ thống tự động gọi `POST /api/admin/comment-copilot/resolve-url` (mở rộng link rút gọn `share/p/...`, bóc tách `og:title`/`og:description`, fallback suy luận tên tiếng Việt từ URL slug bằng Gemini AI) để tự điền ngay **Tên Fanpage / Nhóm nguồn** và **Ngữ cảnh bài viết gốc**.
  2. Nhân sự dán bình luận vào trang **AI Comment Copilot** (`/admin/comment-copilot`) và bấm **`✦ AI PHÂN TÍCH NGỮ CẢNH & TÌM BÀI VIẾT KHỚP`** (chỉ dùng 1 ký hiệu `✦`, không lặp icon).
  3. AI thực hiện quy trình phân tích 3 bước: chấm `Intent Score`, tìm đúng 1 URL thật khớp nhất trên `plusmoments.vn`, và soạn sẵn câu trả lời chia sẻ giá trị tự nhiên.
  4. Giao diện cung cấp thao tác **1-Click (`Copy câu trả lời & Mở thẳng link bình luận gốc`)** để Admin/nhân sự kiểm duyệt và đăng tay an toàn trong 3 giây.

---

## 2. Quy Trình AI Phân Tích 3 Bước (Context-to-Content Matching)

Mọi bình luận đưa vào hệ thống phải đi qua đúng **3 bước xử lý có cấu trúc**:

### Bước 1 — Chấm Điểm Nhu Cầu Thật (`Intent Score 1–10`) & Phân Loại
AI đánh giá đồng thời nội dung bài đăng gốc + nội dung bình luận của người dùng để trả về `intentScore` (`1..10`) và đúng 1 trong 4 nhãn phân loại:

| Mã Phân Loại (`intentCategory`) | Ngữ cảnh điển hình | Hướng xử lý & Trang đích ưu tiên |
| :--- | :--- | :--- |
| `HỎI_BÁO_GIÁ_GÓI` | Hỏi chi phí, gói chụp phóng sự, gói pre-wedding, ekip gồm mấy người | Tư vấn nhẹ nhàng + `/bang-gia` (hoặc Private Reply nếu trên Fanpage chính chủ) |
| `TÌM_ĐỊA_ĐIỂM_CONCEPT` | Hỏi địa điểm chụp tại TP.HCM/Đà Lạt, concept áo dài, lễ gia tiên, studio tối giản | Chia sẻ kinh nghiệm thật + bài `/blog/[slug]` hoặc `/bo-suu-tap/[slug]` khớp nhất |
| `HỎI_NGÀY_ĐẸP_LỊCH_CHỤP` | Hỏi ngày cưới tốt, mùa mưa nắng TP.HCM, cần đặt lịch trước bao lâu | Gợi ý chuẩn bị lịch trình + `/lich-cuoi` (Lịch Đỏ – Lịch Xanh) hoặc `/blog/[slug]` |
| `KHÔNG_CÓ_NHU_CẦU` | Bình luận xã giao, khen ngợi chung chung, tag bạn đùa, spam (`score <= 3`) | Bỏ qua tự động (hoặc chỉ thả tim/cảm ơn ngắn nếu là Fanpage chính chủ) |

### Bước 2 — Truy Xuất Bài Viết / Bộ Ảnh Thực Tế Khớp Nhất Trên `plusmoments.vn`
- **Zero-Hallucination URL Policy:** Tuyệt đối không để AI tự bịa đường dẫn URL.
- Hệ thống truy vấn danh sách thật từ PostgreSQL:
  - Các `BlogPost` đang xuất bản (`published: true`): `title`, `slug`, `category`, `summary`, `keywords`.
  - Các `Album` đang xuất bản (`published: true`): `title`, `slug`, `concept`, `location`, `coupleNames`.
  - Các trang chuyển đổi cốt lõi cố định: `/bo-suu-tap`, `/bang-gia`, `/lich-cuoi`, `/thiep-cuoi`.
- Chấm điểm độ khớp ngữ nghĩa giữa bình luận với danh mục thật để chọn ra **duy nhất 1 URL phù hợp nhất** (`matchedContent: { type, title, url, reason }`).

### Bước 3 — Sinh Câu Phản Hồi Tự Nhiên (Non-Spammy Expert Tone)
- **Độ dài & Nhịp điệu:** **2–3 câu ngắn gọn**, tự nhiên, ấm áp như một nhiếp ảnh gia hoặc người có kinh nghiệm cưới hỏi chia sẻ chân thành.
- **Cấu trúc giá trị trước – điều hướng sau:**
  1. Câu 1–2: Giải đáp thẳng, hữu ích cho đúng điều khách đang băn khoăn (VD: khung giờ ánh sáng đẹp, lưu ý chọn chất liệu áo dài, kinh nghiệm giữ lịch mùa cao điểm).
  2. Câu 3: Gợi ý nhẹ nhàng 1 đường link tham khảo chi tiết trên `plusmoments.vn` (không ép mua, không giục giã).
- **Danh sách cụm từ rao vặt CẤM TUYỆT ĐỐI:**
  - *"Inbox shop báo giá ngay ạ!"* / *"Ib em tư vấn nhé!"*
  - *"Chấm bài nhận ưu đãi sốc!"* / *"Giảm ngay XX% hôm nay!"*
  - Mọi con số bảng giá tự bịa (VNĐ, triệu đồng).

---

## 3. Cấu Trúc Dữ Liệu Đầu Ra Chuẩn Của AI Copilot

```ts
export type CommentIntentCategory =
  | 'HỎI_BÁO_GIÁ_GÓI'
  | 'TÌM_ĐỊA_ĐIỂM_CONCEPT'
  | 'HỎI_NGÀY_ĐẸP_LỊCH_CHỤP'
  | 'KHÔNG_CÓ_NHU_CẦU';

export interface CommentCopilotAnalysis {
  intentScore: number; // 1..10
  intentCategory: CommentIntentCategory;
  shouldReply: boolean;
  shouldSendPrivateReply: boolean; // Chỉ true cho Fanpage chính chủ khi intentScore >= 7
  matchedContent: {
    type: 'blog' | 'album' | 'page';
    title: string;
    url: string;
    reason: string;
  } | null;
  suggestedPublicReply: string; // 2–3 câu tự nhiên, không rao vặt
  suggestedPrivateMessage?: string; // Tin nhắn Messenger 1:1 tinh tế (Fanpage chính chủ)
}
```

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Phân tách rõ 2 chế độ an toàn:** Auto-Reply + Private Reply chỉ áp dụng cho Fanpage chính chủ qua Graph API; cộng đồng bên ngoài chạy 100% theo cơ chế 1-Click Human-in-the-Loop Copilot (cấm bot spam).
- [ ] **Đủ 4 nhóm Intent & thang điểm 1–10:** Tự động bỏ qua nhóm `KHÔNG_CÓ_NHU_CẦU` (`score <= 3`).
- [ ] **100% URL thật từ DB:** Mọi link gợi ý đều đối chiếu từ `BlogPost` / `Album` đang xuất bản hoặc trang cốt lõi (`/bang-gia`, `/lich-cuoi`, `/thiep-cuoi`, `/bo-suu-tap`).
- [ ] **Giọng văn chuyên gia đồng cảm (2–3 câu):** Giải đáp giá trị trước rồi mới gợi ý link nhẹ nhàng; sạch 100% văn phong rao vặt và không tự bịa giá số.
- [ ] **Chống trả lời trùng lặp:** Ghi nhận `commentId` đã xử lý để không bao giờ phản hồi lặp cùng 1 bình luận.
