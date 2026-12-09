'use client';

import React from 'react';
import { BarChart3, PieChart } from 'lucide-react';
import { formatVND } from '@/lib/utils';

export interface MonthlyRevenuePoint {
  month: string; // "07/2026"
  revenue: number;
  orderCount: number;
}

export interface PackageBreakdownPoint {
  packageName: string;
  orderCount: number;
  revenue: number;
  percentage: number;
}

export interface OrderStatusPoint {
  status: string;
  label: string;
  count: number;
  percentage: number;
  colorClass: string;
}

interface AdminAnalyticsChartsProps {
  monthlyData: MonthlyRevenuePoint[];
  packageBreakdown: PackageBreakdownPoint[];
  statusDistribution?: OrderStatusPoint[];
}

export function AdminAnalyticsCharts({
  monthlyData,
  packageBreakdown,
  statusDistribution = [],
}: AdminAnalyticsChartsProps) {
  const maxRevenue = Math.max(
    1,
    ...monthlyData.map((m) => m.revenue)
  );
  const maxOrders = Math.max(
    1,
    ...monthlyData.map((m) => m.orderCount)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Monthly Revenue & Orders Bar Chart */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-light text-charcoal-900 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#A68256]" />
              <span>Doanh Thu &amp; Đơn Hàng (6 Tháng Gần Nhất)</span>
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Thống kê doanh thu đã thanh toán / đặt cọc theo từng tháng.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-52 pt-6 px-1">
          {monthlyData.map((point) => {
            const revHeight = Math.max(
              point.revenue > 0 ? 12 : 4,
              Math.round((point.revenue / maxRevenue) * 100)
            );
            const ordHeight = Math.max(
              point.orderCount > 0 ? 10 : 4,
              Math.round((point.orderCount / maxOrders) * 100)
            );
            return (
              <div
                key={point.month}
                className="flex flex-col items-center gap-2 h-full justify-end group"
              >
                <div className="text-[10px] font-mono text-stone-500 text-center leading-tight">
                  <div className="font-semibold text-[#1C1917]">
                    {point.revenue > 0
                      ? `${(point.revenue / 1_000_000).toFixed(1)}tr`
                      : '0đ'}
                  </div>
                  <div className="text-[9px] text-stone-400">
                    {point.orderCount} đơn
                  </div>
                </div>
                <div className="w-full flex items-end justify-center gap-1.5 h-32">
                  <div
                    style={{ height: `${revHeight}%` }}
                    title={`Doanh thu ${point.month}: ${formatVND(point.revenue)}`}
                    className="w-5 sm:w-7 rounded-t-md bg-gradient-to-t from-[#8C6D46] to-[#D4B996] transition-all duration-300 group-hover:opacity-90"
                  />
                  <div
                    style={{ height: `${ordHeight}%` }}
                    title={`Số đơn ${point.month}: ${point.orderCount}`}
                    className="w-2.5 sm:w-3.5 rounded-t-md bg-stone-800/80 transition-all duration-300"
                  />
                </div>
                <span className="text-[10px] font-mono text-stone-500">
                  {point.month}
                </span>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-5 pt-2 border-t border-stone-100 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#A68256]" />
            Doanh thu (VNĐ)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-stone-800" />
            Số lượng đơn hàng
          </span>
        </div>
      </div>

      {/* Package Revenue Breakdown */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-stone-200 p-6 shadow-sm space-y-5">
        <div>
          <h2 className="font-serif text-xl font-light text-charcoal-900 flex items-center gap-2">
            <PieChart className="w-5 h-5 text-[#A68256]" />
            <span>Tỷ Trọng Theo Gói Dịch Vụ</span>
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Xếp hạng các gói chụp &amp; quay phim được đặt nhiều nhất.
          </p>
        </div>

        {packageBreakdown.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-400">
            Chưa có dữ liệu đơn hàng theo gói dịch vụ.
          </div>
        ) : (
          <div className="space-y-4">
            {packageBreakdown.map((item, idx) => (
              <div key={item.packageName} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-charcoal-900 truncate">
                    {idx + 1}. {item.packageName}
                  </span>
                  <span className="font-mono text-stone-600 shrink-0">
                    {item.orderCount} đơn ({item.percentage}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                  <div
                    style={{ width: `${Math.max(4, item.percentage)}%` }}
                    className={`h-full rounded-full ${
                      idx === 0
                        ? 'bg-[#A68256]'
                        : idx === 1
                        ? 'bg-stone-800'
                        : 'bg-[#D4B996]'
                    }`}
                  />
                </div>
                <div className="text-[11px] font-mono text-[#8C6D46]">
                  Doanh thu: {formatVND(item.revenue)}
                </div>
              </div>
            ))}
          </div>
        )}
        {/* Order Status Distribution Breakdown */}
        {statusDistribution.length > 0 && (
          <div className="pt-4 border-t border-stone-100 space-y-2.5">
            <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
              Phân Bổ Trạng Thái Đơn Hàng
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {statusDistribution.map((s) => (
                <div
                  key={s.status}
                  className="p-2.5 rounded-xl bg-stone-50 border border-stone-100 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${s.colorClass}`} />
                    <span className="text-[11px] text-stone-700 truncate">{s.label}</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-stone-900 shrink-0">
                    {s.count} ({s.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
