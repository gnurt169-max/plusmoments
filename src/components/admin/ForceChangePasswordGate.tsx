'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  CheckCircle2,
  LogOut,
  ArrowRight,
  Info,
} from 'lucide-react';

interface ForceChangePasswordGateProps {
  fullName: string;
  username: string;
  displayLabel?: string | null;
  isBlankPassword?: boolean;
  hasBlankPassword?: boolean;
}

export function ForceChangePasswordGate({
  fullName,
  username,
  displayLabel,
  isBlankPassword: isBlankPasswordProp,
  hasBlankPassword = false,
}: ForceChangePasswordGateProps) {
  const initialBlank = Boolean(isBlankPasswordProp ?? hasBlankPassword);
  const [isBlankPassword, setIsBlankPassword] = useState<boolean>(initialBlank);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Đồng bộ trực tiếp trạng thái hasBlankPassword từ /api/auth/me để tránh mọi cache cũ
  useEffect(() => {
    setIsBlankPassword(Boolean(isBlankPasswordProp ?? hasBlankPassword));
  }, [isBlankPasswordProp, hasBlankPassword]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        const blankFlag = Boolean(data.hasBlankPassword ?? data.user?.hasBlankPassword);
        setIsBlankPassword(blankFlag);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 8) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (!isBlankPassword && newPassword === currentPassword) {
      setErrorMsg('Mật khẩu mới không được trùng với mật khẩu tạm hiện tại.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: isBlankPassword ? '' : currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || 'Đổi mật khẩu thất bại. Vui lòng thử lại.');
        return;
      }

      setSuccessMsg('Kích hoạt tài khoản thành công! Đang chuyển vào phân hệ của bạn...');
      setTimeout(() => {
        window.location.href = data.redirectTo || '/admin';
      }, 900);
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.href = '/admin/login';
  };

  return (
    <div className="min-h-screen w-full bg-[#FAF7F2] text-[#1C1917] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md rounded-3xl bg-[#FDFBF7] border border-[#A68256]/30 shadow-[0_24px_70px_rgba(28,25,23,0.08)] overflow-hidden">
        {/* Header */}
        <div className="px-7 pt-8 pb-6 bg-[#1C1917] text-[#FAF7F2] text-center space-y-2.5">
          <div className="w-12 h-12 rounded-2xl bg-[#A68256]/20 border border-[#D4B996]/40 text-[#D4B996] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-[#D4B996] font-semibold">
            ✦ BẢO MẬT TÀI KHOẢN PLUSMOMENTS
          </p>
          <h1 className="font-serif text-2xl font-normal leading-snug">
            {isBlankPassword
              ? 'Tạo Mật Khẩu Mới Lần Đầu Để Kích Hoạt Tài Khoản'
              : 'Đổi Mật Khẩu Lần Đầu Để Kích Hoạt Tài Khoản'}
          </h1>
          <p className="text-xs text-stone-300 font-light">
            Xin chào <strong className="text-white font-medium">{fullName}</strong> (
            <code className="font-mono text-[#D4B996]">@{username}</code>)
            {displayLabel ? ` • ${displayLabel}` : ''}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {isBlankPassword && (
            <div className="p-3.5 rounded-xl bg-[#F3EDE4] border border-[#A68256]/30 text-[#57534E] text-xs flex items-start gap-2.5 leading-relaxed">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#A68256]" />
              <span>
                Tài khoản của bạn chưa có mật khẩu. Vui lòng thiết lập mật khẩu mới để kích hoạt.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {!isBlankPassword && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                Mật khẩu tạm hiện tại *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showCurrent ? 'text' : 'password'}
                  required
                  autoComplete="off"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label={showCurrent ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Mật khẩu mới (Tối thiểu 8 ký tự) *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Xác nhận mật khẩu mới *
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl bg-white border border-stone-200 focus:outline-none focus:border-[#A68256]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] mt-2 rounded-full bg-[#A68256] hover:bg-[#8E6D45] text-[#FAF7F2] text-xs uppercase tracking-[0.18em] font-semibold inline-flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang Kích Hoạt...</span>
              </>
            ) : (
              <>
                <span>Lưu Mật Khẩu &amp; Vào Hệ Thống</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="pt-3 border-t border-stone-200/80 text-center">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất &amp; đổi tài khoản</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default ForceChangePasswordGate;
