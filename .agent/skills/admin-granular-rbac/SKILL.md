---
name: admin-granular-rbac
description: Quy chuẩn thiết kế và triển khai hệ thống Phân Quyền Theo Phân Hệ (Granular Role-Based Access Control) cho khu vực quản trị /admin của plusmoments.vn. Sử dụng khi xây dựng hoặc nâng cấp mô hình 7 vai trò (ADMIN tổng + 6 nhóm quyền EDITOR: HOMEPAGE, ALBUMS, PACKAGES, BLOG, INVITATIONS, CONTACT), bảo mật 2 lớp (Sidebar UI Filtering + Server Route & API Guard requirePermission trả HTTP 403), trang 403 thân thiện và giao diện cấp quyền nhanh bằng Preset 6 vai trò kèm nút Copy Thông Tin Đăng Nhập tại /admin/users.
---

# Admin Granular RBAC — Module-Based Team Access Control (`plusmoments.vn`)

Skill này chuẩn hóa toàn bộ kiến trúc phân quyền chi tiết theo từng phân hệ công việc trong khu vực quản trị **`/admin`** của **PlusMoments Wedding Pictures & Films (`plusmoments.vn`)**, tối ưu cho đội ngũ vận hành **7 người** (1 Quản trị viên tổng + 6 thành viên chuyên trách 6 phân hệ).

---

## 1. Kiến Trúc 7 Vai Trò & Mã Quyền Chuẩn (Permission Architecture)

Mở rộng an toàn trên model `User` trong `prisma/schema.prisma` bằng trường mảng quyền **`permissions String[] @default([])`** (không phá vỡ tài khoản `SUPER_ADMIN` / `ADMIN` hiện có).

### 1.1. Vai Trò `SUPER_ADMIN` & `ADMIN` (Quản Trị Viên Tổng)
- **Toàn quyền truy cập** toàn bộ các trang `/admin/*` và mọi API `/api/admin/*`.
- Độc quyền quản lý các phân hệ nhạy cảm: **Quản trị người dùng (`/admin/users`)**, **Cài đặt & Tracking SEO (`/admin/settings`)** (bao gồm Google Service Account JSON, mã Tracking Ads/Pixel), **Kiểm tra Google Index (`/admin/seo-index`)**, **Auto-Post Fanpage (`/admin/social-autopilot`)** (Facebook Token) và **Cấu hình thông báo (`/admin/notifications`)**.

### 1.2. Vai Trò `EDITOR` (Thành Viên Nhóm 6 Người — Gắn Mảng `permissions: String[]`)
Mỗi tài khoản `EDITOR` được cấp **1 hoặc nhiều mã quyền** trong bộ **6 mã quyền chuẩn**:

| Mã Quyền (`PermissionKey`) | Tên Phân Hệ (Preset) | Các Trang Admin Được Phép | Các Nhóm API Tương Ứng |
| :--- | :--- | :--- | :--- |
| **`HOMEPAGE`** | **Trang Chủ** | `/admin/home` *(Quản lý Trang Chủ)*, `/admin/testimonials` *(Đánh Giá Dâu Rể)* | `/api/admin/home*`, `/api/admin/testimonials*` |
| **`ALBUMS`** | **Bộ Sưu Tập** | `/admin/albums`, `/admin/albums/*`, `/admin/proofing` *(Trả Ảnh Khách)* | `/api/admin/albums*`, `/api/admin/proofing*`, `/api/admin/drive*` |
| **`PACKAGES`** | **Gói Dịch Vụ** | `/admin/packages`, `/admin/orders` *(Đơn Hàng & Đặt Cọc)* | `/api/admin/packages*`, `/api/admin/addons*`, `/api/admin/faqs*`, `/api/admin/orders*` |
| **`BLOG`** | **Cẩm Nang Cưới** | `/admin/blog`, `/admin/blog/*` | `/api/admin/blog*`, `/api/admin/ai*` |
| **`INVITATIONS`** | **Thiệp Cưới Online** | `/admin/invitations` | `/api/admin/invitations*` |
| **`CONTACT`** | **Liên Hệ & Lịch** | `/admin/leads` *(Khách Hàng Leads)*, `/admin/calendar` *(Lịch Đỏ - Xanh)*, `/admin/locations` *(Studio & Chi Nhánh)* | `/api/admin/leads*`, `/api/admin/calendar*`, `/api/admin/locations*` |

### 1.3. Quyền Dùng Chung An Toàn Cho Mọi `EDITOR`
- **`/admin` (Tổng Quan Dashboard):** Được phép truy cập, nhưng **chỉ hiển thị các thẻ KPI & lối tắt truy cập nhanh thuộc đúng phân hệ trong `user.permissions`** (không lộ doanh thu tổng hoặc dữ liệu Leads/Đơn hàng của phân hệ khác nếu không có quyền).
- **`/admin/media` (Kho Lưu Trữ Media — Chế độ Read & Upload Only cho `EDITOR`):**
  - `EDITOR` được phép **Xem** thư viện ảnh, **Sao chép URL**, **Tạo thư mục mới** và **Upload ảnh mới** phục vụ bài viết/album/thiệp của mình.
  - **TUYỆT ĐỐI KHÓA đối với `EDITOR` (Bảo vệ 2 lớp UI + API):**
    - Không hiển thị nút Xóa ảnh, Xóa thư mục, checkbox chọn hàng loạt để xóa/tải, và nút Tải xuống / Download (cả trên lưới ảnh lẫn modal xem chi tiết).
    - Chặn tải ảnh gốc qua chuột phải (`onContextMenu={(e) => e.preventDefault()}`) và `draggable={false}` trên toàn bộ khung xem trước ảnh của `EDITOR`.
    - Toàn bộ API xóa/tải Media (`/api/admin/media/**/route.ts` `DELETE`, `bulk-delete`, `download`, `folder-download`, `deduplicate`) bắt buộc kiểm tra `requireMediaAdminAction()` và trả HTTP **`403`** (`"Chỉ Quản trị tổng mới có quyền xóa hoặc tải tài nguyên gốc"`) nếu không phải `ADMIN`/`SUPER_ADMIN`.

### 1.4. Vùng Cấm Tuyệt Đối Với `EDITOR` (Strict Admin-Only Zones)
Bất kỳ tài khoản nào có vai trò `EDITOR` (hoặc `USER`) đều **tuyệt đối bị chặn** ở cả giao diện lẫn API đối với các khu vực sau:
- `/admin/users` và `/api/admin/users*` *(Quản trị người dùng & phân quyền)*
- `/admin/settings` (và `/admin/settings/*`), `/api/admin/settings*`, `/api/admin/backup*` *(Cài đặt hệ thống, Tracking SEO, Service Account JSON, Thanh toán)*
- `/admin/seo-index` và `/api/admin/seo-index*` *(Kiểm tra Google Index & ép Index)*
- `/admin/social-autopilot` và `/api/admin/social*` *(Auto-Post Fanpage & Facebook Access Token)*
- `/admin/notifications` và `/api/admin/email*` *(Cấu hình SMTP / Thông báo)*
- `/admin/google-ads-guide` *(Dành riêng `SUPER_ADMIN`)*

---

## 2. Bảo Mật 2 Lớp (Defense-in-Depth: UI Filtering + Server & API Guard)

Tạo nguồn chân lý duy nhất (Single Source of Truth) tại **`src/lib/rbac.ts`** để chia sẻ đồng nhất giữa Sidebar, Admin Layout và toàn bộ API routes:

```ts
export type AdminPermission =
  | 'HOMEPAGE'
  | 'ALBUMS'
  | 'PACKAGES'
  | 'BLOG'
  | 'INVITATIONS'
  | 'CONTACT';

export const ALL_PERMISSIONS: AdminPermission[] = [
  'HOMEPAGE',
  'ALBUMS',
  'PACKAGES',
  'BLOG',
  'INVITATIONS',
  'CONTACT',
];

export interface RbacUser {
  id: string;
  role: string; // 'SUPER_ADMIN' | 'ADMIN' | 'EDITOR' | 'USER'
  permissions?: string[];
}

export function isFullAdmin(user?: RbacUser | null): boolean {
  return user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';
}

export function hasPermission(
  user: RbacUser | null | undefined,
  required: AdminPermission | 'ADMIN_ONLY' | 'SHARED'
): boolean {
  if (!user) return false;
  if (isFullAdmin(user)) return true;
  if (required === 'SHARED') return true;
  if (required === 'ADMIN_ONLY') return false;
  return Array.isArray(user.permissions) && user.permissions.includes(required);
}
```

### 2.1. Lớp 1 — Lọc Giao Diện Sidebar & Dashboard
- **`AdminSidebar.tsx`:** Đọc `role` + `permissions` từ `/api/auth/me` (hoặc session props); ẩn hoàn toàn mọi mục menu mà `hasPermission(user, item.permission)` trả về `false`.
- **Dashboard `/admin`:** Chỉ render các thẻ truy cập nhanh và chỉ số thống kê thuộc các phân hệ thành viên được giao, giữ giao diện tập trung, gọn gàng, không gây phân tâm.

### 2.2. Lớp 2 — Server Layout Route Guard & API Route Guard (`403 Forbidden`)
- **Route Guard ở `src/app/admin/layout.tsx` (hoặc `AdminRouteGuard`):**
  - Đối chiếu `pathname` hiện tại với bảng ánh xạ route → quyền bắt buộc (`getRequiredPermissionForPath(pathname)`).
  - Nếu thành viên cố tình gõ trực tiếp URL ngoài phạm vi quyền (VD: `EDITOR` chỉ có quyền `BLOG` nhưng gõ `/admin/users` hoặc `/admin/orders`), chặn ngay trên Server và hiển thị màn hình **`403 — Bạn không có quyền truy cập phân hệ này`** với phong cách Quiet Luxury kèm nút **`Quay Về Phân Hệ Được Giao →`** (trỏ về trang đầu tiên trong `user.permissions`, fallback `/admin`).
- **API Guard `requirePermission(permission)` tại `src/lib/auth.ts`:**
  - Mọi API route `/api/admin/*` phải kiểm tra quyền bằng `await requirePermission('ALBUMS')` (hoặc `'ADMIN_ONLY'`).
  - Trả về HTTP **`401 Unauthorized`** nếu chưa đăng nhập, và HTTP **`403 Forbidden`** (`{ success: false, error: 'Bạn không có quyền thực hiện thao tác trên phân hệ này.' }`) nếu thiếu mã quyền tương ứng.

---

## 3. Công Cụ Cấp Tài Khoản Nhanh Cho Nhóm 7 Người (`/admin/users`)

Thiết kế trang **`/admin/users`** giúp Admin tổng thiết lập và bàn giao tài khoản cho 6 thành viên trong vòng 1 phút:

1. **Chọn Vai Trò & Preset 6 Phân Hệ Trực Quan:**
   - Khi tạo mới hoặc chỉnh sửa thành viên ở vai trò **`EDITOR`**, hiển thị **6 thẻ chọn Preset trực quan** (có thể chọn nhanh 1 Preset hoặc kết hợp nhiều ô checkbox):
     - `01. Trang Chủ` (`HOMEPAGE`) — Trang chủ & Đánh giá dâu rể
     - `02. Bộ Sưu Tập` (`ALBUMS`) — Album cưới & Trả ảnh khách
     - `03. Gói Dịch Vụ` (`PACKAGES`) — Bảng giá & Đơn hàng đặt cọc
     - `04. Cẩm Nang Cưới` (`BLOG`) — Bài viết Blog SEO
     - `05. Thiệp Cưới Online` (`INVITATIONS`) — Quản lý thiệp điện tử
     - `06. Liên Hệ & Lịch` (`CONTACT`) — Leads, Lịch Đỏ–Xanh & Chi nhánh
2. **Hiển Thị Huy Hiệu Phân Hệ Trên Bảng Thành Viên:**
   - Mỗi dòng thành viên hiện rõ vai trò (`Quản Trị Tổng` hoặc `Biên Tập Viên`) cùng danh sách huy hiệu các phân hệ đang nắm giữ.
3. **Tự Động Sinh Username & Email `@plusmoments.vn` Theo Tên Việt Nam (`generateUsernameFromFullName`):**
   - Quy tắc chuẩn: bỏ dấu tiếng Việt (`đ/Đ -> d`, chuẩn hóa NFD), chữ thường, lấy **Tên chính (từ cuối)** + **chữ cái đầu các từ đứng trước (Họ + Tên đệm)** theo thứ tự trái sang phải:
     - VD: `"Lê Nguyễn Minh Trung"` → `trunglnm` & `trunglnm@plusmoments.vn`; `"Dương Thị Kim Oanh"` → `oanhdtk` & `oanhdtk@plusmoments.vn`; `"Trương Thị Trâm Anh"` → `anhttt` & `anhttt@plusmoments.vn`.
   - Tự động điền vào ô Username & Email khi Admin gõ Họ & Tên; dùng cờ `isUsernameEdited` / `isEmailEdited` để tôn trọng chỉnh sửa thủ công và tự động kích hoạt lại nếu xóa trống.
   - Modal **Thêm Thành Viên Mới** giữ giao diện sạch tối giản: không đặt dòng phụ đề thừa dưới tiêu đề modal và không dùng chữ `placeholder` mẫu trên các ô input.
4. **Nút "Copy Thông Tin Đăng Nhập" Một Chạm:**
   - Sau khi tạo mới hoặc đặt lại mật khẩu cho thành viên, cung cấp nút **`Copy Thông Tin Đăng Nhập`** sao chép sẵn mẫu bàn giao chuyên nghiệp gửi qua Zalo/Email:
     ```text
     ✦ Tài khoản quản trị PlusMoments CMS
     • Đường dẫn đăng nhập: https://plusmoments.vn/admin/login
     • Tên đăng nhập: {username}
     • Mật khẩu tạm: {password}
     • Phân hệ phụ trách: {Danh sách tên phân hệ}
     (Vui lòng đổi mật khẩu sau lần đăng nhập đầu tiên)
     ```

---

## 4. Bắt Buộc Đổi Mật Khẩu Lần Đầu & Nhật Ký Đăng Nhập Độc Quyền (`trunglnm`)

1. **Bắt Buộc Đổi Mật Khẩu Lần Đầu (`mustChangePassword`):**
   - Mọi tài khoản mới tạo (và tài khoản vừa được Admin reset mật khẩu tạm) được gắn `mustChangePassword = true` (trừ Super Admin `trunglnm`).
   - Khi đăng nhập với `mustChangePassword === true`:
     - `src/app/admin/layout.tsx` khóa toàn bộ giao diện `/admin/*` bằng màn hình toàn trang **`Đổi Mật Khẩu Lần Đầu Để Kích Hoạt Tài Khoản`** (`ForceChangePasswordGate`, cũng có route riêng `/admin/change-password`).
     - Mọi API bảo vệ bởi `requirePermission(...)` đều trả HTTP **`403`** cho tới khi thành viên hoàn tất `POST /api/admin/change-password` (mật khẩu mới tối thiểu 8 ký tự, khác mật khẩu tạm, tự động làm mới JWT cookie và đưa thẳng vào phân hệ được giao).
2. **Nhật Ký Đăng Nhập (`LoginLog`) Độc Quyền Cho `trunglnm`:**
   - API đăng nhập (`/api/auth/login`) ghi log đầy đủ (`SUCCESS`, `FAILED_PASSWORD`, `USER_NOT_FOUND`, `BLOCKED`) kèm IP thực (`x-forwarded-for` / `x-real-ip`) và `user-agent`.
   - API `GET /api/admin/login-logs` và tab **`Nhật Ký Đăng Nhập`** trong `/admin/users` **chỉ mở duy nhất cho `username === "trunglnm"`**; mọi tài khoản khác (kể cả `ADMIN` phụ) bị trả HTTP **`403`** và hoàn toàn không thấy tab này.

---

## 5. Checklist Kiểm Duyệt Hệ Thống Phân Quyền `/admin` (RBAC QA)

- [ ] `User` trong `prisma/schema.prisma` có `permissions String[] @default([])` và JWT/Session hoặc `/api/auth/me` trả về đầy đủ `role` + `permissions`.
- [ ] `SUPER_ADMIN` / `ADMIN` giữ toàn quyền truy cập không bị gián đoạn; `EDITOR` chỉ thấy đúng các mục được cấp quyền + `/admin` + `/admin/media`.
- [ ] Truy cập trái phép trực tiếp qua URL trên `/admin/*` hiện trang **`403 — Bạn không có quyền truy cập phân hệ này`** kèm nút quay về phân hệ được giao.
- [ ] Mọi `/api/admin/*` đều chặn trái phép bằng `requirePermission(...)` và trả HTTP **`403`** chuẩn xác; 5 vùng cấm (`users`, `settings`, `seo-index`, `social-autopilot`, `notifications`) khóa cứng `ADMIN_ONLY`.
- [ ] Trang `/admin/users` hỗ trợ chọn Preset 6 phân hệ trực quan và có nút **Copy Thông Tin Đăng Nhập** hoạt động ổn định.
