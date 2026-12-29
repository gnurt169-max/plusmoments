import type { PricingPackageData } from '@/components/pricing/LuxuryPricingSection';
import type { GoogleDriveVideoItem } from '@/components/ui/GoogleDriveVideoPlayer';
import {
  extractPackageHighlights,
  extractPackageInclusions,
} from '@/lib/package-features';
import { resolvePackageVideoSources } from '@/lib/video-url';

export const MIN_FOCUSED_PACKAGES = 2;
export const MAX_FOCUSED_PACKAGES = 3;
export const QUICK_PREVIEW_MAX_IMAGES = 3;
export const QUICK_PREVIEW_CLIP_SECONDS = 15;

export interface PackageStyleMeta {
  styleTag: string;
  styleLabel: string;
  description: string;
  tone: 'traditional' | 'hybrid' | 'cinema';
}

export interface PackagePreviewMedia {
  images: string[];
  video: GoogleDriveVideoItem | null;
  hasMedia: boolean;
}

export interface PackageTierBadge {
  tierType: 'signature' | 'premium' | 'standard';
  isLuxury: boolean;
  isPremium: boolean;
  label: string | null;
}

export interface IndexedComparisonPackage {
  pkg: PricingPackageData;
  originalIndex: number;
  tierLabel: string;
  badge: PackageTierBadge;
  items: string[];
  normalizedKeySet: Set<string>;
  featureCount: number;
}

export interface ComparisonMatrixRow {
  title: string;
  normalizedKey: string;
  count: number;
  firstOriginalIdx: number;
  lastOriginalIdx: number;
  originalOrder: number;
}

export interface VisibleComparisonRow extends ComparisonMatrixRow {
  includedVisibleCount: number;
  firstIncludedVisibleIdx: number;
}

/**
 * Làm sạch chuỗi hiển thị quyền lợi:
 * - Chuẩn hóa Unicode NFC để đồng bộ tiếng Việt dựng sẵn / tổ hợp
 * - Xóa bullet và ký tự sao đầu dòng (tuân thủ kỷ luật thương hiệu Quiet Luxury)
 */
export function cleanComparisonFeatureText(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .normalize('NFC')
    .trim()
    .replace(/^[-•*\u2726\u2728✓✔▪▸►★☆–—]+\s*/, '')
    .replace(/[\u2726\u2728★☆]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Chuẩn hóa khóa đối chiếu quyền lợi giữa các gói:
 * - Khớp các biến thể chỉ khác dấu cách, bảng mã Unicode NFC/NFD, dấu nối (- / – / —) hoặc dấu nhân (30x30 / 30×30)
 * - Tuyệt đối không gộp nhầm khác định lượng/bản chất (ví dụ: "1 máy chụp" khác "2 máy chụp", "máy chụp" khác "máy quay")
 */
export function normalizeComparisonFeatureKey(raw: string): string {
  const cleaned = cleanComparisonFeatureText(raw);
  if (!cleaned) return '';

  return cleaned
    .toLowerCase()
    .replace(/[–—]/g, '-')
    .replace(/(\d)\s*[x×]\s*(\d)/g, '$1x$2')
    .replace(/\s*\+\s*/g, ' + ')
    .replace(/\s*\/\s*/g, ' / ')
    .replace(/\s+-\s+/g, ' - ')
    .replace(/[.,;:\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Xác định badge và cấp bậc hiển thị chuẩn Quiet Luxury dựa trên chỉ số TIER gốc (originalIndex)
 * để đảm bảo khi thu gọn còn 2–3 gói vẫn giữ nguyên danh hiệu và thứ bậc thật của từng gói.
 */
export function getPackageTierBadge(
  pkg: PricingPackageData,
  originalIndex: number
): PackageTierBadge {
  const upper = (pkg.name || '').toUpperCase();

  if (upper.includes('PREMIUM') || originalIndex >= 4) {
    return {
      tierType: 'premium',
      isLuxury: false,
      isPremium: true,
      label: 'HAUTE COUTURE',
    };
  }

  if (upper.includes('LUXURY') || originalIndex === 3) {
    return {
      tierType: 'signature',
      isLuxury: true,
      isPremium: false,
      label: 'SIGNATURE',
    };
  }

  return {
    tierType: 'standard',
    isLuxury: false,
    isPremium: false,
    label: null,
  };
}

/**
 * Định dạng giá niêm yết thật từ DB.
 * Gói Bespoke (price === 0) trả về null — tuyệt đối không bịa giá số.
 */
export function formatComparisonPrice(price?: number | null): string | null {
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return null;
  }
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(price))}đ`;
}

/**
 * Xây dựng mô hình đối chiếu nhất quán từ mảng gói dịch vụ thật trong PostgreSQL:
 * - Gộp trùng quyền lợi trong cùng 1 gói theo normalizedKey
 * - Tổng hợp toàn bộ tiêu chí và sắp xếp theo Bậc Thang Giá Trị (Value Staircase Sort)
 * - Đảm bảo featureCount của mỗi cột luôn khớp 100% với số quyền lợi có dấu ✓ / Nâng cấp của cột đó
 */
export function buildPackageComparisonModel(packages: PricingPackageData[]): {
  indexedPackages: IndexedComparisonPackage[];
  allRows: ComparisonMatrixRow[];
} {
  const indexedPackages: IndexedComparisonPackage[] = packages.map((pkg, originalIndex) => {
    const highlights = extractPackageHighlights(pkg);
    const inclusions = extractPackageInclusions(pkg);
    const items: string[] = [];
    const normalizedKeySet = new Set<string>();

    const addItem = (raw: string) => {
      const cleaned = cleanComparisonFeatureText(raw);
      const key = normalizeComparisonFeatureKey(cleaned);
      if (!cleaned || !key || normalizedKeySet.has(key)) return;
      normalizedKeySet.add(key);
      items.push(cleaned);
    };

    highlights.forEach(addItem);
    inclusions.forEach(addItem);

    return {
      pkg,
      originalIndex,
      tierLabel: `TIER 0${originalIndex + 1}`,
      badge: getPackageTierBadge(pkg, originalIndex),
      items,
      normalizedKeySet,
      featureCount: normalizedKeySet.size,
    };
  });

  const rowMap = new Map<string, ComparisonMatrixRow>();
  let order = 0;

  indexedPackages.forEach((entry) => {
    entry.items.forEach((item) => {
      const key = normalizeComparisonFeatureKey(item);
      if (!key) return;
      const existing = rowMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.lastOriginalIdx = Math.max(existing.lastOriginalIdx, entry.originalIndex);
        if (item.length > existing.title.length) {
          existing.title = item;
        }
      } else {
        rowMap.set(key, {
          title: item,
          normalizedKey: key,
          count: 1,
          firstOriginalIdx: entry.originalIndex,
          lastOriginalIdx: entry.originalIndex,
          originalOrder: order++,
        });
      }
    });
  });

  const allRows = Array.from(rowMap.values()).sort((a, b) => {
    if (a.firstOriginalIdx !== b.firstOriginalIdx) {
      return a.firstOriginalIdx - b.firstOriginalIdx;
    }
    if (b.count !== a.count) return b.count - a.count;
    if (b.lastOriginalIdx !== a.lastOriginalIdx) {
      return b.lastOriginalIdx - a.lastOriginalIdx;
    }
    return a.originalOrder - b.originalOrder;
  });

  return { indexedPackages, allRows };
}

/**
 * Lọc và sắp xếp các dòng quyền lợi theo đúng tập gói đang hiển thị:
 * - Tự động ẩn dòng mà tất cả gói đang đối chiếu đều không có (tránh hàng trống "— | —")
 * - Khi diffOnly = true: chỉ giữ những tiêu chí có sự khác biệt giữa các gói đang xem
 * - Tính lại firstIncludedVisibleIdx theo đúng cột đang hiển thị để nhãn "Nâng cấp" luôn chính xác
 */
export function getVisibleComparisonRows(
  allRows: ComparisonMatrixRow[],
  visiblePackages: IndexedComparisonPackage[],
  diffOnly: boolean
): {
  rows: VisibleComparisonRow[];
  totalRelevantCount: number;
} {
  if (visiblePackages.length === 0) {
    return { rows: [], totalRelevantCount: 0 };
  }

  const relevant: VisibleComparisonRow[] = [];

  for (const row of allRows) {
    let includedVisibleCount = 0;
    let firstIncludedVisibleIdx = -1;

    visiblePackages.forEach((entry, visibleIdx) => {
      if (entry.normalizedKeySet.has(row.normalizedKey)) {
        includedVisibleCount += 1;
        if (firstIncludedVisibleIdx === -1) {
          firstIncludedVisibleIdx = visibleIdx;
        }
      }
    });

    if (includedVisibleCount === 0) continue;

    relevant.push({
      ...row,
      includedVisibleCount,
      firstIncludedVisibleIdx,
    });
  }

  const filtered = diffOnly
    ? relevant.filter((row) => row.includedVisibleCount < visiblePackages.length)
    : relevant;

  const sorted = [...filtered].sort((a, b) => {
    if (a.firstIncludedVisibleIdx !== b.firstIncludedVisibleIdx) {
      return a.firstIncludedVisibleIdx - b.firstIncludedVisibleIdx;
    }
    if (b.includedVisibleCount !== a.includedVisibleCount) {
      return b.includedVisibleCount - a.includedVisibleCount;
    }
    return a.originalOrder - b.originalOrder;
  });

  return {
    rows: sorted,
    totalRelevantCount: relevant.length,
  };
}

/**
 * Sắp xếp danh sách gói đã chọn theo thứ tự TIER gốc tăng dần để giữ bậc thang giá trị mạch lạc.
 */
export function resolveVisiblePackages(
  indexedPackages: IndexedComparisonPackage[],
  selectedIds: string[]
): {
  validSelectedIds: string[];
  isFocusMode: boolean;
  visiblePackages: IndexedComparisonPackage[];
} {
  const validSet = new Set(indexedPackages.map((item) => item.pkg.id));
  const validSelectedIds = selectedIds.filter((id) => validSet.has(id));
  const canFocus = indexedPackages.length > MAX_FOCUSED_PACKAGES;
  const isFocusMode = canFocus && validSelectedIds.length >= MIN_FOCUSED_PACKAGES;

  if (!isFocusMode) {
    return {
      validSelectedIds,
      isFocusMode: false,
      visiblePackages: indexedPackages,
    };
  }

  const selectedLookup = new Set(validSelectedIds);
  const visiblePackages = indexedPackages.filter((item) => selectedLookup.has(item.pkg.id));

  return {
    validSelectedIds,
    isFocusMode: visiblePackages.length >= MIN_FOCUSED_PACKAGES,
    visiblePackages:
      visiblePackages.length >= MIN_FOCUSED_PACKAGES ? visiblePackages : indexedPackages,
  };
}

export function toggleFocusedPackageId(
  currentIds: string[],
  targetId: string
): string[] {
  if (currentIds.includes(targetId)) {
    return currentIds.filter((id) => id !== targetId);
  }
  if (currentIds.length >= MAX_FOCUSED_PACKAGES) {
    return currentIds;
  }
  return [...currentIds, targetId];
}

/**
 * Trích xuất 2–3 ảnh mẫu đại diện thực tế của gói từ dữ liệu hiện có:
 * ưu tiên demoImages + coverImage, bổ sung cover của album liên kết nếu chưa đủ số lượng.
 */
export function extractPackagePreviewImages(
  pkg: PricingPackageData,
  maxCount: number = QUICK_PREVIEW_MAX_IMAGES
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushUrl = (raw?: string | null) => {
    if (!raw || typeof raw !== 'string') return;
    const clean = raw.trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    result.push(clean);
  };

  if (pkg.coverImage) {
    pushUrl(pkg.coverImage);
  }

  if (pkg.demoImages) {
    try {
      const parsed = Array.isArray(pkg.demoImages)
        ? pkg.demoImages
        : JSON.parse(pkg.demoImages);
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          if (typeof item === 'string') pushUrl(item);
        });
      }
    } catch {
      // Bỏ qua chuỗi JSON không hợp lệ
    }
  }

  if (result.length < maxCount && Array.isArray(pkg.albums)) {
    pkg.albums.forEach((album) => {
      if (result.length < maxCount) {
        pushUrl(album?.coverImage);
      }
    });
  }

  return result.slice(0, Math.max(1, maxCount));
}

/**
 * Lấy thước phim mẫu hợp lệ đầu tiên của gói từ videoLinks hiện có.
 */
export function extractPackagePreviewVideo(
  pkg: PricingPackageData
): GoogleDriveVideoItem | null {
  if (!Array.isArray(pkg.videoLinks) || pkg.videoLinks.length === 0) {
    return null;
  }

  for (const item of pkg.videoLinks) {
    if (!item || typeof item.driveUrl !== 'string') continue;
    const resolved = resolvePackageVideoSources(item.driveUrl);
    if (resolved && (resolved.videoUrls.length > 0 || resolved.fallbackIframeUrl)) {
      return item;
    }
  }

  return null;
}

/**
 * Tổng hợp toàn bộ media xem nhanh (tối đa 3 ảnh + 1 clip mẫu) cho mỗi gói.
 */
export function extractPackagePreviewMedia(
  pkg: PricingPackageData
): PackagePreviewMedia {
  const images = extractPackagePreviewImages(pkg, QUICK_PREVIEW_MAX_IMAGES);
  const video = extractPackagePreviewVideo(pkg);
  return {
    images,
    video,
    hasMedia: images.length > 0 || video !== null,
  };
}

/**
 * Xác định nhãn phong cách trực quan (Truyền thống vs Kết hợp vs Phóng sự điện ảnh)
 * dựa trên dữ liệu tên gói, quyền lợi thật và cấp bậc TIER để khách dễ đối chiếu bằng mắt.
 */
export function getPackageStyleMeta(
  pkg: PricingPackageData,
  originalIndex: number
): PackageStyleMeta {
  const upperName = (pkg.name || '').toUpperCase();
  const highlights = extractPackageHighlights(pkg);
  const inclusions = extractPackageInclusions(pkg);
  const combined = `${pkg.name || ''} ${pkg.subtitle || ''} ${highlights.join(' ')} ${inclusions.join(' ')}`
    .normalize('NFC')
    .toLowerCase();

  const hasCinemaKeywords = /điện ảnh|cinema|flycam|same-day|highlight|pre-wedding film/.test(
    combined
  );
  const hasDocumentaryKeywords = /phóng sự/.test(combined);
  const hasTraditionalKeywords = /truyền thống|gia tiên|nghi thức/.test(combined);
  const hasVideoKeywords = /quay phim|máy quay|video|phim cưới|clip|highlight/.test(combined);

  if (upperName.includes('PREMIUM') || originalIndex >= 4) {
    return {
      styleTag: 'Phim phóng sự điện ảnh',
      styleLabel: 'Phóng Sự Điện Ảnh Haute Couture',
      description:
        'Ngôn ngữ kể chuyện điện ảnh đa góc máy, xử lý ánh sáng & nhịp dựng giàu cảm xúc cho ngày trọng đại.',
      tone: 'cinema',
    };
  }

  if (upperName.includes('LUXURY') || originalIndex === 3) {
    return {
      styleTag: 'Phim phóng sự điện ảnh',
      styleLabel: 'Phóng Sự Cưới & Phim Điện Ảnh',
      description:
        'Tập trung cảm xúc tự nhiên, chuyển động điện ảnh mượt mà cùng hệ khung hình nghệ thuật đồng bộ.',
      tone: 'cinema',
    };
  }

  if (upperName.includes('DELUXE') || originalIndex === 2) {
    if (hasCinemaKeywords && !hasTraditionalKeywords) {
      return {
        styleTag: 'Phóng sự & điện ảnh',
        styleLabel: 'Ảnh & Phim Phóng Sự Hiện Đại',
        description:
          'Cân bằng giữa nhịp kể chuyện phóng sự tự nhiên và các khung hình nghi lễ chỉn chu.',
        tone: 'hybrid',
      };
    }
    return {
      styleTag: 'Truyền thống kết hợp phóng sự',
      styleLabel: 'Ảnh Truyền Thống & Phóng Sự Cân Bằng',
      description:
        'Giữ trọn nghi thức trang trọng truyền thống, đồng thời đan xen góc nhìn phóng sự giàu cảm xúc.',
      tone: 'hybrid',
    };
  }

  if (hasCinemaKeywords && hasDocumentaryKeywords && !hasTraditionalKeywords) {
    return {
      styleTag: 'Phóng sự tinh gọn',
      styleLabel: 'Phóng Sự Cưới Tinh Gọn',
      description:
        'Ghi lại khoảnh khắc tự nhiên với bố cục tối giản, phù hợp buổi lễ ấm cúng.',
      tone: 'hybrid',
    };
  }

  return {
    styleTag: hasVideoKeywords ? 'Phim & ảnh truyền thống' : 'Ảnh truyền thống',
    styleLabel: hasVideoKeywords
      ? 'Chụp & Quay Phim Truyền Thống Chỉn Chu'
      : 'Chụp Ảnh Truyền Thống & Gia Tiên',
    description:
      'Ghi hình đầy đủ nghi thức Gia Tiên, khoảnh khắc gia đình rõ nét, sáng trong và trang trọng.',
    tone: 'traditional',
  };
}

