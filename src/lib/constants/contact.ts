/**
 * PlusMoments Studio — Single Source of Truth for Fallback Contact Constants.
 * All public & admin components MUST prioritize values loaded from PostgreSQL (SystemSetting)
 * and only fall back to these constants when DB values are absent or empty.
 */

export const DEFAULT_PHONE = '0901577993';
export const DEFAULT_PHONE_DISPLAY = '0901 577 993';
export const DEFAULT_PHONE_INTL = '+84901577993';
export const DEFAULT_ZALO_URL = 'https://zalo.me/0901577993';
export const DEFAULT_STUDIO_ADDRESS = '32/35 Cao Thắng, P. Bàn Cờ, Q.3, TP. Hồ Chí Minh';
export const DEFAULT_EMAIL = 'contact@plusmoments.vn';

/**
 * Normalizes a phone string into clean Vietnamese local digits (fallback: DEFAULT_PHONE).
 */
export function normalizePhoneDigits(raw?: string | null): string {
  const cleaned = (raw || '').replace(/[^\d+]/g, '').trim();
  if (!cleaned) return DEFAULT_PHONE;
  if (cleaned.startsWith('+84')) return `0${cleaned.slice(3)}`;
  if (cleaned.startsWith('84') && cleaned.length >= 11) return `0${cleaned.slice(2)}`;
  const digits = cleaned.replace(/[^\d]/g, '');
  return digits.length >= 9 ? digits : DEFAULT_PHONE;
}

/**
 * Formats a phone number cleanly for display (e.g. "0901577993" -> "0901 577 993").
 */
export function formatDisplayPhone(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return DEFAULT_PHONE_DISPLAY;
  const digits = normalizePhoneDigits(trimmed);
  if (digits === DEFAULT_PHONE) return DEFAULT_PHONE_DISPLAY;
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return trimmed;
}

/**
 * Builds a clean `tel:` href from DB phone or falls back to DEFAULT_PHONE.
 */
export function buildTelHref(raw?: string | null): string {
  return `tel:${normalizePhoneDigits(raw)}`;
}

/**
 * Resolves a valid `https://zalo.me/...` URL prioritizing DB zaloUrl, then phone fallback, then DEFAULT_ZALO_URL.
 */
export function buildZaloUrl(zaloUrl?: string | null, phoneFallback?: string | null): string {
  const rawZalo = (zaloUrl || '').trim();
  if (/^https?:\/\/zalo\.me\/\d{9,12}/i.test(rawZalo)) {
    return rawZalo;
  }
  if (rawZalo) {
    const digits = rawZalo.replace(/[^\d]/g, '');
    if (digits.length >= 9) {
      return `https://zalo.me/${digits.startsWith('84') && digits.length >= 11 ? `0${digits.slice(2)}` : digits}`;
    }
  }
  if (phoneFallback && phoneFallback.trim()) {
    return `https://zalo.me/${normalizePhoneDigits(phoneFallback)}`;
  }
  return DEFAULT_ZALO_URL;
}
