---
name: editorial-magazine-hub
description: Quy chuẩn thiết kế giao diện trang danh sách đầy đủ Cẩm Nang Cưới (/blog) chuẩn Haute Couture Magazine Index Architecture cho plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt trang /blog: Masthead tạp chí 2 đường kẻ đôi mảnh, thanh lọc chuyên mục trích xuất từ dữ liệu thật kèm chỉ báo trượt layoutId và ô tìm kiếm nhanh, Cover Story Spotlight ngang 55:45 trên nền cát ấm #F3EDE4, lưới bài viết Borderless Editorial Grid trực tiếp trên nền kem lụa #FAF7F2 không hộp trắng, tâm lấy nét ảnh object-[50%_18%], không hiển thị X phút đọc và định tuyến chuẩn /blog/[slug]. Luôn phối hợp đồng bộ với editorial-journal-showcase, editorial-luxury-ui và luxury-motion-design.
---

# Editorial Magazine Hub — Luxury Wedding Magazine Index (`/blog`) (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc thị giác, trải nghiệm lọc/tìm kiếm và nhịp đọc cho trang danh sách đầy đủ **Cẩm Nang Cưới (`/blog`)** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, tái hiện trải nghiệm ấn phẩm tạp chí cưới Haute Couture (*Vogue Weddings*, *Kinfolk*, *The Lane*) ngay trên trình duyệt.

Luôn phối hợp đồng bộ với:
- Quy chuẩn trưng bày tạp chí bất đối xứng: **[.agent/skills/editorial-journal-showcase/SKILL.md](../editorial-journal-showcase/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Cấu Trúc Tạp Chí Điện Tử 4 Tầng (Haute Couture Magazine Index Architecture)

Trang `/blog` được tổ chức mạch lạc theo **4 tầng nội dung** đặt trên nền kem lụa **`#FAF7F2`** với khoảng thở triển lãm và phân tách bằng đường kẻ hairline vàng đồng mảnh (tuyệt đối không xếp thẻ hộp trắng `bg-white shadow-sm rounded-2xl` đơn điệu).

---

### Tầng 1 — Masthead Tạp Chí (Editorial Masthead Header)
Đóng vai trò trang bìa đầu ấn phẩm, thiết lập đẳng cấp thương hiệu ngay khi mở trang `/blog`:

- **Nhãn dẫn dắt (Eyebrow):** `✦ JOURNAL & WEDDING ATELIER` (`text-[11px] sm:text-xs font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium`).
- **Tiêu đề chính (Display Serif + Điểm nhấn chữ nghiêng vàng đồng):**
  - Dùng `<h1>` font Serif (`font-serif font-normal text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.12] tracking-tight text-[#1C1917]`).
  - Nhấn mạnh cụm từ khóa đắt giá bằng chữ nghiêng vàng đồng, ví dụ:
    ```tsx
    <h1 className="font-serif font-normal text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.12] tracking-tight text-[#1C1917]">
      Cẩm Nang Cưới <em className="italic font-normal text-[#A68256]">PlusMoments</em>
    </h1>
    ```
- **Mô tả biên tập (Editorial Subtitle):** Ngắn gọn, giàu cảm xúc (`text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.75] max-w-2xl mx-auto`).
- **Đường kẻ phân cách đôi mảnh chuẩn tạp chí in (Double Editorial Rule):**
  - Dùng 2 đường kẻ vàng đồng siêu mảnh cách nhau `3px`–`4px` (đường trên `1px solid rgba(166, 130, 86, 0.35)`, đường dưới `1px solid rgba(166, 130, 86, 0.16)`) ngay dưới Masthead để tái hiện cấu trúc đầu báo in cao cấp.

```tsx
{/* Double Editorial Rule */}
<div className="mt-8 space-y-[3px]" aria-hidden="true">
  <div className="h-px w-full bg-[#A68256]/35" />
  <div className="h-px w-full bg-[#A68256]/15" />
</div>
```

---

### Tầng 2 — Thanh Lọc Chuyên Mục & Tìm Kiếm Tinh Gọn (Curated Filter & Instant Search Bar)
Giúp cô dâu chú rể lọc chủ đề yêu thích tức thì mà vẫn giữ nguyên vẻ tinh giản, thanh lịch của tạp chí:

- **Trích xuất chuyên mục động từ bài viết thật (Zero Hardcoded Empty Tabs):**
  - Tự động gom danh sách `category` duy nhất từ các bài viết `isPublished: true` trong database (ví dụ: `Tất Cả`, `Địa Điểm Chụp Ảnh Cưới`, `Ý Tưởng & Concept Cưới`, `Kinh Nghiệm Ngày Cưới`, `Cẩm Nang Phóng Sự Cưới`...), chỉ hiển thị chuyên mục thực sự có bài.
  - Có thể hiển thị nhẹ số lượng bài trong từng chuyên mục dưới dạng superscript mảnh hoặc giữ sạch tối giản.
- **Chỉ báo trượt mượt mà (`layoutId`):**
  - Dùng `framer-motion` với `layoutId="blogCategoryIndicator"` tạo đường gạch chân vàng đồng mảnh (`h-[1.5px] bg-[#A68256]`) hoặc nền cát mềm (`bg-[#F3EDE4] border border-[#A68256]/30`) trượt mượt giữa các tab với đường cong `ease: [0.22, 1, 0.36, 1]`, `duration: 0.45`.
  - Hỗ trợ cuộn ngang êm ái trên mobile (`overflow-x-auto no-scrollbar`) không vỡ dòng.
- **Ô Tìm Kiếm Nhanh (Instant Search Input) ở góc phải:**
  - Thiết kế tối giản chuẩn Quiet Luxury: nền trong suốt hoặc `#FDFBF7/80`, viền mảnh `border-b border-[#A68256]/35` (hoặc pill viền mảnh `rounded-full border border-[#A68256]/28 focus-within:border-[#A68256]`), biểu tượng kính lúp mảnh `Search` màu `#A68256`, nút xóa nhanh `×` (`type="button"`) khi có ký tự.
  - Lọc tức thì không dấu tiếng Việt (normalize NFD) theo tiêu đề (`title`), đoạn trích (`excerpt` / `summary`) và chuyên mục (`category`).

---

### Tầng 3 — Bài Tiêu Điểm Số Mới Nhất (Cover Story Spotlight)
- **Điều kiện hiển thị:** Chỉ hiển thị khi người dùng đang ở tab **`"Tất Cả"`** **VÀ** **không gõ từ khóa tìm kiếm** (khi lọc chuyên mục hoặc tìm kiếm, ẩn Cover Story để hiển thị toàn bộ kết quả khớp đồng nhất ở Tầng 4).
- **Kiến trúc Khung Tạp Chí Ngang Cỡ Lớn (55% Ảnh Bìa : 45% Nội Dung):**
  - Đặt trong khung bài tiêu điểm trên nền **kem cát ấm `#F3EDE4`** với viền mảnh **`border border-[#A68256]/25`** (`rounded-xl overflow-hidden`, tuyệt đối không đổ bóng đen nặng).
  - Lưới Desktop: `grid grid-cols-1 lg:grid-cols-12 items-stretch`:
    - **Cột Ảnh Bìa (`lg:col-span-7` ~58% hoặc `lg:grid-cols-[1.22fr_1fr]` chuẩn tỷ lệ 55:45):** Khung ảnh lớn (`min-h-[300px] lg:min-h-[420px] aspect-[16/11] lg:aspect-auto`), tâm lấy nét bắt buộc **`object-cover object-[50%_18%]`**, hiệu ứng hover phóng chậm `group-hover:scale-[1.035] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]`.
    - **Cột Nội Dung (`lg:col-span-5` hoặc phần 45% bên phải):** Khoảng đệm rộng `p-7 sm:p-10 lg:p-12 flex flex-col justify-center`:
      - Nhãn dẫn dắt nổi bật: **`✦ BÀI VIẾT MỚI NHẤT`** (`text-[11px] uppercase tracking-[0.22em] text-[#A68256] font-medium`).
      - Dòng metadata gọn gàng: Tên chuyên mục (`post.category`) + dấu chấm mảnh + ngày đăng `DD/MM/YYYY` (**tuyệt đối KHÔNG có `X phút đọc`**).
      - Tiêu đề Display Serif lớn (`font-serif font-normal text-2xl sm:text-3xl lg:text-[2.1rem] leading-[1.22] text-[#1C1917] group-hover:text-[#A68256] transition-colors`).
      - Đoạn trích Sapo **3–4 dòng** (`line-clamp-4 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.75]`).
      - Nút CTA tinh tế: **`Đọc Trọn Câu Chuyện →`** (nút viền mảnh Champagne hoặc gạch chân vàng đồng mở rộng khi hover, dẫn thẳng tới `/blog/${leadPost.slug}`).

---

### Tầng 4 — Lưới Bài Viết Editorial Không Hộp Trắng (Borderless Editorial Grid)
- **Nguồn dữ liệu hiển thị:**
  - Ở chế độ mặc định (`Tất Cả` + không có từ khóa): hiển thị các bài viết còn lại (`posts.slice(1)`).
  - Ở chế độ lọc chuyên mục hoặc tìm kiếm: hiển thị toàn bộ danh sách bài khớp bộ lọc.
- **Kiến trúc Lưới Không Hộp Trắng (Zero White Box Cards):**
  - Lưới thoáng rộng: **`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12`**.
  - **TUYỆT ĐỐI CẤM:** Không bọc từng bài bằng `bg-white shadow-sm rounded-2xl border` kiểu thẻ tin tức SaaS.
  - Đặt trực tiếp **ảnh bìa nghệ thuật** và **typography** trên nền kem lụa **`#FAF7F2`**:
    - **Khung Ảnh:** Tỷ lệ **`aspect-[16/10]`**, bo góc nhẹ `rounded-lg` (hoặc `rounded-xl`), viền siêu mảnh `border border-[#A68256]/20`, nền chờ `#F3EDE4`, tâm lấy nét bắt buộc **`object-cover object-[50%_18%]`**, hiệu ứng hover phóng nhẹ `group-hover:scale-[1.04] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]`.
    - **Metadata dưới ảnh (`mt-5`):** Tên chuyên mục màu vàng đồng `#A68256` (`text-[11px] uppercase tracking-[0.16em]`) + chấm mảnh + ngày đăng `DD/MM/YYYY` màu `#8C8275`. **Không hiển thị số phút đọc.**
    - **Tiêu đề Serif (`mt-2.5`):** `font-serif font-normal text-xl leading-snug text-[#1C1917] group-hover:text-[#A68256] transition-colors line-clamp-2`.
    - **Đoạn trích Sapo (`mt-2.5`):** `text-sm text-[#57534E] font-light leading-relaxed line-clamp-2`.
    - **Chân bài phân tách bằng đường gạch mảnh vàng đồng (`mt-5 pt-4 border-t border-[#A68256]/20`):** Liên kết **`Đọc bài viết →`** kèm gạch chân mở rộng hoặc mũi tên trượt nhẹ sang phải.
- **Trạng thái trống tinh tế (Curated Empty State):**
  - Khi từ khóa tìm kiếm không khớp bài viết nào, hiển thị khối trống thanh lịch trên `#F3EDE4/60` (`border border-[#A68256]/20 rounded-xl py-16 text-center`), gợi ý câu nhẹ nhàng cùng nút **`Xem Toàn Bộ Bài Viết`** (`type="button"`) để reset bộ lọc & ô tìm kiếm về mặc định.

---

## 2. Kỷ Luật Thương Hiệu, Ảnh Cưới & Định Tuyến (Non-Negotiable Rules)

1. **Tâm lấy nét chống cắt đầu (`Portrait-Safe Focal Point`):**
   - **100% ảnh bìa bài viết** ở cả Tầng 3 (Cover Story) và Tầng 4 (Borderless Editorial Grid) bắt buộc sử dụng **`object-cover object-[50%_18%]`** (qua `ProgressiveImage` với `objectPosition="object-[50%_18%]"`). Tuyệt đối không dùng `object-center`.
2. **Không hiển thị thông số thời lượng đọc (`Zero Reading Time Metric`):**
   - Tuyệt đối **KHÔNG** render `X phút đọc`, icon đồng hồ `Clock`, hay trường `readingMinutes` ở bất kỳ vị trí nào trên trang `/blog` và `/blog/[slug]`.
3. **Định tuyến chuẩn duy nhất `/blog`:**
   - Mọi liên kết bài viết bắt buộc dùng **`/blog/${post.slug}`**.
   - Mọi canonical URL, breadcrumb, nút reset hay liên kết danh sách đều trỏ về **`/blog`** (tuyệt đối không sử dụng `/cam-nang-cuoi`).
4. **Định dạng ngày nhất quán SSR (`DD/MM/YYYY`):**
   - Dùng `Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' })` để tránh lỗi hydration mismatch giữa Server và Client.
5. **Tôn trọng hiệu năng & SSR/SEO:**
   - Fetch danh sách bài viết thật từ PostgreSQL (`Prisma`) ở Server Component (`src/app/(public)/blog/page.tsx`), truyền props sang Client Component (`BlogMagazineClient` / `BlogHubClient`) để toàn bộ tiêu đề & link bài viết được render sẵn trong HTML cho Googlebot lập chỉ mục.

---

## 3. Checklist Kiểm Duyệt Trang `/blog` (Editorial Magazine Hub QA)

- [ ] **Tầng 1 (Masthead):** Có nhãn `✦ JOURNAL & WEDDING ATELIER`, `<h1>` Serif với điểm nhấn *nghiêng vàng đồng*, mô tả tinh tế và đường kẻ phân cách đôi mảnh chuẩn tạp chí in.
- [ ] **Tầng 2 (Filter & Search):** Chuyên mục trích xuất tự động từ bài viết thật trong DB, có chỉ báo trượt `layoutId` mượt mà (`LUXURY_EASE`) và ô tìm kiếm tức thì hỗ trợ gõ tiếng Việt không dấu ở góc phải.
- [ ] **Tầng 3 (Cover Story):** Hiển thị khi ở tab `"Tất Cả"` & không có từ khóa tìm kiếm; bố cục ngang **55% ảnh : 45% nội dung** trên nền `#F3EDE4` viền `#A68256/25`, nhãn `✦ BÀI VIẾT MỚI NHẤT`, sapo 3–4 dòng và nút `Đọc Trọn Câu Chuyện →`.
- [ ] **Tầng 4 (Borderless Editorial Grid):** Lưới 2–3 cột thoáng rộng (`gap-x-8 gap-y-12`), không hộp trắng `bg-white shadow-sm`, ảnh `aspect-[16/10]` và typography trực tiếp trên `#FAF7F2` với đường gạch mảnh vàng đồng.
- [ ] **Kỷ luật thương hiệu:** 100% ảnh dùng `object-[50%_18%]`, tuyệt đối không hiển thị `X phút đọc`, và toàn bộ link trỏ chuẩn xác về `/blog/${post.slug}`.
