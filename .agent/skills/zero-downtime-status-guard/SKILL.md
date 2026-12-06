---
name: zero-downtime-status-guard
description: Quy chuẩn bảo vệ chống vỡ CSS (Zero-FOUC) khi build/deploy và thiết kế hệ thống màn hình trạng thái tự chứa 100% Inline CSS cho plusmoments.vn. Sử dụng khi tối ưu quy trình deploy không xóa .next trước khi build xong, xây dựng cơ chế bắt lỗi ChunkLoadError / stylesheet 404 tự động hiện màn hình Đang Cập Nhật Hệ Thống, chuẩn hóa toàn bộ màn hình trạng thái (Đang Cập Nhật, Bảo Trì /maintenance, Lỗi 500 global-error/error, 404 not-found, fallback tĩnh cho Nginx 502/503) với 100% Inline CSS chuẩn Quiet Luxury (#FAF7F2, #1C1917, #A68256) và cơ chế tự động ping /api/health mỗi 3 giây để tải lại trang mượt mà. Luôn phối hợp đồng bộ với editorial-luxury-ui.
---

# Zero-Downtime Status Guard — Zero-FOUC Deployment & Self-Contained Luxury Status Screens (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc bảo vệ chống vỡ giao diện (FOUC — *Flash of Unstyled Content*) mỗi khi `git push` / build / deploy trên VPS, đồng thời định chuẩn hệ thống màn hình thông báo trạng thái **tự chứa 100% Inline CSS** mang đẳng cấp Haute Couture cho **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**.

Luôn phối hợp đồng bộ với:
- Kiến trúc thị giác Quiet Luxury: **[.agent/skills/editorial-luxury-ui/SKILL.md](../editorial-luxury-ui/SKILL.md)**

---

## 1. Chống Vỡ CSS Khi Deploy (`Zero-FOUC Build & Asset Protection`)

### 1.1. Kỷ Luật Build & Deploy Trên Server (Zero `.next` Wipe)
- **Cấm tuyệt đối** chạy `rm -rf .next` trước khi chạy `npm run build` trên môi trường đang phục vụ khách (production VPS).
  - Nguyên nhân: Khi `.next` bị xóa trong lúc Next.js server vẫn đang chạy, các file `/_next/static/css/*.css` và `/_next/static/chunks/*.js` lập tức trả `404` trong suốt 25–40 giây build, khiến khách đang mở web thấy trang trắng vỡ toàn bộ bố cục (FOUC).
- **Quy chuẩn an toàn:**
  1. Chạy `npm run build` trực tiếp để Next.js ghi đè an toàn, hoặc build sang thư mục tạm (`.next-staging`) rồi **atomic swap** (`mv`) trước khi `pm2 reload`.
  2. Luôn giữ sẵn một file HTML tĩnh tự chứa CSS tại `public/maintenance-fallback.html` để Nginx / reverse proxy trả về khi gặp `502 Bad Gateway` / `503 Service Unavailable` trong tích tắc khởi động lại Node.js.

### 1.2. Cơ Chế Phát Hiện Lỗi Tải CSS / JS Chunk & Tự Phục Hồi Ngay Trên Trình Duyệt
Khi trình duyệt đang mở phiên bản cũ và server vừa deploy bản mới (hash file `.css` hoặc `.js` thay đổi):
- Gắn một trình lắng nghe nhẹ ở cấp Root (`<ZeroFoucGuard />` hoặc inline `<script>` trong `<head>`):
  1. Bắt sự kiện `window.addEventListener('error', ..., true)` (capture phase) để phát hiện `<link rel="stylesheet">` hoặc `<script src="/_next/static/...">` bị lỗi tải (`404` / network error).
  2. Bắt sự kiện `window.addEventListener('unhandledrejection', ...)` để phát hiện `ChunkLoadError` / `Loading chunk ... failed` / `Loading CSS chunk ... failed`.
- **Phản ứng tức thời (Zero-FOUC):**
  - **Không để trang trắng vỡ layout lộ ra:** Lập tức phủ toàn màn hình lớp **Graceful Updating Overlay** được định kiểu bằng **100% Inline CSS (`style={{...}}`)** (không phụ thuộc Tailwind hay bất kỳ file `.css` ngoài nào!).
  - Kích hoạt vòng lặp **Auto-Healthcheck** gọi `GET /api/health` (cache `no-store`) mỗi **3 giây**; ngay khi server trả `200 OK` và tài nguyên sẵn sàng, tự động tải lại trang mượt mà (có khóa chống reload vô hạn bằng `sessionStorage`).

---

## 2. Hệ Thống Màn Hình Trạng Thái Tự Chứa CSS (Self-Contained Inline-Styled Status Screens)

### 2.1. Phạm Vi Áp Dụng Bắt Buộc
Tất cả 4 nhóm màn hình trạng thái hệ thống sau **bắt buộc** viết bằng **100% Inline CSS (`style={{...}}` + thẻ `<style>` nội tuyến cho `@keyframes`)** để đảm bảo hiển thị hoàn hảo ngay cả khi toàn bộ stylesheet ngoài của Next.js bị gián đoạn:
1. **Màn hình Đang Cập Nhật Hệ Thống / Nâng Cấp Phiên Bản** (`ZeroFoucGuard` Overlay + `public/maintenance-fallback.html`).
2. **Màn hình Bảo Trì Định Kỳ** (`src/app/maintenance/page.tsx`).
3. **Màn hình Lỗi Hệ Thống `500`** (`src/app/global-error.tsx` & `src/app/error.tsx`).
4. **Màn hình Không Tìm Thấy Trang `404`** (`src/app/not-found.tsx`).

### 2.2. Bảng Màu, Typography & Hiệu Ứng Nhịp Thở Chuẩn PlusMoments (Inline Tokens)
Không dựa vào class Tailwind; khai báo trực tiếp trong object style:
- **Nền toàn trang:** Kem lụa ấm `#FAF7F2` (`minHeight: '100dvh'`, `display: 'flex'`, `alignItems: 'center'`, `justifyContent: 'center'`).
- **Thẻ thông báo trung tâm:** Kem ngà `#FDFBF7`, viền chỉ vàng đồng `1px solid rgba(166, 130, 86, 0.28)`, bóng đổ mềm `0 24px 70px rgba(28, 25, 23, 0.08)`, `borderRadius: '16px'`, `maxWidth: '520px'`.
- **Hệ chữ độc lập (không vỡ font khi mạng lỗi):**
  - Tiêu đề Serif: `'Cormorant Garamond', Georgia, 'Times New Roman', serif`, màu `#1C1917`, `fontWeight: 400`.
  - Nội dung Sans: `system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`, màu `#57534E`, `lineHeight: 1.75`.
  - Điểm nhấn thương hiệu & ký hiệu `✦`: Vàng đồng `#A68256` (duy nhất 1 ký hiệu `✦`, không lặp icon).
- **Hiệu ứng nhịp thở mượt mà (Breathing Emblem):**
  - Dùng `<style>` nội tuyến khai báo `@keyframes pmBreathe` (chỉ animate `opacity` và `transform: scale(...)` để mượt 60fps trên GPU).
- **Thông tin liên hệ Concierge trực tiếp:** Luôn hiển thị Hotline / Zalo `0901 577 993` (`https://zalo.me/0901577993`) để khách hàng cần gấp vẫn liên hệ được ngay.

---

## 3. Tự Động Kiểm Tra & Tải Lại Thông Minh (`GET /api/health` + 3s Polling)

### 3.1. Endpoint Sức Khỏe Hệ Thống (`src/app/api/health/route.ts`)
- Bắt buộc khai báo `export const dynamic = 'force-dynamic';`.
- Trả về HTTP `200` với header `Cache-Control: no-store, no-cache, must-revalidate`:
  ```json
  {
    "ok": true,
    "status": "ready",
    "timestamp": "2026-12-06T03:30:00.000Z"
  }
  ```

### 3.2. Chu Kỳ Auto-Healthcheck Trên Màn Hình Cập Nhật / Bảo Trì
- Khi màn hình *Đang Cập Nhật Hệ Thống* (hoặc *Bảo Trì*) đang hiển thị:
  1. Gọi `fetch('/api/health?t=' + Date.now(), { cache: 'no-store' })` mỗi **3.000ms (3 giây)**.
  2. Hiển thị chỉ báo trạng thái dịu mắt (*"Đang kiểm tra kết nối máy chủ..."* → *"Hệ thống đã sẵn sàng, đang tải lại trang..."*).
  3. Ngay khi nhận HTTP `200` và `data.ok === true` (và kiểm tra chế độ bảo trì đã tắt nếu đang ở `/maintenance`), thực hiện tải lại trang mượt mà (`window.location.reload()` hoặc `window.location.replace('/')`).
  4. Luôn có nút bấm tay **`Tải Lại Trang Ngay`** (`type="button"`) phòng trường hợp người dùng muốn chủ động làm mới.

---

## 4. Checklist Kiểm Duyệt Bắt Buộc (Definition of Done)

- [ ] **Zero `.next` Deletion:** Quy trình build/deploy tuyệt đối không xóa `.next` trước khi build xong.
- [ ] **Endpoint `/api/health`:** Có `force-dynamic`, `Cache-Control: no-store`, trả `{ ok: true, status: 'ready' }`.
- [ ] **Trình bảo vệ Zero-FOUC ở Root (`ZeroFoucGuard`):** Bắt `ChunkLoadError` và lỗi tải stylesheet/script `/_next/static/*`, lập tức phủ màn hình *Đang Cập Nhật Hệ Thống* bằng 100% Inline CSS và tự động ping `/api/health` mỗi 3 giây.
- [ ] **100% Inline CSS trên toàn bộ màn hình trạng thái:** `global-error.tsx`, `error.tsx`, `not-found.tsx`, `maintenance/page.tsx` và `public/maintenance-fallback.html` hiển thị chuẩn Quiet Luxury (`#FAF7F2`, `#1C1917`, `#A68256`) ngay cả khi tắt toàn bộ CSS ngoài.
- [ ] **Auto-Reload an toàn:** Không gây vòng lặp reload vô hạn; luôn kèm nút tải lại thủ công và thông tin Hotline/Zalo `0901 577 993`.
