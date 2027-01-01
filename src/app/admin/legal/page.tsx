'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  FileText,
  Aperture,
  RotateCcw,
  Save,
  Loader2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
} from 'lucide-react';

export default function AdminLegalPage() {
  const [activeTab, setActiveTab] = useState<'privacy' | 'terms'>('privacy');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiRefreshing, setAiRefreshing] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [privacyContent, setPrivacyContent] = useState('');
  const [termsContent, setTermsContent] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [baseUrl, setBaseUrl] = useState('https://plusmoments.vn');
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchLegal = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/legal', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Không thể tải dữ liệu pháp lý.');
      }
      setPrivacyContent(data.privacy?.content || '');
      setTermsContent(data.terms?.content || '');
      setEffectiveDate(data.effectiveDate || '');
      if (data.baseUrl) setBaseUrl(data.baseUrl);
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi tải dữ liệu.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLegal();
  }, [fetchLegal]);

  const handleSave = async () => {
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/legal', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          privacyContent,
          termsContent,
          effectiveDate,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi lưu nội dung.');
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Không thể lưu nội dung.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAiRefresh = async () => {
    setAiRefreshing(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/legal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'ai_refresh', type: activeTab }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi cập nhật AI.');
      if (activeTab === 'privacy') setPrivacyContent(data.content);
      else setTermsContent(data.content);
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Lỗi gọi Hệ thống AI.' });
    } finally {
      setAiRefreshing(false);
    }
  };

  const handleResetDefault = async () => {
    if (!confirm('Khôi phục tài liệu đang chọn về bản chuẩn mặc định theo dữ liệu thật của hệ thống?')) {
      return;
    }
    setResetting(true);
    setBanner(null);
    try {
      const res = await fetch('/api/admin/legal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset_default', type: activeTab }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Lỗi khôi phục mặc định.');
      if (activeTab === 'privacy') setPrivacyContent(data.content);
      else setTermsContent(data.content);
      setBanner({ type: 'success', text: data.message });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Không thể khôi phục.' });
    } finally {
      setResetting(false);
    }
  };

  const handleCopyUrl = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const currentContent = activeTab === 'privacy' ? privacyContent : termsContent;
  const setCurrentContent = activeTab === 'privacy' ? setPrivacyContent : setTermsContent;
  const privacyUrl = `${baseUrl}/chinh-sach-bao-mat`;
  const termsUrl = `${baseUrl}/dieu-khoan-dich-vu`;

  return (
    <div className="p-5 sm:p-6 lg:p-8 max-w-[1440px] mx-auto space-y-6 pb-16">
      {/* HEADER */}
      <div className="bg-[#161412] text-[#FAF7F2] rounded-2xl p-6 border border-[#A68256]/30 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#D4B996]">
              META LIVE MODE &amp; NĐ 13/2023/NĐ-CP COMPLIANCE
            </p>
            <h1 className="font-serif text-xl sm:text-2xl font-normal mt-1">
              Quản Trị Chính Sách Quyền Riêng Tư &amp; Điều Khoản Dịch Vụ
            </h1>
            <p className="text-xs text-stone-400 mt-1">
              Chỉnh sửa trực tiếp nội dung 2 trang pháp lý công khai của plusmoments.vn hoặc dùng Trợ lý AI tự động đồng bộ từ dữ liệu studio mới nhất.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/chinh-sach-bao-mat"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium inline-flex items-center gap-1.5 border border-white/15"
            >
              <span>Xem Quyền Riêng Tư</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" />
            </a>
            <a
              href="/dieu-khoan-dich-vu"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium inline-flex items-center gap-1.5 border border-white/15"
            >
              <span>Xem Điều Khoản</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#D4B996]" />
            </a>
          </div>
        </div>

        {/* Meta Developers Quick Copy URLs */}
        <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          {[
            { label: 'URL Chính sách quyền riêng tư (dán vào Meta App)', url: privacyUrl },
            { label: 'URL Điều khoản dịch vụ (dán vào Meta App)', url: termsUrl },
          ].map((item) => (
            <div
              key={item.url}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10"
            >
              <div className="min-w-0">
                <p className="text-[10px] text-stone-400">{item.label}</p>
                <p className="font-mono text-[#E5C99B] truncate">{item.url}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyUrl(item.url)}
                className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {copiedUrl === item.url ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Đã copy</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* BANNER */}
      {banner && (
        <div
          className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start justify-between gap-3 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* EDITOR CARD */}
      <div className="bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-5 sm:p-6 space-y-5">
        {/* Top Controls Row */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#E5DDD0]">
          <div className="inline-flex rounded-xl bg-[#FAF7F2] p-1 border border-[#E5DDD0]">
            <button
              type="button"
              onClick={() => setActiveTab('privacy')}
              className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'privacy'
                  ? 'bg-[#161412] text-[#FAF7F2]'
                  : 'text-[#57534E] hover:text-[#161412]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>Chính Sách Quyền Riêng Tư</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('terms')}
              className={`px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'terms'
                  ? 'bg-[#161412] text-[#FAF7F2]'
                  : 'text-[#57534E] hover:text-[#161412]'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-[#D4B996]" />
              <span>Điều Khoản Dịch Vụ</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAiRefresh}
              disabled={aiRefreshing || loading}
              className="px-3.5 py-2 rounded-xl bg-[#A68256] hover:bg-[#8E6D45] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {aiRefreshing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Aperture className="w-3.5 h-3.5" />
              )}
              <span>AI Cập Nhật Từ Dữ Liệu Web Mới Nhất</span>
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              disabled={resetting || loading}
              className="px-3.5 py-2 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#57534E] border border-[#E5DDD0] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
            >
              {resetting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              <span>↺ Khôi Phục Bản Chuẩn Mặc Định</span>
            </button>
          </div>
        </div>

        {/* Effective Date + Markdown Editor */}
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-2 text-xs text-stone-400">
            <Loader2 className="w-6 h-6 animate-spin text-[#A68256]" />
            <span>Đang tải nội dung pháp lý...</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="max-w-xs">
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                Ngày hiệu lực gần nhất
              </label>
              <input
                type="text"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full px-3.5 py-2 text-xs font-mono bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-[#57534E] mb-1.5">
                Nội dung Markdown (dùng ## cho từng đề mục lớn để tự động tạo Mục lục bên trái)
              </label>
              <textarea
                rows={22}
                value={currentContent}
                onChange={(e) => setCurrentContent(e.target.value)}
                className="w-full p-4 text-xs sm:text-[13px] font-mono leading-relaxed bg-white border border-[#E5DDD0] rounded-xl text-[#161412] focus:outline-none focus:ring-2 focus:ring-[#A68256]"
              />
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-[#E5DDD0]">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#161412] hover:bg-[#2A2622] text-[#FAF7F2] text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#D4B996]" />
                ) : (
                  <Save className="w-4 h-4 text-[#D4B996]" />
                )}
                <span>Lưu &amp; Xuất Bản Ngay</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
