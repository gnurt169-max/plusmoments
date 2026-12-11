# CHƯƠNG 3: ĐIỀU CHỈNH, PHÁT TRIỂN MỞ RỘNG VÀ INNOVATION (MỤC 6, 7, 8)

> *Ghi chú phương pháp trình bày: Tuân thủ chặt chẽ quy chuẩn học thuật Mục 10, toàn bộ 10 phân hệ thuộc 3 cụm chức năng lớn (Mục 6 — Yêu cầu mở rộng bắt buộc, Mục 7 — Giao diện & Nghiệp vụ chuyên sâu, Mục 8 — Innovation điểm cộng) đều được trình bày thống nhất theo đúng **11 tiểu mục tiêu chuẩn**: (1) Mô tả nghiệp vụ, (2) Yêu cầu, (3) Thiết kế, (4) Database Schema, (5) Luồng xử lý, (6) Source Code thực tế, (7) Giải thích code, (8) Minh họa Before, (9) Minh họa After, (10) Kết quả Testing, và (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng.*

---

## 3.1. Các chức năng mở rộng bắt buộc (Mục 6)

### 3.1.1. Tích hợp Cổng Thanh Toán Sandbox & Xác Thực Callback HMAC-SHA256

#### (1) Mô tả nghiệp vụ
Trong giao dịch dịch vụ cưới có giá trị hợp đồng cao (từ 10 đến 45 triệu đồng), thông lệ ngành là khách hàng đặt cọc giữ lịch ekip (30% hoặc thanh toán theo đợt) ngay sau khi chốt đơn. Phân hệ Thanh toán trên `plusmoments.vn` cho phép khách hàng lựa chọn linh hoạt giữa 4 phương thức: **VNPay Sandbox (`VNPAY_SANDBOX`)**, **MoMo Sandbox (`MOMO_SANDBOX`)**, **Chuyển khoản VietQR (`VIETQR`)**, và **Thanh toán trực tiếp tại Studio (`STUDIO_DIRECT`)**. Đặc biệt, chế độ Sandbox hỗ trợ mô phỏng đầy đủ 3 kịch bản kết quả giao dịch (**Thành công / Thất bại / Hủy giao dịch**) có ký xác thực mật mã **HMAC-SHA256** để kiểm chứng trọn vẹn vòng đời `Payment Request → Callback → Verify → Update Order → Receipt` ngay trong môi trường bảo vệ đồ án.

#### (2) Yêu cầu (Requirement)
- **Yêu cầu chức năng:** Sinh mã giao dịch duy nhất (`transactionId`), lưu trạng thái `PENDING`, gửi yêu cầu thanh toán có chữ ký số, xử lý callback trả về để cập nhật `Order.status` & `Order.paymentStatus` (`PAID`, `FAILED`, `CANCELLED`), lưu thời điểm `paidAt` và hiển thị biên lai điện tử.
- **Yêu cầu phi chức năng & bảo mật:** Chống giả mạo callback (Callback Forgery) bằng `HMAC-SHA256` so sánh hằng thời gian (`crypto.timingSafeEqual`), chống phát lại (Replay Attack) bằng cửa sổ thời gian hiệu lực TTL 30 phút.

#### (3) Thiết kế (UI/UX & Sequence Diagram)

```mermaid
sequenceDiagram
    actor User as Khách hàng
    participant UI as /thanh-toan/[orderCode]
    participant CreateAPI as POST /api/payment/sandbox/create
    participant CallbackAPI as POST /api/payment/sandbox/callback
    participant DB as PostgreSQL (Order)

    User->>UI: Chọn cổng (VNPay / MoMo / VietQR) & bấm mô phỏng kết quả
    UI->>CreateAPI: { orderCode, gateway }
    CreateAPI->>CreateAPI: Sinh transactionId + ký HMAC-SHA256(orderCode|txId|amount|gateway|ts)
    CreateAPI->>DB: Cập nhật Order (transactionId, paymentMethod, paymentStatus='PENDING')
    CreateAPI-->>UI: { paymentRequest: { orderCode, transactionId, amount, timestamp, signature } }
    UI->>CallbackAPI: POST Payment Response + signature + result ('SUCCESS'|'FAILED'|'CANCELLED')
    CallbackAPI->>CallbackAPI: verifySandboxSignature() (timingSafeEqual) + check TTL <= 30m
    alt Chữ ký hợp lệ
        CallbackAPI->>DB: Cập nhật Order.status & paymentStatus + paidAt
        CallbackAPI-->>UI: 200 OK + Biên lai điện tử
    else Chữ ký bị giả mạo / Hết hạn
        CallbackAPI-->>UI: 403 Forbidden (Từ chối cập nhật đơn)
    end
```

### Bảng 3.1: Đặc tả 4 phương thức thanh toán và vòng đời trạng thái giao dịch Sandbox

| Phương thức (`paymentMethod`) | Tiền tố `transactionId` | Trạng thái khởi tạo | Trạng thái sau Callback | Cơ chế đối soát |
| :--- | :---: | :---: | :---: | :--- |
| `VNPAY_SANDBOX` | `VNP-...` | `PENDING` | `PAID` / `FAILED` / `CANCELLED` | Ký & xác thực HMAC-SHA256 + TTL 30 phút |
| `MOMO_SANDBOX` | `MOMO-...` | `PENDING` | `PAID` / `FAILED` / `CANCELLED` | Ký & xác thực HMAC-SHA256 + TTL 30 phút |
| `VIETQR` | `VQR-...` | `PENDING` | `PAID` (Webhook/Sandbox) | Mã QR động theo `orderCode` + đối soát tự động |
| `STUDIO_DIRECT` | — | `PENDING` | `PAID` (Admin xác nhận) | Khách đến trực tiếp Studio ký hợp đồng & đặt cọc |

#### (4) Database Schema
Sử dụng trực tiếp các trường giao dịch trên bảng `Order` trong `prisma/schema.prisma`:
- `orderCode String @unique`, `totalAmount Int`, `paymentMethod String`, `paymentStatus String @default("PENDING")`, `transactionId String?`, `paidAt DateTime?`, `status OrderStatus @default(PENDING)`.

#### (5) Luồng xử lý (Flow)
1. Sau khi tạo đơn tại `/checkout`, hệ thống chuyển hướng sang `/thanh-toan/[orderCode]`.
2. Khi khách bấm thanh toán Sandbox, Frontend gọi `POST /api/payment/sandbox/create` → Server truy vấn `Order` từ PostgreSQL, sinh `transactionId`, ký chuỗi `orderCode|transactionId|amount|gateway|timestamp` bằng khóa bí mật `PAYMENT_SANDBOX_SECRET` và trả về `paymentRequest`.
3. Callback `POST /api/payment/sandbox/callback` nhận lại payload cùng kết quả mô phỏng, gọi `verifySandboxSignature()` kiểm tra chữ ký và hạn 30 phút. Nếu hợp lệ mới cho phép cập nhật `Order` trong PostgreSQL và trả về biên lai xác nhận.

#### (6) Trích đoạn Source Code thực tế (`src/lib/payment-sandbox.ts`)

```typescript
import crypto from 'crypto';

export type SandboxGateway = 'VNPAY_SANDBOX' | 'MOMO_SANDBOX' | 'VIETQR';
export type SandboxResult = 'SUCCESS' | 'FAILED' | 'CANCELLED';

function getSandboxSecret(): string {
  return (
    process.env.PAYMENT_SANDBOX_SECRET ||
    process.env.JWT_SECRET ||
    'plusmoments-sandbox-hmac-secret-2026'
  );
}

export function generateSandboxTransactionId(gateway: SandboxGateway): string {
  const prefix =
    gateway === 'VNPAY_SANDBOX' ? 'VNP' : gateway === 'MOMO_SANDBOX' ? 'MOMO' : 'VQR';
  const ts = Date.now().toString().slice(-8);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

export function signSandboxPayload(params: {
  orderCode: string;
  transactionId: string;
  amount: number;
  gateway: string;
  timestamp: number;
}): string {
  const raw = `${params.orderCode}|${params.transactionId}|${params.amount}|${params.gateway}|${params.timestamp}`;
  return crypto.createHmac('sha256', getSandboxSecret()).update(raw).digest('hex');
}

export function verifySandboxSignature(
  params: {
    orderCode: string;
    transactionId: string;
    amount: number;
    gateway: string;
    timestamp: number;
  },
  signature: string
): boolean {
  if (!signature || typeof signature !== 'string') return false;
  const expected = signSandboxPayload(params);
  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
```

#### (7) Giải thích chi tiết từng khối code
- **`generateSandboxTransactionId()`**: Tạo mã giao dịch có tiền tố theo từng cổng (`VNP-`, `MOMO-`, `VQR-`) kết hợp 8 chữ số cuối timestamp và 6 ký tự ngẫu nhiên từ `crypto.randomBytes(3)`, tránh hoàn toàn trùng lặp mã giao dịch.
- **`signSandboxPayload()`**: Ghép 5 trường cốt lõi (`orderCode`, `transactionId`, `amount`, `gateway`, `timestamp`) bằng dấu phân cách `|` rồi băm bằng thuật toán `HMAC-SHA256` sử dụng khóa bí mật trong biến môi trường. Bất kỳ hành vi sửa đổi số tiền `amount` hay mã đơn `orderCode` nào đều làm thay đổi hoàn toàn chữ ký.
- **`verifySandboxSignature()`**: So sánh hai buffer chữ ký bằng `crypto.timingSafeEqual()` thay vì toán tử `===` nhằm triệt tiêu lỗ hổng tấn công kênh phụ theo thời gian (Timing Attack).

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.1: (Before) Màn hình thanh toán ban đầu chỉ hiển thị chuyển khoản thủ công không có Sandbox Callback]**
> - **Đường dẫn trang cần chụp:** Phiên bản trước nâng cấp hoặc khu vực chỉ có ảnh QR tĩnh trên trang thanh toán (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện hạn chế trước đây: khách hàng chỉ thấy số tài khoản ngân hàng tĩnh, không có mã giao dịch `transactionId`, không có nút mô phỏng VNPay/MoMo và không tự cập nhật trạng thái đơn. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.1 (Before): Màn hình thanh toán cơ bản trước khi tích hợp Cổng Thanh Toán Sandbox HMAC-SHA256.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.2: (After) Giao diện thanh toán tích hợp VNPay/MoMo Sandbox, VietQR và 3 nút mô phỏng kết quả]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thanh-toan/[orderCode]` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Mở một đơn hàng vừa tạo ở trạng thái `PENDING`, hiển thị rõ lựa chọn cổng VNPay/MoMo Sandbox, mã QR VietQR và 3 nút kịch bản (*✓ Thanh Toán Thành Công*, *✕ Mô Phỏng Thất Bại*, *⊘ Hủy Giao Dịch*). Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.2 (After): Giao diện cổng thanh toán Sandbox hỗ trợ 3 kịch bản kiểm thử trực tiếp.*

> **[CHÈN HÌNH 3.3: (After) Biên lai xác nhận giao dịch thành công kèm mã `transactionId` và chữ ký xác thực]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thanh-toan/[orderCode]` sau khi bấm **✓ Thanh Toán Thành Công**.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị trạng thái `ĐÃ THANH TOÁN (PAID)`, mã giao dịch `VNP-...` / `MOMO-...`, thời gian thanh toán `paidAt` và nút xem đơn trong `/tai-khoan`.
> - **Ghi chú phân tích dưới hình:** *Hình 3.3 (After): Biên lai xác nhận thanh toán thành công sau khi callback xác thực HMAC-SHA256 hợp lệ.*

#### (10) Kết quả Testing
- **TC-06 (Thành công):** Tạo đơn `PM-...`, bấm *Thanh Toán Thành Công* → HTTP `200`, DB cập nhật `status = 'PAID'`, `paidAt` có giá trị, hiển thị biên lai (**PASS**).
- **TC-07 (Thất bại / Hủy):** Bấm *Mô Phỏng Thất Bại* / *Hủy Giao Dịch* → DB cập nhật `FAILED` / `CANCELLED`, hiển thị thông báo rõ ràng và nút thử lại (**PASS**).
- **TC-08 (Bảo mật giả mạo chữ ký):** Gửi `POST /api/payment/sandbox/callback` qua cURL/Postman với `signature: "fake123"` → Server trả HTTP `403 Forbidden`, đơn hàng giữ nguyên `PENDING` (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý khung cấu trúc hàm tạo và xác thực HMAC-SHA256 bằng module `crypto` chuẩn của Node.js.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 2 trực tiếp bổ sung kiểm tra độ dài buffer `a.length !== b.length` trước khi gọi `crypto.timingSafeEqual` (tránh lỗi crash `ERR_CRYPTO_TIMING_SAFE_EQUAL_LENGTH` khi attacker truyền chữ ký không phải chuỗi hex hợp lệ), thêm cơ chế hết hạn TTL 30 phút và kiểm thử thực tế với Postman bằng chữ ký giả mạo.

---

### 3.1.2. Quản lý Vận Chuyển Ấn Phẩm & Phụ Phí Di Chuyển Ngoại Cảnh (Shipping / Delivery)

#### (1) Mô tả nghiệp vụ
Khác với website bán hàng vật lý thông thường, dịch vụ cưới có hai yếu tố logistics song song: (1) **Phụ phí di chuyển ekip & thiết bị** theo khoảng cách địa lý (nội thành TP.HCM, ngoại thành, tỉnh lân cận hay ngoại cảnh Đà Lạt/Phú Quốc) và (2) **Tiến trình sản xuất – đóng gói – vận chuyển ấn phẩm cưới** (Album Photobook, ảnh cổng ép gỗ, hộp USB gỗ) đến tận tay dâu rể sau ngày chụp.

#### (2) Yêu cầu (Requirement)
- Tự động tính phụ phí theo 4 vùng địa lý ngay tại `/checkout` và xác thực lại ở phía server (`POST /api/checkout`).
- Lưu đầy đủ địa chỉ nhận ấn phẩm / địa điểm chụp (`shippingAddress`, `shippingProvince`, `shippingDistrict`, `shippingFee`) vào bảng `Order`.
- Đồng bộ tiến trình giao nhận 4 bước (`PREPARING → PRINTING_PACKING → SHIPPING → DELIVERED`) giữa Admin (`/admin/orders`) và Khách hàng (`/tai-khoan`).

#### (3) Thiết kế (UI/UX & Bảng biểu phí)

### Bảng 3.2: Bảng biểu phí vận chuyển ấn phẩm và phụ phí di chuyển ngoại cảnh 4 khu vực

| Khu vực địa lý (`province`) | Quận/Huyện & Tỉnh thành tiêu biểu | Phụ phí (`shippingFee`) | Nhãn hiển thị UI |
| :--- | :--- | :---: | :--- |
| **TP. Hồ Chí Minh (Nội thành)** | Quận 1, 3, 4, 5, 6, 7, 8, 10, 11, Phú Nhuận, Bình Thạnh, Tân Bình, Tân Phú, Gò Vấp | `0đ` | Miễn phí nội thành TP.HCM (`0đ`) |
| **TP. Hồ Chí Minh (Ngoại thành)** | TP. Thủ Đức, Quận 12, Bình Tân, Bình Chánh, Nhà Bè, Hóc Môn, Củ Chi, Cần Giờ | `+300.000đ` | Ngoại thành TP.HCM (`+300.000đ`) |
| **Tỉnh lân cận** | Đồng Nai (Biên Hòa), Bình Dương (Thủ Dầu Một, Dĩ An), Long An, Vũng Tàu, Tây Ninh | `+800.000đ` | Tỉnh lân cận (`+800.000đ`) |
| **Ngoại cảnh / Toàn quốc** | Đà Lạt, Phú Quốc, Đà Nẵng / Hội An, Nha Trang, Hà Nội và tỉnh thành khác | `+1.500.000đ` | Ngoại cảnh / Toàn quốc (`+1.500.000đ`) |

#### (4) Database Schema
- Enum `DeliveryStatus`: `PREPARING`, `PRINTING_PACKING`, `SHIPPING`, `DELIVERED`.
- Trường trong `Order`: `shippingFee Int @default(0)`, `shippingAddress String?`, `deliveryStatus DeliveryStatus @default(PREPARING)`.

#### (5) Luồng xử lý (Flow)
Tại `/checkout`, khi khách chọn `province` và `district`, hàm `calculateShippingFee(province)` lập tức trả về mức phí tương ứng và cộng vào `totalAmount = subtotal - discountAmount + shippingFee`. Khi submit, `POST /api/checkout` tự gọi lại `calculateShippingFee(province)` trên server (không tin số tiền client gửi). Sau khi đặt cọc, Admin cập nhật `deliveryStatus` tại `/admin/orders` (`PUT /api/admin/orders`), thanh tiến trình 4 bước trên `/tai-khoan` cập nhật theo thời gian thực.

#### (6) Trích đoạn Source Code thực tế (`src/lib/shipping.ts`)

```typescript
export function calculateShippingFee(province?: string | null): {
  fee: number;
  zoneLabel: string;
} {
  if (!province) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  const normalized = province.trim().toLowerCase();
  const matched = SHIPPING_ZONES.find(
    (z) => z.province.toLowerCase() === normalized
  );
  if (matched) {
    return { fee: matched.fee, zoneLabel: matched.label };
  }
  if (normalized.includes('nội thành')) {
    return { fee: 0, zoneLabel: SHIPPING_ZONES[0].label };
  }
  if (normalized.includes('ngoại thành')) {
    return { fee: 300_000, zoneLabel: SHIPPING_ZONES[1].label };
  }
  if (
    normalized.includes('đồng nai') ||
    normalized.includes('bình dương') ||
    normalized.includes('long an') ||
    normalized.includes('vũng tàu') ||
    normalized.includes('lân cận')
  ) {
    return { fee: 800_000, zoneLabel: SHIPPING_ZONES[2].label };
  }
  return { fee: 1_500_000, zoneLabel: SHIPPING_ZONES[3].label };
}
```

#### (7) Giải thích chi tiết từng khối code
- Hàm `calculateShippingFee` dùng chung cho cả Frontend (`/checkout`) và Backend (`POST /api/checkout`), bảo đảm kết quả tính phí hiển thị và lưu database khớp tuyệt đối 100%.
- Ngoài so khớp chính xác tên `province` trong hằng số `SHIPPING_ZONES`, hàm còn hỗ trợ đối sánh mờ theo từ khóa địa phương (`nội thành`, `ngoại thành`, `bình dương`, `đồng nai`...) giúp an toàn ngay cả khi dữ liệu nhập từ nhiều nguồn khác nhau.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.4: (Before) Form đặt lịch ban đầu chưa có lựa chọn khu vực địa lý và phụ phí di chuyển]**
> - **Đường dẫn trang cần chụp:** Khu vực tổng tiền trước khi bổ sung Shipping (hoặc chụp mô tả trạng thái chưa có dòng `Phí vận chuyển / Di chuyển`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy tổng tiền chỉ bằng giá gói, chưa có ô chọn Tỉnh/Thành phố, Quận/Huyện và không hiện tiến trình bàn giao ấn phẩm.
> - **Ghi chú phân tích dưới hình:** *Hình 3.4 (Before): Quy trình đặt dịch vụ trước khi tích hợp tính phụ phí khu vực và theo dõi giao nhận.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.5: (After) Giao diện chọn Tỉnh/Thành phố – Quận/Huyện tự động tính phụ phí 4 vùng tại `/checkout`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chọn khu vực *Ngoại cảnh / Tỉnh thành khác (Đà Lạt...)*, thể hiện dòng **Phí di chuyển & giao ấn phẩm: `+1.500.000đ`** tự động cộng vào Tổng dự toán. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.5 (After): Bộ tính phụ phí di chuyển & vận chuyển ấn phẩm tự động 4 khu vực tại `/checkout`.*

> **[CHÈN HÌNH 3.6: (After) Tiến trình bàn giao ấn phẩm 4 bước đồng bộ giữa `/admin/orders` và `/tai-khoan`]**
> - **Đường dẫn trang cần chụp:** Ghép song song màn hình `/admin/orders` (Admin đổi sang `Đang giao hàng`) và `/tai-khoan` (Khách thấy bước 3/4 sáng lên).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ 4 mốc `Chuẩn bị → In ấn / Đóng gói → Đang giao hàng → Đã bàn giao` khớp nhau 100%.
> - **Ghi chú phân tích dưới hình:** *Hình 3.6 (After): Đồng bộ trạng thái giao nhận ấn phẩm cưới theo thời gian thực giữa Admin và Khách hàng.*

#### (10) Kết quả Testing
- **TC-05 (Tính phí 4 vùng):** Đổi lần lượt từ Nội thành TP.HCM (`0đ`) → Ngoại thành (`+300k`) → Tỉnh lân cận (`+800k`) → Ngoại cảnh (`+1.500k`), tổng tiền cập nhật tức thì và lưu chính xác vào PostgreSQL (**PASS**).
- **TC-12 (Đồng bộ DeliveryStatus):** Admin chuyển trạng thái sang `SHIPPING` tại `/admin/orders`, khách tải lại `/tai-khoan` thấy tiến trình đạt bước 3/4 (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ lập danh sách nhanh các quận/huyện TP.HCM và tỉnh lân cận dưới dạng mảng TypeScript `SHIPPING_ZONES`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Nhóm tự định nghĩa bậc giá sát thực tế chi phí di chuyển ekip cưới tại TP.HCM, tự thiết kế enum `DeliveryStatus` 4 giai đoạn hậu kỳ/bàn giao đặc thù ngành cưới và chạy `prisma db push` + kiểm thử đối chiếu server-side.

---

### 3.1.3. Hệ thống Khuyến Mãi & Mã Giảm Giá Có Điều Kiện (Voucher Engine)

#### (1) Mô tả nghiệp vụ
Để hỗ trợ các chiến dịch kích cầu mùa cưới (Early Bird, ưu đãi cặp đôi mới, ưu đãi gói VIP), hệ thống triển khai **Voucher Engine** chuẩn Thương mại điện tử: hỗ trợ cả hai loại giảm giá là **giảm theo phần trăm có trần tối đa (`PERCENT` + `maxDiscountAmount`)** và **giảm số tiền cố định (`FIXED`)**, đi kèm bộ kiểm tra **6 tầng điều kiện** chặt chẽ và giao diện quản trị CRUD tại `/admin/vouchers`.

#### (2) Yêu cầu (Requirement)
- Kiểm tra tuần tự 6 điều kiện: (1) Tồn tại mã, (2) Đang kích hoạt `isActive`, (3) Trong thời hạn `[startDate, endDate]`, (4) Còn lượt sử dụng `usedCount < usageLimit`, (5) Đạt đơn tối thiểu `subtotal >= minOrderAmount`, (6) Khớp nhóm dịch vụ `applicableTo`.
- Đảm bảo tính nguyên tử (Atomicity): khi tạo đơn thành công tại `POST /api/checkout`, việc tạo `Order` và tăng `Voucher.usedCount += 1` phải nằm trong cùng một `prisma.$transaction`, tránh vượt quá giới hạn lượt dùng khi có nhiều khách đặt đồng thời.

#### (3) Thiết kế (Quy tắc 6 tầng & Dữ liệu kiểm thử mẫu)

### Bảng 3.3: Quy tắc kiểm tra 6 tầng điều kiện của Voucher Engine và dữ liệu seed mẫu

| Mã Voucher (`code`) | Loại giảm (`discountType`) | Giá trị & Trần giảm | Đơn tối thiểu | Thời hạn & Trạng thái | Mục đích nghiệp vụ / Kiểm thử |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **`WELCOME10`** | `PERCENT` | `10%` (tối đa `2.000.000đ`) | `5.000.000đ` | Còn hạn, `isActive: true` | Test giảm % hợp lệ và test biên trần giảm `maxDiscountAmount`. |
| **`VIPWEDDING`** | `FIXED` | `1.500.000đ` | `15.000.000đ` | Còn hạn, `isActive: true` | Test giảm cố định và test biên không đạt đơn tối thiểu (`minOrderAmount`). |
| **`EXPIRED2025`** | `PERCENT` | `15%` | `0đ` | Hết hạn `31/12/2025` | Test kịch bản lỗi mã hết hạn (`400 Bad Request`). |

#### (4) Database Schema
- Enum `VoucherDiscountType`: `PERCENT`, `FIXED`.
- Model `Voucher`: `id`, `code @unique`, `description`, `discountType`, `discountValue`, `minOrderAmount`, `maxDiscountAmount`, `startDate`, `endDate`, `usageLimit`, `usedCount`, `applicableTo`, `isActive`.

#### (5) Luồng xử lý (Flow)
Khách nhập mã tại `/checkout` → gọi `POST /api/vouchers/validate` với `{ code, subtotal, categories }` → hàm `validateVoucherCode()` chạy qua 6 tầng kiểm tra và trả về `{ valid, discountAmount, finalSubtotal }` hoặc thông báo lỗi tiếng Việt tường minh. Khi bấm chốt đơn, `POST /api/checkout` gọi lại `validateVoucherCode()` lần 2 trên server để chống gian lận rồi ghi `voucherId`, `voucherCode`, `discountAmount` vào `Order` và tăng `usedCount` trong `prisma.$transaction`.

#### (6) Trích đoạn Source Code thực tế (`src/lib/voucher.ts`)

```typescript
export async function validateVoucherCode(params: {
  code: string;
  subtotal: number;
  categories?: string[];
}): Promise<VoucherValidationResult> {
  const cleanCode = String(params.code || '').trim().toUpperCase();
  const subtotal = Math.max(0, Math.floor(Number(params.subtotal) || 0));

  const voucher = await prisma.voucher.findUnique({ where: { code: cleanCode } });
  if (!voucher) {
    return { valid: false, error: `Mã giảm giá "${cleanCode}" không tồn tại trong hệ thống.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (!voucher.isActive) {
    return { valid: false, error: `Mã "${cleanCode}" hiện đang tạm ngưng áp dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  const now = new Date();
  if (now < voucher.startDate) {
    return { valid: false, error: `Mã "${cleanCode}" chưa đến thời gian áp dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (now > voucher.endDate) {
    return { valid: false, error: `Mã "${cleanCode}" đã hết hạn sử dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (voucher.usageLimit > 0 && voucher.usedCount >= voucher.usageLimit) {
    return { valid: false, error: `Mã "${cleanCode}" đã hết lượt sử dụng.`, discountAmount: 0, finalSubtotal: subtotal };
  }
  if (voucher.minOrderAmount > 0 && subtotal < voucher.minOrderAmount) {
    const formattedMin = new Intl.NumberFormat('vi-VN').format(voucher.minOrderAmount);
    return { valid: false, error: `Mã "${cleanCode}" chỉ áp dụng cho đơn từ ${formattedMin}đ trở lên.`, discountAmount: 0, finalSubtotal: subtotal };
  }

  let discountAmount =
    voucher.discountType === 'PERCENT'
      ? Math.floor((subtotal * voucher.discountValue) / 100)
      : voucher.discountValue;

  if (voucher.maxDiscountAmount && voucher.maxDiscountAmount > 0) {
    discountAmount = Math.min(discountAmount, voucher.maxDiscountAmount);
  }
  discountAmount = Math.min(discountAmount, subtotal);

  return { valid: true, voucher, discountAmount, finalSubtotal: Math.max(0, subtotal - discountAmount) };
}
```

#### (7) Giải thích chi tiết từng khối code
- Mọi mã nhập vào được chuẩn hóa `trim().toUpperCase()` giúp khách gõ `welcome10` hay `WELCOME10` đều khớp chính xác.
- Thứ tự kiểm tra tuân thủ nguyên tắc *Fail-Fast* (kiểm tra tồn tại → trạng thái bật/tắt → thời gian hiệu lực → giới hạn lượt → đơn tối thiểu → phạm vi áp dụng) để trả về thông điệp lỗi rõ nguyên nhân nhất cho người dùng.
- Phép chặn kép `Math.min(discountAmount, voucher.maxDiscountAmount)` và `Math.min(discountAmount, subtotal)` bảo đảm số tiền giảm không bao giờ vượt trần quy định hoặc làm âm tổng giá trị đơn hàng.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.7: (Before) Giao diện Checkout chưa có ô áp mã giảm giá và quản trị Voucher]**
> - **Đường dẫn trang cần chụp:** Trạng thái Checkout ban đầu trước khi tích hợp Voucher (hoặc bảng tổng kết chưa có dòng `Giảm giá Voucher`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Minh họa thiếu vắng công cụ nhập mã ưu đãi tự động.
> - **Ghi chú phân tích dưới hình:** *Hình 3.7 (Before): Màn hình đặt dịch vụ trước khi xây dựng Voucher Engine.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.8: (After) Áp dụng thành công mã `WELCOME10` và cảnh báo lỗi chi tiết với mã `EXPIRED2025`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Ghép 2 trạng thái: (a) Nhập `WELCOME10` hiện huy hiệu xanh giảm `-1.200.000đ` và cập nhật tổng tiền; (b) Nhập `EXPIRED2025` hiện cảnh báo đỏ *"Mã EXPIRED2025 đã hết hạn sử dụng"*. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.8 (After): Trải nghiệm kiểm tra và áp dụng mã giảm giá có điều kiện tại `/checkout`.*

> **[CHÈN HÌNH 3.9: (After) Trang quản trị CRUD Mã giảm giá `/admin/vouchers` với bộ đếm lượt sử dụng thực tế]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin/vouchers` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị danh sách 3 mã (`WELCOME10`, `VIPWEDDING`, `EXPIRED2025`), cột số lượt đã dùng (`usedCount / usageLimit`), trạng thái kích hoạt và form tạo mã mới.
> - **Ghi chú phân tích dưới hình:** *Hình 3.9 (After): Giao diện quản trị CRUD Voucher tại `/admin/vouchers`.*

#### (10) Kết quả Testing
- **TC-01 (`WELCOME10` trên đơn 12tr):** Giảm đúng `1.200.000đ` (**PASS**).
- **TC-02 (Trần giảm trên đơn 30tr):** 10% là 3tr nhưng bị chặn trần đúng `2.000.000đ` (**PASS**).
- **TC-03 (`VIPWEDDING` trên đơn 12tr < 15tr):** HTTP `400`, báo lỗi đơn tối thiểu 15.000.000đ (**PASS**).
- **TC-04 (`EXPIRED2025`):** HTTP `400`, báo lỗi hết hạn sử dụng (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ viết nhanh khung API CRUD `/api/admin/vouchers` và script seed 3 mã mẫu `scripts/seed-vouchers.mjs`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 2 trực tiếp đưa thao tác tăng `usedCount` vào `prisma.$transaction` trong `POST /api/checkout` để phòng chống race condition, đồng thời bổ sung lớp chặn `Math.min(discountAmount, subtotal)` tránh trường hợp đơn nhỏ hơn mức giảm cố định gây âm tiền.

---

### 3.1.4. Hệ thống Quản Trị & Dashboard Thống Kê Kinh Doanh (Admin KPI & Charts + RBAC)

#### (1) Mô tả nghiệp vụ
Để ban quản trị Studio nắm bắt tức thì sức khỏe kinh doanh mà không cần xuất Excel thủ công, hệ thống xây dựng bảng điều khiển tập trung tại `/admin` gồm **6 thẻ KPI cốt lõi**, **2 biểu đồ phân tích doanh thu & tỷ trọng gói bán chạy**, khối **Innovation & Omnichannel Metrics**, đi kèm mô hình phân quyền chi tiết **7 vai trò RBAC** (1 `ADMIN` tổng + 6 nhóm quyền `EDITOR` theo từng phân hệ).

#### (2) Yêu cầu (Requirement)
- Thống kê 100% từ dữ liệu thực trên PostgreSQL: Doanh thu đã thanh toán (`PAID`/`COMPLETED`), Tổng đơn hàng & đơn chờ xử lý, Gói dịch vụ bán chạy nhất, Tổng khách hàng/Leads, Lượt xem/RSVP Thiệp cưới, và Số Voucher đang chạy.
- Hiển thị biểu đồ cột kép **Doanh thu & Số đơn 6 tháng gần nhất** và **Phân bổ tỷ lệ 6 trạng thái đơn hàng**.
- Bảo vệ 2 lớp RBAC: ẩn menu không có quyền trên Sidebar (`AdminSidebar.tsx`) và chặn trực tiếp mọi truy cập URL/API trái phép bằng `requirePermission()` trả HTTP `403 Forbidden`.

#### (3) Thiết kế (KPI & Ma trận phân quyền RBAC)

### Bảng 3.4: Danh mục 6 thẻ KPI, biểu đồ thống kê và ma trận 7 vai trò RBAC trong `/admin`

| Nhóm hiển thị / Vai trò | Nội dung chi tiết triển khai | Nguồn dữ liệu / Route bảo vệ |
| :--- | :--- | :--- |
| **6 Thẻ KPI Tổng quan** | (1) Doanh thu đã thanh toán, (2) Tổng đơn & Đơn chờ xử lý/bàn giao, (3) Top gói bán chạy nhất, (4) Khách hàng & Leads mới, (5) Thiệp cưới Online & RSVP, (6) Voucher đang hoạt động. | Truy vấn tổng hợp SSR trong `src/app/admin/page.tsx` (`Promise.all`) |
| **Biểu đồ phân tích** | Biểu đồ cột kép Doanh thu & Số đơn 6 tháng gần nhất + Thanh tiến độ tỷ trọng 6 trạng thái đơn (`PENDING`, `PAID`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `CANCELLED`). | `src/components/admin/AdminAnalyticsCharts.tsx` |
| **RBAC 7 Vai trò** | `ADMIN` (toàn quyền) + 6 nhóm `EDITOR`: `HOMEPAGE`, `ALBUMS`, `PACKAGES`, `BLOG`, `INVITATIONS`, `CONTACT`. | `src/lib/rbac.ts`, `src/components/admin/AdminSidebar.tsx` |

#### (4) Database Schema
Tổng hợp truy vấn chéo trên các bảng `Order`, `ServicePackage`, `Customer`, `LeadBooking`, `Voucher`, `WeddingInvitation`, `InvitationRsvp`, `BlogPost`, `ScheduledSocialPost`, `AdminUser`, `LoginLog`.

#### (5) Luồng xử lý (Flow)
Khi Quản trị viên truy cập `/admin`, Server Component `src/app/admin/page.tsx` kiểm tra phiên `pm_admin_session` (JWT HS256), chạy song song nhóm truy vấn `Promise.all` qua Prisma để tính KPI, nhóm doanh thu theo 6 tháng gần nhất (theo múi giờ Việt Nam), đếm top gói bán chạy từ `Order.items` và truyền xuống `AdminAnalyticsCharts` để render biểu đồ tương tác.

#### (6) Trích đoạn Source Code thực tế (`src/lib/rbac.ts` & `src/app/admin/page.tsx`)

```typescript
// Trích đoạn kiểm tra quyền 2 lớp RBAC tại Server Route & API
export async function requirePermission(permission: AdminPermission) {
  const session = await getAdminSession();
  if (!session) {
    return { ok: false as const, status: 401, error: 'Chưa đăng nhập quản trị.' };
  }
  if (session.role === 'ADMIN') {
    return { ok: true as const, session };
  }
  const perms = Array.isArray(session.permissions) ? session.permissions : [];
  if (!perms.includes(permission)) {
    return {
      ok: false as const,
      status: 403,
      error: `Tài khoản không có quyền truy cập phân hệ ${permission}.`,
    };
  }
  return { ok: true as const, session };
}
```

#### (7) Giải thích chi tiết từng khối code
- `requirePermission()` là chốt chặn bảo mật phía máy chủ cho toàn bộ API `/api/admin/*`. Ngay cả khi nhân viên có vai trò `EDITOR_BLOG` cố tình gọi thẳng `GET /api/admin/orders` hoặc `DELETE /api/admin/vouchers` bằng Postman, hệ thống vẫn trả về HTTP `403 Forbidden`.
- Trong `src/app/admin/page.tsx`, việc gom toàn bộ truy vấn thống kê vào `Promise.all` giúp giảm thời gian tải trang Dashboard xuống dưới 300ms thay vì chạy tuần tự từng câu lệnh SQL.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.10: (Before) Trang quản trị ban đầu chỉ có danh sách số liệu tĩnh dạng văn bản]**
> - **Đường dẫn trang cần chụp:** Mô tả hoặc chụp giao diện bảng danh sách đơn thuần chưa có 6 thẻ KPI và biểu đồ cột 6 tháng.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện sự thiếu trực quan khi chưa có biểu đồ doanh thu và phân bổ trạng thái đơn.
> - **Ghi chú phân tích dưới hình:** *Hình 3.10 (Before): Khu vực quản trị trước khi nâng cấp Dashboard KPI và Biểu đồ phân tích.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.11: (After) Bảng điều khiển `/admin` với 6 thẻ KPI tổng quan và thanh điều hướng phân quyền RBAC]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chụp phần trên của Dashboard hiển thị đầy đủ 6 thẻ KPI (Doanh thu, Đơn hàng, Gói bán chạy, Khách hàng, Thiệp cưới, Voucher) và thanh Sidebar bên trái. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.11 (After): Bảng điều khiển quản trị `/admin` với 6 thẻ KPI trực quan.*

> **[CHÈN HÌNH 3.12: (After) Biểu đồ cột kép Doanh thu & Đơn hàng 6 tháng cùng Top gói bán chạy nhất]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin` (cuộn xuống khu vực biểu đồ, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ biểu đồ cột kép 6 tháng, bảng xếp hạng Top gói bán chạy và thanh tỷ lệ 6 trạng thái đơn hàng.
> - **Ghi chú phân tích dưới hình:** *Hình 3.12 (After): Biểu đồ phân tích doanh thu 6 tháng, Top gói bán chạy và phân bổ trạng thái đơn.*

#### (10) Kết quả Testing
- **TC-29 (Dashboard KPI):** Tạo mới 1 đơn hàng và hoàn tất thanh toán Sandbox → tải lại `/admin`, thẻ Doanh thu và biểu đồ tháng hiện tại tự động tăng tương ứng chính xác đến từng đồng (**PASS**).
- **TC-35 (RBAC 403):** Đăng nhập tài khoản `EDITOR_BLOG`, truy cập `/admin/users` hoặc gọi `/api/admin/vouchers` → bị chặn HTTP `403 Forbidden` và hiển thị trang thông báo quyền thân thiện (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý bố cục responsive grid cho 6 thẻ KPI và biểu đồ SVG/CSS nhẹ không phụ thuộc thư viện nặng.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 4 trực tiếp viết logic tổng hợp doanh thu chỉ tính các đơn có `status IN ('PAID', 'IN_PROGRESS', 'COMPLETED')` (loại trừ đơn `CANCELLED` và `FAILED` để tránh ảo doanh thu) và kiểm tra đối khớp số liệu trực tiếp với PostgreSQL.

---

## 3.2. Yêu cầu giao diện và nghiệp vụ chuyên sâu (Mục 7)

### 3.2.1. Trang Chủ (Home) & Trang Chi Tiết Dịch Vụ (Product Detail)

#### (1) Mô tả nghiệp vụ
Trang chủ (`/`) là điểm chạm thương hiệu đầu tiên dẫn dắt cảm xúc cặp đôi theo phong cách tạp chí cưới cao cấp (*Quiet Luxury*), đồng thời tối ưu chuyển đổi bằng **Banner Sự Kiện Mùa Cưới có đồng hồ đếm ngược thời gian thực** (lấy trực tiếp từ `Voucher` đang kích hoạt) và khu vực **Gói Dịch Vụ Nổi Bật & Bán Chạy** hiển thị rõ giá niêm yết, giá gốc gạch ngang và huy hiệu `-X%` khi có khuyến mãi thật. Khi khách bấm vào từng gói để vào trang chi tiết (`/bang-gia/[slug]`), hệ thống trình bày đầy đủ hạng mục bàn giao, thư viện ảnh Lightbox, khối **Dịch vụ thường đặt cùng (Cross-Sell Add-ons)**, **Các gói liên quan** và **Hệ thống đánh giá 1–5 sao (`Review / Rating`)**.

#### (2) Yêu cầu (Requirement)
- Banner sự kiện mùa cưới lấy dữ liệu động từ PostgreSQL (`Voucher` còn hạn) kèm đồng hồ đếm ngược từng giây và nút sao chép mã 1 chạm.
- Thẻ `PackageCard` tự động tính `% giảm` bằng công thức $\text{Math.round}(((\text{originalPrice} - \text{price}) / \text{originalPrice}) \times 100)$ chỉ khi `originalPrice > price` (tuyệt đối không gán khuyến mãi giả).
- Trang `/bang-gia/[slug]` hiển thị điểm đánh giá trung bình, tổng số lượt đánh giá và cho phép khách gửi đánh giá 1–5 sao lưu trực tiếp vào bảng `PackageReview`.

#### (3) Thiết kế (UI/UX)
- Bảng màu chuẩn *Quiet Luxury*: nền kem lụa `#FAF7F2`, bề mặt cát ấm `#F3EDE4`, điểm nhấn vàng đồng Champagne `#A68256`, chữ than trầm `#1C1917`.
- Tâm lấy nét ảnh chân dung cưới cố định `object-[50%_18%]` giúp không bao giờ bị cắt đầu cô dâu chú rể trên mọi tỷ lệ khung hình.

#### (4) Database Schema
Truy vấn trực tiếp trên các bảng `ServicePackage`, `PackageAddon`, `PackageReview`, `Voucher`, `Album`, `BlogPost`, `Testimonial`.

#### (5) Luồng xử lý (Flow)
`src/app/(public)/page.tsx` (SSR) truy vấn `Voucher` nổi bật còn hạn và `ServicePackage` (`isActive: true`) truyền xuống `SeasonalEventBanner` và `PackageCard`. Tại `/bang-gia/[slug]/page.tsx`, Server Component tải chi tiết gói, 3 gói liên quan, danh sách `PackageAddon` và các `PackageReview` đã duyệt (`isApproved: true`); khi khách gửi đánh giá, Frontend gọi `POST /api/packages/[slug]/reviews` (validate bằng `Zod` + lọc XSS bằng `sanitizePlainText()`).

#### (6) Trích đoạn Source Code thực tế (`src/components/packages/PackageCard.tsx`)

```tsx
const hasDiscount =
  typeof pkg.originalPrice === 'number' && pkg.originalPrice > pkg.price;
const discountPercent = hasDiscount
  ? Math.round(((pkg.originalPrice! - pkg.price) / pkg.originalPrice!) * 100)
  : 0;

return (
  <div className="flex flex-col h-full bg-[#FDFBF7] border border-[#E7E0D6] rounded-xl overflow-hidden">
    <div className="relative aspect-[4/3] overflow-hidden">
      <img
        src={pkg.coverImage}
        alt={pkg.name}
        className="w-full h-full object-cover object-[50%_18%]"
      />
      {hasDiscount && discountPercent > 0 && (
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#8B2635] text-[#FAF7F2] text-xs font-semibold">
          -{discountPercent}%
        </span>
      )}
    </div>
    <div className="p-5 flex flex-col flex-1">
      <h3 className="font-serif text-xl text-[#1C1917]">{pkg.name}</h3>
      <div className="mt-2 flex items-baseline gap-2.5">
        <span className="text-lg font-bold text-[#A68256]">
          {formatVnd(pkg.price)}
        </span>
        {hasDiscount && (
          <span className="text-sm text-stone-400 line-through">
            {formatVnd(pkg.originalPrice!)}
          </span>
        )}
      </div>
    </div>
  </div>
);
```

#### (7) Giải thích chi tiết từng khối code
- Biến `hasDiscount` kiểm soát chặt điều kiện `pkg.originalPrice > pkg.price` nhằm tuân thủ nguyên tắc hiển thị minh bạch: chỉ khi Admin thiết lập giá gốc cao hơn giá bán thực tế thì huy hiệu `-X%` và giá gốc gạch ngang mới xuất hiện.
- Class `flex flex-col h-full` kết hợp `flex-1` giúp toàn bộ thẻ gói dịch vụ trên cùng một hàng luôn có chiều cao đồng đều, nút CTA căn thẳng tắp đáy thẻ.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.13: (Before) Trang chủ chưa có banner sự kiện đếm ngược và thẻ gói chưa hiện giá gốc gạch ngang]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang chủ trước khi nâng cấp Mục 7 (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khu vực đầu trang thiếu banner sự kiện có đồng hồ đếm ngược và thẻ gói chưa có nút tim Wishlist / huy hiệu `-X%`.
> - **Ghi chú phân tích dưới hình:** *Hình 3.13 (Before): Trang chủ và thẻ gói dịch vụ trước khi bổ sung Banner đếm ngược và huy hiệu giảm giá.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.14: (After) Banner sự kiện mùa cưới có đồng hồ đếm ngược lấy từ `Voucher` và nút copy mã 1 chạm]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị rõ `SeasonalEventBanner` với đồng hồ đếm ngược `Ngày : Giờ : Phút : Giây` chạy thực tế, mã `WELCOME10` và nút sao chép mã 1 chạm. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.14 (After): Banner sự kiện mùa cưới đếm ngược thời gian thực liên kết trực tiếp với bảng `Voucher`.*

> **[CHÈN HÌNH 3.15: (After) Trang chi tiết gói `/bang-gia/[slug]` với giá `-X%`, Cross-Sell Add-ons và Review 1–5 sao]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/bang-gia/luxury` (hoặc slug gói bất kỳ đang hoạt động, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị giá gói, nút *Thêm vào giỏ* & *Lưu yêu thích*, khối *Dịch vụ thường đặt cùng (Cross-Sell)* và khu vực đánh giá 1–5 sao kèm điểm trung bình.
> - **Ghi chú phân tích dưới hình:** *Hình 3.15 (After): Trang chi tiết gói dịch vụ `/bang-gia/[slug]` đầy đủ Cross-Sell Add-ons và Review 1–5 sao.*

#### (10) Kết quả Testing
- **TC-07 (Hiển thị giá & `% giảm`):** Gói có `originalPrice = 20.000.000`, `price = 18.000.000` hiển thị đúng huy hiệu `-10%` và giá gạch ngang; gói không có `originalPrice` chỉ hiển thị giá niêm yết (**PASS**).
- **TC-08 (Gửi Review 1–5 sao):** Khách gửi đánh giá 5 sao tại `/bang-gia/[slug]` → lưu bảng `PackageReview`, điểm trung bình tự động cập nhật ngay lập tức (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý logic bộ đếm `setInterval` an toàn tránh hydration mismatch trong Next.js SSR cho `SeasonalEventBanner`.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 tự viết điều kiện chỉ mount đồng hồ đếm ngược sau `useEffect` (`mounted === true`) để triệt tiêu cảnh báo Hydration của React 18 và kiểm tra trực tiếp trên Console trình duyệt.

---

### 3.2.2. Tìm Kiếm, Danh Mục & Bộ Lọc ≥ 05 Thuộc Tính Chuyên Biệt (Search & 6-Attribute Filter)

#### (1) Mô tả nghiệp vụ
Để vượt tiêu chuẩn tối thiểu 05 thuộc tính lọc của Mục 7, trang `/bang-gia` (`BespokePricingAtelier.tsx`) triển khai **bộ lọc kết hợp 06 thuộc tính đặc thù của ngành nhiếp ảnh cưới** song song với ô tìm kiếm từ khóa thời gian thực và bộ sắp xếp 3 tiêu chí (*Phổ biến nhất*, *Giá tăng dần*, *Giá giảm dần*).

#### (2) Yêu cầu (Requirement)
- Lọc đồng thời theo phép giao (`AND`) giữa từ khóa tìm kiếm và 6 thuộc tính chuyên biệt; hiển thị ngay số lượng gói khớp (`Tìm thấy X / Y gói dịch vụ`) và nút **Xóa bộ lọc** 1 chạm.
- Hỗ trợ vuốt ngang mượt mà trên màn hình di động (`overflow-x-auto no-scrollbar`) không vỡ dòng.

#### (3) Thiết kế (Đặc tả 6 thuộc tính lọc chuyên biệt)

### Bảng 3.5: Đặc tả 6 thuộc tính lọc chuyên biệt ngành cưới trên trang `/bang-gia`

| STT | Thuộc tính lọc | Các giá trị lựa chọn thực tế | Ý nghĩa nghiệp vụ với cô dâu chú rể |
| :-: | :--- | :--- | :--- |
| 1 | **Loại hình dịch vụ / Danh mục** | Tất cả, Phóng Sự Cưới, Pre-Wedding, Lễ Gia Tiên, Quay Phim Cưới | Chọn đúng loại hình lễ hoặc bộ ảnh cần thực hiện. |
| 2 | **Khoảng ngân sách** | `< 10 triệu`, `10 – 20 triệu`, `20 – 35 triệu`, `> 35 triệu` | Lọc nhanh các gói phù hợp kế hoạch tài chính của cặp đôi. |
| 3 | **Thời lượng tác nghiệp** | Nửa ngày (1 buổi), 1 ngày trọn vẹn, 2 ngày (Gia tiên + Tiệc) | Khớp đúng lịch trình tổ chức đám cưới thực tế. |
| 4 | **Quy mô Ekip** | 1 Máy ảnh, 2 Máy + Quay phim, Full Ekip Cinema (Đa góc máy) | Đảm bảo đủ nhân sự cho quy mô từ 100 đến 500+ khách mời. |
| 5 | **Bối cảnh / Địa điểm** | Studio, Ngoại cảnh TP.HCM, Phim trường, Destination (Đà Lạt/Biển) | Lựa chọn đúng không gian ánh sáng và phong cách mong muốn. |
| 6 | **Đặc quyền đi kèm** | Đang có ưu đãi giảm giá (`-X%`), Giao toàn bộ file gốc chất lượng cao | Dễ dàng săn gói đang khuyến mãi hoặc gói bàn giao full file RAW/JPG. |

#### (4) Database Schema
Truy vấn từ bảng `ServicePackage` (`category`, `price`, `originalPrice`, `features`, `deliverables`, `isFeatured`, `order`).

#### (5) Luồng xử lý (Flow)
Dữ liệu `packages[]` được SSR nạp từ PostgreSQL và chuẩn hóa thuộc tính (`useMemo`). Khi người dùng tương tác bất kỳ bộ lọc nào trong 6 thuộc tính hoặc nhập từ khóa, mảng `filteredPackages` được tính toán lại tức thì trong `< 1ms` (0ms độ trễ mạng) và tự động sắp xếp theo `sortBy`.

#### (6) Trích đoạn Source Code thực tế (`src/components/pricing/BespokePricingAtelier.tsx`)

```tsx
const filteredPackages = useMemo(() => {
  const q = searchQuery.trim().toLowerCase();
  const list = packages.filter((pkg) => {
    const haystack = `${pkg.name} ${pkg.subtitle || ''} ${pkg.category || ''} ${(pkg.features || []).join(' ')}`.toLowerCase();
    if (q && !haystack.includes(q)) return false;
    if (categoryFilter !== 'ALL' && pkg.category !== categoryFilter) return false;
    if (budgetFilter === 'UNDER_10' && pkg.price >= 10_000_000) return false;
    if (budgetFilter === '10_20' && (pkg.price < 10_000_000 || pkg.price > 20_000_000)) return false;
    if (budgetFilter === '20_35' && (pkg.price < 20_000_000 || pkg.price > 35_000_000)) return false;
    if (budgetFilter === 'OVER_35' && pkg.price <= 35_000_000) return false;
    if (durationFilter !== 'ALL' && !matchesDuration(haystack, durationFilter)) return false;
    if (crewFilter !== 'ALL' && !matchesCrew(haystack, crewFilter)) return false;
    if (locationFilter !== 'ALL' && !matchesLocation(haystack, locationFilter)) return false;
    if (onlyDiscount && !(pkg.originalPrice && pkg.originalPrice > pkg.price)) return false;
    return true;
  });

  if (sortBy === 'PRICE_ASC') return [...list].sort((a, b) => a.price - b.price);
  if (sortBy === 'PRICE_DESC') return [...list].sort((a, b) => b.price - a.price);
  return list;
}, [packages, searchQuery, categoryFilter, budgetFilter, durationFilter, crewFilter, locationFilter, onlyDiscount, sortBy]);
```

#### (7) Giải thích chi tiết từng khối code
- Sử dụng `useMemo` để memoize kết quả lọc kết hợp 6 thuộc tính + sắp xếp, tránh tính toán dư thừa khi các state UI khác (như mở Lightbox hay mở modal tư vấn) thay đổi.
- Không mutate trực tiếp mảng gốc mà tạo bản sao `[...list].sort(...)` để tuân thủ nguyên lý bất biến (Immutability) của React.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.16: (Before) Trang `/bang-gia` ban đầu chỉ hiển thị danh sách tĩnh không có bộ lọc thuộc tính]**
> - **Đường dẫn trang cần chụp:** Phiên bản bảng giá tĩnh trước khi bổ sung thanh tìm kiếm và 6 thuộc tính lọc.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Minh họa người dùng phải cuộn thủ công đọc từng gói để tự so sánh ngân sách và ekip.
> - **Ghi chú phân tích dưới hình:** *Hình 3.16 (Before): Trang bảng giá trước khi tích hợp bộ lọc kết hợp 6 thuộc tính chuyên biệt.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.17: (After) Bộ lọc kết hợp 6 thuộc tính chuyên biệt ngành cưới và sắp xếp tức thì trên `/bang-gia`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/bang-gia` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Bật thanh bộ lọc nâng cao thể hiện rõ cả 6 thuộc tính lọc, đang chọn kết hợp (VD: Ngân sách `10–20 triệu` + Sắp xếp `Giá tăng dần`) cùng nhãn số lượng gói khớp. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.17 (After): Hệ thống tìm kiếm và bộ lọc kết hợp 6 thuộc tính chuyên biệt ngành cưới tại `/bang-gia`.*

#### (10) Kết quả Testing
- **TC-01 đến TC-06 (Search & 6-Attribute Filter):** Kiểm thử riêng từng thuộc tính và lọc kết hợp nhiều thuộc tính + sắp xếp tăng/giảm dần + nút *Đặt lại bộ lọc* đều trả kết quả chính xác 100% (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý biểu thức đối sánh từ khóa tiếng Việt có dấu cho các thuộc tính thời lượng và quy mô ekip.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 hiệu chỉnh lại các ngưỡng ngân sách (`<10tr`, `10–20tr`, `20–35tr`, `>35tr`) khớp với 5 gói dịch vụ thật trong DB của PlusMoments và bổ sung trạng thái *Empty State* kèm nút *"Xóa tất cả bộ lọc"* khi không có gói nào trùng khớp.

---

### 3.2.3. Giỏ Dịch Vụ (Cart/Checkout) & Hồ Sơ Khách Hàng (Customer Portal)

#### (1) Mô tả nghiệp vụ
Phân hệ Giỏ dịch vụ (`Booking Bag` — `CartContext.tsx`) cho phép khách hàng gom gói chính và các dịch vụ bổ sung (`PackageAddon`), điều chỉnh số lượng, xóa hạng mục, nhận gợi ý **Upsell dịch vụ bổ sung 1 chạm** ngay tại `/checkout` và xem tổng tiền cập nhật tức thì. Song song đó, cổng khách hàng `/tai-khoan` tổ chức khoa học thành **4 tab chuyên biệt**: *(1) Đơn Đặt Dịch Vụ*, *(2) Hồ Sơ Cá Nhân*, *(3) Yêu Thích (`Wishlist`)* và *(4) Đã Xem (`Recently Viewed`)*.

#### (2) Yêu cầu (Requirement)
- Giỏ dịch vụ, Wishlist và Đã xem lưu bền vững qua `localStorage` (`pm_booking_bag_v1`, `pm_wishlist_v1`, `pm_recently_viewed_v1`) và đồng bộ ngay số lượng lên badge Header.
- Hồ sơ khách hàng bảo mật bằng cookie `httpOnly` `pm_customer_session` (JWT HS256); cho phép cập nhật tên, SĐT, ngày cưới, địa chỉ (`PATCH /api/customer/me`).

#### (3) Thiết kế (UI/UX)
- Trên Header luôn hiện icon Giỏ dịch vụ có badge số lượng vàng đồng `#A68256` và icon Tài khoản.
- Tại `/checkout`, bố cục 2 cột (60:40): cột trái nhập thông tin dâu rể, khu vực giao nhận, chọn phương thức thanh toán; cột phải là **Bảng dự toán đơn hàng + Khối Upsell Add-ons + Ô nhập Voucher**.

#### (4) Database Schema
Sử dụng bảng `Customer`, `Order`, `ServicePackage`, `PackageAddon` kết hợp trạng thái client `CartContext` & `WishlistContext`.

#### (5) Luồng xử lý (Flow)
Khi khách truy cập `/bang-gia/[slug]`, `WishlistContext` tự động gọi `trackViewed(pkg)` lưu tối đa 8 gói vừa xem gần nhất. Bấm biểu tượng Trái tim sẽ toggle lưu vào `Wishlist`. Bấm *Thêm vào giỏ* cập nhật `CartContext` và tăng badge Header. Tại `/tai-khoan`, người dùng đăng nhập qua `POST /api/customer/login` rồi gọi `GET /api/customer/me` để tải lịch sử đơn hàng và hồ sơ từ PostgreSQL.

#### (6) Trích đoạn Source Code thực tế (`src/context/WishlistContext.tsx`)

```tsx
const toggleWishlist = useCallback((item: SavedPackageItem) => {
  setWishlist((prev) => {
    const exists = prev.some((p) => p.id === item.id);
    const next = exists ? prev.filter((p) => p.id !== item.id) : [item, ...prev];
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
    return next;
  });
}, []);

const trackViewed = useCallback((item: SavedPackageItem) => {
  setRecentlyViewed((prev) => {
    const filtered = prev.filter((p) => p.id !== item.id);
    const next = [item, ...filtered].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    return next;
  });
}, []);
```

#### (7) Giải thích chi tiết từng khối code
- `toggleWishlist` loại bỏ trùng lặp theo `item.id` và đưa gói mới thích lên đầu mảng, đồng thời đồng bộ tức thì xuống `localStorage`.
- `trackViewed` áp dụng chiến lược *LRU (Least Recently Used)* giới hạn tối đa 8 mục gần nhất, giúp khách hàng quay lại so sánh các gói vừa xem mà không làm phình bộ nhớ trình duyệt.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.18: (Before) Trang tài khoản ban đầu chỉ có danh sách đơn hàng cơ bản]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang `/tai-khoan` trước khi bổ sung 2 tab `Yêu Thích (Wishlist)` và `Đã Xem (Recently Viewed)`.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khách chưa lưu được danh sách so sánh gói và chưa xem lại được lịch sử duyệt dịch vụ.
> - **Ghi chú phân tích dưới hình:** *Hình 3.18 (Before): Cổng tài khoản khách hàng trước khi mở rộng Wishlist và Lịch sử đã xem.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.19: (After) Giỏ dịch vụ `/checkout` có đổi số lượng, xóa hạng mục và Upsell Add-ons 1 chạm]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị giỏ có 1 gói chính + 1 Add-on đã thêm từ khối gợi ý Upsell, nút `+/-` chỉnh số lượng và tổng tiền cập nhật theo thời gian thực.
> - **Ghi chú phân tích dưới hình:** *Hình 3.19 (After): Giỏ dịch vụ và khối gợi ý Upsell dịch vụ bổ sung 1 chạm tại `/checkout`.*

> **[CHÈN HÌNH 3.20: (After) Cổng khách hàng `/tai-khoan` 4 tab: Đơn hàng, Hồ sơ cá nhân, Yêu thích (Wishlist), Đã xem]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/tai-khoan` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Đã đăng nhập tài khoản Customer, hiển thị rõ thanh 4 tab (*Đơn Đặt Dịch Vụ*, *Hồ Sơ Cá Nhân*, *Yêu Thích*, *Đã Xem*) cùng các gói đã lưu. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.20 (After): Giao diện Cổng khách hàng `/tai-khoan` 4 tab đầy đủ.*

#### (10) Kết quả Testing
- **TC-09 & TC-10 (Wishlist & Recently Viewed):** Bấm tim lưu 2 gói và xem chi tiết 3 gói → mở `/tai-khoan`, cả 2 tab *Yêu Thích* và *Đã Xem* hiển thị chính xác, reload trang vẫn giữ nguyên (**PASS**).
- **TC-14 (Chỉnh số lượng & Upsell):** Tăng số lượng Add-on từ 1 lên 2, tổng tiền cập nhật ngay và khớp với số tiền tạo đơn tại `POST /api/checkout` (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý khung Context provider kết hợp `Wishlist` và `RecentlyViewed` trong cùng một provider gọn nhẹ.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 kiểm tra và xử lý trường hợp `JSON.parse(localStorage.getItem(...))` gặp chuỗi lỗi bằng `try/catch` an toàn, đồng thời tự viết luồng tự động gộp đơn hàng Guest Checkout cũ cùng email khi khách đăng ký tài khoản mới.

---

### 3.2.4. Thiết Kế Responsive Đa Thiết Bị & ≥ 03 Hiệu Ứng Tương Tác Có Mục Đích UX

#### (1) Mô tả nghiệp vụ
Hơn 72% cặp đôi tìm kiếm dịch vụ cưới và mở thiệp cưới trên điện thoại thông minh. Do đó toàn bộ `plusmoments.vn` tuân thủ nghiêm ngặt quy chuẩn thiết kế **Mobile-First Responsive** (`Desktop 1440px` ↔ `Mobile 375px/390px`) kết hợp **03 hiệu ứng tương tác có mục đích UX rõ ràng** thay vì hiệu ứng trang trí gây nặng trang.

#### (2) Yêu cầu (Requirement)
- Không tràn ngang (`overflow-x-clip`), vùng chạm tối thiểu `44×44px` trên di động, bảng Admin tự chuyển thành dạng thẻ (Card) trên màn hình nhỏ.
- Triển khai tối thiểu 03 hiệu ứng tương tác phục vụ trực tiếp quyết định mua hàng và trải nghiệm thương hiệu, đạt mượt 60fps.

#### (3) Thiết kế (Ma trận Responsive & 03 Hiệu ứng UX)

### Bảng 3.6: Ma trận kiểm thử Responsive Desktop (`1440px`) và Mobile (`375px`) trên 6 màn hình chính

| Màn hình | Bố cục Desktop (`1440px`) | Bố cục Mobile (`375px / 390px`) | Trạng thái |
| :--- | :--- | :--- | :-: |
| **1. Trang chủ (`/`)** | Header ngang 6 mục + Grid 3 cột Core & 2 cột Haute Couture | Header 3 điểm cân đối + Full-Screen Drawer `100dvh`, xếp 1 cột thoáng | PASS |
| **2. Bảng giá (`/bang-gia`)** | Bộ lọc 6 thuộc tính 2 hàng + Bảng so sánh toàn diện | Thanh lọc vuốt ngang `snap-x` 1 hàng, thẻ gói 1 cột không cắt đầu ảnh | PASS |
| **3. Chi tiết gói (`/bang-gia/[slug]`)** | Split 2 cột ảnh/thông tin + Lightbox toàn màn hình | Xếp dọc ưu tiên ảnh + CTA cố định vùng ngón cái, Lightbox hỗ trợ vuốt ngang | PASS |
| **4. Checkout (`/checkout`)** | Bố cục 2 cột 60:40 (Form trái — Tóm tắt & Voucher phải) | Xếp 1 cột liên mạch, tóm tắt đơn & tổng tiền dễ kiểm tra | PASS |
| **5. Tài khoản (`/tai-khoan`)** | 4 tab ngang + bảng lịch sử đơn chi tiết | Tab vuốt ngang gọn gàng, tiến trình 4 bước co giãn vừa màn hình | PASS |
| **6. Quản trị (`/admin/orders`)** | Bảng dữ liệu đầy đủ 8 cột + Biểu đồ 2 cột | Tự động chuyển sang danh sách Card đơn hàng gọn nhẹ, không vỡ bảng | PASS |

### Bảng 3.7: Phân tích mục đích UX và cơ chế kỹ thuật của 03 hiệu ứng tương tác trọng tâm

| STT | Tên hiệu ứng tương tác | File mã nguồn | Mục đích UX thực tế | Cơ chế kỹ thuật |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Haute Couture Lightbox Zoom 1.75x & Touch Swipe** | `CouturePackageLightbox.tsx` | Giúp dâu rể soi rõ nước ảnh, ánh sáng, chi tiết váy cưới trước khi quyết định chi tiêu hàng chục triệu đồng. | `Framer Motion` (`crossfade + scale`, `drag="x"`), preload ảnh `index ± 1`, 1-Click Loupe Zoom `1.75x`, dải thumbnail tự căn giữa. |
| **2** | **Interactive Photobooth Film-Strip & Vinyl Player** | `PhotoboothSilverTrayTemplate.tsx` | Tạo khoảnh khắc xúc động khi khách mời mở thiệp cưới, thể hiện đẳng cấp độc bản của sản phẩm. | Chuyển cảnh 2 màn bằng `AnimatePresence`, mô phỏng nhả dải phim 3 ảnh từ trục lăn máy ảnh và đĩa than xoay đồng bộ `<audio>`. |
| **3** | **Real-Time 6-Attribute Filter, Upsell Cart & Live Countdown** | `BespokePricingAtelier.tsx`, `SeasonalEventBanner.tsx` | Giảm tối đa ma sát khi so sánh gói và dự toán chi phí; phản hồi tức thì `0ms` không phải tải lại trang. | `useMemo` reactive filtering, đồng hồ đếm ngược 1s chuẩn Hydration, cập nhật tức thì tổng tiền khi thêm Add-ons/Voucher. |

#### (4) Database Schema
Phục vụ trực tiếp dữ liệu từ `ServicePackage`, `PackageAddon`, `Voucher`, `WeddingInvitation`.

#### (5) Luồng xử lý (Flow)
Hệ thống sử dụng Tailwind Breakpoints (`sm:`, `md:`, `lg:`, `xl:`) kết hợp `Framer Motion` chuẩn gia tốc *cubic-bezier* `[0.22, 1, 0.36, 1]` và chỉ animate các thuộc tính GPU-accelerated (`transform`, `opacity`) giúp duy trì 60fps ổn định ngay cả trên thiết bị di động tầm trung.

#### (6) Trích đoạn Source Code thực tế (`src/components/pricing/CouturePackageLightbox.tsx`)

```tsx
// Chuyển ảnh mượt crossfade + scale kết hợp vuốt ngang trên mobile và soi chi tiết 1.75x
<motion.div
  key={currentPhoto.url}
  initial={{ opacity: 0, scale: 0.985 }}
  animate={{ opacity: 1, scale: isZoomed ? 1.75 : 1 }}
  exit={{ opacity: 0, scale: 0.985 }}
  transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
  drag={isZoomed ? false : 'x'}
  dragConstraints={{ left: 0, right: 0 }}
  onDragEnd={(_, info) => {
    if (info.offset.x < -50) handleNext();
    else if (info.offset.x > 50) handlePrev();
  }}
  onClick={(e) => {
    e.stopPropagation();
    setIsZoomed((z) => !z);
  }}
  className="relative z-20 cursor-zoom-in"
/>
```

#### (7) Giải thích chi tiết từng khối code
- Tách bạch lớp nền đóng modal (`backdrop` ở `z-0`) và khu vực điều khiển/ảnh (`z-20` có `e.stopPropagation()`), khắc phục triệt để lỗi bấm nhầm tự đóng Lightbox.
- Khi ở chế độ thường (`isZoomed === false`), `drag="x"` cho phép người dùng vuốt ngang ngón tay quá ngưỡng `50px` để chuyển sang ảnh kế tiếp/trước đó cực mượt.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.21: Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Trang chủ và Bảng giá]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` và `https://plusmoments.vn/bang-gia` (chụp song song Desktop `1440px` và Chrome DevTools Mobile `375px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Chứng minh bố cục co giãn gọn gàng, không vỡ chữ, không có thanh cuộn ngang. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.21: Minh chứng tương thích đa thiết bị (Desktop 1440px vs Mobile 375px) trên Trang chủ và Bảng giá.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.22: Đối chiếu Responsive Desktop (`1440px`) và Mobile (`375px`) trên Checkout và Tài khoản]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/checkout` và `https://plusmoments.vn/tai-khoan` (Desktop `1440px` vs Mobile `375px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy biểu mẫu Checkout, giỏ hàng và 4 tab tài khoản hiển thị sắc nét, dễ chạm bằng một tay trên điện thoại.
> - **Ghi chú phân tích dưới hình:** *Hình 3.22: Minh chứng Responsive Desktop & Mobile trên luồng Checkout và Cổng Khách hàng.*

> **[CHÈN HÌNH 3.23: Minh họa 03 hiệu ứng UX chủ đạo: Lightbox Zoom 1.75x, Photobooth Film-Strip và Live Countdown]**
> - **Đường dẫn trang cần chụp:** Ghép 3 ảnh chụp thực tế từ `/bang-gia` (đang mở Lightbox), `/thiep-cuoi/mau-thiep-noir-photobooth` (dải phim 3 ảnh) và `/` (đồng hồ đếm ngược).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Thể hiện rõ tính tương tác trực tiếp phục vụ trải nghiệm khách hàng.
> - **Ghi chú phân tích dưới hình:** *Hình 3.23: Tổng hợp 03 hiệu ứng tương tác UX thực tế trên nền tảng PlusMoments.vn.*

#### (10) Kết quả Testing
- Kiểm thử qua Chrome DevTools Responsive Mode (`1440×900`, `768×1024`, `390×844`, `375×812`) trên toàn bộ 6 tuyến đường chính: 0 lỗi tràn ngang, Lightbox chuyển ảnh bằng phím mũi tên, nút `<`/`>`, thumbnail và vuốt tay đều chính xác 100% (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Tư vấn thông số `dragConstraints` và hàm `scrollIntoView({ inline: 'center' })` cho dải thumbnail trong Lightbox.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 3 phát hiện và sửa lỗi trước đây `useEffect` reset lại `currentIndex` khi mở ảnh trong Lightbox (commit `186ffa4`), đồng thời thêm cơ chế preload ảnh `index - 1` và `index + 1` bằng `new Image()`.

---

## 3.3. Chức năng sáng tạo điểm cộng — Innovation (Mục 8)

### 3.3.1. Hệ Thống AI Tư Vấn Concept Cưới & Tự Động Hóa Nội Dung Đa Kênh (AI Wedding Concierge & Omnichannel Content Engine)

#### (1) Mô tả nghiệp vụ
Đây là phân hệ **Innovation (Mục 8)** mang tính đột phá cao nhất của đồ án, giải quyết đồng thời hai bài toán tốn kém nhất của ngành cưới: (1) **AI Wedding Concierge** giúp cô dâu chú rể nhập nhu cầu bằng ngôn ngữ tự nhiên (ngân sách, số khách, phong cách) và nhận ngay phương án gói chụp, ánh sáng, trang phục, lịch trình kèm nút **Thêm gói vào giỏ dịch vụ** trong dưới 5 giây; và (2) **Omnichannel Content Engine** giúp quản trị viên tự động viết bài Cẩm nang cưới SEO chuẩn E-E-A-T, lập lịch đăng bài Fanpage Facebook (kèm bình luận đầu tiên gắn link website chuẩn Zero-Link) và gợi ý phản hồi khách hàng qua **Google Gemini API** và **Meta Graph API**.

#### (2) Yêu cầu (Requirement)
- Tích hợp thực sự với các API bên ngoài (**Google Gemini API**, **Meta Graph API**, **Nodemailer SMTP / Resend**), không phải giao diện giả lập (mockup).
- **Chống ảo giác AI (Strict Grounding):** Mọi gói dịch vụ, giá tiền và album mẫu AI đề xuất bắt buộc phải đối khớp 100% với bản ghi thật trong PostgreSQL.
- **Xử lý lỗi an toàn (Error Handling & Resilient Fallback):** Timeout 12 giây, có bộ khớp xác định (`GROUNDED_FALLBACK`) khi hết quota API, và bộ làm sạch `sanitizeSocialText()` ngăn tuyệt đối chuỗi JSON bị cắt cụt rò rỉ lên Fanpage Facebook.

#### (3) Thiết kế (Kiến trúc tích hợp External APIs & Đặc tả JSON)

```mermaid
flowchart LR
    U["Khách hàng<br/>(AiWeddingConciergeWidget)"] -->|POST /api/ai/concierge| API["Next.js API Route<br/>Zod + XSS Sanitize"]
    API -->|Prisma Query| DB[("PostgreSQL<br/>ServicePackage & Album")]
    DB -->|Grounded Context| API
    API -->|HTTPS + 12s Timeout| GEM["Google Gemini API<br/>(gemini-2.5-flash / 3.x)"]
    GEM -->|Structured JSON| API
    API -->|Fallback nếu lỗi/429| FB["Deterministic Grounded Matcher"]
    FB --> API
    API -->|JSON Response + CTA Cart| U

    ADM["Admin (/admin)"] --> AUTO["Blog SEO & Social Auto-Pilot"]
    AUTO -->|Meta Graph API v21/v24| META["Facebook Fanpage & First Comment"]
    AUTO -->|Nodemailer / Resend| MAIL["Dual Email Notifications"]
```

### Bảng 3.8: Đặc tả API tích hợp bên ngoài (Gemini API, Meta Graph API, Nodemailer SMTP/Resend)

| Dịch vụ ngoài | Endpoint / Giao thức | Mục đích tích hợp thực tế | Cơ chế xử lý lỗi & Bảo vệ |
| :--- | :--- | :--- | :--- |
| **Google Gemini API** | `POST .../models/{model}:generateContent` (`responseMimeType: application/json`, `thinkingBudget: 0`) | AI Wedding Concierge (`POST /api/ai/concierge`), Blog SEO Auto-Pilot, Social Auto-Pilot Caption & First Comment. | `AbortSignal.timeout(12000–26000)`, Grounding đối chiếu DB, `GROUNDED_FALLBACK`, bộ lọc `sanitizeSocialText()` chống JSON cắt cụt. |
| **Meta Graph API** | `POST /v24.0/{pageId}/photos`, `/feed`, `/v21.0/{postId}/comments`, `/{postId}` | Tự động đăng lưới ảnh Fanpage (Zero-Link), thả bình luận đầu tiên gắn URL và cập nhật lại caption bài đã đăng. | Tự động đổi Page Access Token, khóa cứng hạn mức `postsPerDay`, chốt chặn `hasRawJsonLeak()` từ chối đăng nếu chuỗi lỗi. |
| **Nodemailer / Resend** | SMTP TLS / REST API | Gửi email 2 chiều (Email xác nhận chuẩn thương hiệu cho khách + Email cảnh báo đơn/lead mới cho Admin). | Hợp nhất cấu hình DB `SystemSetting` + fallback `.env`, gửi bất đồng bộ bằng `Promise.allSettled`. |

### Bảng 3.9: Đánh giá giá trị nghiệp vụ Innovation cho Khách hàng và Quản trị viên Studio

| Đối tượng thụ hưởng | Giá trị mang lại thực tế | Chỉ số đo lường trên `/admin` |
| :--- | :--- | :--- |
| **Khách hàng (Dâu & Rể)** | Nhận tư vấn gói chụp, ánh sáng, trang phục & timeline cá nhân hóa trong `< 5 giây` bất kể ngày đêm; thêm gói gợi ý vào giỏ chỉ với 1 chạm. | Số lượt tư vấn AI Concierge chuyển đổi thành đơn hàng / Leads (`source: 'ai-concierge'`). |
| **Quản trị viên Studio** | Giảm 70% thời gian trả lời câu hỏi lặp lại; duy trì đều đặn bài SEO & 3 bài Fanpage/ngày đúng khung giờ vàng mà không sợ đăng quá hạn mức hay lỗi caption. | Khối **Innovation & Omnichannel Metrics** trên `/admin` (AI Leads, Bài SEO, Social Auto-Pilot, RSVP). |

#### (4) Database Schema
Sử dụng `ServicePackage`, `Album` (ngữ cảnh Grounding), `LeadBooking`, `BlogPost`, `BlogAutoConfig`, `SocialAutoConfig`, `ScheduledSocialPost`, `MonitoredSocialSource`, `SocialCommentOpportunity`.

#### (5) Luồng xử lý (Flow)
Khách nhập mô tả (ví dụ: *"Lễ gia tiên TP.HCM + tiệc tối 200 khách, ngân sách 20 triệu"*) → `POST /api/ai/concierge` kiểm tra `Zod` + `sanitizePlainText()` → truy vấn toàn bộ `ServicePackage` (`isActive: true`) và `Album` thật từ PostgreSQL làm ngữ cảnh RAG → gọi Gemini API ép trả về JSON theo schema → đối chiếu `recommendedPackageSlug` với mảng gói thật từ DB → trả JSON hoàn chỉnh kèm nút **Thêm gói vào giỏ dịch vụ** (`CartContext`).

#### (6) Trích đoạn Source Code thực tế (`src/lib/facebook-editorial-engine.ts` — Bộ bảo vệ `sanitizeSocialText`)

```typescript
export function hasRawJsonLeak(text: string): boolean {
  const trimmed = (text || '').trim();
  if (!trimmed) return true;
  if (/^\s*\{\s*"(?:caption|firstComment|firstCommentLead)"\s*:/i.test(trimmed)) return true;
  if (/"caption"\s*:\s*"/i.test(trimmed)) return true;
  if (/"firstComment(?:Lead)?"\s*:\s*"/i.test(trimmed)) return true;
  return false;
}

export function sanitizeSocialText(rawText: string): string {
  if (!rawText || typeof rawText !== 'string') return '';
  let working = rawText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  let wasTruncatedJson = false;

  if (working.startsWith('{') || /"caption"\s*:/i.test(working)) {
    let extracted = '';
    try {
      const parsed = JSON.parse(working);
      if (parsed && typeof parsed.caption === 'string' && parsed.caption.trim()) {
        extracted = parsed.caption.trim();
      }
    } catch {
      wasTruncatedJson = true;
      const match = working.match(/"caption"\s*:\s*"([\s\S]*?)(?:"\s*,|"\s*\}|$)/);
      if (match && match[1]) {
        extracted = unescapeJsonStringFragment(match[1]);
      }
    }
    if (extracted) working = extracted;
  }

  if (working.includes('\\n')) working = unescapeJsonStringFragment(working);
  working = working.replace(/^"+|"+$/g, '').trim();
  working = trimTruncatedTrailingSentence(working, wasTruncatedJson);
  return stripLinksFromFacebookCaption(working);
}
```

#### (7) Giải thích chi tiết từng khối code
- Trong quá trình vận hành thật trên Fanpage `Plus Moments - Phóng Sự Cưới`, nhóm phát hiện sự cố thực tế: khi Gemini dùng hết `maxOutputTokens` cho bước suy luận (*thinking*), chuỗi JSON bị cắt cụt giữa câu và rò rỉ nguyên văn `{ "caption": "...` lên Facebook.
- Hàm `sanitizeSocialText()` kết hợp cấu hình `maxOutputTokens: 4096`, `thinkingConfig: { thinkingBudget: 0 }`, `responseSchema` và chốt chặn `hasRawJsonLeak()` ngay trước khi gọi Meta Graph API đã giải quyết dứt điểm 100% sự cố này, đồng thời bổ sung nút **`Cập Nhật Lại Caption Trên FB`** (`POST /v21.0/{fbPostId}`) để sửa trực tiếp bài đã đăng mà không mất ảnh hay lượt thích.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.24: (Before) Quy trình tư vấn thủ công qua form tĩnh chưa có trợ lý AI phân tích nhu cầu]**
> - **Đường dẫn trang cần chụp:** Form liên hệ tĩnh cơ bản (chưa có widget AI Wedding Concierge nổi và chưa có đồng bộ lịch Social Auto-Pilot).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Cho thấy khách phải tự đọc hết bảng giá và chờ nhân viên nhắn lại.
> - **Ghi chú phân tích dưới hình:** *Hình 3.24 (Before): Quy trình tư vấn thủ công trước khi triển khai AI Wedding Concierge.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.25: (After) Widget AI Wedding Concierge phân tích ngữ cảnh, đề xuất gói thật kèm nút Thêm vào giỏ]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/` hoặc `/bang-gia` (mở widget AI Wedding Concierge, Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Nhập câu hỏi mẫu *"Lễ gia tiên TP.HCM và tiệc tối 200 khách, ngân sách 20 triệu"*, hiển thị kết quả AI đề xuất gói thật (`LUXURY`), phương án ánh sáng/trang phục, lịch trình 3 mốc và nút **Thêm gói vào giỏ dịch vụ**. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.25 (After): Trợ lý AI Wedding Concierge kết nối Google Gemini API với dữ liệu Grounding từ PostgreSQL.*

> **[CHÈN HÌNH 3.26: (After) Quản trị Social Auto-Pilot & Blog SEO Auto-Pilot kết nối Gemini API và Meta Graph API]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/admin/social-autopilot` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị hàng đợi 3 bài/ngày khớp đúng khung giờ vàng, nút *Đồng Bộ Lại Lịch Hôm Nay*, *Cập Nhật Lại Caption Trên FB* và khung bình luận đầu tiên tự động.
> - **Ghi chú phân tích dưới hình:** *Hình 3.26 (After): Hệ thống Social Auto-Pilot tự động hóa nội dung Fanpage đa kênh tích hợp Meta Graph API.*

#### (10) Kết quả Testing
- **TC-31 (AI Concierge Grounding):** Nhập nhu cầu 20 triệu → trả HTTP `200`, `provider: "GEMINI_AI"`, giá gói khớp 100% bảng `ServicePackage`, bấm *Thêm vào giỏ* cập nhật `CartContext` ngay lập tức (**PASS**).
- **TC-32 (Fallback khi ngắt API key):** Tạm vô hiệu hóa `GEMINI_API_KEY` → tự động chuyển `provider: "GROUNDED_FALLBACK"`, vẫn gợi ý đúng gói theo ngân sách, giao diện không bao giờ treo (**PASS**).
- **Test Social Auto-Pilot (Commits `3a4bcd4`, `08ac324`):** Khóa cứng hạn mức 3 bài/ngày kể cả khi có `Blog SEO Auto-Share`; thử đưa chuỗi JSON cắt cụt qua `sanitizeSocialText()` → trích xuất sạch 100%, không rò rỉ dấu ngoặc JSON (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Hỗ trợ thiết kế cấu trúc prompt Grounding cho Gemini và các regex trích xuất JSON khi bị cắt cụt.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 4 trực tiếp phát hiện 2 lỗi vận hành thực tế trên production: (1) bài `Blog SEO Auto-Share` cộng cứng `+45p` làm vượt quá `postsPerDay` và (2) thinking tokens cắt cụt JSON caption; nhóm đã tự thiết kế `findNextAvailableSocialSlot()`, `rebalanceTodaySocialSchedule()` và `sanitizeSocialText()`, kiểm chứng `npm run build` sạch 100% và push lên nhánh `main`.

---

### 3.3.2. Thiệp Cưới Điện Tử Tương Tác (*Noir Photobooth & Silver Tray*) & Cổng Trả Ảnh Khách Hàng Chuẩn Albumse (`/tra-anh/[slug]`)

#### (1) Mô tả nghiệp vụ
Để khép kín hoàn toàn hành trình trải nghiệm sau khi đặt dịch vụ cưới, `plusmoments.vn` xây dựng thêm hai tiện ích giá trị gia tăng độc bản:
1. **Thiệp Cưới Điện Tử Tương Tác (`/thiep-cuoi/[slug]`):** Nổi bật với mẫu tương tác 2 màn điện ảnh **"Noir Photobooth & Silver Tray"** — Màn 1 mô phỏng máy ảnh lấy liền kim loại phay xước tự động nhả dải phim 3 khung hình đen trắng; Màn 2 là khay bạc hoàng gia bày phong bì lụa mở thiệp chính thức, đĩa than Vinyl xoay tròn phát nhạc nền và biểu mẫu xác nhận tham dự (RSVP) kèm lời chúc lưu trực tiếp vào PostgreSQL.
2. **Cổng Trả Ảnh & Chọn Ảnh Khách Hàng (`/tra-anh/[slug]` & `/admin/proofing`):** Lấy cảm hứng từ chuẩn mực `albumse.online` kết hợp thẩm mỹ *Haute Couture Private Lookbook*. Admin tạo dự án từ **nguồn ảnh kép** (Kho Media nội bộ hoặc dán link thư mục **Google Drive**), thiết lập 2 hạn mức thực tế là **Chỉnh Ảnh (Retouch)** và **In Photobook**. Khách hàng mở khóa bằng mã PIN, duyệt ảnh trên lưới **Deterministic Zero-CLS Masonry** (không chớp giật khi F5), chọn trực tiếp bằng cụm **3 icon kính mờ căn giữa đáy ảnh (`Heart — BookOpen — PenLine`)** và tải ảnh lẻ hoặc ZIP ở định dạng **`.JPG` chất lượng cao** (tự động chuyển đổi từ `.webp` bằng `sharp`).

#### (2) Yêu cầu (Requirement)
- Thiệp cưới hỗ trợ cá nhân hóa tên khách qua tham số URL (`?guest=Anh+Minh`), lưu RSVP thời gian thực vào `InvitationRsvp`.
- Cổng trả ảnh ẩn hoàn toàn tên file kỹ thuật (`.webp`) trên giao diện khách nhưng vẫn giữ nguyên tên file gốc để Admin copy danh sách cho thợ Photoshop; cho phép Admin bấm **Mở Khóa Cho Khách Chọn Lại** khi cần điều chỉnh.

#### (3) Thiết kế (So sánh quy trình trả ảnh)

### Bảng 3.10: So sánh quy trình chọn ảnh truyền thống và Cổng trả ảnh Client Proofing PlusMoments

| Tiêu chí | Gửi link Google Drive thủ công | Cổng Trả Ảnh PlusMoments (`/tra-anh/[slug]`) |
| :--- | :--- | :--- |
| **Nguồn ảnh đầu vào** | Phải tự tải và quản lý phân tán. | Hỗ trợ **nguồn kép**: Kho Media nội bộ + Quét thư mục Google Drive công khai. |
| **Trải nghiệm chọn ảnh** | Khách phải ghi tay mã file `DSC01234.JPG` gửi qua Zalo, rất dễ nhầm. | Bấm trực tiếp 3 icon kính mờ căn giữa đáy ảnh (**Yêu thích / In Photobook / Ghi chú Retouch**) kèm bộ đếm hạn mức tự động. |
| **Độ ổn định hiển thị** | Lưới ảnh nhảy cột khi tải, hiển thị rối mắt các chuỗi tên file kỹ thuật. | **Deterministic Cached Masonry** (cache tỷ lệ ảnh `localStorage`), ẩn tên file kỹ thuật, không chớp giật (`Zero-CLS`). |
| **Định dạng tải về** | File `.webp` khó lưu vào iPhone hoặc gửi in. | Tự động chuyển đổi sang **`.JPG` chất lượng 95% (`mozjpeg`)** bằng `sharp` cho cả tải lẻ lẫn tải ZIP (cả Khách và Admin). |

#### (4) Database Schema
Sử dụng `WeddingInvitation`, `InvitationRsvp`, `ClientGallery`, `MediaFolder`, `MediaFile`.

#### (5) Luồng xử lý (Flow)
- **Thiệp cưới:** `/thiep-cuoi/[slug]` đọc `WeddingInvitation` theo `slug` → nếu `template === 'noir-photobooth'` sẽ render `PhotoboothSilverTrayTemplate` → khách điền RSVP gọi `POST /api/invitations/[slug]/rsvp` lưu vào PostgreSQL.
- **Cổng trả ảnh:** Khách truy cập `/tra-anh/[slug]` → nhập PIN (`POST /api/proofing/[code]/verify`) → thao tác chọn `isFavorite` (Retouch), `isPhotobook` (In), `retouchNote` lưu tự động qua `POST /api/proofing/[code]/select` → bấm *Gửi Chốt Danh Sách* (`POST /api/proofing/[code]/submit`) → Admin xem kết quả đồng bộ 100% tại `/admin/proofing` và tải ZIP `.JPG` qua `GET /api/proofing/[code]/download`.

#### (6) Trích đoạn Source Code thực tế (Chuyển đổi `.webp` sang `.jpg` chất lượng cao bằng `sharp` khi tải ảnh)

```typescript
// Trích đoạn từ src/app/api/proofing/[code]/download/route.ts
import sharp from 'sharp';

async function convertBufferToHighQualityJpg(rawBuffer: Buffer): Promise<Buffer> {
  return await sharp(rawBuffer)
    .jpeg({ quality: 95, mozjpeg: true })
    .toBuffer();
}

function buildCleanJpgFilename(coupleName: string, index: number): string {
  const safeCouple = coupleName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'PlusMoments';
  return `PlusMoments-${safeCouple}-${String(index + 1).padStart(3, '0')}.jpg`;
}
```

#### (7) Giải thích chi tiết từng khối code
- `sharp(rawBuffer).jpeg({ quality: 95, mozjpeg: true })` chuyển đổi nhanh các ảnh `.webp` lưu trong kho nội bộ sang định dạng `.jpg` tương thích 100% với iPhone Photos, Zalo và máy in phòng Lab trong khi vẫn tối ưu dung lượng nhờ bộ mã hóa `mozjpeg`.
- `buildCleanJpgFilename()` chuẩn hóa tên cặp đôi không dấu kết hợp số thứ tự 3 chữ số (`PlusMoments-Thu-Nhan-001.jpg`), giúp khách hàng nhận được bộ file gọn gàng, chuyên nghiệp.

#### (8) Hướng dẫn & Khung chèn ảnh Before
> **[CHÈN HÌNH 3.27: (Before) Mẫu thiệp cưới tĩnh truyền thống và quy trình gửi link Google Drive rời rạc]**
> - **Đường dẫn trang cần chụp:** Trạng thái trang trả ảnh cũ còn hiển thị tên file `.webp` thô, thanh tìm kiếm kỹ thuật và chưa có mẫu thiệp tương tác Photobooth.
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Làm nổi bật độ nhiễu thị giác trước khi chuẩn hóa sang *Haute Couture Private Lookbook*.
> - **Ghi chú phân tích dưới hình:** *Hình 3.27 (Before): Giao diện trả ảnh trước khi ẩn tên file kỹ thuật và thiết kế cụm 3 icon kính mờ.*

#### (9) Hướng dẫn & Khung chèn ảnh After
> **[CHÈN HÌNH 3.28: (After) Thiệp cưới tương tác 2 màn *Noir Photobooth & Silver Tray* (Màn 1 máy ảnh & Màn 2 khay bạc)]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/thiep-cuoi/mau-thiep-noir-photobooth` (ghép song song Màn 1 máy ảnh nhả dải phim 3 khung hình và Màn 2 Khay bạc + Đĩa than Vinyl + Phong bì lụa).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Bật nhạc đĩa than xoay tròn và mở phong bì hiển thị thông tin Lễ Gia Tiên / Tiệc Cưới. Bật ngày/giờ hệ thống.
> - **Ghi chú phân tích dưới hình:** *Hình 3.28 (After): Trải nghiệm thiệp cưới tương tác 2 màn Noir Photobooth & Silver Tray.*

> **[CHÈN HÌNH 3.29: (After) Cổng trả ảnh khách hàng `/tra-anh/[slug]` lưới Masonry cố định, 3 icon kính mờ và tải `.JPG`]**
> - **Đường dẫn trang cần chụp:** `https://plusmoments.vn/tra-anh/[slug]` và modal kết quả tại `/admin/proofing` (Desktop `1440px`).
> - **Thao tác / Trạng thái cần hiển thị trên màn hình:** Hiển thị lưới ảnh Masonry thoáng đãng không có tên file `.webp`, cụm 3 icon kính mờ (`Heart`, `BookOpen`, `PenLine`) căn giữa đáy ảnh và bộ đếm tiến độ Retouch/Photobook trên thanh Header.
> - **Ghi chú phân tích dưới hình:** *Hình 3.29 (After): Cổng trả ảnh khách hàng chuẩn Haute Couture Lookbook và đồng bộ kết quả trên `/admin/proofing`.*

#### (10) Kết quả Testing
- **Test Thiệp cưới (Commits `85957fc`, `a1ac1a6`):** Mở thiệp `noir-photobooth` trên Desktop & Mobile, trải nghiệm nhả dải phim → mở khay bạc → phát nhạc đĩa than → gửi RSVP thành công vào bảng `InvitationRsvp` (**PASS**).
- **Test Cổng trả ảnh (Commits `c5af081`, `bdeb4f8`, `f3f3c1a`):** Chọn 3 ảnh Yêu thích (Retouch) và 2 ảnh In Photobook → F5 reload trang không chớp giật cột → modal Admin `/admin/proofing` đồng bộ chính xác 3 Retouch & 2 Photobook → tải ZIP về kiểm tra toàn bộ file bên trong là `.jpg` sắc nét (**PASS**).

#### (11) Nhật ký sử dụng AI & phần sinh viên tự kiểm chứng
- **Hỗ trợ từ AI:** Gợi ý hiệu ứng CSS kim loại phay xước (brushed stainless steel) và thuật toán chia cột Masonry cân bằng theo chiều cao.
- **Phần sinh viên tự kiểm chứng & tinh chỉnh:** Thành viên 1 tự phát hiện lỗi ban đầu modal Admin map nhầm biến `isFavorite` sang `Ảnh In Photobook` và tải ZIP vẫn trả file `.webp`; nhóm đã đồng bộ lại 100% biến dữ liệu giữa trang khách và Admin, loại bỏ hoàn toàn nhãn `Ảnh Cổng` cũ và áp dụng chuyển đổi `.JPG` bằng `sharp` cho cả hai phía (commit `f3f3c1a`).
