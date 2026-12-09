/**
 * Lightweight XSS sanitizer for plain-text user fields
 * (reviews, booking notes, RSVP wishes, addresses).
 */
export function sanitizePlainText(input: unknown, maxLength = 1500): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .trim()
    .slice(0, maxLength);
}
