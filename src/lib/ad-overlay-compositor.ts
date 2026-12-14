import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

export type HeroOverlayTemplate = 'OFFER_PRICE' | 'EDITORIAL_CONCEPT' | 'PURE_PHOTO';

export interface HeroOverlayConfig {
  template: HeroOverlayTemplate;
  topEyebrow: string;
  mainHeadline: string;
  subLine: string;
  priceBadge: string;
}

export const DEFAULT_HERO_OVERLAY_CONFIG: HeroOverlayConfig = {
  template: 'OFFER_PRICE',
  topEyebrow: 'PLUS MOMENTS • HAUTE COUTURE',
  mainHeadline: 'PHÓNG SỰ CƯỚI ĐIỆN ẢNH',
  subLine: 'TỰ NHIÊN KHÔNG DIỄN XUẤT • MÀU PHIM THỦ CÔNG',
  priceBadge: 'BÁO GIÁ THIẾT KẾ RIÊNG',
};

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxCharsPerLine: number, maxLines = 2): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxCharsPerLine) {
      current = `${current} ${w}`;
    } else {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    const remainingIdx = words.join(' ').indexOf(current);
    lines.push(current);
    void remainingIdx;
  }
  return lines.slice(0, maxLines);
}

/**
 * Loads an image buffer from local `/public/...` or remote `https://...` URL.
 */
export async function loadAdImageBuffer(
  imageUrl: string,
  baseUrl: string
): Promise<Buffer | null> {
  try {
    if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
      const r = await fetch(imageUrl, { signal: AbortSignal.timeout(15000) });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
      return null;
    }
    const cleanRel = imageUrl.replace(/^\/+/, '').split('?')[0];
    const localPath = path.join(process.cwd(), 'public', cleanRel);
    if (fs.existsSync(localPath)) {
      return await fs.promises.readFile(localPath);
    }
    const r = await fetch(`${baseUrl.replace(/\/+$/, '')}/${cleanRel}`, {
      signal: AbortSignal.timeout(15000),
    });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    return null;
  } catch {
    return null;
  }
}

/**
 * Composites Haute Couture Editorial Offer Typography onto Hero Image #1 using Sharp + SVG.
 * Strictly keeps the bottom-right corner clear so Facebook Reels Like/Comment/Share buttons
 * never collide with the price badge or headline.
 */
export async function compositeHeroOfferOverlay(
  imageBuffer: Buffer,
  config?: Partial<HeroOverlayConfig> | null
): Promise<Buffer> {
  const template: HeroOverlayTemplate =
    config?.template === 'EDITORIAL_CONCEPT' || config?.template === 'PURE_PHOTO'
      ? config.template
      : config?.template === 'OFFER_PRICE'
      ? 'OFFER_PRICE'
      : 'PURE_PHOTO';

  if (template === 'PURE_PHOTO') {
    return imageBuffer;
  }

  const normalized = await sharp(imageBuffer).rotate().toBuffer({ resolveWithObject: true });
  const width = normalized.info.width || 1080;
  const height = normalized.info.height || 1350;

  const topEyebrow = (config?.topEyebrow || DEFAULT_HERO_OVERLAY_CONFIG.topEyebrow).trim().toUpperCase();
  const mainHeadline = (config?.mainHeadline || DEFAULT_HERO_OVERLAY_CONFIG.mainHeadline).trim().toUpperCase();
  const subLine = (config?.subLine || DEFAULT_HERO_OVERLAY_CONFIG.subLine).trim().toUpperCase();
  const priceBadge = (config?.priceBadge || DEFAULT_HERO_OVERLAY_CONFIG.priceBadge).trim().toUpperCase();

  const padX = Math.round(width * 0.06);
  const topY = Math.round(height * 0.065);
  const eyebrowSize = Math.max(16, Math.round(width * 0.022));
  const headlineSize = Math.max(30, Math.round(width * 0.052));
  const subSize = Math.max(15, Math.round(width * 0.02));
  const badgeFontSize = Math.max(20, Math.round(width * 0.03));

  const headlineLines = wrapLines(mainHeadline, 24, 2);
  const lineGap = Math.round(headlineSize * 1.18);

  const badgePadX = Math.round(badgeFontSize * 1.1);
  const badgeHeight = Math.round(badgeFontSize * 2.15);
  const estimatedBadgeWidth = Math.min(
    Math.round(width * 0.72),
    Math.round(priceBadge.length * badgeFontSize * 0.62 + badgePadX * 2)
  );
  // Placed at bottom-left, keeping bottom-right 100% clear for Facebook Reels controls
  const badgeY = Math.round(height * 0.855);
  const subY = badgeY - Math.round(subSize * 1.4);

  const headlineSvg = headlineLines
    .map((line, i) => {
      const y = topY + eyebrowSize * 2.1 + i * lineGap;
      return `<text x="${padX}" y="${y}" font-family="Cormorant Garamond, Georgia, Times New Roman, serif" font-size="${headlineSize}" font-weight="600" letter-spacing="1.5" fill="#FAF7F2">${escapeXml(line)}</text>`;
    })
    .join('\n');

  const dividerY = topY + eyebrowSize * 2.1 + headlineLines.length * lineGap + Math.round(height * 0.012);

  let overlayBody = '';
  if (template === 'OFFER_PRICE') {
    overlayBody = `
      <text x="${padX}" y="${topY + eyebrowSize}" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${eyebrowSize}" font-weight="600" letter-spacing="3.2" fill="#E5C99B">${escapeXml(topEyebrow)}</text>
      ${headlineSvg}
      <line x1="${padX}" y1="${dividerY}" x2="${padX + Math.round(width * 0.18)}" y2="${dividerY}" stroke="#A68256" stroke-width="${Math.max(2, Math.round(width * 0.0025))}" />
      ${
        subLine
          ? `<text x="${padX}" y="${subY}" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${subSize}" font-weight="500" letter-spacing="1.8" fill="#FAF7F2" opacity="0.92">${escapeXml(subLine.slice(0, 52))}</text>`
          : ''
      }
      ${
        priceBadge
          ? `
        <rect x="${padX}" y="${badgeY}" width="${estimatedBadgeWidth}" height="${badgeHeight}" rx="${Math.round(badgeHeight / 2)}" fill="rgba(22, 20, 18, 0.88)" stroke="#A68256" stroke-width="${Math.max(2, Math.round(width * 0.0025))}" />
        <text x="${padX + Math.round(estimatedBadgeWidth / 2)}" y="${badgeY + Math.round(badgeHeight * 0.64)}" text-anchor="middle" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${badgeFontSize}" font-weight="700" letter-spacing="1.6" fill="#E5C99B">${escapeXml(priceBadge)}</text>
      `
          : ''
      }
    `;
  } else {
    // EDITORIAL_CONCEPT (Helen Bridal minimalist editorial style)
    const centerX = Math.round(width / 2);
    const centeredHeadlineSvg = headlineLines
      .map((line, i) => {
        const y = topY + eyebrowSize * 2.2 + i * lineGap;
        return `<text x="${centerX}" y="${y}" text-anchor="middle" font-family="Cormorant Garamond, Georgia, Times New Roman, serif" font-size="${headlineSize}" font-weight="500" letter-spacing="2" fill="#FAF7F2">${escapeXml(line)}</text>`;
      })
      .join('\n');

    overlayBody = `
      <text x="${centerX}" y="${topY + eyebrowSize}" text-anchor="middle" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${eyebrowSize}" font-weight="600" letter-spacing="4" fill="#E5C99B">${escapeXml(topEyebrow)}</text>
      ${centeredHeadlineSvg}
      ${
        subLine
          ? `<text x="${centerX}" y="${dividerY + subSize}" text-anchor="middle" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${subSize}" font-weight="500" letter-spacing="2.4" fill="#FAF7F2" opacity="0.9">${escapeXml(subLine.slice(0, 52))}</text>`
          : ''
      }
      ${
        priceBadge
          ? `
        <rect x="${padX}" y="${badgeY}" width="${estimatedBadgeWidth}" height="${badgeHeight}" rx="${Math.round(badgeHeight / 2)}" fill="rgba(250, 247, 242, 0.92)" stroke="#A68256" stroke-width="${Math.max(2, Math.round(width * 0.0025))}" />
        <text x="${padX + Math.round(estimatedBadgeWidth / 2)}" y="${badgeY + Math.round(badgeHeight * 0.64)}" text-anchor="middle" font-family="Plus Jakarta Sans, Helvetica Neue, Arial, sans-serif" font-size="${badgeFontSize}" font-weight="700" letter-spacing="1.4" fill="#161412">${escapeXml(priceBadge)}</text>
      `
          : ''
      }
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#12100E" stop-opacity="0.72" />
          <stop offset="60%" stop-color="#12100E" stop-opacity="0.28" />
          <stop offset="100%" stop-color="#12100E" stop-opacity="0" />
        </linearGradient>
        <linearGradient id="bottomScrim" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stop-color="#12100E" stop-opacity="0.66" />
          <stop offset="55%" stop-color="#12100E" stop-opacity="0.22" />
          <stop offset="100%" stop-color="#12100E" stop-opacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="${width}" height="${Math.round(height * 0.36)}" fill="url(#topScrim)" />
      <rect x="0" y="${Math.round(height * 0.68)}" width="${width}" height="${Math.round(height * 0.32)}" fill="url(#bottomScrim)" />
      ${overlayBody}
    </svg>
  `;

  return sharp(normalized.data)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .jpeg({ quality: 94, mozjpeg: true })
    .toBuffer();
}
