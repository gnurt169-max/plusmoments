'use client';

import React, { useEffect } from 'react';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[APP_ERROR_BOUNDARY]', error);
    // Auto-recover smoothly if this is a ChunkLoadError caused by a fresh deployment
    const msg = error?.message || error?.name || '';
    if (/ChunkLoadError|CSS_CHUNK_LOAD_FAILED|Loading chunk/i.test(msg)) {
      const timer = setTimeout(() => {
        window.location.reload();
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [error]);

  return (
    <div
      style={{
        minHeight: '100dvh',
        backgroundColor: '#FAF7F2',
        color: '#1C1917',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        fontFamily:
          "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      <style>{`
        @keyframes pmErrBreathe {
          0%, 100% { opacity: 0.6; transform: scale(0.97); }
          50% { opacity: 1; transform: scale(1.03); }
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '540px',
          backgroundColor: '#FDFBF7',
          border: '1px solid rgba(166, 130, 86, 0.30)',
          borderRadius: '16px',
          padding: '44px 32px',
          textAlign: 'center',
          boxShadow: '0 24px 70px rgba(28, 25, 23, 0.08)',
        }}
      >
        <div
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '20px',
            letterSpacing: '0.28em',
            color: '#1C1917',
            marginBottom: '20px',
          }}
        >
          PLUS <span style={{ color: '#A68256' }}>MOMENTS</span>
        </div>

        <div
          style={{
            width: '48px',
            height: '48px',
            margin: '0 auto 20px',
            borderRadius: '50%',
            backgroundColor: '#F3EDE4',
            border: '1px solid rgba(166, 130, 86, 0.32)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#A68256',
            fontSize: '18px',
            animation: 'pmErrBreathe 2.8s ease-in-out infinite',
          }}
        >
          ✦
        </div>

        <p
          style={{
            fontSize: '11px',
            letterSpacing: '0.24em',
            textTransform: 'uppercase',
            color: '#A68256',
            fontWeight: 600,
            margin: '0 0 10px',
          }}
        >
          THÔNG BÁO HỆ THỐNG
        </p>

        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '30px',
            lineHeight: 1.24,
            fontWeight: 400,
            color: '#1C1917',
            margin: '0 0 14px',
          }}
        >
          Hệ Thống Đang Bảo Trì Hoặc Gián Đoạn Tạm Thời
        </h1>

        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.75,
            color: '#57534E',
            fontWeight: 300,
            margin: '0 0 28px',
          }}
        >
          Rất xin lỗi vì sự bất tiện này. PlusMoments có thể đang cập nhật phiên bản mới — quý khách vui lòng bấm tải lại trang hoặc liên hệ trực tiếp chuyên viên của chúng tôi.
        </p>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'center',
          }}
        >
          <button
            type="button"
            onClick={() => reset()}
            style={{
              minHeight: '46px',
              padding: '0 26px',
              borderRadius: '9999px',
              backgroundColor: '#1C1917',
              color: '#FAF7F2',
              border: 'none',
              fontSize: '11px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Thử Tải Lại Trang ✦
          </button>

          <a
            href="/"
            style={{
              minHeight: '46px',
              padding: '0 24px',
              borderRadius: '9999px',
              backgroundColor: 'transparent',
              color: '#1C1917',
              border: '1px solid rgba(166, 130, 86, 0.45)',
              fontSize: '11px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              fontWeight: 500,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            Quay Về Trang Chủ
          </a>
        </div>

        <div
          style={{
            marginTop: '30px',
            paddingTop: '18px',
            borderTop: '1px solid rgba(166, 130, 86, 0.20)',
            fontSize: '12.5px',
            color: '#78716C',
          }}
        >
          Hỗ trợ trực tiếp Hotline / Zalo:{' '}
          <a
            href="https://zalo.me/0901577993"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              color: '#8E6D45',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            0901 577 993
          </a>
        </div>
      </div>
    </div>
  );
}
