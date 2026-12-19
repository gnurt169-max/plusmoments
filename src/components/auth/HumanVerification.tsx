'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Check, Loader2, ShieldCheck, RefreshCw } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          language?: string;
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export interface HumanVerificationPayload {
  verified: boolean;
  mode: 'turnstile' | 'builtin';
  captchaToken: string;
  challengeToken: string;
  website_url: string;
}

interface HumanVerificationProps {
  resetKey?: number;
  onChange: (payload: HumanVerificationPayload) => void;
}

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-api-script';

function ensureTurnstileScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('SSR'));
    if (window.turnstile) return resolve();

    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile load error')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Turnstile load error'));
    document.head.appendChild(script);
  });
}

export default function HumanVerification({
  resetKey = 0,
  onChange,
}: HumanVerificationProps) {
  const [mode, setMode] = useState<'loading' | 'turnstile' | 'builtin'>('loading');
  const [siteKey, setSiteKey] = useState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'verified' | 'error'>('idle');
  const [errorNote, setErrorNote] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const tokenRef = useRef<{ captchaToken: string; challengeToken: string }>({
    captchaToken: '',
    challengeToken: '',
  });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const emitState = useCallback(
    (
      verified: boolean,
      currentMode: 'turnstile' | 'builtin',
      captchaToken: string,
      challengeToken: string,
      hp: string
    ) => {
      tokenRef.current = { captchaToken, challengeToken };
      onChangeRef.current({
        verified,
        mode: currentMode,
        captchaToken,
        challengeToken,
        website_url: hp,
      });
    },
    []
  );

  // Detect active verification mode from backend (respects SystemSetting + localhost auto-fallback)
  useEffect(() => {
    let cancelled = false;
    async function initMode() {
      try {
        const res = await fetch('/api/auth/bot-challenge', { cache: 'no-store' });
        const data = await res.json();
        if (cancelled) return;
        if (data?.mode === 'turnstile' && data.siteKey) {
          setSiteKey(data.siteKey);
          setMode('turnstile');
        } else {
          setMode('builtin');
        }
      } catch {
        if (!cancelled) setMode('builtin');
      }
    }
    initMode();
    return () => {
      cancelled = true;
    };
  }, []);

  // Mount Cloudflare Turnstile widget when in turnstile mode
  useEffect(() => {
    if (mode !== 'turnstile' || !siteKey) return;
    let cancelled = false;

    ensureTurnstileScript()
      .then(() => {
        if (cancelled || !turnstileContainerRef.current || !window.turnstile) return;
        if (turnstileWidgetIdRef.current) {
          try {
            window.turnstile.remove(turnstileWidgetIdRef.current);
          } catch {
            // ignore
          }
          turnstileWidgetIdRef.current = null;
        }
        turnstileContainerRef.current.innerHTML = '';
        turnstileWidgetIdRef.current = window.turnstile.render(
          turnstileContainerRef.current,
          {
            sitekey: siteKey,
            theme: 'light',
            language: 'vi',
            callback: (token: string) => {
              setStatus('verified');
              setErrorNote('');
              emitState(true, 'turnstile', token, '', honeypot);
            },
            'expired-callback': () => {
              setStatus('idle');
              emitState(false, 'turnstile', '', '', honeypot);
            },
            'error-callback': () => {
              setStatus('error');
              setErrorNote('Không thể tải xác thực Cloudflare. Vui lòng thử lại.');
              emitState(false, 'turnstile', '', '', honeypot);
            },
          }
        );
      })
      .catch(() => {
        if (!cancelled) {
          setMode('builtin');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, siteKey, emitState, honeypot]);

  // Reset verification whenever parent increments resetKey (e.g. wrong password or tab switch)
  useEffect(() => {
    if (resetKey === 0) return;
    setStatus('idle');
    setErrorNote('');
    if (mode === 'turnstile' && window.turnstile && turnstileWidgetIdRef.current) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // ignore
      }
      emitState(false, 'turnstile', '', '', honeypot);
    } else if (mode === 'builtin') {
      emitState(false, 'builtin', '', '', honeypot);
    }
  }, [resetKey, mode, emitState, honeypot]);

  const handleBuiltinVerify = async () => {
    if (status === 'checking' || status === 'verified') return;
    setStatus('checking');
    setErrorNote('');

    const startedAt = Date.now();
    try {
      const res = await fetch('/api/auth/bot-challenge', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || !data?.success || !data.challengeToken) {
        throw new Error(data?.error || 'Không thể xác thực lúc này.');
      }

      // Ensure natural human interaction pacing (>= 380ms > server 300ms threshold)
      const minWait = Math.max(380, Number(data.minInteractionMs || 300) + 80);
      const remaining = minWait - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((r) => setTimeout(r, remaining));
      }

      setStatus('verified');
      emitState(true, 'builtin', '', data.challengeToken, honeypot);
    } catch (err: any) {
      setStatus('error');
      setErrorNote(err?.message || 'Xác thực chưa thành công. Vui lòng bấm thử lại.');
      emitState(false, 'builtin', '', '', honeypot);
    }
  };

  const handleHoneypotChange = (val: string) => {
    setHoneypot(val);
    if (mode === 'turnstile' || mode === 'builtin') {
      emitState(
        status === 'verified',
        mode,
        tokenRef.current.captchaToken,
        tokenRef.current.challengeToken,
        val
      );
    }
  };

  return (
    <div className="space-y-1.5">
      {/* Hidden Honeypot field — invisible to humans, catches automated form-fill bots */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="pm-website-url">Website</label>
        <input
          id="pm-website-url"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => handleHoneypotChange(e.target.value)}
        />
      </div>

      {mode === 'loading' && (
        <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] text-xs text-[#8C8275]">
          <span className="inline-flex items-center gap-2.5">
            <Loader2 className="w-4 h-4 animate-spin text-[#A68256]" />
            <span>Đang khởi tạo kiểm tra bảo mật...</span>
          </span>
        </div>
      )}

      {mode === 'turnstile' && (
        <div className="rounded-xl bg-[#FAF7F2] border border-[#E6DFD5] p-3 flex flex-col items-center justify-center min-h-[72px]">
          <div ref={turnstileContainerRef} />
        </div>
      )}

      {mode === 'builtin' && (
        <button
          type="button"
          onClick={handleBuiltinVerify}
          aria-pressed={status === 'verified'}
          className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-left cursor-pointer ${
            status === 'verified'
              ? 'bg-[#F6F2EA] border-[#A68256]/70 text-[#1C1917]'
              : status === 'error'
              ? 'bg-red-50/60 border-red-300 text-[#1C1917]'
              : 'bg-[#FAF7F2] hover:bg-[#F3EDE4]/70 border-[#D4B996]/70 text-[#1C1917]'
          }`}
        >
          <span className="flex items-center gap-3">
            <span
              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
                status === 'verified'
                  ? 'bg-[#A68256] border-[#A68256] text-[#FAF7F2]'
                  : status === 'checking'
                  ? 'bg-white border-[#A68256]/60'
                  : 'bg-white border-[#A68256]/50'
              }`}
            >
              {status === 'checking' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A68256]" />
              ) : status === 'verified' ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : null}
            </span>
            <span className="flex flex-col">
              <span className="text-xs font-medium text-[#1C1917]">
                {status === 'checking'
                  ? 'Đang xác minh người dùng...'
                  : status === 'verified'
                  ? 'Đã xác nhận bạn là người thật'
                  : 'Tôi không phải là người máy'}
              </span>
              <span className="text-[10px] text-[#78716C] tracking-wide">
                Bảo vệ đăng nhập • PlusMoments Shield
              </span>
            </span>
          </span>

          <span className="flex items-center gap-1.5 text-[#A68256] shrink-0">
            {status === 'error' ? (
              <RefreshCw className="w-4 h-4 text-red-600" />
            ) : (
              <ShieldCheck
                className={`w-4 h-4 ${
                  status === 'verified' ? 'text-[#A68256]' : 'text-[#A68256]/60'
                }`}
              />
            )}
          </span>
        </button>
      )}

      {errorNote && (
        <p className="text-[11px] text-red-600 pl-1">{errorNote}</p>
      )}
    </div>
  );
}
