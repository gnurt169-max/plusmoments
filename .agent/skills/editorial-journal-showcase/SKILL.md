---
name: editorial-journal-showcase
description: Quy chuẩn thiết kế khu vực Cẩm Nang Cưới / Editorial Journal trên trang chủ và trang /blog của plusmoments.vn. Sử dụng khi thiết kế, nâng cấp hoặc kiểm duyệt bố cục tạp chí bất đối xứng (1 Lead Story 7/12 cột trái + 2 Curated Side Stories 5/12 cột phải, cấm chia 3 hộp trắng grid-cols-3 đều tăm tắp), typography trực tiếp trên nền kem lụa #FAF7F2 không đóng hộp trắng nặng nề, chống cắt đầu ảnh object-[50%_18%], không hiển thị số phút đọc và dùng đường dẫn chuẩn /blog và /blog/[slug]. Luôn phối hợp đồng bộ với editorial-luxury-ui và luxury-motion-design.
---

# Editorial Journal Showcase — Luxury Wedding Magazine Layout (`plusmoments.vn`)

Skill này chuẩn hóa thiết kế thị giác và trải nghiệm đọc cho khu vực **Cẩm Nang Cưới (Editorial Journal)** trên **Trang Chủ (`/`)** và trang danh sách **`/blog`** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, lấy cảm hứng từ bố cục tạp chí in nghệ thuật (*Vogue Weddings*, *Kinfolk*, *The Lane*).

Luôn phối hợp đồng bộ với:
- Quy chuẩn trang danh sách tạp chí đầy đủ (`/blog`): **[.agent/skills/editorial-magazine-hub/SKILL.md](../editorial-magazine-hub/SKILL.md)**
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**
- Chuyển động điện ảnh 60fps: **[.agent/skills/luxury-motion-design/SKILL.md](../luxury-motion-design/SKILL.md)**

---

## 1. Bố Cục Tạp Chí Bất Đối Xứng (Asymmetric Editorial Feature Layout)

- **TUYỆT ĐỐI TRÁNH:** Không chia 3 thẻ hộp trắng giống hệt nhau (`grid-cols-3` kèm `bg-white shadow-sm rounded-2xl`) đều tăm tắp như trang tin tức thông thường.
- **Kiến trúc chuẩn bắt buộc trên Desktop (`grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start`):**

### 1.1. Cột Trái — Bài Tiêu Điểm (Lead Editorial Story: `lg:col-span-7` ~58% chiều rộng)
- Dành cho bài viết mới nhất hoặc nổi bật nhất (`posts[0]`):
  - **Khung Ảnh Bìa Khổ Rộng:** Tỷ lệ **`aspect-[16/11]`**, bo góc tinh tế **`rounded-xl`**, viền siêu mảnh `border border-[#A68256]/20`, tâm lấy nét khuôn mặt **`object-cover object-[50%_18%]`**, phóng nhẹ `group-hover:scale-[1.03]` trong `700ms` (`cubic-bezier(0.22, 1, 0.36, 1)`).
  - **Nhãn Chuyên Mục & Ngày Đăng:** Dạng inline tinh tế ngay dưới ảnh (không bọc pill màu đậm): `✦ {post.category}` màu vàng đồng `#A68256` (`11px uppercase tracking-[0.2em]`) kèm ngày đăng định dạng `DD/MM/YYYY` màu `#8C8275`.
  - **Tiêu Đề Display Serif Cỡ Lớn:** `font-serif font-normal text-2xl md:text-3xl leading-snug text-[#1C1917] group-hover:text-[#A68256] transition-colors`.
  - **Đoạn Trích Sapo:** Tối đa **3 dòng** (`line-clamp-3`) giàu cảm xúc, cỡ `14px–15px`, màu `#57534E`, giãn dòng `leading-[1.8]`.
  - **Liên Kết Đọc Bài:** **`Đọc trọn bài viết →`** kèm hiệu ứng gạch chân vàng đồng mảnh (`bg-[#A68256]`) mở rộng từ trái sang phải khi hover (`w-0 -> w-full`).

### 1.2. Cột Phải — 2 Bài Tạp Chí Xếp Dọc (Curated Side Stories: `lg:col-span-5` ~42% chiều rộng)
- Dành cho 2 bài viết tiếp theo (`posts.slice(1, 3)`), đặt sát mạch dọc và **ngăn cách nhau bằng đường kẻ mảnh `border-b border-[#A68256]/25`** (có thể thêm đường kẻ trái mảnh `lg:border-l lg:border-[#A68256]/20 lg:pl-10` để tạo cảm giác 2 trang tạp chí đối diện nhau):
  - Mỗi bài bố trí ngang gọn gàng (`grid-cols-12 gap-5 items-start`):
    - **Ảnh Thumbnail Bên Trái (`col-span-5`):** Tỷ lệ **`aspect-[4/3]`**, bo góc `rounded-lg`, bắt buộc **`object-cover object-[50%_18%]`**.
    - **Nội Dung Bên Phải (`col-span-7`):** Nhãn chuyên mục vàng đồng `10px uppercase tracking-[0.18em]` + ngày đăng, tiêu đề Serif vừa phải (`font-serif text-lg md:text-xl leading-snug line-clamp-2 text-[#1C1917]`), đoạn trích **2 dòng** (`line-clamp-2 text-xs sm:text-[13px] text-[#57534E]`) và dòng nhỏ `Đọc tiếp →`.

```tsx
// Reference Asymmetric 7/12 + 5/12 Editorial Journal Pattern
<div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
  {/* Lead Story: 7/12 Columns */}
  <article className="lg:col-span-7 group">
    <Link href={`/blog/${leadPost.slug}`} className="block space-y-5">
      <div className="aspect-[16/11] overflow-hidden rounded-xl bg-[#F3EDE4] border border-[#A68256]/20">
        <img
          src={leadPost.coverImage}
          alt={leadPost.title}
          className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />
      </div>
      {/* Category, Date (NO readingMinutes!), Display Serif H3, 3-line Sapo, Underline CTA */}
    </Link>
  </article>

  {/* Curated Side Stories: 5/12 Columns */}
  <div className="lg:col-span-5 lg:border-l lg:border-[#A68256]/20 lg:pl-10 divide-y divide-[#A68256]/25">
    {sidePosts.map((post) => (
      <article key={post.id} className="py-6 first:pt-0 last:pb-0 group">
        {/* Horizontal 4:3 thumbnail (object-[50%_18%]) + Serif headline + 2-line excerpt */}
      </article>
    ))}
  </div>
</div>
```

---

## 2. Kỷ Luật Thị Giác & Đường Dẫn Chuẩn Của PlusMoments

- **Không đóng hộp trắng nặng nề (No Heavy White Boxes):**
  - Tuyệt đối loại bỏ `bg-white shadow-sm rounded-2xl` bọc quanh từng thẻ bài viết.
  - Đặt trực tiếp ảnh bo góc nhẹ và typography trên nền kem lụa **`#FAF7F2`** (hoặc nền cát ấm **`#F3EDE4`**), chỉ dùng khoảng trắng rộng và đường kẻ hairline **`border-[#A68256]/25`** để phân tách nhịp đọc như tạp chí in cao cấp.
- **Chống cắt đầu ảnh (`Portrait-Safe Focal Point`):**
  - 100% ảnh bìa bài viết (Lead Story, Side Stories, Blog Archive Cards) bắt buộc dùng **`object-cover object-[50%_18%]`** (tuyệt đối cấm `object-center`).
- **Không hiển thị số phút đọc (`Zero Reading Time Metric`):**
  - Tuyệt đối **KHÔNG** render `🕒 X phút đọc` hay `readingMinutes` ở bất kỳ thẻ bài viết, header bài viết hay danh sách nào.
- **Đường dẫn chuẩn duy nhất `/blog`:**
  - Mọi liên kết tới bài viết chi tiết bắt buộc dùng **`/blog/${post.slug}`**.
  - Nút khám phá tất cả bài viết bắt buộc trỏ về **`/blog`** (tuyệt đối không dùng `/cam-nang-cuoi`).

---

## 3. Xử Lý Linh Hoạt Trên Trang `/blog` (Full Editorial Archive)

- Trên trang danh sách **`/blog`**:
  - **Hàng đầu tiên:** Áp dụng đúng bố cục **Asymmetric Feature (7/12 Lead Story + 5/12 Side Stories)** cho 3 bài mới nhất để mở màn như trang bìa tạp chí.
  - **Các bài viết còn lại bên dưới (`posts.slice(3)`):** Xếp lưới biên tập thoáng đạt (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12`) trực tiếp trên nền `#FAF7F2` (không hộp trắng shadow), ảnh `aspect-[16/10]` dùng `object-[50%_18%]`, phân tách bằng đường chỉ vàng đồng mảnh, không hiển thị số phút đọc.

---

## 4. Checklist Kiểm Duyệt Khu Vực Cẩm Nang Cưới / Editorial Journal

- [ ] Trang chủ dùng bố cục bất đối xứng **7/12 cột trái (Lead Story `aspect-[16/11]`) + 5/12 cột phải (2 Side Stories `aspect-[4/3]`)**, không chia 3 hộp trắng đều nhau.
- [ ] Không dùng `bg-white shadow-sm` bọc quanh thẻ bài; chữ đặt trực tiếp trên nền `#FAF7F2` / `#F3EDE4` kèm đường chỉ mảnh `border-[#A68256]/25`.
- [ ] Mọi ảnh bìa bài viết dùng **`object-[50%_18%]`** chống cắt đầu nhân vật.
- [ ] Không hiển thị thông số `X phút đọc` ở bất kỳ vị trí nào.
- [ ] Toàn bộ link bài viết dùng `/blog/${post.slug}` và nút xem tất cả trỏ về `/blog`.
- [ ] Hiệu ứng hover ảnh (`scale-[1.03]`, `700ms`, `LUXURY_EASE`) và gạch chân vàng đồng mở rộng mượt mà trên `Đọc trọn bài viết →`.
