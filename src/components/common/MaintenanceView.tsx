'use client';

import React, { useEffect, useState } from 'react';

interface MaintenanceViewProps {
  notice?: string | null;
  hotline?: string | null;
  hotlineDisplay?: string | null;
  zaloUrl?: string | null;
  brandNamePart1?: string | null;
  brandNamePart2?: string | null;
  brandSubtitle?: string | null;
}

/**
 * Self-contained 100% Inline-Styled Maintenance Screen.
 * Renders cleanly even when external CSS is unavailable, and polls /api/health every 3s
 * to automatically return visitors to '/' once MAINTENANCE_MODE is turned off.
 */
export function MaintenanceView({
  notice,
  hotline = '0901577993',
  hotlineDisplay = '0901 577 993',
  zaloUrl = 'https://zalo.me/0901577993',
  brandNamePart1 = 'PLUS',
  brandNamePart2 = 'MOMENTS',
  brandSubtitle = 'WEDDING PICTURES & FILMS',
}: MaintenanceViewProps) {
  const [statusLabel, setStatusLabel] = useState(
    'Đang hoàn thiện nâng cấp • Tự động kiểm tra kết nối mỗi 3 giây'
  );

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/health?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.status === 'ok' && data?.maintenance === false) {
            setStatusLabel('Hệ thống đã mở lại — đang đưa bạn về trang chủ...');
            setTimeout(() => {
              window.location.replace('/');
            }, 600);
          }
        }
      } catch {
        // Server still restarting
      }
    }, 3000);

    return () => clearInterval(timer);
  }, []);

  const displayPhone = hotlineDisplay || hotline || '0901 577 993';
  const resolvedZalo = zaloUrl || 'https://zalo.me/0901577993';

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
        @keyframes pmMaintSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pmMaintBreathe {
          0%, 100% { opacity: 0.55; transform: scale(0.96); }
          50% { opacity: 1; transform: scale(1.04); }
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '540px',
          backgroundColor: '#FDFBF7',
          border: '1px solid rgba(166, 130, 86, 0.30)',
          borderRadius: '16px',
          padding: '48px 32px',
          textAlign: 'center',
          boxShadow: '0 24px 70px rgba(28, 25, 23, 0.08)',
        }}
      >
        <div
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '22px',
            letterSpacing: '0.28em',
            color: '#1C1917',
          }}
        >
          {brandNamePart1 || 'PLUS'}{' '}
          <span style={{ color: '#A68256' }}>{brandNamePart2 || 'MOMENTS'}</span>
        </div>
        <div
          style={{
            fontSize: '10px',
            letterSpacing: '0.28em',
            textTransform: 'uppercase',
            color: '#8C8275',
            marginTop: '6px',
            marginBottom: '26px',
          }}
        >
          {brandSubtitle || 'WEDDING PICTURES & FILMS'}
        </div>

        {/* Breathing Gold Ring */}
        <div
          style={{
            width: '54px',
            height: '54px',
            margin: '0 auto 24px',
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              border: '2px solid rgba(166, 130, 86, 0.22)',
              borderTopColor: '#A68256',
              animation: 'pmMaintSpin 1.4s linear infinite',
            }}
          />
          <span
            style={{
              color: '#A68256',
              fontSize: '15px',
              animation: 'pmMaintBreathe 2.6s ease-in-out infinite',
            }}
          >
            PM
          </span>
        </div>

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
          PlusMoments Đang Nâng Cấp Hệ Thống
        </h1>

        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.75,
            color: '#57534E',
            fontWeight: 300,
            margin: '0 0 22px',
          }}
        >
          {notice?.trim() ||
            'Chúng tôi đang tiến hành bảo trì và nâng cấp trải nghiệm hiển thị bộ sưu tập cưới. Website sẽ trở lại hoạt động bình thường sau ít phút.'}
        </p>

        <div
          style={{
            display: 'inline-block',
            padding: '8px 16px',
            borderRadius: '9999px',
            backgroundColor: '#F3EDE4',
            border: '1px solid rgba(166, 130, 86, 0.25)',
            fontSize: '12px',
            color: '#8E6D45',
            marginBottom: '26px',
          }}
        >
          {statusLabel}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            justifyContent: 'center',
          }}
        >
          <a
            href={resolvedZalo}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              minHeight: '46px',
              padding: '0 26px',
              borderRadius: '9999px',
              backgroundColor: '#1C1917',
              color: '#FAF7F2',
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
            Nhắn Zalo Tư Vấn Ngay
          </a>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: '46px',
              padding: '0 22px',
              borderRadius: '9999px',
              backgroundColor: 'transparent',
              color: '#1C1917',
              border: '1px solid rgba(166, 130, 86, 0.45)',
              fontSize: '11px',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Tải Lại Trang
          </button>
        </div>

        <div
          style={{
            marginTop: '28px',
            paddingTop: '18px',
            borderTop: '1px solid rgba(166, 130, 86, 0.20)',
            fontSize: '12.5px',
            color: '#78716C',
          }}
        >
          Hotline trực tiếp:{' '}
          <a
            href={`tel:${(hotline || '0901577993').replace(/\s+/g, '')}`}
            style={{
              color: '#8E6D45',
              fontWeight: 600,
              textDecoration: 'none',
            }}
          >
            {displayPhone}
          </a>
        </div>
      </div>
    </div>
  );
}

export default MaintenanceView;
