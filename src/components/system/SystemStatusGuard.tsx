'use client';

import React, { useEffect, useState, useRef } from 'react';

const RELOAD_GUARD_KEY = 'pm_zero_fouc_reload_ts';

/**
 * SystemStatusGuard: Global Zero-FOUC & ChunkLoadError Recovery Overlay.
 * - Detects failed /_next/static/ CSS & JS assets (e.g. during git pull / next build / pm2 reload).
 * - Immediately covers the viewport with a 100% Inline-Styled Luxury Updating Screen
 *   so visitors NEVER see unstyled white HTML (FOUC).
 * - Polls /api/health every 2.5 seconds and smoothly reloads once the new build is live.
 */
export function SystemStatusGuard() {
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusText, setStatusText] = useState(
    'Đang đồng bộ tài nguyên phiên bản mới...'
  );
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggeredRef = useRef(false);

  const triggerUpdatingOverlay = () => {
    if (triggeredRef.current) return;
    triggeredRef.current = true;
    setIsUpdating(true);
  };

  useEffect(() => {
    // 1. Capture resource load errors on <link rel="stylesheet"> and <script>
    const handleResourceError = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;

      if (target.tagName === 'LINK') {
        const linkEl = target as HTMLLinkElement;
        const href = linkEl.getAttribute('href') || '';
        if (linkEl.rel === 'stylesheet' && href.includes('/_next/static/')) {
          triggerUpdatingOverlay();
        }
      } else if (target.tagName === 'SCRIPT') {
        const scriptEl = target as HTMLScriptElement;
        const src = scriptEl.getAttribute('src') || '';
        if (src.includes('/_next/static/chunks/')) {
          triggerUpdatingOverlay();
        }
      }
    };

    // 2. Capture ChunkLoadError & CSS_CHUNK_LOAD_FAILED unhandled rejections
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const msg =
        typeof reason === 'string'
          ? reason
          : reason?.message || reason?.name || '';

      if (
        /ChunkLoadError|CSS_CHUNK_LOAD_FAILED|Loading chunk .* failed|Loading CSS chunk .* failed/i.test(
          msg
        )
      ) {
        triggerUpdatingOverlay();
      }
    };

    // 3. Detect if Next.js CSS links failed to apply on initial load
    const checkStylesheetHealth = () => {
      try {
        const nextCssLinks = Array.from(
          document.querySelectorAll('link[rel="stylesheet"]')
        ).filter((el) =>
          (el.getAttribute('href') || '').includes('/_next/static/css/')
        ) as HTMLLinkElement[];

        if (nextCssLinks.length > 0) {
          // If every Next.js stylesheet link has zero loaded sheet after window load, server likely swapped builds
          const loadedCount = nextCssLinks.filter((l) => Boolean(l.sheet)).length;
          if (loadedCount === 0 && document.readyState === 'complete') {
            triggerUpdatingOverlay();
          }
        }
      } catch {
        // Ignore cross-origin stylesheet inspection restrictions
      }
    };

    window.addEventListener('error', handleResourceError, true);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('load', checkStylesheetHealth);

    return () => {
      window.removeEventListener('error', handleResourceError, true);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('load', checkStylesheetHealth);
    };
  }, []);

  // Poll /api/health every 2.5 seconds while overlay is active
  useEffect(() => {
    if (!isUpdating) return;

    let attempts = 0;

    const checkHealth = async () => {
      attempts += 1;
      try {
        const res = await fetch(`/api/health?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.status === 'ok' && !data?.maintenance) {
            setStatusText('Hệ thống đã sẵn sàng — đang tải lại trang...');

            // Loop guard: prevent infinite rapid reloads within 8 seconds
            try {
              const lastTs = Number(sessionStorage.getItem(RELOAD_GUARD_KEY) || '0');
              if (Date.now() - lastTs < 8000 && attempts < 3) {
                return;
              }
              sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
            } catch {}

            if (pollTimerRef.current) {
              clearInterval(pollTimerRef.current);
              pollTimerRef.current = null;
            }

            setTimeout(() => {
              window.location.reload();
            }, 600);
            return;
          }
        }
      } catch {
        setStatusText('Máy chủ đang khởi động lại, vui lòng chờ trong giây lát...');
      }
    };

    // Wait 1.5s before first check to give server a moment to swap build
    const initialTimer = setTimeout(() => {
      checkHealth();
      pollTimerRef.current = setInterval(checkHealth, 2500);
    }, 1500);

    return () => {
      clearTimeout(initialTimer);
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [isUpdating]);

  if (!isUpdating) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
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
        @keyframes pmGoldSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes pmBreathe {
          0%, 100% { opacity: 0.55; transform: scale(0.97); }
          50% { opacity: 1; transform: scale(1.03); }
        }
      `}</style>

      <div
        style={{
          width: '100%',
          maxWidth: '500px',
          backgroundColor: '#FDFBF7',
          border: '1px solid rgba(166, 130, 86, 0.30)',
          borderRadius: '16px',
          padding: '44px 32px',
          textAlign: 'center',
          boxShadow: '0 24px 70px rgba(28, 25, 23, 0.08)',
        }}
      >
        {/* Brand Wordmark */}
        <div
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '20px',
            letterSpacing: '0.28em',
            fontWeight: 400,
            color: '#1C1917',
            marginBottom: '26px',
          }}
        >
          PLUS <span style={{ color: '#A68256' }}>MOMENTS</span>
        </div>

        {/* Champagne Gold Spinner */}
        <div
          style={{
            width: '52px',
            height: '52px',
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
              border: '2px solid rgba(166, 130, 86, 0.2)',
              borderTopColor: '#A68256',
              animation: 'pmGoldSpin 1.1s linear infinite',
            }}
          />
          <span
            style={{
              color: '#A68256',
              fontSize: '14px',
              animation: 'pmBreathe 2.4s ease-in-out infinite',
            }}
          >
            PM
          </span>
        </div>

        {/* Title */}
        <h1
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: '28px',
            lineHeight: 1.25,
            fontWeight: 400,
            color: '#1C1917',
            margin: '0 0 12px',
          }}
        >
          Hệ Thống Đang Cập Nhật Phiên Bản Mới
        </h1>

        {/* Message */}
        <p
          style={{
            fontSize: '14px',
            lineHeight: 1.75,
            color: '#57534E',
            fontWeight: 300,
            margin: '0 0 22px',
          }}
        >
          PlusMoments đang đồng bộ nâng cấp trải nghiệm. Trang sẽ tự động tải lại sau vài giây...
        </p>

        {/* Live Status Pill */}
        <div
          style={{
            display: 'inline-block',
            padding: '7px 16px',
            borderRadius: '9999px',
            backgroundColor: '#F3EDE4',
            border: '1px solid rgba(166, 130, 86, 0.25)',
            fontSize: '12px',
            color: '#8E6D45',
            marginBottom: '24px',
          }}
        >
          {statusText}
        </div>

        {/* Manual Reload Action */}
        <div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{
              minHeight: '44px',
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
            Tải Lại Trang Ngay
          </button>
        </div>

        {/* Concierge Footer */}
        <div
          style={{
            marginTop: '28px',
            paddingTop: '18px',
            borderTop: '1px solid rgba(166, 130, 86, 0.18)',
            fontSize: '12px',
            color: '#78716C',
          }}
        >
          Cần hỗ trợ gấp? Liên hệ Hotline / Zalo:{' '}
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

export default SystemStatusGuard;
