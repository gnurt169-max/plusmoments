import React from 'react';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { formatDate, formatVND } from '@/lib/utils';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import { getActiveQuotaWaitStatus } from '@/lib/ai-job-queue';
import AiLiveStatusWidget from '@/components/admin/AiLiveStatusWidget';
import {
  Users,
  DollarSign,
  ArrowRight,
  Phone,
  Heart,
  ShoppingBag,
  Clock,
  Award,
  Ticket,
  Sparkles,
  BookOpen,
  Share2,
} from 'lucide-react';
import {
  AdminAnalyticsCharts,
  type MonthlyRevenuePoint,
  type PackageBreakdownPoint,
  type OrderStatusPoint,
} from '@/components/admin/AdminAnalyticsCharts';

export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams?: { error?: string };
}) {
  const session = await getAdminSession();
  const isSuperAdmin = isSuperAdminUser(session) || isAdsCopilotOwner(session);

  const [
    leadsCount,
    customersCount,
    albumsCount,
    packagesCount,
    vouchersCount,
    recentLeads,
    allOrders,
    invitationsCount,
    invitationsViewsAgg,
    rsvpsCount,
    publishedBlogsCount,
    socialPostsCount,
    commentOpportunitiesCount,
    aiConciergeLeadsCount,
    quotaWait,
  ] = await Promise.all([
    prisma.leadBooking.count(),
    prisma.customer.count(),
    prisma.album.count(),
    prisma.servicePackage.count(),
    prisma.voucher.count({ where: { isActive: true } }),
    prisma.leadBooking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderCode: true,
        packageName: true,
        amount: true,
        totalEstimatedPrice: true,
        status: true,
        deliveryStatus: true,
        createdAt: true,
      },
    }),
    prisma.weddingInvitation.count(),
    prisma.weddingInvitation.aggregate({ _sum: { viewCount: true } }),
    prisma.invitationRsvp.count(),
    prisma.blogPost.count({ where: { published: true } }),
    prisma.scheduledSocialPost.count(),
    prisma.socialCommentOpportunity.count(),
    prisma.leadBooking.count({
      where: {
        OR: [
          { utmSource: { contains: 'ai-concierge', mode: 'insensitive' } },
          { sourceUrl: { contains: 'ai-concierge', mode: 'insensitive' } },
        ],
      },
    }),
    getActiveQuotaWaitStatus(),
  ]);

  const totalInvitationViews = invitationsViewsAgg._sum.viewCount || 0;

  // Compute E-Commerce KPIs
  const totalOrders = allOrders.length;
  const paidOrders = allOrders.filter(
    (o) => o.status === 'PAID' || o.status === 'IN_PROGRESS' || o.status === 'COMPLETED'
  );
  const pendingOrdersCount = allOrders.filter(
    (o) => o.status === 'PENDING' || o.deliveryStatus !== 'DELIVERED'
  ).length;

  const totalRevenue = paidOrders.reduce(
    (sum, o) => sum + (o.totalEstimatedPrice || o.amount || 0),
    0
  );

  // Best-selling package
  const pkgStatsMap = new Map<string, { orderCount: number; revenue: number }>();
  for (const o of allOrders) {
    const key = o.packageName || 'Gói Bespoke';
    const current = pkgStatsMap.get(key) || { orderCount: 0, revenue: 0 };
    current.orderCount += 1;
    if (o.status === 'PAID' || o.status === 'IN_PROGRESS' || o.status === 'COMPLETED') {
      current.revenue += o.totalEstimatedPrice || o.amount || 0;
    }
    pkgStatsMap.set(key, current);
  }

  const sortedPackages = Array.from(pkgStatsMap.entries()).sort(
    (a, b) => b[1].orderCount - a[1].orderCount || b[1].revenue - a[1].revenue
  );
  const topPackage = sortedPackages[0]?.[0] || 'Chưa có dữ liệu';

  const packageBreakdown: PackageBreakdownPoint[] = sortedPackages
    .slice(0, 5)
    .map(([packageName, stat]) => ({
      packageName,
      orderCount: stat.orderCount,
      revenue: stat.revenue,
      percentage: totalOrders > 0 ? Math.round((stat.orderCount / totalOrders) * 100) : 0,
    }));

  // 6-month revenue & order series
  const now = new Date();
  const monthlyData: MonthlyRevenuePoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const monthNum = d.getMonth();
    const yearNum = d.getFullYear();
    const label = `${String(monthNum + 1).padStart(2, '0')}/${String(yearNum).slice(-2)}`;

    const monthOrders = allOrders.filter((o) => {
      const cd = new Date(o.createdAt);
      return cd.getMonth() === monthNum && cd.getFullYear() === yearNum;
    });
    const monthRevenue = monthOrders
      .filter((o) => o.status === 'PAID' || o.status === 'IN_PROGRESS' || o.status === 'COMPLETED')
      .reduce((sum, o) => sum + (o.totalEstimatedPrice || o.amount || 0), 0);

    monthlyData.push({
      month: label,
      revenue: monthRevenue,
      orderCount: monthOrders.length,
    });
  }

  // Order status distribution
  const statusDefs = [
    { status: 'PENDING', label: 'Chờ xác nhận', colorClass: 'bg-amber-500' },
    { status: 'PAID', label: 'Đã đặt cọc', colorClass: 'bg-emerald-500' },
    { status: 'IN_PROGRESS', label: 'Đang thực hiện', colorClass: 'bg-blue-500' },
    { status: 'COMPLETED', label: 'Hoàn thành', colorClass: 'bg-[#A68256]' },
    { status: 'FAILED', label: 'Thất bại', colorClass: 'bg-rose-500' },
    { status: 'CANCELLED', label: 'Đã hủy', colorClass: 'bg-stone-400' },
  ];
  const statusDistribution: OrderStatusPoint[] = statusDefs.map((def) => {
    const count = allOrders.filter((o) => o.status === def.status).length;
    return {
      ...def,
      count,
      percentage: totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0,
    };
  });

  return (
    <div className="space-y-8 p-6 sm:p-8">
      {searchParams?.error === '403_forbidden' && (
        <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-3 animate-fadeIn shadow-xs">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" />
          <span>
            <strong>Truy cập bị từ chối (403 Forbidden):</strong> Bạn không có đủ đặc quyền để truy cập trang vừa yêu cầu. Phân hệ đó đã bị khóa đối với vai trò hiện tại của bạn.
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-light text-charcoal-900">
            Bảng Điều Khiển Quản Trị &amp; Thống Kê KPI
          </h1>
          <p className="text-xs text-charcoal-500 mt-1">
            Tổng quan doanh thu, đơn đặt dịch vụ, khách hàng và hệ sinh thái PlusMoments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/orders"
            className="px-4 py-2 rounded-full bg-[#1C1917] hover:bg-[#A68256] text-white text-xs font-medium transition-colors"
          >
            Quản Lý Đơn Hàng ({totalOrders})
          </Link>
          <Link
            href="/admin/vouchers"
            className="px-4 py-2 rounded-full border border-stone-300 hover:border-[#A68256] text-xs font-medium text-charcoal-800 inline-flex items-center gap-1.5 transition-colors"
          >
            <Ticket className="w-3.5 h-3.5 text-[#A68256]" />
            <span>Voucher ({vouchersCount})</span>
          </Link>
        </div>
      </div>

      {/* SUPER-ADMIN-ONLY LIVE AI STATUS WIDGET */}
      {isSuperAdmin && <AiLiveStatusWidget />}

      {/* AI QUOTA WAIT STATUS BANNER (Non-Super-Admin fallback notice) */}
      {!isSuperAdmin && quotaWait.isWaiting && (
        <div className="p-4 rounded-2xl border border-amber-300 bg-amber-50 text-amber-950 text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="font-medium">
              Hệ thống AI đang chờ hồi hạn mức (tự chạy lại lúc{' '}
              <strong className="font-mono">{quotaWait.nextRetryTimeVn || '--:--'}</strong>)
              {quotaWait.label ? ` — ${quotaWait.label}` : ''}
            </span>
          </div>
          <Link
            href="/admin/social-autopilot"
            className="px-3 py-1 rounded-full bg-amber-200/80 hover:bg-amber-300/80 text-amber-950 text-[11px] font-semibold transition-colors"
          >
            Xem Hàng Đợi AI →
          </Link>
        </div>
      )}

      {/* Primary E-Commerce KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <Link
          href="/admin/orders"
          className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4 hover:border-[#A68256] transition-colors"
        >
          <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shrink-0">
            <DollarSign className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium">
              Tổng Doanh Thu Đã Thanh Toán
            </p>
            <p className="font-serif text-2xl font-light text-charcoal-900 mt-0.5 truncate">
              {formatVND(totalRevenue)}
            </p>
            <p className="text-[11px] text-emerald-700 font-mono mt-0.5">
              {paidOrders.length} đơn đã thanh toán
            </p>
          </div>
        </Link>

        <Link
          href="/admin/orders"
          className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4 hover:border-[#A68256] transition-colors"
        >
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
            <ShoppingBag className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium">
              Tổng Đơn Đặt Dịch Vụ
            </p>
            <p className="font-serif text-2xl font-light text-charcoal-900 mt-0.5">
              {totalOrders}
            </p>
            <p className="text-[11px] text-amber-700 font-mono mt-0.5 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {pendingOrdersCount} đơn chờ xử lý / bàn giao
            </p>
          </div>
        </Link>

        <div className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#F3EDE4] flex items-center justify-center text-[#8C6D46] shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium">
              Gói Dịch Vụ Bán Chạy Nhất
            </p>
            <p className="font-serif text-lg sm:text-xl font-medium text-charcoal-900 mt-0.5 truncate">
              {topPackage}
            </p>
            <p className="text-[11px] text-stone-500 font-mono mt-0.5">
              {packagesCount} gói đang mở bán • {albumsCount} album
            </p>
          </div>
        </div>

        <Link
          href="/admin/leads"
          className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4 hover:border-[#A68256] transition-colors"
        >
          <div className="w-12 h-12 rounded-xl bg-luxury-100 flex items-center justify-center text-luxury-700 shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium">
              Khách Hàng &amp; Leads
            </p>
            <p className="font-serif text-2xl font-light text-charcoal-900 mt-0.5">
              {customersCount + leadsCount}
            </p>
            <p className="text-[11px] text-stone-500 font-mono mt-0.5">
              {customersCount} tài khoản • {leadsCount} đăng ký tư vấn
            </p>
          </div>
        </Link>

        <Link
          href="/admin/invitations"
          className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4 hover:border-[#8C6D46] transition-colors group"
        >
          <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600 shrink-0 group-hover:scale-105 transition-transform">
            <Heart className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium truncate">
              Thiệp Cưới Online (Mở Rộng)
            </p>
            <p className="font-serif text-2xl font-light text-charcoal-900 mt-0.5">
              {invitationsCount}
            </p>
            <p className="text-[11px] text-stone-500 font-mono mt-0.5 truncate">
              {totalInvitationViews} lượt xem • {rsvpsCount} RSVP
            </p>
          </div>
        </Link>

        <Link
          href="/admin/vouchers"
          className="bg-white p-6 rounded-2xl border border-stone-200 shadow-sm flex items-center gap-4 hover:border-[#A68256] transition-colors"
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600 shrink-0">
            <Ticket className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-charcoal-400 font-medium">
              Khuyến Mãi &amp; Voucher
            </p>
            <p className="font-serif text-2xl font-light text-charcoal-900 mt-0.5">
              {vouchersCount}
            </p>
            <p className="text-[11px] text-stone-500 font-mono mt-0.5">
              Mã đang kích hoạt trên Checkout
            </p>
          </div>
        </Link>
      </div>

      {/* Revenue, Package & Order Status Analytics Charts */}
      <AdminAnalyticsCharts
        monthlyData={monthlyData}
        packageBreakdown={packageBreakdown}
        statusDistribution={statusDistribution}
      />

      {/* Section 8: Innovation & Omnichannel AI Automation Metrics */}
      <div className="bg-[#1C1917] text-[#FAF7F2] rounded-2xl border border-[#A68256]/35 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>INNOVATION &amp; AI OMNICHANNEL AUTOMATION</span>
            </p>
            <h2 className="font-serif text-xl font-normal mt-0.5">
              Hiệu Quả Trợ Lý AI Tư Vấn &amp; Tự Động Hóa Đa Kênh
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <Link
              href="/admin/blog"
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#A68256] transition-colors"
            >
              Auto-Blog SEO
            </Link>
            <Link
              href="/admin/social-autopilot"
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#A68256] transition-colors"
            >
              Social Auto-Pilot
            </Link>
            <Link
              href="/admin/comment-copilot"
              className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-[#A68256] transition-colors"
            >
              Comment Copilot
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              AI Concierge Leads
            </p>
            <p className="font-serif text-2xl text-[#E5C99B]">{aiConciergeLeadsCount}</p>
            <p className="text-[11px] text-stone-400">
              Khách đặt tư vấn từ AI Concierge
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-stone-400 flex items-center gap-1">
              <BookOpen className="w-3 h-3 text-[#D4B996]" />
              <span>Cẩm Nang SEO Đã Xuất Bản</span>
            </p>
            <p className="font-serif text-2xl text-[#E5C99B]">{publishedBlogsCount}</p>
            <p className="text-[11px] text-stone-400">
              Bài viết chuẩn E-E-A-T tự động Sitemap
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-stone-400 flex items-center gap-1">
              <Share2 className="w-3 h-3 text-[#D4B996]" />
              <span>Social Auto-Pilot &amp; Copilot</span>
            </p>
            <p className="font-serif text-2xl text-[#E5C99B]">
              {socialPostsCount} / {commentOpportunitiesCount}
            </p>
            <p className="text-[11px] text-stone-400">
              Bài Fanpage / Cơ hội Comment AI
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <p className="text-[10px] font-mono uppercase tracking-wider text-stone-400">
              Thiệp Cưới &amp; RSVP Trực Tuyến
            </p>
            <p className="font-serif text-2xl text-[#E5C99B]">
              {invitationsCount} / {rsvpsCount}
            </p>
            <p className="text-[11px] text-stone-400">
              {totalInvitationViews} lượt mở thiệp tương tác
            </p>
          </div>
        </div>
      </div>

      {/* Recent Leads */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-xl font-light text-charcoal-900">
              Khách Hàng Đăng Ký Tư Vấn Gần Đây
            </h2>
            <p className="text-xs text-charcoal-500 font-light mt-0.5">
              Dữ liệu được cập nhật tự động khi khách gửi form hoặc đặt lịch tư vấn.
            </p>
          </div>
          <Link
            href="/admin/leads"
            className="text-xs font-semibold text-luxury-600 hover:text-luxury-800 flex items-center gap-1"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentLeads.length === 0 ? (
          <div className="p-12 text-center text-charcoal-400 text-xs">
            Chưa có khách hàng nào đăng ký mới.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 text-charcoal-500 uppercase tracking-wider font-semibold border-b border-stone-200">
                <tr>
                  <th className="py-3 px-6">Họ Tên Dâu Rể</th>
                  <th className="py-3 px-6">Số Điện Thoại</th>
                  <th className="py-3 px-6">Gói Quan Tâm</th>
                  <th className="py-3 px-6">Ngày Cưới Dự Kiến</th>
                  <th className="py-3 px-6">Trạng Thái</th>
                  <th className="py-3 px-6">Thời Gian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-charcoal-700">
                {recentLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-stone-50/80 transition-colors">
                    <td className="py-4 px-6 font-medium text-charcoal-900">
                      {lead.fullName}
                    </td>
                    <td className="py-4 px-6 font-mono text-luxury-700">
                      <a href={`tel:${lead.phone}`} className="hover:underline flex items-center gap-1">
                        <Phone className="w-3 h-3 text-luxury-500" />
                        {lead.phone}
                      </a>
                    </td>
                    <td className="py-4 px-6">
                      {lead.expectedPackage || 'Tư vấn chung'}
                    </td>
                    <td className="py-4 px-6 font-mono">
                      {lead.weddingDate || 'Chưa định ngày'}
                    </td>
                    <td className="py-4 px-6">
                      <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        {lead.status}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-charcoal-400 font-mono">
                      {formatDate(lead.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
