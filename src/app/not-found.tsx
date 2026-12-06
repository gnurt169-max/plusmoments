import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  const quickLinks = [
    { href: '/bo-suu-tap', label: 'Bộ Sưu Tập' },
    { href: '/bang-gia', label: 'Gói Dịch Vụ' },
    { href: '/thiep-cuoi', label: 'Thiệp Cưới Online' },
  ];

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
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          backgroundColor: '#FDFBF7',
          border: '1px solid rgba(166, 130, 86, 0.28)',
          borderRadius: '16px',
          padding: '48px 32px',
          textAlign: 'center',
          boxShadow: '0 24px 70px rgba(28, 25, 23, 0.06)',
        }}
      >
        <div
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '18px',
            letterSpacing: '0.28em',
            color: '#1C1917',
            marginBottom: '22px',
          }}
        >
          PLUS <span style={{ color: '#A68256' }}>MOMENTS</span>
        </div>

        <div
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '76px',
            lineHeight: 1,
            fontWeight: 400,
            color: '#A68256',
            letterSpacing: '0.06em',
            marginBottom: '12px',
          }}
        >
          404
        </div>

        <p
          style={{
            fontSize: '11px',
            letterSpacing: '0.24em',
            textTransform: 'uppercase',
            color: '#8E6D45',
            fontWeight: 600,
            margin: '0 0 10px',
          }}
        >
          ✦ KHÔNG TÌM THẤY TRANG
        </p>

        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '30px',
            lineHeight: 1.25,
            fontWeight: 400,
            color: '#1C1917',
            margin: '0 0 12px',
          }}
        >
          Khung Hình Bạn Tìm Kiếm Đã Thay Đổi Địa Chỉ
        </h1>

        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.75,
            color: '#57534E',
            fontWeight: 300,
            maxWidth: '440px',
            margin: '0 auto 28px',
          }}
        >
          Đường dẫn này có thể đã được di chuyển hoặc không còn tồn tại. Mời hai bạn tiếp tục khám phá những bộ sưu tập và trải nghiệm cưới tinh tuyển tại PlusMoments.
        </p>

        {/* Primary Home CTA */}
        <div style={{ marginBottom: '22px' }}>
          <Link
            href="/"
            style={{
              minHeight: '46px',
              padding: '0 28px',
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
            Quay Về Trang Chủ ✦
          </Link>
        </div>

        {/* Quick Navigation Pills */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            justifyContent: 'center',
            paddingTop: '18px',
            borderTop: '1px solid rgba(166, 130, 86, 0.20)',
          }}
        >
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              style={{
                minHeight: '40px',
                padding: '0 18px',
                borderRadius: '9999px',
                backgroundColor: '#F3EDE4',
                border: '1px solid rgba(166, 130, 86, 0.28)',
                color: '#1C1917',
                fontSize: '12px',
                fontWeight: 500,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div
          style={{
            marginTop: '24px',
            fontSize: '12px',
            color: '#78716C',
          }}
        >
          Hotline / Zalo hỗ trợ:{' '}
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
