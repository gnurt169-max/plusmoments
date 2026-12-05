import { prisma } from '@/lib/prisma';
import {
  buildWeddingCalendarMonth,
  pad2,
  parseFlexibleDateKey,
  type CalendarBookingRef,
  type WeddingCalendarMonthSummary,
} from '@/lib/wedding-calendar';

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
