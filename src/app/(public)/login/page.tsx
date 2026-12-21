'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signIn, signOut, useSession } from 'next-auth/react';
import { Loader2 } from 'lucide-react';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AccountDisabled:
    'Tài khoản của bạn hiện đang bị tạm khóa. Vui lòng liên hệ quản trị viên PlusMoments để được hỗ trợ.',
  MissingEmail:
    'Nhà cung cấp đăng nhập (Facebook/Google) không trả về địa chỉ email. Vui lòng cấp quyền truy cập email để tiếp tục.',
  OAuthAccountNotLinked:
    'Email này đã được đăng ký với một phương thức đăng nhập khác. Vui lòng đăng nhập bằng đúng nhà cung cấp bạn đã sử dụng trước đó.',
  AccessDenied:
    'Quyền truy cập đã bị từ chối hoặc bạn đã hủy cấp quyền đăng nhập.',
  OAuthSignin:
    'Không thể khởi tạo phiên đăng nhập. Vui lòng kiểm tra kết nối và thử lại.',
  OAuthCallback:
    'Quá trình xác thực bị gián đoạn hoặc đã bị hủy. Vui lòng thử lại.',
  OAuthCreateAccount:
    'Không thể khởi tạo tài khoản mới từ thông tin nhà cung cấp. Vui lòng thử lại sau.',
  Callback:
    'Xác thực không thành công. Vui lòng thử lại.',
  Configuration:
    'Hệ thống đăng nhập OAuth chưa được cấu hình đầy đủ trên máy chủ. Vui lòng liên hệ quản trị viên.',
  Default:
    'Đăng nhập không thành công. Vui lòng thử lại.',
};

function LoginContent() {
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();
  const [loadingProvider, setLoadingProvider] = useState<'google' | 'facebook' | null>(null);

  const errorCode = searchParams.get('error');
  const rawCallback = searchParams.get('callbackUrl') || '/';
  const callbackUrl = rawCallback.startsWith('/') ? rawCallback : '/';
  const errorMessage = errorCode
    ? AUTH_ERROR_MESSAGES[errorCode] || AUTH_ERROR_MESSAGES.Default
    : '';

  const handleOAuthLogin = async (provider: 'google' | 'facebook') => {
    setLoadingProvider(provider);
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      setLoadingProvider(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 pb-24 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 shadow-[0_12px_40px_rgba(28,25,23,0.06)] p-8 sm:p-10 space-y-7">
        <div className="text-center space-y-2">
          <p className="text-[11px] font-sans uppercase tracking-[0.22em] text-[#856740] font-semibold">
            PlusMoments Account
          </p>
          <h1 className="font-serif text-3xl font-normal text-[#1C1917] tracking-tight">
            {status === 'authenticated' ? 'Bạn đã đăng nhập' : 'Đăng Nhập'}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed">
            {status === 'authenticated'
              ? 'Tài khoản của bạn đang hoạt động trên PlusMoments.'
              : 'Đăng nhập nhanh chóng và bảo mật bằng tài khoản Google hoặc Facebook.'}
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
          >
            {errorMessage}
          </div>
        )}

        {status === 'loading' ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#78716C]">
            <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
            <span>Đang kiểm tra phiên đăng nhập...</span>
          </div>
        ) : status === 'authenticated' && session?.user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-white border border-[#D4B996]/50">
              {session.user.image ? (
                <img
                  src={session.user.image}
                  alt={session.user.name || 'Avatar'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#A68256]/30 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#1C1917] text-[#FAF7F2] font-serif text-base flex items-center justify-center shrink-0">
                  {(session.user.name || session.user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1C1917] truncate">
                  {session.user.name || 'Người dùng'}
                </p>
                <p className="text-xs text-[#78716C] truncate">{session.user.email}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/tai-khoan"
                className="w-full py-3 px-4 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-semibold text-center block transition-colors"
              >
                Thông tin cá nhân
              </Link>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F3EDE4] border border-[#D4B996]/70 text-[#57534E] text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={() => handleOAuthLogin('google')}
              className="w-full h-12 px-4 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D4B996]/80 text-[#1C1917] text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
            >
              {loadingProvider === 'google' ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
              ) : (
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
              )}
              <span>
                {loadingProvider === 'google'
                  ? 'Đang chuyển hướng Google...'
                  : 'Tiếp tục với Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={loadingProvider !== null}
              onClick={() => handleOAuthLogin('facebook')}
              className="w-full h-12 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
            >
              {loadingProvider === 'facebook' ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
                </svg>
              )}
              <span>
                {loadingProvider === 'facebook'
                  ? 'Đang chuyển hướng Facebook...'
                  : 'Tiếp tục với Facebook'}
              </span>
            </button>
          </div>
        )}

        <div className="pt-4 border-t border-[#A68256]/20 text-center text-xs text-[#78716C] space-y-2">
          <p>
            Hoặc sử dụng tài khoản khách hàng bằng email tại{' '}
            <Link
              href="/tai-khoan"
              className="text-[#856740] hover:underline font-medium"
            >
              Cổng Khách Hàng
            </Link>
            .
          </p>
          <p className="text-[11px] text-[#8C8275]">
            Bằng việc tiếp tục, bạn đồng ý với{' '}
            <Link href="/chinh-sach-bao-mat" className="underline hover:text-[#1C1917]">
              Chính sách bảo mật
            </Link>{' '}
            của PlusMoments.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF7F2] pt-28 flex items-center justify-center text-xs text-[#78716C] gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
          <span>Đang tải trang đăng nhập...</span>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
