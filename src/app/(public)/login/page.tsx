'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, signOut, useSession } from 'next-auth/react';
import { Loader2, Mail, Lock, User, Phone } from 'lucide-react';
import HumanVerification, {
  type HumanVerificationPayload,
} from '@/components/auth/HumanVerification';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  AccountDisabled:
    'Tài khoản của bạn hiện đang bị tạm khóa. Vui lòng liên hệ quản trị viên PlusMoments để được hỗ trợ.',
  MissingEmail:
    'Tài khoản Google/Facebook này không chia sẻ địa chỉ email. Vui lòng cấp quyền email hoặc đăng nhập bằng Email & Mật khẩu bên dưới.',
  OAuthAccountNotLinked:
    'Email này đã được đăng ký với một phương thức đăng nhập khác. Vui lòng thử lại hoặc đăng nhập bằng Email & Mật khẩu.',
  AccessDenied:
    'Bạn đã hủy cấp quyền đăng nhập. Vui lòng thử lại nếu muốn tiếp tục.',
  OAuthSignin:
    'Không thể khởi tạo phiên đăng nhập. Vui lòng kiểm tra kết nối và thử lại.',
  OAuthCallback:
    'Quá trình xác thực bị gián đoạn hoặc chưa khớp Redirect URI trên Google/Facebook. Vui lòng thử lại.',
  OAuthCreateAccount:
    'Không thể khởi tạo tài khoản mới từ thông tin nhà cung cấp. Vui lòng thử lại sau.',
  Callback: 'Xác thực không thành công. Vui lòng thử lại.',
  ProviderNotConfigured:
    'Phương thức đăng nhập nhanh này đang chờ quản trị viên nhập khóa ứng dụng (Client ID / Secret). Bạn có thể đăng nhập bằng Email & Mật khẩu bên dưới.',
  Configuration:
    'Hệ thống đăng nhập OAuth chưa được cấu hình đầy đủ. Bạn có thể đăng nhập bằng Email & Mật khẩu bên dưới.',
  Default: 'Đăng nhập không thành công. Vui lòng thử lại.',
};

function LoginContent() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const searchParams = useSearchParams();

  const [loadingProvider, setLoadingProvider] = useState<'google' | 'facebook' | null>(null);
  const [oauthStatus, setOauthStatus] = useState<{
    loaded: boolean;
    googleEnabled: boolean;
    facebookEnabled: boolean;
  }>({ loaded: false, googleEnabled: false, facebookEnabled: false });

  // Unified Customer Email/Password session state
  const [emailCustomer, setEmailCustomer] = useState<{
    fullName: string;
    email: string;
  } | null>(null);
  const [checkingCustomer, setCheckingCustomer] = useState(true);

  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submittingEmail, setSubmittingEmail] = useState(false);
  const [formError, setFormError] = useState('');
  const [botResetKey, setBotResetKey] = useState(0);
  const [humanCheck, setHumanCheck] = useState<HumanVerificationPayload>({
    verified: false,
    mode: 'builtin',
    captchaToken: '',
    challengeToken: '',
    website_url: '',
  });

  const errorCode = searchParams.get('error');
  const rawCallback = searchParams.get('callbackUrl') || '/tai-khoan';
  const callbackUrl = rawCallback.startsWith('/') ? rawCallback : '/tai-khoan';
  const oauthErrorMessage = errorCode
    ? AUTH_ERROR_MESSAGES[errorCode] || AUTH_ERROR_MESSAGES.Default
    : '';

  useEffect(() => {
    fetch('/api/auth/oauth-status', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success) {
          setOauthStatus({
            loaded: true,
            googleEnabled: Boolean(data.googleEnabled),
            facebookEnabled: Boolean(data.facebookEnabled),
          });
        } else {
          setOauthStatus({ loaded: true, googleEnabled: false, facebookEnabled: false });
        }
      })
      .catch(() => {
        setOauthStatus({ loaded: true, googleEnabled: false, facebookEnabled: false });
      });

    fetch('/api/customer/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.authenticated && data.customer) {
          setEmailCustomer({
            fullName: data.customer.fullName || data.customer.email,
            email: data.customer.email || '',
          });
        }
      })
      .catch(() => {})
      .finally(() => setCheckingCustomer(false));
  }, []);

  const handleOAuthLogin = async (provider: 'google' | 'facebook') => {
    setFormError('');
    if (provider === 'google' && oauthStatus.loaded && !oauthStatus.googleEnabled) {
      setFormError(
        'Đăng nhập Google chưa được kích hoạt (thiếu Google Client ID / Secret trong Cài Đặt Hệ Thống). Vui lòng dùng Email & Mật khẩu bên dưới.'
      );
      return;
    }
    if (provider === 'facebook' && oauthStatus.loaded && !oauthStatus.facebookEnabled) {
      setFormError(
        'Đăng nhập Facebook chưa được kích hoạt (thiếu Facebook App ID / Secret trong Cài Đặt Hệ Thống). Vui lòng dùng Email & Mật khẩu bên dưới.'
      );
      return;
    }

    setLoadingProvider(provider);
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      setLoadingProvider(null);
      setFormError('Không thể kết nối máy chủ xác thực. Vui lòng thử lại.');
    }
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!humanCheck.verified) {
      setFormError(
        authTab === 'login'
          ? 'Vui lòng xác nhận bạn không phải là người máy trước khi đăng nhập.'
          : 'Vui lòng xác nhận bạn không phải là người máy trước khi đăng ký.'
      );
      return;
    }

    setSubmittingEmail(true);
    try {
      const endpoint = authTab === 'login' ? '/api/customer/login' : '/api/customer/register';
      const botPayload = {
        captchaToken: humanCheck.captchaToken,
        challengeToken: humanCheck.challengeToken,
        website_url: humanCheck.website_url,
      };
      const payload =
        authTab === 'login'
          ? { email, password, ...botPayload }
          : { fullName, email, phone, password, ...botPayload };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBotResetKey((k) => k + 1);
        throw new Error(data.error || 'Đăng nhập không thành công.');
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err: any) {
      setFormError(err?.message || 'Lỗi kết nối máy chủ.');
    } finally {
      setSubmittingEmail(false);
    }
  };

  const handleSignOutAll = async () => {
    await fetch('/api/customer/logout', { method: 'POST' }).catch(() => {});
    setEmailCustomer(null);
    if (session?.user) {
      await signOut({ callbackUrl: '/login' });
    } else {
      router.refresh();
    }
  };

  const activeUser = session?.user
    ? {
        name: session.user.name || 'Khách hàng',
        email: session.user.email || '',
        image: session.user.image || null,
      }
    : emailCustomer
      ? {
          name: emailCustomer.fullName,
          email: emailCustomer.email,
          image: null,
        }
      : null;

  const isCheckingSession = status === 'loading' || checkingCustomer || !oauthStatus.loaded;
  const hasAnyOAuth = oauthStatus.googleEnabled || oauthStatus.facebookEnabled;
  const activeError = formError || oauthErrorMessage;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917] pt-28 pb-24 px-4 sm:px-6 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl bg-[#FDFBF7] border border-[#A68256]/25 shadow-[0_12px_40px_rgba(28,25,23,0.06)] p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-1.5">
          <p className="text-[11px] font-sans uppercase tracking-[0.22em] text-[#856740] font-semibold">
            PlusMoments Account
          </p>
          <h1 className="font-serif text-3xl font-normal text-[#1C1917] tracking-tight">
            {activeUser ? 'Bạn đã đăng nhập' : authTab === 'login' ? 'Đăng Nhập' : 'Tạo Tài Khoản'}
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E] font-light leading-relaxed">
            {activeUser
              ? 'Tài khoản khách hàng của bạn đang hoạt động trên PlusMoments.'
              : 'Theo dõi đơn hàng, lịch hẹn chụp ảnh và bộ sưu tập yêu thích.'}
          </p>
        </div>

        {activeError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs leading-relaxed"
          >
            {activeError}
          </div>
        )}

        {isCheckingSession ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#78716C]">
            <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
            <span>Đang kiểm tra phiên đăng nhập...</span>
          </div>
        ) : activeUser ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-xl bg-white border border-[#D4B996]/50">
              {activeUser.image ? (
                <img
                  src={activeUser.image}
                  alt={activeUser.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover border border-[#A68256]/30 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-[#1C1917] text-[#FAF7F2] font-serif text-base flex items-center justify-center shrink-0">
                  {(activeUser.name || activeUser.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#1C1917] truncate">{activeUser.name}</p>
                <p className="text-xs text-[#78716C] truncate">{activeUser.email}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/tai-khoan"
                className="w-full py-3 px-4 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-semibold text-center block transition-colors"
              >
                Vào Cổng Khách Hàng
              </Link>
              <button
                type="button"
                onClick={handleSignOutAll}
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-[#F3EDE4] border border-[#D4B996]/70 text-[#57534E] text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* OAuth Buttons — only render providers that are actually configured */}
            {hasAnyOAuth && (
              <>
                <div className="space-y-2.5">
                  {oauthStatus.googleEnabled && (
                    <button
                      type="button"
                      disabled={loadingProvider !== null}
                      onClick={() => handleOAuthLogin('google')}
                      className="w-full h-11 px-4 rounded-xl bg-white hover:bg-[#FAF7F2] border border-[#D4B996]/80 text-[#1C1917] text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 shadow-2xs"
                    >
                      {loadingProvider === 'google' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  )}

                  {oauthStatus.facebookEnabled && (
                    <button
                      type="button"
                      disabled={loadingProvider !== null}
                      onClick={() => handleOAuthLogin('facebook')}
                      className="w-full h-11 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-sm font-medium inline-flex items-center justify-center gap-3 transition-colors cursor-pointer disabled:opacity-60 shadow-2xs"
                    >
                      {loadingProvider === 'facebook' ? (
                        <Loader2 className="w-4 h-4 animate-spin text-white" />
                      ) : (
                        <svg className="w-4 h-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
                        </svg>
                      )}
                      <span>
                        {loadingProvider === 'facebook'
                          ? 'Đang chuyển hướng Facebook...'
                          : 'Tiếp tục với Facebook'}
                      </span>
                    </button>
                  )}
                </div>

                {/* Clean Editorial Divider */}
                <div className="relative flex items-center">
                  <div className="flex-1 border-t border-[#E6DCD0]" />
                  <span className="px-3 text-[11px] uppercase tracking-[0.16em] text-[#8C8275]">
                    hoặc bằng email
                  </span>
                  <div className="flex-1 border-t border-[#E6DCD0]" />
                </div>
              </>
            )}

            {/* Unified Email / Password Customer Login & Register Tabs */}
            <div className="grid grid-cols-2 p-1 rounded-full bg-[#F3EDE4] border border-[#A68256]/20">
              <button
                type="button"
                onClick={() => {
                  setAuthTab('login');
                  setFormError('');
                  setBotResetKey((k) => k + 1);
                }}
                className={`py-2 rounded-full text-xs uppercase tracking-wider font-medium cursor-pointer transition-colors ${
                  authTab === 'login' ? 'bg-[#1C1917] text-[#FAF7F2]' : 'text-[#57534E]'
                }`}
              >
                Đăng Nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab('register');
                  setFormError('');
                  setBotResetKey((k) => k + 1);
                }}
                className={`py-2 rounded-full text-xs uppercase tracking-wider font-medium cursor-pointer transition-colors ${
                  authTab === 'register' ? 'bg-[#1C1917] text-[#FAF7F2]' : 'text-[#57534E]'
                }`}
              >
                Đăng Ký
              </button>
            </div>

            <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
              {authTab === 'register' && (
                <>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Họ và tên dâu rể"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2D6C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]/50"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Số điện thoại / Zalo"
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2D6C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]/50"
                    />
                  </div>
                </>
              )}

              <div className="relative">
                <Mail className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Địa chỉ email"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2D6C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]/50"
                />
              </div>

              <div className="relative">
                <Lock className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete={authTab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu (tối thiểu 6 ký tự)"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-white border border-[#E2D6C5] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#A68256]/50"
                />
              </div>

              <HumanVerification resetKey={botResetKey} onChange={setHumanCheck} />

              <button
                type="submit"
                disabled={submittingEmail || !humanCheck.verified}
                className="w-full py-3 px-4 rounded-xl bg-[#1C1917] hover:bg-[#A68256] text-[#FAF7F2] text-xs uppercase tracking-[0.16em] font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {submittingEmail && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{authTab === 'login' ? 'Đăng Nhập Tài Khoản' : 'Tạo Tài Khoản Mới'}</span>
              </button>
            </form>
          </div>
        )}

        <div className="pt-4 border-t border-[#A68256]/20 text-center text-[11px] text-[#8C8275] space-y-1.5">
          <p>
            Bằng việc tiếp tục, bạn đồng ý với{' '}
            <Link href="/chinh-sach-bao-mat" className="underline hover:text-[#1C1917]">
              Chính sách bảo mật
            </Link>{' '}
            và{' '}
            <Link href="/dieu-khoan-dich-vu" className="underline hover:text-[#1C1917]">
              Điều khoản dịch vụ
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
