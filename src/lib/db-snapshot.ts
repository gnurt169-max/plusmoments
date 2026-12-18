export interface SnapshotTableSpec {
  key: string;       // Canonical model name in snapshot JSON (e.g. "Album")
  delegate: string;  // PrismaClient delegate property (e.g. "album")
  label: string;     // Human-readable Vietnamese label for UI summary
}

/**
 * ALL 36 Prisma models in exact parent-first topological order (FK-safe):
 * - Export reads all tables in this order.
 * - Import deletes in REVERSE order (children first) and inserts in FORWARD order (parents first),
 *   so it works reliably with or without PostgreSQL SUPERUSER privileges!
 */
export const SNAPSHOT_TABLES: SnapshotTableSpec[] = [
  { key: 'AdminUser', delegate: 'adminUser', label: 'Tài khoản Quản trị' },
  { key: 'SystemSetting', delegate: 'systemSetting', label: 'Cài đặt Hệ thống' },
  { key: 'HomePageConfig', delegate: 'homePageConfig', label: 'Cấu hình Trang chủ' },
  { key: 'StudioLocation', delegate: 'studioLocation', label: 'Địa điểm Studio' },
  { key: 'NotificationSetting', delegate: 'notificationSetting', label: 'Cấu hình Thông báo' },
  { key: 'AlbumConcept', delegate: 'albumConcept', label: 'Danh mục Concept' },
  { key: 'BlogCategory', delegate: 'blogCategory', label: 'Chuyên mục Blog' },
  { key: 'ServiceCategory', delegate: 'serviceCategory', label: 'Danh mục Dịch vụ' },
  { key: 'ServicePackage', delegate: 'servicePackage', label: 'Gói Dịch vụ' },
  { key: 'Voucher', delegate: 'voucher', label: 'Mã Ưu đãi (Voucher)' },
  { key: 'Customer', delegate: 'customer', label: 'Khách hàng' },
  { key: 'MediaFolder', delegate: 'mediaFolder', label: 'Thư mục Kho Media' },
  { key: 'MediaFile', delegate: 'mediaFile', label: 'Ảnh Kho Media' },
  { key: 'Album', delegate: 'album', label: 'Bộ Sưu Tập (Album)' },
  { key: 'AlbumMedia', delegate: 'albumMedia', label: 'Ảnh trong Album' },
  { key: 'Testimonial', delegate: 'testimonial', label: 'Cảm nhận Khách hàng' },
  { key: 'BlogPost', delegate: 'blogPost', label: 'Bài viết Blog SEO' },
  { key: 'PostImage', delegate: 'postImage', label: 'Ảnh bài Blog' },
  { key: 'LeadBooking', delegate: 'leadBooking', label: 'Yêu cầu Tư vấn (Leads)' },
  { key: 'PackageReview', delegate: 'packageReview', label: 'Đánh giá Gói dịch vụ' },
  { key: 'Order', delegate: 'order', label: 'Đơn hàng / Đặt cọc' },
  { key: 'PricingFaq', delegate: 'pricingFaq', label: 'Câu hỏi Bảng giá' },
  { key: 'PackageAddon', delegate: 'packageAddon', label: 'Dịch vụ Cộng thêm' },
  { key: 'ClientGallery', delegate: 'clientGallery', label: 'Dự án Trả ảnh (Proofing)' },
  { key: 'WeddingInvitation', delegate: 'weddingInvitation', label: 'Thiệp Cưới Online' },
  { key: 'InvitationRsvp', delegate: 'invitationRsvp', label: 'RSVP Thiệp cưới' },
  { key: 'SocialAutoConfig', delegate: 'socialAutoConfig', label: 'Cấu hình Auto-Post' },
  { key: 'ScheduledSocialPost', delegate: 'scheduledSocialPost', label: 'Bài đăng Fanpage' },
  { key: 'BlogAutoConfig', delegate: 'blogAutoConfig', label: 'Cấu hình Auto-Blog' },
  { key: 'UrlIndexStatus', delegate: 'urlIndexStatus', label: 'Trạng thái Google Index' },
  { key: 'CalendarDayOverride', delegate: 'calendarDayOverride', label: 'Lịch Đỏ - Xanh' },
  { key: 'LoginLog', delegate: 'loginLog', label: 'Nhật ký Đăng nhập' },
  { key: 'MonitoredSocialSource', delegate: 'monitoredSocialSource', label: 'Nguồn Group theo dõi' },
  { key: 'SocialCommentOpportunity', delegate: 'socialCommentOpportunity', label: 'Cơ hội Bình luận AI' },
  { key: 'AdCampaignDraft', delegate: 'adCampaignDraft', label: 'Chiến dịch Ads Copilot' },
  { key: 'AiJobQueue', delegate: 'aiJobQueue', label: 'Hàng đợi Tác vụ AI' },
];

export const SNAPSHOT_SCHEMA_VERSION = '1.0';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Prepares a deserialized JSON row for Prisma `createMany`:
 * - Converts ISO-8601 date strings back to Date instances on top-level fields.
 * - Drops top-level `undefined` values.
 * - Leaves `null` intact for scalar/relation fields; converts `null` on known JSON columns safely.
 */
const NULLABLE_JSON_FIELDS = new Set([
  'footerNavCol1Links',
  'footerNavCol2Links',
  'footerPolicyLinks',
  'pricingFaqs',
  'videoLinks',
  'aiContextChunk',
  'semanticChunks',
  'selectedAddons',
  'items',
  'galleryImages',
  'chunkMatchProof',
  'targeting',
  'variantA',
  'variantB',
  'payload',
  'heroSlides',
  'galleryHighlights',
]);

export function hydrateRowForPrismaInsert(raw: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(raw || {})) {
    if (v === undefined) continue;
    if (v === null && NULLABLE_JSON_FIELDS.has(k)) {
      // Omit null nullable Json fields so Prisma uses SQL NULL cleanly without JsonNull enum mismatch
      continue;
    }
    if (typeof v === 'string' && ISO_DATE_RE.test(v)) {
      const parsed = new Date(v);
      out[k] = Number.isNaN(parsed.getTime()) ? v : parsed;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function isLocalhostHost(hostHeader: string | null | undefined): boolean {
  const host = String(hostHeader || '').toLowerCase().trim();
  if (!host) return false;
  return (
    host.startsWith('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('[::1]') ||
    host.endsWith('.local')
  );
}
