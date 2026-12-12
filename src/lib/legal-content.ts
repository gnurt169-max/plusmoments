import { prisma } from '@/lib/prisma';

export type LegalDocType = 'privacy' | 'terms';

export interface LegalStudioContext {
  brandName: string;
  address: string;
  hotline: string;
  email: string;
  baseUrl: string;
  workingHours: string;
  packageNames: string[];
  effectiveDate: string;
}

export interface LegalTocItem {
  id: string;
  title: string;
}

function formatVietnamDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'muc';
}

export function extractLegalToc(markdown: string): LegalTocItem[] {
  const lines = String(markdown || '').split(/\r?\n/);
  const items: LegalTocItem[] = [];
  const usedIds = new Set<string>();

  for (const line of lines) {
    const m = line.trim().match(/^##\s+(.+)$/);
    if (!m) continue;
    const title = m[1].trim();
    let id = slugifyHeading(title);
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${slugifyHeading(title)}-${suffix++}`;
    }
    usedIds.add(id);
    items.push({ id, title });
  }
  return items;
}

export async function getLegalStudioContext(): Promise<LegalStudioContext> {
  const [setting, packages] = await Promise.all([
    prisma.systemSetting
      .findUnique({
        where: { id: 'default' },
        select: {
          siteName: true,
          address: true,
          studioAddress: true,
          hotlineDisplay: true,
          hotline: true,
          contactEmail: true,
          email: true,
          canonicalBaseUrl: true,
          workingHours: true,
          openingHours: true,
          legalUpdatedAt: true,
        },
      })
      .catch(() => null),
    prisma.servicePackage
      .findMany({
        where: { published: true },
        orderBy: { orderIndex: 'asc' },
        select: { name: true },
      })
      .catch(() => []),
  ]);

  const rawAddress = setting?.address?.trim() || setting?.studioAddress?.trim() || '';
  const address =
    rawAddress && rawAddress !== '31 Hùng Vương, Phường An Đông'
      ? rawAddress
      : '32/35 Cao Thắng, Phường Bàn Cờ, TP. Hồ Chí Minh';

  const rawHotline = setting?.hotlineDisplay?.trim() || setting?.hotline?.trim() || '';
  const hotline =
    rawHotline && rawHotline !== '0903.768.871' ? rawHotline : '0901 577 993';

  return {
    brandName: 'PlusMoments — Wedding Pictures & Films',
    address,
    hotline,
    email: setting?.contactEmail?.trim() || setting?.email?.trim() || 'contact@plusmoments.vn',
    baseUrl: (setting?.canonicalBaseUrl?.trim() || 'https://plusmoments.vn').replace(/\/+$/, ''),
    workingHours: setting?.workingHours?.trim() || setting?.openingHours?.trim() || '09:00 – 21:00 (Thứ 2 – Chủ Nhật)',
    packageNames: packages.map((p) => p.name).filter(Boolean),
    effectiveDate: setting?.legalUpdatedAt?.trim() || formatVietnamDate(),
  };
}

export function buildDefaultPrivacyPolicy(ctx: LegalStudioContext): string {
  const pkgList =
    ctx.packageNames.length > 0
      ? ctx.packageNames.join(', ')
      : 'CLASSIC, LUXURY, PREMIUM và các gói thiết kế Concept riêng (Bespoke)';

  return `## 1. Giới thiệu chung và Cam kết bảo mật

Chào mừng quý khách đến với **${ctx.brandName}** tại địa chỉ website chính thức **${ctx.baseUrl}**. Chúng tôi trân trọng sự tin tưởng của các cặp đôi khi lựa chọn PlusMoments đồng hành lưu giữ những khoảnh khắc trọng đại nhất trong đời.

Chính sách quyền riêng tư này được xây dựng tuân thủ **Nghị định 52/2013/NĐ-CP** về Thương mại điện tử, **Nghị định 13/2023/NĐ-CP** của Chính phủ về Bảo vệ dữ liệu cá nhân, đồng thời đáp ứng các tiêu chuẩn minh bạch dữ liệu của **Meta Platforms (Facebook & Instagram)**. Chính sách này giải thích rõ cách chúng tôi thu thập, lưu trữ, sử dụng và bảo vệ thông tin cá nhân cùng dữ liệu hình ảnh/phim cưới của quý khách.

## 2. Phạm vi và Loại dữ liệu cá nhân thu thập

Khi quý khách tương tác, đặt lịch tư vấn, đặt gói dịch vụ hoặc sử dụng các tiện ích trực tuyến trên **${ctx.baseUrl}**, hệ thống có thể thu thập các nhóm thông tin sau:

- **Thông tin định danh và liên hệ của cặp đôi:** Họ tên cô dâu và chú rể, số điện thoại, số Zalo, địa chỉ email, địa chỉ giao nhận ấn phẩm cưới.
- **Thông tin kế hoạch hôn lễ và đơn đặt dịch vụ:** Ngày tổ chức lễ gia tiên/tiệc cưới, địa điểm chụp ảnh hoặc sảnh tiệc, phân khúc ngân sách, gói dịch vụ quan tâm (${pkgList}), lịch sử đơn đặt cọc và trạng thái bàn giao sản phẩm.
- **Dữ liệu hình ảnh và video cưới riêng tư:** Toàn bộ tệp ảnh gốc, ảnh hậu kỳ (Retouch), video cưới và lựa chọn ảnh chỉnh sửa/in Photobook của khách hàng thông qua **Cổng Trả Ảnh Khách Hàng (\`/tra-anh/[slug]\`)**.
- **Dữ liệu Thiệp cưới điện tử & Sổ lưu bút (RSVP):** Thông tin hôn lễ cặp đôi khởi tạo trên \`/thiep-cuoi\`, tên khách mời, trạng thái xác nhận tham dự và lời chúc mừng do khách mời chủ động gửi.
- **Dữ liệu kỹ thuật & tương tác website:** Cookie phiên đăng nhập (\`httpOnly\`), danh sách gói yêu thích/đã xem lưu cục bộ trên trình duyệt, cùng dữ liệu đo lường ẩn danh nhằm tối ưu trải nghiệm hiển thị.

## 3. Mục đích sử dụng dữ liệu cá nhân

PlusMoments chỉ sử dụng dữ liệu cá nhân của quý khách cho các mục đích hợp pháp và minh bạch sau đây:

- **Tư vấn concept và lập báo giá riêng:** Kết nối trực tiếp qua Zalo/điện thoại/email hoặc thông qua Trợ lý AI tư vấn concept cưới để đề xuất gói chụp và lịch trình phù hợp.
- **Thực hiện hợp đồng và cung cấp dịch vụ:** Điều phối ekip nhiếp ảnh/quay phim, xác nhận giao dịch đặt cọc, gửi email xác nhận đơn hàng tự động và theo dõi tiến trình bàn giao ấn phẩm cưới (Photobook, ảnh cổng).
- **Vận hành Cổng Trả Ảnh riêng tư:** Cấp đường dẫn riêng kèm **Mã PIN bảo mật 6 số** để cô dâu chú rể duyệt ảnh, chọn hạn mức ảnh Chỉnh sửa (Retouch) & In Photobook, gửi ghi chú hậu kỳ trực tiếp cho thợ Photoshop và tải về tệp \`.JPG\` chất lượng cao.
- **Chăm sóc khách hàng và cải thiện chất lượng:** Giải đáp thắc mắc, bảo hành sản phẩm in ấn và nâng cao hiệu năng tải trang trên cả thiết bị di động lẫn máy tính.

## 4. Bảo mật dữ liệu hình ảnh và Quyền riêng tư Cổng Trả Ảnh

Chúng tôi hiểu rằng hình ảnh ngày cưới là tài sản tinh thần vô cùng riêng tư của mỗi gia đình:

- **Bảo vệ bằng Mã PIN 6 số:** Mọi dự án trả ảnh trên \`/tra-anh/[slug]\` đều được bảo vệ bằng mã PIN riêng biệt do PlusMoments cấp trực tiếp cho cặp đôi. Hệ thống ẩn hoàn toàn tên tệp kỹ thuật nội bộ trên giao diện công khai và chỉ cho phép truy cập đúng dự án được phân quyền.
- **Cam kết không tự ý sử dụng hình ảnh truyền thông:** PlusMoments **chỉ** đăng tải hình ảnh/thước phim cưới lên bộ sưu tập website, Fanpage Facebook hoặc Instagram khi có sự đồng ý rõ ràng từ cô dâu chú rể. Nếu quý khách có yêu cầu giữ kín hình ảnh hoàn toàn (Private Wedding), chúng tôi tuyệt đối tôn trọng và lưu trữ tách biệt.
- **Biện pháp bảo mật kỹ thuật:** Dữ liệu mật khẩu tài khoản được băm một chiều (\`bcryptjs\`), phiên đăng nhập sử dụng JWT ký số lưu trong cookie \`httpOnly\`, toàn bộ giao tiếp mã hóa qua giao thức **HTTPS/TLS**, và khu vực quản trị nội bộ áp dụng phân quyền 2 lớp (RBAC).

## 5. Cookie, Công cụ đo lường và Tích hợp bên thứ ba

Để đảm bảo nền tảng vận hành ổn định, nhanh chóng và mang lại trải nghiệm tốt nhất, **${ctx.baseUrl}** có tích hợp các dịch vụ bên thứ ba uy tín:

- **Google Analytics & Google Search Console:** Đo lường lưu lượng truy cập ẩn danh và tối ưu khả năng hiển thị tìm kiếm.
- **Meta Pixel & Meta Graph / Marketing API:** Đo lường hiệu quả chiến dịch truyền thông và hỗ trợ tương tác chính thống trên Fanpage *Plus Moments - Phóng Sự Cưới* (không tự động thu thập hay bán dữ liệu cá nhân trái phép).
- **Google Drive API:** Hỗ trợ đồng bộ kho ảnh/video cưới chất lượng cao cho Cổng Trả Ảnh khách hàng và trình chiếu phim cưới.
- **Google Gemini API:** Xử lý yêu cầu tư vấn concept cưới trực tiếp theo ngữ cảnh mà khách hàng chủ động nhập (không lưu trữ dữ liệu nhạy cảm để huấn luyện trái phép).

PlusMoments cam kết **không bán, cho thuê hoặc trao đổi** dữ liệu cá nhân của khách hàng cho bất kỳ bên thứ ba nào vì mục đích thương mại.

## 6. Quyền của chủ thể dữ liệu và Quy trình yêu cầu xóa dữ liệu (Nghị định 13/2023/NĐ-CP & Meta Policy)

Theo quy định tại Nghị định 13/2023/NĐ-CP và chính sách nền tảng Meta Developers, quý khách có đầy đủ quyền được biết, quyền truy cập, quyền chỉnh sửa, quyền rút lại sự đồng ý và **quyền yêu cầu xóa toàn bộ dữ liệu cá nhân** của mình.

**Hướng dẫn yêu cầu truy cập hoặc xóa dữ liệu (bao gồm dữ liệu tương tác từ Facebook/Meta App):**
1. Gửi email tới **${ctx.email}** với tiêu đề \`[Yêu cầu xóa dữ liệu cá nhân] — Họ tên & Số điện thoại\` hoặc nhắn trực tiếp qua Hotline/Zalo **${ctx.hotline}**.
2. Cung cấp thông tin xác minh chính chủ (email đăng ký, mã đơn hàng hoặc đường dẫn thiệp cưới/cổng trả ảnh liên quan).
3. Trong vòng **03 ngày làm việc**, bộ phận quản trị của PlusMoments sẽ xác nhận và tiến hành xóa vĩnh viễn dữ liệu cá nhân theo yêu cầu khỏi hệ thống cơ sở dữ liệu PostgreSQL cũng như gửi thông báo hoàn tất tới quý khách.

## 7. Thông tin đơn vị quản lý và Liên hệ

Mọi câu hỏi, góp ý hoặc yêu cầu liên quan đến Chính sách quyền riêng tư, quý khách vui lòng liên hệ trực tiếp:

- **Đơn vị quản lý:** ${ctx.brandName}
- **Địa chỉ Studio:** ${ctx.address}
- **Hotline / Zalo:** ${ctx.hotline}
- **Email hỗ trợ:** ${ctx.email}
- **Website:** ${ctx.baseUrl}
- **Giờ làm việc:** ${ctx.workingHours}`;
}

export function buildDefaultTermsOfService(ctx: LegalStudioContext): string {
  const pkgList =
    ctx.packageNames.length > 0
      ? ctx.packageNames.join(', ')
      : 'CLASSIC, LUXURY, PREMIUM và gói thiết kế Concept riêng (Bespoke)';

  return `## 1. Phạm vi áp dụng và Chấp thuận điều khoản

Các Điều khoản dịch vụ này điều chỉnh toàn bộ quá trình truy cập, sử dụng tiện ích trực tuyến (Thiệp cưới điện tử, Lịch Đỏ – Lịch Xanh, Trợ lý AI tư vấn, Cổng trả ảnh) và giao dịch đặt dịch vụ chụp ảnh, quay phim cưới tại **${ctx.brandName}** thông qua nền tảng **${ctx.baseUrl}**.

Khi quý khách gửi yêu cầu tư vấn, tạo đơn đặt lịch, xác nhận đặt cọc hoặc sử dụng bất kỳ tính năng nào trên website, quý khách xác nhận đã đọc, hiểu và đồng ý tuân thủ các quy định dưới đây.

## 2. Quy định đặt lịch, báo giá và thanh toán

- **Minh bạch danh mục dịch vụ:** Hệ thống cung cấp đầy đủ thông tin hạng mục nhân sự ekip, thời lượng tác nghiệp và sản phẩm bàn giao cho các gói dịch vụ hiện hành (${pkgList}) cùng các dịch vụ cộng thêm (Add-ons). Đối với gói thiết kế riêng (Bespoke), báo giá chi tiết sẽ được xác nhận bằng văn bản/hợp đồng sau buổi tư vấn.
- **Đặt cọc giữ lịch ekip:** Do tính chất đặc thù của ngày cưới (đặc biệt vào các ngày cao điểm **Lịch Đỏ**), lịch tác nghiệp của ekip PlusMoments chỉ được chính thức khóa và xác nhận sau khi khách hàng hoàn tất khoản **đặt cọc giữ lịch (thông thường 30% giá trị hợp đồng)** qua chuyển khoản VietQR, cổng thanh toán trực tuyến hoặc trực tiếp tại Studio.
- **Áp dụng mã ưu đãi (Voucher) và phụ phí di chuyển:** Các mã ưu đãi trên \`/checkout\` được kiểm tra tự động theo điều kiện thời hạn, giá trị đơn tối thiểu và trần giảm tối đa. Phụ phí di chuyển ekip ngoại thành TP.HCM, tỉnh lân cận hoặc ngoại cảnh xa (Đà Lạt, Phú Quốc...) được hiển thị minh bạch trước khi xác nhận đơn.
- **Tiến độ thanh toán còn lại:** Phần giá trị còn lại được thanh toán theo các mốc thỏa thuận trong hợp đồng (sau ngày chụp/quay và khi nghiệm thu bàn giao ấn phẩm hoàn chỉnh).

## 3. Quy trình thực hiện, chọn ảnh và bàn giao sản phẩm

- **Tác nghiệp đúng cam kết:** Ekip PlusMoments có mặt đúng giờ, đúng số lượng máy và nhân sự theo gói đã ký kết, phối hợp nhịp nhàng cùng gia đình hai bên trong suốt lễ gia tiên, ngoại cảnh và tiệc cưới.
- **Chọn ảnh hậu kỳ trực tuyến (\`/tra-anh/[slug]\`):** Sau ngày chụp, toàn bộ ảnh chọn lọc được tải lên **Cổng Trả Ảnh riêng tư** bảo vệ bằng mã PIN 6 số. Cô dâu chú rể trực tiếp chọn số lượng ảnh **Chỉnh sửa chuyên sâu (Retouch)** và ảnh **In Photobook** theo đúng hạn mức gói, đồng thời đính kèm ghi chú chỉnh sửa riêng cho từng khung hình trước khi bấm **Gửi Chốt Danh Sách**.
- **Thời gian hậu kỳ và bàn giao:** Ảnh đã qua xử lý màu sắc và Retouch được bàn giao dưới định dạng tệp **\`.JPG\` chất lượng cao** (hỗ trợ tải lẻ từng tấm hoặc tải trọn bộ ZIP). Các ấn phẩm vật lý (Album Photobook, ảnh cổng ép gỗ) được kiểm tra chất lượng nghiêm ngặt và cập nhật tiến độ giao nhận 4 bước trực tiếp trên tài khoản \`/tai-khoan\`.

## 4. Chính sách dời lịch, hủy dịch vụ và hoàn cọc

- **Hỗ trợ dời lịch linh hoạt:** Trong trường hợp cặp đôi cần thay đổi ngày cưới hoặc ngày chụp do lý do khách quan (thời tiết xấu khi chụp ngoại cảnh, sự cố sức khỏe hoặc biến cố gia đình), PlusMoments hỗ trợ dời lịch miễn phí **01 lần** nếu thông báo trước tối thiểu **15 ngày** (tùy thuộc tình trạng lịch trống của ekip vào ngày mới).
- **Chính sách hủy dịch vụ:** Khoản tiền đặt cọc dùng để khóa lịch độc quyền của ekip và từ chối các yêu cầu đặt trùng ngày khác; do đó trường hợp đơn phương hủy hợp đồng không thuộc sự kiện bất khả kháng sẽ không được hoàn lại tiền cọc (hoặc áp dụng quy định cụ thể trong hợp đồng dịch vụ đã ký).
- **Trường hợp bất khả kháng từ phía Studio:** Nếu xảy ra sự cố bất khả kháng ngoài tầm kiểm soát, PlusMoments có trách nhiệm bố trí ekip tương đương hoặc cao cấp hơn đảm bảo trọn vẹn ngày lễ, hoặc hoàn trả 100% khoản tiền đã thanh toán theo thỏa thuận.

## 5. Bản quyền tác phẩm và Quyền sở hữu trí tuệ

- **Quyền sở hữu trí tuệ:** Toàn bộ tác phẩm nhiếp ảnh, thước phim cưới, thiết kế thiệp cưới điện tử, bài viết Cẩm nang cưới và giao diện trên **${ctx.baseUrl}** thuộc quyền sở hữu trí tuệ của **${ctx.brandName}**.
- **Quyền sử dụng của khách hàng:** Cô dâu chú rể được cấp **quyền sử dụng cá nhân trọn đời** đối với toàn bộ ảnh và phim đã bàn giao (lưu trữ, in ấn gia đình, chia sẻ trên mạng xã hội cá nhân). Không được sử dụng tác phẩm cho mục đích thương mại/quảng cáo của bên thứ ba nếu chưa có sự đồng ý bằng văn bản từ PlusMoments.
- **Trách nhiệm khi sử dụng tiện ích trực tuyến:** Khách hàng cam kết cung cấp thông tin chính xác khi đặt lịch, không gửi nội dung vi phạm pháp luật hoặc mã độc vào ô đánh giá, ghi chú đơn hàng và sổ lưu bút RSVP.

## 6. Giới hạn trách nhiệm và Thay đổi điều khoản

- PlusMoments nỗ lực duy trì hệ thống website, Cổng trả ảnh và Thiệp cưới điện tử vận hành ổn định 24/7; tuy nhiên không chịu trách nhiệm đối với các gián đoạn ngoài ý muốn do hạ tầng đường truyền Internet hoặc dịch vụ bên thứ ba.
- Chúng tôi có quyền cập nhật, điều chỉnh nội dung Điều khoản dịch vụ để phù hợp với quy định pháp luật hiện hành và thực tế vận hành. Mọi thay đổi sẽ được công bố công khai cùng **Ngày hiệu lực mới nhất** ngay trên trang này.

## 7. Thông tin liên hệ và Giải quyết khiếu nại

Mọi thắc mắc hoặc yêu cầu hỗ trợ liên quan đến dịch vụ và điều khoản sử dụng, quý khách vui lòng liên hệ trực tiếp đội ngũ PlusMoments:

- **Thương hiệu:** ${ctx.brandName}
- **Địa chỉ Studio:** ${ctx.address}
- **Hotline / Zalo:** ${ctx.hotline}
- **Email:** ${ctx.email}
- **Website:** ${ctx.baseUrl}
- **Giờ làm việc:** ${ctx.workingHours}`;
}

export async function getResolvedLegalDocument(type: LegalDocType) {
  const [ctx, setting] = await Promise.all([
    getLegalStudioContext(),
    prisma.systemSetting
      .findUnique({
        where: { id: 'default' },
        select: {
          legalPrivacyPolicyContent: true,
          legalTermsOfServiceContent: true,
          legalUpdatedAt: true,
        },
      })
      .catch(() => null),
  ]);

  const customRaw =
    type === 'privacy'
      ? setting?.legalPrivacyPolicyContent?.trim() || ''
      : setting?.legalTermsOfServiceContent?.trim() || '';

  const defaultContent =
    type === 'privacy' ? buildDefaultPrivacyPolicy(ctx) : buildDefaultTermsOfService(ctx);

  const content = customRaw || defaultContent;
  const toc = extractLegalToc(content);

  return {
    type,
    title: type === 'privacy' ? 'Chính Sách Quyền Riêng Tư' : 'Điều Khoản Dịch Vụ',
    eyebrow: type === 'privacy' ? 'PRIVACY POLICY & DATA PROTECTION' : 'TERMS OF SERVICE & BOOKING POLICY',
    subtitle:
      type === 'privacy'
        ? 'Cam kết minh bạch trong thu thập, bảo vệ dữ liệu cá nhân và quyền riêng tư hình ảnh cưới theo Nghị định 13/2023/NĐ-CP & tiêu chuẩn Meta.'
        : 'Quy định rõ ràng về đặt lịch, thanh toán đặt cọc, chọn ảnh hậu kỳ, bàn giao ấn phẩm và quyền sở hữu trí tuệ tại PlusMoments.',
    effectiveDate: setting?.legalUpdatedAt?.trim() || ctx.effectiveDate,
    content,
    defaultContent,
    isCustom: Boolean(customRaw),
    toc,
    contact: ctx,
  };
}

export async function refreshLegalContentWithGemini(type: LegalDocType): Promise<{
  content: string;
  model: string;
}> {
  const [ctx, setting] = await Promise.all([
    getLegalStudioContext(),
    prisma.systemSetting
      .findUnique({
        where: { id: 'default' },
        select: { geminiApiKey: true, geminiModel: true },
      })
      .catch(() => null),
  ]);

  const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error('Chưa cấu hình Gemini API Key trong Cài đặt Admin hoặc .env.');
  }

  const preferredModel = (setting?.geminiModel || 'gemini-3.1-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const candidateModels = [
    preferredModel,
    'gemini-3.1-flash-lite',
    'gemini-3.5-flash',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
    'gemini-2.5-flash',
  ].filter((m, idx, arr) => Boolean(m) && arr.indexOf(m) === idx);

  const baseDraft =
    type === 'privacy' ? buildDefaultPrivacyPolicy(ctx) : buildDefaultTermsOfService(ctx);

  const systemInstruction = `Bạn là Chuyên gia Pháp lý Thương mại Điện tử Việt Nam (am hiểu Nghị định 52/2013/NĐ-CP, Nghị định 13/2023/NĐ-CP và chính sách kiểm duyệt Meta Developers) đang biên tập tài liệu pháp lý cho thương hiệu chụp ảnh/quay phim cưới cao cấp PlusMoments.
YÊU CẦU:
1. Trả về văn bản Markdown sạch (dùng tiêu đề ## cho từng mục lớn, đánh số 1. đến 7., không bọc trong code fence \`\`\`markdown).
2. Giữ văn phong trang trọng, rõ ràng, dễ đọc chuẩn thương hiệu Haute Couture.
3. Bắt buộc phản ánh chính xác dữ liệu thật: tên thương hiệu "${ctx.brandName}", địa chỉ "${ctx.address}", hotline "${ctx.hotline}", email "${ctx.email}", website "${ctx.baseUrl}", danh sách gói dịch vụ hiện có (${ctx.packageNames.join(', ') || 'CLASSIC, LUXURY, PREMIUM'}), cổng trả ảnh bảo mật PIN 6 số (\`/tra-anh/[slug]\`) xuất file .JPG và thiệp cưới điện tử RSVP (\`/thiep-cuoi\`).
4. Với Chính sách quyền riêng tư, bắt buộc có mục hướng dẫn yêu cầu xóa dữ liệu cá nhân rõ ràng để vượt qua kiểm duyệt Live Mode của Meta Developers.`;

  const userPrompt = `Hãy rà soát, làm mới và hoàn thiện tài liệu "${
    type === 'privacy' ? 'Chính Sách Quyền Riêng Tư' : 'Điều Khoản Dịch Vụ'
  }" dưới đây theo dữ liệu mới nhất của hệ thống:\n\n${baseDraft}`;

  let lastErr = '';
  for (const modelName of candidateModels) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 4096,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        lastErr = `${modelName}: ${payload?.error?.message || `HTTP ${res.status}`}`;
        continue;
      }
      const parts: any[] = payload?.candidates?.[0]?.content?.parts || [];
      const textOut = parts
        .filter((p) => !p?.thought && typeof p?.text === 'string')
        .map((p) => p.text)
        .join('\n')
        .replace(/^```(?:markdown|md)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      if (textOut.length > 400) {
        return { content: textOut, model: modelName };
      }
    } catch (err: any) {
      lastErr = `${modelName}: ${err?.message || 'Timeout'}`;
    }
  }

  throw new Error(`Không thể gọi Gemini AI làm mới nội dung pháp lý (${lastErr}).`);
}
