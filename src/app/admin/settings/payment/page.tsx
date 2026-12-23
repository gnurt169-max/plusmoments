import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CreditCard, ChevronLeft } from 'lucide-react';
import { AdminRole } from '@prisma/client';
import { getAdminSession } from '@/lib/auth';
import { BankSettingsCard } from '@/components/admin/BankSettingsCard';

export const dynamic = 'force-dynamic';

export default async function AdminPaymentSettingsPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }
  if (session.role !== AdminRole.SUPER_ADMIN) {
    redirect('/admin?error=forbidden');
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* HEADER BREADCRUMB */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Link
              href="/admin/settings"
              className="text-stone-400 hover:text-stone-700 transition-colors flex items-center gap-1 text-xs"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Cài Đặt Hệ Thống</span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-luxury-900 text-luxury-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-serif font-medium text-stone-900 tracking-tight">
                Cấu Hình Đa Cổng Thanh Toán &amp; Sổ Cái Đối Soát
              </h1>
              <p className="text-xs text-stone-500 font-light">
                Quản lý tài khoản VietQR, công tắc SePay / Casso / PayOS / VNPay / MoMo và đối soát giao dịch tiền thật (Super Admin).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* BANK & MULTI-GATEWAY SETTINGS CONTENT */}
      <BankSettingsCard />
    </div>
  );
}
