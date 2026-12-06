---
name: blog-unique-media-selector
description: Quy chuẩn chọn ảnh không trùng lặp (Anti-Duplicate & Topic-Matched Image Pool Strategy) cho hệ thống tạo bài Cẩm Nang Cưới tự động (Blog Auto-Pilot, AI Blog Generator) và trang /blog của plusmoments.vn. Sử dụng khi xây dựng, nâng cấp hoặc kiểm duyệt thuật toán chọn ảnh bìa và ảnh minh họa trong thân bài Blog: gom toàn bộ kho ảnh thật từ Album đang xuất bản (coverImage + toàn bộ ảnh con) và Media Library (loại trừ ảnh thiệp cưới invitation-* và ảnh biến thể -sm/-md), thống kê usageCount trên toàn bộ BlogPost, ưu tiên tuyệt đối nhóm usageCount === 0 khớp chủ đề, xoay vòng công bằng loại trừ 15 bài gần nhất khi kho đã dùng hết 1 lượt, ưu tiên tỷ lệ landscape cho khung aspect-[16/10] và áp dụng tâm lấy nét chuẩn object-[50%_18%]. Luôn phối hợp đồng bộ với editorial-magazine-hub và editorial-journal-showcase.
---

# Blog Unique Media Selector — Zero-Duplicate Image Selection Strategy (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ thuật toán thu thập kho ảnh thật, thống kê tần suất sử dụng và chọn ảnh bìa / ảnh nội dung **không trùng lặp** cho mọi luồng tạo bài viết **Cẩm Nang Cưới (`/blog`)** trên **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)** (bao gồm `Blog Auto-Pilot Cron`, `AI Blog Generator` trong `/admin/blog`, và các công cụ dọn trùng lặp ảnh Blog).

Luôn phối hợp đồng bộ với:
- Kiến trúc trang danh sách tạp chí `/blog`: **[.agent/skills/editorial-magazine-hub/SKILL.md](../editorial-magazine-hub/SKILL.md)**
- Trưng bày Cẩm Nang Cưới trên trang chủ: **[.agent/skills/editorial-journal-showcase/SKILL.md](../editorial-journal-showcase/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**

---

## 1. Nguyên Tắc Chống Trùng Lặp Ảnh Tuyệt Đối (Zero-Duplicate Image Pool Strategy)

### 1.1. Cấm Chỉ Lấy `Album.coverImage`
- **Cấm tuyệt đối** cơ chế chỉ bốc `coverImage` của bảng `Album` để gán làm ảnh bìa `BlogPost`.
- Lý do: Số lượng Album xuất bản luôn nhỏ hơn tốc độ sinh bài Blog tự động; nếu chỉ lấy ảnh bìa Album thì trang `/blog` sẽ bị lặp cùng một bức ảnh bìa chỉ sau vài ngày, phá vỡ cảm giác tạp chí cưới Haute Couture.

### 1.2. Gom Toàn Bộ Kho Ảnh Thật Hợp Lệ (Unified Real-Image Pool)
Mỗi lần chọn ảnh cho bài Blog mới, hệ thống phải tổng hợp một **Image Pool thống nhất** từ dữ liệu thật trong PostgreSQL và xác thực sự tồn tại trên ổ cứng:

1. **Nguồn ưu tiên cao — Toàn bộ ảnh từ các `Album` đang xuất bản (`isPublished: true`):**
   - Bao gồm cả `album.coverImage` **LẪN toàn bộ ảnh con** trong quan hệ `album.media` (`AlbumMedia` / mảng `images` của từng Album).
   - Kèm theo metadata ngữ cảnh của Album (`album.title`, `album.category`, `album.location`, `album.tags`, `media.caption` / `media.alt`) để phục vụ bước khớp chủ đề (Topic Matching).
2. **Nguồn bổ sung — Kho ảnh Studio trong `MediaFile` (Media Library):**
   - Lấy các ảnh thật thuộc thư mục Studio (`/uploads/folders/...`) có gắn `aiContext`, `chunkTitle`, `width`, `height`.
3. **Bộ lọc loại trừ bắt buộc (Strict Exclusion Filter):**
   - **Loại trừ tuyệt đối** mọi ảnh thuộc phân hệ Thiệp Cưới Online của khách hàng (`/uploads/invitations/...`, thư mục có tiền tố `invitation-`).
   - **Loại trừ** ảnh biến thể tối ưu kích thước (`-sm.webp`, `-md.webp`), file ẩn (`.DS_Store`, `._*`), logo/watermark/QR ngân hàng, ảnh lỗi/rỗng hoặc đường dẫn vật lý không tồn tại trên ổ cứng (`!fs.existsSync(...)`).
   - **Chuẩn hóa URL** (loại bỏ query string, chuẩn hóa dấu `/` đầu dòng) và khử trùng lặp URL trong chính Pool trước khi chấm điểm.

### 1.3. Thống Kê Lịch Sử Sử Dụng Trên Toàn Bộ `BlogPost`
Trước khi bốc ảnh, truy vấn toàn bộ `BlogPost` hiện có (ưu tiên sắp xếp `createdAt: 'desc'`):
- Thu thập mọi URL đang xuất hiện ở:
  1. `post.coverImage`
  2. `post.images` (`PostImage`) và `post.galleryImages` (nếu có)
  3. Toàn bộ thuộc tính `src="..."` của thẻ `<img>` trong `post.content` (HTML)
- Xây dựng 2 cấu trúc dữ liệu đối soát:
  - **`usageCountMap: Map<string, number>`**: Đếm chính xác tổng số lần mỗi URL đã được dùng trên Blog (`0` = chưa từng xuất hiện).
  - **`recent15ImageSet: Set<string>`**: Tập hợp toàn bộ URL ảnh bìa & ảnh thân bài của **15 bài `BlogPost` gần nhất** (tính theo `publishedAt DESC` / `createdAt DESC`).

---

## 2. Thuật Toán Ưu Tiên Ảnh Chưa Từng Sử Dụng (Least-Used & Topic-Matched Selection)

### 2.1. Tầng Ưu Tiên 1 — Ảnh Chưa Từng Xuất Hiện Trên Blog (`usageCount === 0`)
- Lọc toàn bộ ứng viên trong Pool có **`usageCount === 0`**.
- Chấm điểm độ khớp chủ đề (**Topic-Match Score**) dựa trên tiêu đề bài viết, `category`, từ khóa SEO và metadata Album / `chunkTitle`:

| Chủ đề bài Blog (Keywords) | Nguồn Album / Nhóm ảnh ưu tiên |
| :--- | :--- |
| Lễ Gia Tiên, Áo Dài, Vu Quy, Tân Hôn, Đám Hỏi, Tráp Cưới | Album thuộc nhóm `Vu Quy`, `Lễ Gia Tiên`, `Áo Dài`, `Phóng Sự Lễ` |
| Studio, Concept Hàn Quốc, Minimalist, Ánh Sáng Studio | Album thuộc nhóm `Studio`, `Hàn Quốc`, `Indoor` |
| Pre-wedding, Ngoại Cảnh, Đà Lạt, Biển, Phim Trường, Hoàng Hôn | Album thuộc nhóm `Pre-wedding`, `Ngoại Cảnh`, `Phim Trường` |
| Phóng Sự Cưới, Tiệc Tối, Sảnh Tiệc, Váy Cưới, First Dance | Album thuộc nhóm `Phóng Sự Cưới`, `Tiệc Cưới`, `Reception` |

- Trong nhóm `usageCount === 0`:
  1. Ưu tiên ứng viên có **Topic-Match Score cao nhất** + **tỷ lệ ảnh phù hợp** (xem Mục 3).
  2. Nếu nhiều ứng viên đồng điểm cao, chọn ngẫu nhiên có trọng số trong top đầu (Top-K Weighted Random) để tránh luôn lấy cùng 1 Album đầu bảng theo thứ tự alphabet.

### 2.2. Tầng Ưu Tiên 2 — Xoay Vòng Công Bằng Khi Kho Ảnh Đã Dùng Hết 1 Lượt
- **Chỉ kích hoạt** khi `100%` ảnh hợp lệ trong Pool đã có `usageCount >= 1`:
  1. Loại bỏ toàn bộ ảnh nằm trong **`recent15ImageSet`** (cấm tuyệt đối trùng với **15 bài Blog gần nhất**).
  2. Sắp xếp tăng dần theo **`usageCount ASC`** (ít dùng nhất lên đầu), sau đó ưu tiên theo **Topic-Match Score DESC** và **tỷ lệ khung ảnh phù hợp**.
  3. Chỉ trong trường hợp cực hiếm kho ảnh nhỏ hơn số ảnh của 15 bài gần nhất mới nới lỏng cửa sổ tránh trùng xuống bài xa nhất.

### 2.3. Quy Tắc Chọn Ảnh Minh Họa Trong Thân Bài (Inline Content Images)
- Khi bài viết AI / Auto-Pilot cần chèn từ `2` đến `4` ảnh minh họa bên trong nội dung HTML:
  1. **Mọi ảnh thân bài** đều phải đi qua đúng bộ chọn `usageCount === 0` (hoặc tầng 2 nếu kho đã dùng hết 1 lượt).
  2. **Cấm tuyệt đối trùng với `coverImage` của chính bài viết đó** và **cấm trùng lặp lẫn nhau** trong cùng 1 bài.
  3. Ngay khi một ảnh được chọn làm bìa hoặc ảnh thân bài trong cùng một phiên sinh bài (hoặc batch nhiều bài), phải **cập nhật tăng `usageCountMap` ngay trong bộ nhớ** (`count + 1`) để các ảnh tiếp theo và các bài tiếp theo trong cùng batch không bao giờ chọn trùng.

---

## 3. Kỷ Luật Tỷ Lệ & Tâm Lấy Nét Ảnh (Aspect Ratio & Focal Point Discipline)

### 3.1. Ưu Tiên Tỷ Lệ Ảnh Ngang Cho Ảnh Bìa Blog (`aspect-[16/10]`)
- Khung bìa tiêu chuẩn của Cẩm Nang Cưới trên `/blog` và trang chủ là **`aspect-[16/10]`** (tỷ lệ `1.6:1`) hoặc **`aspect-[4/3]`** (`1.33:1`).
- Bộ chọn ảnh bìa phải chấm điểm cộng ưu tiên cho ảnh **`landscape`** (`width > height`, lý tưởng `1.2 <= width / height <= 1.9`):
  - **Hạng A (Ưu tiên cao nhất cho Cover):** Ảnh ngang (`landscape`) có `usageCount === 0` và khớp chủ đề.
  - **Hạng B:** Ảnh ngang (`landscape`) có `usageCount === 0` (chủ đề tổng quát).
  - **Hạng C:** Ảnh vuông / cân đối (`0.9 <= ratio <= 1.2`) có `usageCount === 0`.
  - **Tránh chọn cho Cover** ảnh dọc quá gắt (`ratio < 0.72`, VD ảnh chân dung đứng 9:16) trừ khi không còn lựa chọn nào khác — ảnh dọc nên ưu tiên dùng cho ảnh minh họa trong thân bài (`w-full h-auto`).

### 3.2. Bắt Buộc Tâm Lấy Nét Chống Cắt Đầu (`object-[50%_18%]`)
- Mọi thẻ `<img>` / `<Image>` hiển thị ảnh bìa bài Blog (trên `/blog`, trang chủ, bài liên quan, thẻ gợi ý) **bắt buộc** sử dụng:
  ```tsx
  className="w-full h-full object-cover object-[50%_18%]"
  ```
- **Cấm tuyệt đối** dùng `object-center` mặc định cho ảnh bìa chụp chân dung cô dâu chú rể vì dễ cắt mất đỉnh đầu hoặc khăn voan khi crop vào khung ngang `aspect-[16/10]`.
- Đối với ảnh chèn trong thân bài chi tiết (`/blog/[slug]`), ưu tiên giữ nguyên tỷ lệ tự nhiên (`w-full h-auto rounded-xl`) hoặc nếu đặt trong khung cố định phải gắn `object-cover object-[50%_18%]`.

---

## 4. Kiến Trúc Triển Khai Chuẩn (`src/lib/blog-media-selector.ts`)

Khi triển khai hoặc nâng cấp hệ thống Blog Auto-Pilot / AI Blog Generator trên `plusmoments.vn`, tập trung logic vào một module dùng chung duy nhất (Single Source of Truth), ví dụ `src/lib/blog-media-selector.ts`:

```ts
export interface SelectedBlogMedia {
  coverImage: {
    url: string;
    alt: string;
    albumTitle?: string;
    width?: number | null;
    height?: number | null;
  };
  inlineImages: Array<{
    url: string;
    alt: string;
    caption?: string;
  }>;
  stats: {
    totalPoolSize: number;
    unusedPoolSize: number;
    usedFallbackRoundRobin: boolean;
  };
}
```

### Quy Trình 5 Bước Trong `selectUniqueBlogMedia({ title, category, keywords, inlineCount })`:
1. **`buildRealStudioImagePool()`**: Truy vấn toàn bộ `Album` (`isPublished: true`, include `media`) + `MediaFile` (loại trừ `/uploads/invitations/`, `invitation-*`, `-sm.webp`, `-md.webp`, xác thực file tồn tại trên đĩa).
2. **`auditExistingBlogImageUsage()`**: Quét toàn bộ `BlogPost` -> xây `usageCountMap` và `recent15ImageSet`.
3. **`pickCoverImage(...)`**: Lọc `usageCount === 0` -> chấm điểm Topic-Match + ưu tiên `landscape` (`aspect-[16/10]`) -> nếu kho đã dùng hết 1 lượt mới fallback sang tầng 2 (loại trừ `recent15ImageSet`, ưu tiên `usageCount` nhỏ nhất).
4. **`pickInlineImages(...)`**: Bốc `N` ảnh thân bài (loại trừ `coverImage.url` và các ảnh vừa bốc), ưu tiên `usageCount === 0` khớp chủ đề.
5. **Trả về `SelectedBlogMedia`** kèm alt text tiếng Việt giàu ngữ cảnh để chèn vào bài viết và `PostImage` / `galleryImages`.

---

## 5. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Không chỉ lấy `Album.coverImage`:** Pool lấy đầy đủ ảnh bìa + toàn bộ ảnh con của mọi Album đang xuất bản và ảnh Studio hợp lệ trong Media Library.
- [ ] **Zero Invitation Leakage:** Tuyệt đối không bốc bất kỳ ảnh nào từ `/uploads/invitations/*` hoặc thư mục `invitation-*`.
- [ ] **Zero Duplicate Cover:** Không có 2 bài Blog mới liên tiếp bị trùng `coverImage` khi vẫn còn ảnh `usageCount === 0`.
- [ ] **Recent-15 Guard:** Khi kho ảnh đã xoay vòng hết 1 lượt, ảnh được chọn không trùng với bất kỳ ảnh nào trong 15 bài Blog gần nhất.
- [ ] **Unique Inline Images:** Ảnh chèn trong thân bài không trùng với `coverImage` của chính bài đó và không lặp lại trong cùng bài.
- [ ] **Landscape Cover Priority & Focal Point:** Ảnh bìa ưu tiên tỷ lệ ngang cho khung `aspect-[16/10]` và mọi khung crop ảnh Blog đều áp dụng `object-[50%_18%]`.
