import { toAbsoluteUrl } from '@/lib/utils';

const DEFAULT_BLOG_BASE_URL = 'https://plusmoments.vn';

export const BLOG_SOCIAL_IMAGE_PATH =
  '/uploads/folders/tai-nguyen-5/-0057--1793936675980-w94v.webp';
export const BLOG_SOCIAL_IMAGE_ALT =
  'Cô dâu và chú rể trong khoảnh khắc tại tiệc cưới với ánh sáng sân khấu.';

export function getBlogBaseUrl(canonicalBaseUrl?: string | null): string {
  return (canonicalBaseUrl || DEFAULT_BLOG_BASE_URL).replace(/\/+$/, '');
}

export function getBlogAbsoluteUrl(baseUrl: string, path: string): string {
  return `${getBlogBaseUrl(baseUrl)}/${path.replace(/^\/+/, '')}`;
}

export function getBlogSocialImageUrl(baseUrl: string): string {
  return getBlogAbsoluteUrl(baseUrl, BLOG_SOCIAL_IMAGE_PATH);
}

export function getBlogCoverImageUrl(
  imageUrl: string | null | undefined,
  baseUrl: string
): string {
  return imageUrl?.trim()
    ? toAbsoluteUrl(imageUrl, getBlogBaseUrl(baseUrl))
    : getBlogSocialImageUrl(baseUrl);
}
