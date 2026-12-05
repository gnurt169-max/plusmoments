import { prisma } from '@/lib/prisma';
import {
  buildWeddingCalendarMonth,
  pad2,
  parseFlexibleDateKey,
  type CalendarBookingRef,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

export interface CalendarConceptPhotos {
  ceremony: string; // HIGH (Lịch Đỏ — Lễ Gia Tiên / Phóng Sự Cưới)
  weekend: string; // MEDIUM (Lịch Cam — Studio / Luxury / Cuối tuần)
  prewedding: string; // LOW (Lịch Xanh — Ngoại cảnh / Pre-wedding lãng mạn)
}

const DEFAULT_FALLBACK_PHOTO = '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';

/**
 * Resolve real wedding photographs from published Albums in PostgreSQL
 * to pair each calendar demand mood with authentic PlusMoments imagery.
 */
export async function getCalendarConceptPhotos(): Promise<CalendarConceptPhotos> {
  const albums = await prisma.album
    .findMany({
      where: {
        published: true,
        coverImage: { not: '' },
      },
      orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
      take: 24,
      select: {
        title: true,
        concept: true,
        location: true,
        coverImage: true,
      },
    })
    .catch(() => []);

  const validAlbums = albums.filter((a) => a.coverImage && a.coverImage.trim().length > 0);
  if (validAlbums.length === 0) {
    return {
      ceremony: DEFAULT_FALLBACK_PHOTO,
      weekend: DEFAULT_FALLBACK_PHOTO,
      prewedding: DEFAULT_FALLBACK_PHOTO,
    };
  }

  const pickByKeywords = (keywords: string[], used: Set<string>): string => {
    for (const album of validAlbums) {
      if (used.has(album.coverImage)) continue;
      const hay = `${album.title} ${album.concept || ''} ${album.location || ''}`.toLowerCase();
      if (keywords.some((kw) => hay.includes(kw))) {
        used.add(album.coverImage);
        return album.coverImage;
      }
    }
    const unused = validAlbums.find((a) => !used.has(a.coverImage));
    const chosen = (unused || validAlbums[0]).coverImage;
    used.add(chosen);
    return chosen;
  };

  const used = new Set<string>();
  const ceremony = pickByKeywords(
    ['phóng sự', 'gia tiên', 'vu quy', 'thành hôn', 'lễ cưới', 'áo dài', 'tiệc', 'truyền thống'],
    used
  );
  const prewedding = pickByKeywords(
    ['đà lạt', 'ngoại cảnh', 'pre-wedding', 'prewedding', 'biển', 'vườn', 'thiên nhiên', 'rừng', 'hoàng hôn'],
    used
  );
  const weekend = pickByKeywords(
    ['studio', 'hàn quốc', 'luxury', 'minimal', 'classic', 'phim trường', 'tinh khôi'],
    used
  );

  return {
    ceremony,
    weekend,
    prewedding,
  };
}

export async function getWeddingCalendarMonthData(params: {
  year: number;
  month: number; // 1-12
  includeAdminDetails?: boolean;
}): Promise<WeddingCalendarMonthSummary> {
  const { year, month, includeAdminDetails = false } = params;
  const monthPrefix = `${year}-${pad2(month)}-`;

  const [overrides, leads, orders] = await Promise.all([
    prisma.calendarDayOverride
      .findMany({
        where: {
          dateKey: { startsWith: monthPrefix },
        },
      })
      .catch(() => []),
    prisma.leadBooking
      .findMany({
        where: {
          status: { not: 'CANCELLED' },
          weddingDate: { not: null },
        },
        select: {
          id: true,
          fullName: true,
          phone: true,
          weddingDate: true,
          packageInterested: true,
          expectedPackage: true,
          status: true,
          notes: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 600,
      })
      .catch(() => []),
    prisma.order
      .findMany({
        where: {
          status: { in: ['PAID', 'PENDING'] },
        },
        select: {
          id: true,
          orderCode: true,
          customerName: true,
          customerPhone: true,
          packageName: true,
          amount: true,
          status: true,
          notes: true,
          paidAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 400,
      })
      .catch(() => []),
  ]);

  const bookingsByDate: Record<string, CalendarBookingRef[]> = {};

  const pushRef = (dateKey: string, ref: CalendarBookingRef) => {
    if (!dateKey.startsWith(monthPrefix)) return;
    if (!bookingsByDate[dateKey]) {
      bookingsByDate[dateKey] = [];
    }
    bookingsByDate[dateKey].push(ref);
  };

  for (const lead of leads) {
    const dateKey = parseFlexibleDateKey(lead.weddingDate);
    if (!dateKey) continue;
    pushRef(dateKey, {
      id: lead.id,
      type: 'LEAD',
      customerName: lead.fullName,
      phone: lead.phone,
      packageName: lead.packageInterested || lead.expectedPackage || null,
      status: lead.status,
      notes: lead.notes,
    });
  }

  for (const order of orders) {
    // Check if order.notes explicitly mentions a wedding/shoot date; otherwise use paidAt/createdAt for PAID orders
    const explicitDateKey = parseFlexibleDateKey(order.notes);
    const fallbackDateKey =
      order.status === 'PAID' ? parseFlexibleDateKey(order.paidAt || order.createdAt) : null;
    const dateKey = explicitDateKey || fallbackDateKey;
    if (!dateKey) continue;

    pushRef(dateKey, {
      id: order.id,
      type: 'ORDER',
      orderCode: order.orderCode,
      customerName: order.customerName,
      phone: order.customerPhone,
      packageName: order.packageName,
      amount: order.amount,
      status: order.status,
      notes: order.notes,
    });
  }

  return buildWeddingCalendarMonth({
    year,
    month,
    overrides,
    bookingsByDate,
    includeAdminDetails,
  });
}
