export interface InvitationGalleryImage {
  id: string;
  url: string;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  caption?: string;
}

export type FineArtThemeId =
  | 'silk-champagne'
  | 'imperial-crimson'
  | 'noir-velvet'
  | 'botanical-sage'
  | 'noir-photobooth';

export interface FineArtPalette {
  canvas: string;
  surface: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  border: string;
  envelopeTop: string;
  envelopeBottom: string;
  flapFill: string;
  flapStroke: string;
  waxSealFrom: string;
  waxSealMid: string;
  waxSealTo: string;
  waxSealInk: string;
  isDark: boolean;
}

export interface InvitationTemplateConfig {
  id: FineArtThemeId;
  name: string;
  vietnameseName: string;
  subtitle: string;
  description: string;
  badge: string;
  occasion: string;
  previewCover: string;
  defaultThemeColor: string;
  accentColors: { label: string; hex: string }[];
  palette: FineArtPalette;
  styleClasses: {
    fontSerif: string;
    bgWrapper: string;
    cardBg: string;
    borderAccent: string;
    textPrimary: string;
    textSecondary: string;
    goldAccent: string;
  };
}

export const INVITATION_TEMPLATES: Record<FineArtThemeId, InvitationTemplateConfig> = {
  'silk-champagne': {
    id: 'silk-champagne',
    name: 'Silk & Champagne',
    vietnameseName: 'Kem Lụa & Vàng Đồng',
    subtitle: 'Quiet Luxury • Thanh Lịch & Vĩnh Cửu',
    description:
      'Giấy mỹ thuật kem lụa ấm áp, đường chỉ vàng đồng Champagne tinh tế và typography tạp chí Haute Couture cho tiệc cưới sang trọng.',
    badge: 'Signature Best-Seller',
    occasion: 'Tiệc khách sạn 5 sao • Luxury Ballroom',
    previewCover: '/images/templates/timeless-ivory.jpg',
    defaultThemeColor: '#A68256',
    accentColors: [
      { label: 'Champagne Gold', hex: '#A68256' },
      { label: 'Warm Bronze', hex: '#8C6D46' },
      { label: 'Pale Gold', hex: '#C5A070' },
      { label: 'Deep Espresso', hex: '#4A3728' },
    ],
    palette: {
      canvas: '#FAF7F2',
      surface: '#F3EDE4',
      card: '#FDFBF7',
      ink: '#1C1917',
      muted: '#57534E',
      accent: '#A68256',
      accentSoft: '#D4B996',
      border: 'rgba(166, 130, 86, 0.26)',
      envelopeTop: '#FDFBF7',
      envelopeBottom: '#F2EAE0',
      flapFill: '#F7F1E7',
      flapStroke: '#DFCBB2',
      waxSealFrom: '#E8CC93',
      waxSealMid: '#B99254',
      waxSealTo: '#7D5C2B',
      waxSealInk: '#2B1D0C',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#FAF7F2]',
      cardBg: 'bg-[#FDFBF7]',
      borderAccent: 'border-[#A68256]/25',
      textPrimary: 'text-[#1C1917]',
      textSecondary: 'text-[#57534E]',
      goldAccent: 'text-[#A68256]',
    },
  },
  'imperial-crimson': {
    id: 'imperial-crimson',
    name: 'Imperial Crimson',
    vietnameseName: 'Đỏ Son Truyền Thống & Vàng Kim',
    subtitle: 'Di Sản Hoàng Gia • Lễ Vu Quy & Gia Tiên',
    description:
      'Sắc đỏ nhung son trầm quý phái hòa quyện ánh vàng kim ép nhũ, tôn vinh nét trang trọng cổ điển cho Lễ Gia Tiên & Lễ Vu Quy.',
    badge: 'Lễ Vu Quy & Gia Tiên',
    occasion: 'Lễ Gia Tiên • Tiệc Truyền Thống Áo Dài',
    previewCover: '/images/templates/imperial-crimson.jpg',
    defaultThemeColor: '#E6C896',
    accentColors: [
      { label: 'Imperial Gold', hex: '#E6C896' },
      { label: 'Champagne Leaf', hex: '#C5A059' },
      { label: 'Ivory Silk', hex: '#FBF6EE' },
      { label: 'Antique Rose', hex: '#D4A5A5' },
    ],
    palette: {
      canvas: '#5C161B',
      surface: '#4A1115',
      card: '#661A20',
      ink: '#FBF6EE',
      muted: '#E3D2BC',
      accent: '#E6C896',
      accentSoft: '#C5A059',
      border: 'rgba(230, 200, 150, 0.28)',
      envelopeTop: '#6A1B21',
      envelopeBottom: '#4A1014',
      flapFill: '#5E161B',
      flapStroke: '#9A6B4A',
      waxSealFrom: '#F3DBA6',
      waxSealMid: '#CFA761',
      waxSealTo: '#8C6828',
      waxSealInk: '#3A1114',
      isDark: true,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#5C161B]',
      cardBg: 'bg-[#661A20]',
      borderAccent: 'border-[#E6C896]/30',
      textPrimary: 'text-[#FBF6EE]',
      textSecondary: 'text-[#E3D2BC]',
      goldAccent: 'text-[#E6C896]',
    },
  },
  'noir-velvet': {
    id: 'noir-velvet',
    name: 'Noir Velvet',
    vietnameseName: 'Đen Nhung Điện Ảnh & Bạch Kim',
    subtitle: 'Black-Tie Editorial • Tiệc Tối Sang Trọng',
    description:
      'Phong cách tạp chí Vogue điện ảnh với nền đen nhung sâu lắng và sắc ngà bạch kim, làm nổi bật trọn vẹn từng khung hình cưới.',
    badge: 'Vogue Black-Tie',
    occasion: 'Tiệc tối sang trọng • Ballroom Đêm',
    previewCover: '/images/templates/cinematic-noir.jpg',
    defaultThemeColor: '#D6C7B2',
    accentColors: [
      { label: 'Champagne Platinum', hex: '#D6C7B2' },
      { label: 'Antique Gold', hex: '#C5A070' },
      { label: 'Warm Pearl', hex: '#F5F0E8' },
      { label: 'Copper Bronze', hex: '#A68256' },
    ],
    palette: {
      canvas: '#161412',
      surface: '#211E1B',
      card: '#1D1A17',
      ink: '#F5F0E8',
      muted: '#B8B0A4',
      accent: '#D6C7B2',
      accentSoft: '#A68256',
      border: 'rgba(214, 199, 178, 0.22)',
      envelopeTop: '#24201C',
      envelopeBottom: '#141210',
      flapFill: '#2A2622',
      flapStroke: '#4D453C',
      waxSealFrom: '#E5D5BC',
      waxSealMid: '#B59B74',
      waxSealTo: '#735E40',
      waxSealInk: '#1A1612',
      isDark: true,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#161412]',
      cardBg: 'bg-[#1D1A17]',
      borderAccent: 'border-[#D6C7B2]/20',
      textPrimary: 'text-[#F5F0E8]',
      textSecondary: 'text-[#B8B0A4]',
      goldAccent: 'text-[#D6C7B2]',
    },
  },
  'botanical-sage': {
    id: 'botanical-sage',
    name: 'Botanical Sage',
    vietnameseName: 'Xanh Ô-liu Nhạt & Giấy Bông',
    subtitle: 'Garden Romance • Tiệc Ngoài Trời & Đà Lạt',
    description:
      'Sắc xanh ô-liu dịu nhẹ trên nền giấy bông hữu cơ hòa quyện sắc rêu trầm và vàng đồng, lý tưởng cho tiệc vườn & destination wedding.',
    badge: 'Garden & Outdoor',
    occasion: 'Tiệc sân vườn • Đà Lạt • Bãi Biển',
    previewCover: '/images/templates/botanical-silk.jpg',
    defaultThemeColor: '#6E7F68',
    accentColors: [
      { label: 'Botanical Sage', hex: '#6E7F68' },
      { label: 'Deep Moss', hex: '#3F523D' },
      { label: 'Champagne Gold', hex: '#A68256' },
      { label: 'Warm Clay', hex: '#9A745A' },
    ],
    palette: {
      canvas: '#F2F4EF',
      surface: '#E6EAE1',
      card: '#F9FAF7',
      ink: '#232B24',
      muted: '#535E54',
      accent: '#6E7F68',
      accentSoft: '#A68256',
      border: 'rgba(110, 127, 104, 0.28)',
      envelopeTop: '#F7F9F5',
      envelopeBottom: '#E6EBE0',
      flapFill: '#EEF2E9',
      flapStroke: '#CBD4C3',
      waxSealFrom: '#B7C5B0',
      waxSealMid: '#7A8B74',
      waxSealTo: '#4B5A46',
      waxSealInk: '#F7F9F5',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#F2F4EF]',
      cardBg: 'bg-[#F9FAF7]',
      borderAccent: 'border-[#6E7F68]/28',
      textPrimary: 'text-[#232B24]',
      textSecondary: 'text-[#535E54]',
      goldAccent: 'text-[#6E7F68]',
    },
  },
  'noir-photobooth': {
    id: 'noir-photobooth',
    name: 'Noir Photobooth & Silver Tray',
    vietnameseName: 'Máy Ảnh Cổ Điển & Khay Bạc Đĩa Than',
    subtitle: 'Interactive Atelier • Photobooth 2 Màn Điện Ảnh',
    description:
      'Trải nghiệm tương tác 2 màn độc bản: máy ảnh lấy liền kim loại phay xước tự động nhả dải phim 3 khung hình B&W, mở ra khay bạc hoàng gia với phong bì lụa trắng & đĩa than phát nhạc.',
    badge: 'New Interactive ✦',
    occasion: 'Tiệc hiện đại • Luxury Black-Tie • Độc Bản',
    previewCover: '/images/templates/cinematic-noir.jpg',
    defaultThemeColor: '#D4B996',
    accentColors: [
      { label: 'Champagne Gold', hex: '#D4B996' },
      { label: 'Brushed Silver', hex: '#C8C6C2' },
      { label: 'Antique Bronze', hex: '#A68256' },
      { label: 'Ivory Silk', hex: '#FAF7F2' },
    ],
    palette: {
      canvas: '#0B0A0A',
      surface: '#161514',
      card: '#1C1917',
      ink: '#FAF7F2',
      muted: '#D6D3D1',
      accent: '#D4B996',
      accentSoft: '#A68256',
      border: 'rgba(212, 185, 150, 0.28)',
      envelopeTop: '#FAF7F2',
      envelopeBottom: '#EFE7DB',
      flapFill: '#F5EFE6',
      flapStroke: '#D4B996',
      waxSealFrom: '#E8CC93',
      waxSealMid: '#A68256',
      waxSealTo: '#6E522E',
      waxSealInk: '#FAF7F2',
      isDark: true,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#0B0A0A]',
      cardBg: 'bg-[#161514]',
      borderAccent: 'border-[#D4B996]/30',
      textPrimary: 'text-[#FAF7F2]',
      textSecondary: 'text-[#D6D3D1]',
      goldAccent: 'text-[#D4B996]',
    },
  },
};

const LEGACY_TEMPLATE_MAP: Record<string, FineArtThemeId> = {
  'timeless-ivory': 'silk-champagne',
  'minimalist-story': 'silk-champagne',
  'cinematic-noir': 'noir-velvet',
  'botanical-silk': 'botanical-sage',
};

export function resolveInvitationThemeId(templateId?: string | null): FineArtThemeId {
  if (!templateId) return 'silk-champagne';
  if (templateId in INVITATION_TEMPLATES) {
    return templateId as FineArtThemeId;
  }
  return LEGACY_TEMPLATE_MAP[templateId] || 'silk-champagne';
}

export function resolveInvitationTemplate(templateId?: string | null): InvitationTemplateConfig {
  const id = resolveInvitationThemeId(templateId);
  return INVITATION_TEMPLATES[id];
}

export const MUSIC_PRESETS = [
  { id: 'romantic-piano', name: 'Romantic Piano (Ánh trăng & Phím dương cầm)', artist: 'PlusMoments Melodies' },
  { id: 'acoustic-love', name: 'Acoustic Love (Mộc mạc & Ngọt ngào)', artist: 'Acoustic Soul' },
  { id: 'cinematic-orchestral', name: 'Cinematic Orchestral (Dàn nhạc giao hưởng điện ảnh)', artist: 'Cinema Strings' },
  { id: 'gentle-strings', name: 'Gentle Strings (Vĩ cầm thanh tao)', artist: 'Orchestral Love' },
];

export interface InvitationFontOption {
  id: string;
  name: string;
  styleName: string;
  fontFamily: string;
  cssClass: string;
  sampleText: string;
}

export const INVITATION_FONTS: InvitationFontOption[] = [
  {
    id: 'cormorant',
    name: 'Cormorant Garamond',
    styleName: 'Cổ điển & Quý phái',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Save The Date',
  },
  {
    id: 'playfair',
    name: 'Playfair Display',
    styleName: 'Tạp chí Thời trang',
    fontFamily: "'Playfair Display', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Save The Date',
  },
  {
    id: 'be-vietnam',
    name: 'Be Vietnam Pro',
    styleName: 'Hiện đại & Tinh gọn',
    fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif",
    cssClass: 'font-sans',
    sampleText: 'Save The Date',
  },
  {
    id: 'dancing',
    name: 'Dancing Script',
    styleName: 'Thư pháp Lãng mạn',
    fontFamily: "'Dancing Script', cursive",
    cssClass: 'font-serif italic',
    sampleText: 'Save The Date',
  },
];

export interface VietQrBankOption {
  id: string;
  name: string;
  shortName: string;
}

export const VIETQR_BANKS: VietQrBankOption[] = [
  { id: 'VCB', shortName: 'Vietcombank', name: 'Vietcombank — Ngân hàng Ngoại Thương Việt Nam' },
  { id: 'TCB', shortName: 'Techcombank', name: 'Techcombank — Ngân hàng Kỹ Thương' },
  { id: 'MB', shortName: 'MB Bank', name: 'MB Bank — Ngân hàng Quân Đội' },
  { id: 'ACB', shortName: 'ACB', name: 'ACB — Ngân hàng Á Châu' },
  { id: 'BIDV', shortName: 'BIDV', name: 'BIDV — Ngân hàng Đầu tư và Phát triển Việt Nam' },
  { id: 'ICB', shortName: 'VietinBank', name: 'VietinBank — Ngân hàng Công Thương Việt Nam' },
  { id: 'VPB', shortName: 'VPBank', name: 'VPBank — Ngân hàng Việt Nam Thịnh Vượng' },
  { id: 'TPB', shortName: 'TPBank', name: 'TPBank — Ngân hàng Tiên Phong' },
  { id: 'STB', shortName: 'Sacombank', name: 'Sacombank — Ngân hàng Sài Gòn Thương Tín' },
  { id: 'HDB', shortName: 'HDBank', name: 'HDBank — Ngân hàng Phát triển TP.HCM' },
  { id: 'VIB', shortName: 'VIB', name: 'VIB — Ngân hàng Quốc Tế' },
  { id: 'MSB', shortName: 'MSB', name: 'MSB — Ngân hàng Hàng Hải' },
  { id: 'OCB', shortName: 'OCB', name: 'OCB — Ngân hàng Phương Đông' },
  { id: 'SHBVN', shortName: 'Shinhan Bank', name: 'Shinhan Bank — Ngân hàng Shinhan Việt Nam' },
  { id: 'TIMO', shortName: 'Timo', name: 'Timo by BVBank — Ngân hàng số Timo' },
  { id: 'SEAB', shortName: 'SeABank', name: 'SeABank — Ngân hàng Đông Nam Á' },
  { id: 'LPB', shortName: 'LPBank', name: 'LPBank — Ngân hàng Lộc Phát Việt Nam' },
];

export function normalizeVietnameseForQr(text: string): string {
  if (!text) return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function buildVietQrUrl(params: {
  bankId?: string | null;
  bankAccount?: string | null;
  bankOwner?: string | null;
  giftAmount?: number | string | null;
  giftMessage?: string | null;
}): string {
  const { bankId, bankAccount, bankOwner, giftAmount, giftMessage } = params;
  if (!bankId || !bankAccount) return '';

  const cleanAccount = String(bankAccount).replace(/\s+/g, '');
  const cleanAmount = giftAmount && Number(giftAmount) > 0 ? String(Math.round(Number(giftAmount))) : '';
  const normalizedMsg = giftMessage ? normalizeVietnameseForQr(giftMessage) : '';
  const cleanOwner = bankOwner ? bankOwner.trim().toUpperCase() : '';

  let url = `https://img.vietqr.io/image/${bankId}-${cleanAccount}-compact2.png`;
  const queryParts: string[] = [];

  if (cleanAmount) {
    queryParts.push(`amount=${encodeURIComponent(cleanAmount)}`);
  }
  if (normalizedMsg) {
    queryParts.push(`addInfo=${encodeURIComponent(normalizedMsg)}`);
  }
  if (cleanOwner) {
    queryParts.push(`accountName=${encodeURIComponent(cleanOwner)}`);
  }

  if (queryParts.length > 0) {
    url += `?${queryParts.join('&')}`;
  }

  return url;
}

/**
 * Formats ceremony date in Haute Couture magazine style:
 * e.g. "SATURDAY • 12 . 12 . 2026"
 */
export function formatEditorialWeddingDate(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '';

  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
  })
    .format(d)
    .toUpperCase();

  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);

  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const year = parts.find((p) => p.type === 'year')?.value || '2026';

  return `${weekday} • ${day} . ${month} . ${year}`;
}

/**
 * Generates RFC 5545 .ics calendar file content for 1-click "Lưu vào Lịch"
 */
export function buildWeddingIcsContent(params: {
  groomName: string;
  brideName: string;
  ceremonyDate: string | Date;
  venueName: string;
  venueAddress: string;
  slug: string;
}): string {
  const start = new Date(params.ceremonyDate);
  if (isNaN(start.getTime())) return '';

  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000); // 4-hour ceremony & reception window
  const toIcsUtc = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');

  const escapeIcs = (str: string) =>
    str
      .replace(/\\/g, '\\\\')
      .replace(/\n/g, '\\n')
      .replace(/,/g, '\\,')
      .replace(/;/g, '\\;');

  const summary = escapeIcs(`Lễ Cưới ${params.groomName} & ${params.brideName}`);
  const location = escapeIcs(
    [params.venueName, params.venueAddress].filter(Boolean).join(', ')
  );
  const description = escapeIcs(
    `Trân trọng kính mời Quý khách đến chung vui cùng ${params.groomName} & ${params.brideName}. Xem thiệp mời điện tử: https://plusmoments.vn/thiep-cuoi/${params.slug}`
  );

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PlusMoments//Bespoke Wedding Invitation//VI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${params.slug}@plusmoments.vn`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${summary}`,
    `LOCATION:${location}`,
    `DESCRIPTION:${description}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadWeddingIcs(params: {
  groomName: string;
  brideName: string;
  ceremonyDate: string | Date;
  venueName: string;
  venueAddress: string;
  slug: string;
}) {
  const ics = buildWeddingIcsContent(params);
  if (!ics || typeof window === 'undefined') return;
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Le-Cuoi-${params.slug || 'plusmoments'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function generateRandomSlug(): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let rand = '';
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `pm-${rand}`;
}

export function generateRandomPin(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}
