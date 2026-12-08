import { prisma } from '@/lib/prisma';
import {
  INVITATION_TEMPLATES,
  type FineArtThemeId,
  type InvitationGalleryImage,
} from '@/lib/invitations/templates';

export const SAMPLE_INVITATION_SLUGS: Record<FineArtThemeId, string> = {
  'silk-champagne': 'mau-thiep-silk-champagne',
  'imperial-crimson': 'mau-thiep-imperial-crimson',
  'noir-velvet': 'mau-thiep-noir-velvet',
  'botanical-sage': 'mau-thiep-botanical-sage',
  'noir-photobooth': 'mau-thiep-noir-photobooth',
};

export const CANONICAL_THEME_ORDER: FineArtThemeId[] = [
  'noir-photobooth',
  'silk-champagne',
  'imperial-crimson',
  'noir-velvet',
  'botanical-sage',
];

interface ThemeProfile {
  id: FineArtThemeId;
  slug: string;
  keywords: string[];
  defaultGroom: string;
  defaultBride: string;
  groomParents: string;
  brideParents: string;
  groomBio: string;
  brideBio: string;
  venueName: string;
  venueAddress: string;
  googleMapsUrl: string;
  storyTitle: string;
  storyText: string;
  musicPreset: string;
  fontFamily: string;
  daysAhead: number;
  ceremonyHour: number;
  ceremonyMinute: number;
  sampleWishes: Array<{
    guestName: string;
    attendance: 'ATTENDING' | 'DECLINED';
    guestCount: number;
    side: 'GROOM' | 'BRIDE' | 'BOTH';
    wishMessage: string;
  }>;
}

const THEME_PROFILES: Record<FineArtThemeId, ThemeProfile> = {
  'noir-photobooth': {
    id: 'noir-photobooth',
    slug: SAMPLE_INVITATION_SLUGS['noir-photobooth'],
    keywords: [
      'noir',
      'black',
      'đêm',
      'dem',
      'tối',
      'toi',
      'studio',
      'editorial',
      'luxury',
      'ballroom',
      'phóng sự',
      'phong su',
      'cinematic',
    ],
    defaultGroom: 'Tuấn Kiệt',
    defaultBride: 'Minh Anh',
    groomParents: 'Ông Trần Tuấn Hùng\nBà Lê Thị Kim Anh',
    brideParents: 'Ông Phạm Minh Đức\nBà Nguyễn Ngọc Mai',
    groomBio:
      'Người luôn giữ trọn ánh nhìn ấm áp và những khung hình điện ảnh đẹp nhất dành cho em.',
    brideBio:
      'Cô gái yêu vẻ đẹp cổ điển vượt thời gian và những khoảnh khắc chân thật của tình yêu.',
    venueName: 'Park Hyatt Saigon — The Ballroom',
    venueAddress: '02 Công Trường Lam Sơn, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Park+Hyatt+Saigon+2+Lam+Son+Square+District+1+HCMC',
    storyTitle: 'Our Forever Begins In Black & White',
    storyText:
      'Giữa nhịp sống rực rỡ sắc màu, chúng mình chọn lưu giữ khoảnh khắc trọng đại nhất bằng nét tinh khôi vĩnh cửu của phim đen trắng, tiếng đĩa than dịu êm và vòng tay ấm áp của những người thương yêu.',
    musicPreset: 'romantic-piano',
    fontFamily: 'cormorant',
    daysAhead: 52,
    ceremonyHour: 18,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Hoàng Nam & Bảo Châu',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BOTH',
        wishMessage:
          'Mẫu thiệp photobooth + đĩa than quá đỉnh luôn! Chúc Tuấn Kiệt & Minh Anh trăm năm hạnh phúc viên mãn!',
      },
      {
        guestName: 'Khánh Linh',
        attendance: 'ATTENDING',
        guestCount: 1,
        side: 'BRIDE',
        wishMessage:
          'Mở thiệp ra mà bất ngờ thật sự, đậm chất điện ảnh! Hẹn gặp hai bạn tại Park Hyatt nhé.',
      },
    ],
  },
  'silk-champagne': {
    id: 'silk-champagne',
    slug: SAMPLE_INVITATION_SLUGS['silk-champagne'],
    keywords: [
      'studio',
      'hàn quốc',
      'han quoc',
      'minimal',
      'tinh khôi',
      'tinh khoi',
      'váy trắng',
      'vay trang',
      'classic',
      'luxury',
      'ballroom',
      'tiệc cưới',
      'tiec cuoi',
      'sang trọng',
      'trắng',
      'ivory',
      'champagne',
    ],
    defaultGroom: 'Hoàng Minh',
    defaultBride: 'Khánh Phương',
    groomParents: 'Ông Nguyễn Hoàng Nam\nBà Trần Thị Thu Hà',
    brideParents: 'Ông Lê Quốc Khánh\nBà Phạm Ngọc Lan',
    groomBio:
      'Người luôn giữ trọn sự bình yên và nụ cười dịu dàng cho mỗi sáng thức dậy cùng nhau.',
    brideBio:
      'Cô gái mang theo ánh nắng thanh thuần và niềm tin dịu dàng vào một hành trình trăm năm.',
    venueName: 'Gem Center — Grand Ballroom',
    venueAddress: '08 Nguyễn Bỉnh Khiêm, Phường Đa Kao, Quận 1, TP. Hồ Chí Minh',
    googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Gem+Center+08+Nguyen+Binh+Khiem+Quan+1+TPHCM',
    storyTitle: 'Giữa Ngàn Khoảnh Khắc, Chỉ Cần Một Ánh Nhìn',
    storyText:
      'Từ những buổi chiều chuyện trò lặng lẽ đến ngày cùng nhau nắm tay bước qua cánh cửa mới, chúng mình biết rằng hạnh phúc đẹp nhất là khi được đồng hành cùng đúng người trong sự bình yên trọn vẹn.',
    musicPreset: 'romantic-piano',
    fontFamily: 'cormorant',
    daysAhead: 68,
    ceremonyHour: 18,
    ceremonyMinute: 0,
    sampleWishes: [
      {
        guestName: 'Gia đình Anh Tuấn & Chị Mai',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BOTH',
        wishMessage:
          'Chúc hai em trăm năm hạnh phúc, luôn giữ trọn sự dịu dàng và ánh mắt rạng rỡ như ngày hôm nay!',
      },
      {
        guestName: 'Ngọc Hân',
        attendance: 'ATTENDING',
        guestCount: 1,
        side: 'BRIDE',
        wishMessage:
          'Thiệp đẹp như tạp chí luôn! Nhất định sẽ có mặt thật sớm để chung vui cùng cô dâu xinh đẹp.',
      },
    ],
  },
  'imperial-crimson': {
    id: 'imperial-crimson',
    slug: SAMPLE_INVITATION_SLUGS['imperial-crimson'],
    keywords: [
      'vu quy',
      'gia tiên',
      'gia tien',
      'áo dài',
      'ao dai',
      'sắc đỏ',
      'sac do',
      'truyền thống',
      'truyen thong',
      'ăn hỏi',
      'an hoi',
      'rước dâu',
      'ruoc dau',
      'đỏ',
      'crimson',
      'chung đôi',
      'chung doi',
    ],
    defaultGroom: 'Quốc Bảo',
    defaultBride: 'Minh Hạnh',
    groomParents: 'Ông Đặng Quốc Hùng\nBà Võ Thị Kim Liên',
    brideParents: 'Ông Huỳnh Văn Thành\nBà Nguyễn Thị Mỹ Dung',
    groomBio:
      'Trân trọng từng giá trị gia đình và lời hẹn ước bền lâu gửi trao trong ngày trọng đại.',
    brideBio:
      'Duyên dáng trong tà áo dài truyền thống, gìn giữ nét dịu dàng và ấm áp của mái ấm mới.',
    venueName: 'The Reverie Saigon — Sảnh La Scala',
    venueAddress: '22–36 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=The+Reverie+Saigon+22+Nguyen+Hue+Quan+1+TPHCM',
    storyTitle: 'Sắc Son Ngày Chung Đôi — Duyên Trăm Năm Bền Chặt',
    storyText:
      'Trong khoảnh khắc thiêng liêng trước bàn thờ gia tiên và sự chứng giám của hai bên gia đình, chúng con trân trọng gửi lời cảm ơn sâu sắc đến người thân, bạn bè đã luôn yêu thương và chúc phúc.',
    musicPreset: 'gentle-strings',
    fontFamily: 'playfair',
    daysAhead: 75,
    ceremonyHour: 11,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Cô Chú Hải Phòng',
        attendance: 'ATTENDING',
        guestCount: 4,
        side: 'GROOM',
        wishMessage:
          'Chúc hai cháu sớm sinh quý tử, thuận vợ thuận chồng, xây dựng gia đình thật ấm êm viên mãn.',
      },
      {
        guestName: 'Anh Khoa & Chị Thảo',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BRIDE',
        wishMessage:
          'Bộ ảnh áo dài đỏ quá xuất sắc! Chúc mừng ngày Vu Quy thật trọn vẹn niềm vui.',
      },
    ],
  },
  'noir-velvet': {
    id: 'noir-velvet',
    slug: SAMPLE_INVITATION_SLUGS['noir-velvet'],
    keywords: [
      'noir',
      'tiệc tối',
      'tiec toi',
      'đêm',
      'dem',
      'black',
      'đen trắng',
      'den trang',
      'b&w',
      'vogue',
      'điện ảnh',
      'dien anh',
      'fine art',
      'tương phản',
      'tuong phan',
      'evening',
      'phóng sự',
      'phong su',
      'hotel',
    ],
    defaultGroom: 'Tuấn Kiệt',
    defaultBride: 'Bảo Ngọc',
    groomParents: 'Ông Trần Minh Đức\nBà Lê Thị Thanh Tâm',
    brideParents: 'Ông Bùi Gia Hưng\nBà Đỗ Thị Phương Thảo',
    groomBio:
      'Yêu vẻ đẹp trầm lắng của ánh sáng điện ảnh và những khoảnh khắc chân thật không cần lời.',
    brideBio:
      'Thanh lịch, hiện đại và luôn tìm thấy sự đồng điệu trọn vẹn trong từng bước chân bên anh.',
    venueName: 'Park Hyatt Saigon — Grand Ballroom',
    venueAddress: '02 Công Trường Lam Sơn, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Park+Hyatt+Saigon+2+Lam+Son+Square+Quan+1+TPHCM',
    storyTitle: 'Một Đêm Tiệc Điện Ảnh Dành Cho Những Người Thương',
    storyText:
      'Dưới ánh nến ấm áp và tiếng dương cầm trầm bổng, chúng mình mong được nâng ly cùng những người bạn, người thân đã cùng đi qua thanh xuân rực rỡ nhất của hai đứa.',
    musicPreset: 'cinematic-orchestral',
    fontFamily: 'cormorant',
    daysAhead: 84,
    ceremonyHour: 18,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Nhóm Bạn Đại Học Kiến Trúc',
        attendance: 'ATTENDING',
        guestCount: 4,
        side: 'BOTH',
        wishMessage:
          'Đúng chuẩn phong cách Black-Tie Vogue! Cả nhóm đã chuẩn bị sẵn dress code đến chúc mừng hai bạn.',
      },
    ],
  },
  'botanical-sage': {
    id: 'botanical-sage',
    slug: SAMPLE_INVITATION_SLUGS['botanical-sage'],
    keywords: [
      'ngoại cảnh',
      'ngoai canh',
      'sân vườn',
      'san vuon',
      'đà lạt',
      'da lat',
      'biển',
      'bien',
      'rừng',
      'rung',
      'thiên nhiên',
      'thien nhien',
      'garden',
      'outdoor',
      'hoa',
      'nắng',
      'nang',
      'công viên',
      'bảo lộc',
      'phim trường',
      'phim truong',
      'hồ cốc',
      'vĩnh hy',
    ],
    defaultGroom: 'Thành Nhân',
    defaultBride: 'Minh Thu',
    groomParents: 'Ông Phạm Văn Long\nBà Ngô Thị Bích Ngọc',
    brideParents: 'Ông Trương Công Minh\nBà Lý Thị Thanh Vân',
    groomBio:
      'Người thích những chuyến đi xa đầy gió, nơi mỗi bức ảnh đều lưu giữ tiếng cười tự nhiên nhất.',
    brideBio:
      'Yêu thiên nhiên, hoa lá và mong một buổi tiệc cưới ấm cúng chan hòa nắng sớm bên người thương.',
    venueName: 'Villa Song Saigon — Riverside Garden',
    venueAddress: '197/2 Nguyễn Văn Hưởng, Thảo Điền, TP. Thủ Đức, TP. Hồ Chí Minh',
    googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=Villa+Song+Saigon+197+Nguyen+Van+Huong+Thao+Dien',
    storyTitle: 'Chuyện Tình Dịu Êm Dưới Tán Lá Xanh',
    storyText:
      'Không gì tuyệt vời hơn khi được đón chào những người thân yêu nhất trong một buổi tiệc sân vườn ven sông thoáng đãng, nơi âm nhạc mộc mạc hòa cùng nụ cười hạnh phúc.',
    musicPreset: 'acoustic-love',
    fontFamily: 'cormorant',
    daysAhead: 92,
    ceremonyHour: 17,
    ceremonyMinute: 0,
    sampleWishes: [
      {
        guestName: 'Chị Phương Anh & Anh Quân',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BRIDE',
        wishMessage:
          'Không gian tiệc vườn ven sông quá thơ mộng! Chúc hai em mãi ngọt ngào và bình yên bên nhau.',
      },
    ],
  },
};

type AlbumWithMedia = {
  id: string;
  title: string;
  slug: string;
  coupleNames: string | null;
  concept: string | null;
  location: string | null;
  description: string | null;
  coverImage: string;
  featured: boolean;
  media: Array<{
    id: string;
    url: string;
    altText: string | null;
    caption: string | null;
    width: number | null;
    height: number | null;
  }>;
};

/**
 * Extracts real Groom & Bride names from album.coupleNames or album.title
 * (e.g. "Sắc Đỏ Duyên Dáng Ngày Vu Quy - Minh & Phương" -> { groomName: "Minh", brideName: "Phương" })
 */
export function extractCoupleNamesFromAlbum(
  album: Pick<AlbumWithMedia, 'coupleNames' | 'title'>,
  fallbackGroom: string,
  fallbackBride: string
): { groomName: string; brideName: string } {
  const trySplitPair = (raw?: string | null): { groomName: string; brideName: string } | null => {
    if (!raw) return null;
    const cleaned = raw.trim();
    if (!cleaned || /^cô\s*dâu\s*[&và]+\s*chú\s*rể$/i.test(cleaned)) {
      return null;
    }

    // Check for "A & B" or "A - B" inside coupleNames or after dash in title
    const ampMatch = cleaned.match(/([^|\-–—]+?)\s*(?:&|và|\+)\s*([^|\-–—]+)$/i);
    if (ampMatch) {
      const a = ampMatch[1].replace(/^(cặp đôi|couple|album|lễ cưới|ảnh cưới)\s*/i, '').trim();
      const b = ampMatch[2].replace(/\s*\(.*\)$/, '').trim();
      if (a.length >= 2 && a.length <= 28 && b.length >= 2 && b.length <= 28) {
        return { groomName: a, brideName: b };
      }
    }
    return null;
  };

  // 1. Try explicit coupleNames field first
  const fromCouple = trySplitPair(album.coupleNames);
  if (fromCouple) return fromCouple;

  // 2. Try segment after dash/pipe in album title (e.g. "Sắc Đỏ Ngày Chung Đôi - Hạnh & Minh")
  const titleSegments = album.title.split(/\s*[-–—|]\s*/);
  for (let i = titleSegments.length - 1; i >= 0; i--) {
    const parsed = trySplitPair(titleSegments[i]);
    if (parsed) return parsed;
  }

  return { groomName: fallbackGroom, brideName: fallbackBride };
}

function scoreAlbumForTheme(album: AlbumWithMedia, themeId: FineArtThemeId): number {
  const profile = THEME_PROFILES[themeId];
  const haystack = [
    album.title,
    album.concept || '',
    album.location || '',
    album.description || '',
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  for (const kw of profile.keywords) {
    if (haystack.includes(kw.toLowerCase())) {
      score += kw.length > 5 ? 10 : 6;
    }
  }
  // Prefer richer albums with more real photos
  score += Math.min(album.media.length, 20) * 0.4;
  if (album.featured) score += 2;
  return score;
}

function buildCeremonyDateFuture(daysAhead: number, hour: number, minute: number): {
  date: Date;
  timeText: string;
} {
  const target = new Date();
  target.setDate(target.getDate() + daysAhead);
  // Adjust to nearest Saturday for classic wedding feel
  const dayOfWeek = target.getDay();
  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7;
  target.setDate(target.getDate() + daysUntilSaturday);

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');

  // Create UTC timestamp corresponding to Vietnam time (UTC+7)
  const isoVn = `${yyyy}-${mm}-${dd}T${hh}:${min}:00+07:00`;
  const date = new Date(isoVn);
  const timeText = `${hh}:${min} — Thứ Bảy, ${dd}.${mm}.${yyyy}`;
  return { date, timeText };
}

function selectGalleryFromAlbum(album: AlbumWithMedia): {
  coverImage: string;
  groomImage: string | null;
  brideImage: string | null;
  galleryImages: InvitationGalleryImage[];
} {
  const seen = new Set<string>();
  const allPhotos: Array<{
    id: string;
    url: string;
    width: number;
    height: number;
    orientation: 'portrait' | 'landscape';
    caption?: string;
  }> = [];

  const pushPhoto = (
    id: string,
    url: string | null | undefined,
    width?: number | null,
    height?: number | null,
    caption?: string | null
  ) => {
    const cleanUrl = (url || '').trim();
    if (!cleanUrl || seen.has(cleanUrl)) return;
    seen.add(cleanUrl);
    const w = width && width > 0 ? width : 1200;
    const h = height && height > 0 ? height : 1600;
    allPhotos.push({
      id,
      url: cleanUrl,
      width: w,
      height: h,
      orientation: h > w ? 'portrait' : 'landscape',
      caption: caption?.trim() || undefined,
    });
  };

  // Prefer album.coverImage as cover
  if (album.coverImage) {
    pushPhoto(`cover-${album.id}`, album.coverImage, 1200, 1500, undefined);
  }
  for (const m of album.media) {
    pushPhoto(m.id, m.url, m.width, m.height, m.caption || undefined);
  }

  const coverImage = album.coverImage?.trim() || allPhotos[0]?.url || '';
  // Pick 6–10 best real photos for the Lookbook Gallery (prefer media photos, fallback include cover)
  const mediaPhotos = allPhotos.filter((p) => p.url !== coverImage);
  const chosenGallery = (mediaPhotos.length >= 6 ? mediaPhotos : allPhotos).slice(0, 10);

  // Pick portrait frames for Groom & Bride intro cards if enough photos exist
  const portraits = chosenGallery.filter((p) => p.orientation === 'portrait');
  const groomImage = portraits[0]?.url || chosenGallery[0]?.url || null;
  const brideImage = portraits[1]?.url || chosenGallery[1]?.url || null;

  return {
    coverImage,
    groomImage,
    brideImage,
    galleryImages: chosenGallery,
  };
}

function slugifySafe(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

async function upsertSampleInvitationForAlbum(params: {
  album: AlbumWithMedia;
  themeId: FineArtThemeId;
  customSlug?: string;
}) {
  const { album, themeId, customSlug } = params;
  const profile = THEME_PROFILES[themeId];
  const tpl = INVITATION_TEMPLATES[themeId];
  const slug = customSlug || profile.slug;

  const { groomName, brideName } = extractCoupleNamesFromAlbum(
    album,
    profile.defaultGroom,
    profile.defaultBride
  );
  const { date, timeText } = buildCeremonyDateFuture(
    profile.daysAhead,
    profile.ceremonyHour,
    profile.ceremonyMinute
  );
  const { coverImage, groomImage, brideImage, galleryImages } = selectGalleryFromAlbum(album);

  if (!coverImage) {
    throw new Error(`Album "${album.title}" chưa có ảnh bìa hoặc hình ảnh hợp lệ.`);
  }

  const invitation = await prisma.weddingInvitation.upsert({
    where: { slug },
    update: {
      templateId: themeId,
      themeColor: tpl.defaultThemeColor,
      fontFamily: profile.fontFamily,
      groomName,
      brideName,
      groomParents: profile.groomParents,
      brideParents: profile.brideParents,
      groomImage,
      brideImage,
      groomBio: profile.groomBio,
      brideBio: profile.brideBio,
      ceremonyDate: date,
      ceremonyTimeText: timeText,
      venueName: profile.venueName,
      venueAddress: profile.venueAddress,
      googleMapsUrl: profile.googleMapsUrl,
      storyTitle: profile.storyTitle,
      storyText: profile.storyText,
      coverImage,
      galleryImages: galleryImages as any,
      musicPreset: profile.musicPreset,
      bankId: 'VCB',
      bankAccount: '1029384756',
      bankOwner: groomName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase(),
      brideBankId: 'TCB',
      brideBankAccount: '1903847562',
      brideBankOwner: brideName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase(),
      giftMessage: `Mung cuoi ${groomName} & ${brideName}`,
      isPublished: true,
    },
    create: {
      slug,
      templateId: themeId,
      themeColor: tpl.defaultThemeColor,
      fontFamily: profile.fontFamily,
      groomName,
      brideName,
      groomParents: profile.groomParents,
      brideParents: profile.brideParents,
      groomImage,
      brideImage,
      groomBio: profile.groomBio,
      brideBio: profile.brideBio,
      ceremonyDate: date,
      ceremonyTimeText: timeText,
      venueName: profile.venueName,
      venueAddress: profile.venueAddress,
      googleMapsUrl: profile.googleMapsUrl,
      storyTitle: profile.storyTitle,
      storyText: profile.storyText,
      coverImage,
      galleryImages: galleryImages as any,
      musicPreset: profile.musicPreset,
      bankId: 'VCB',
      bankAccount: '1029384756',
      bankOwner: groomName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase(),
      brideBankId: 'TCB',
      brideBankAccount: '1903847562',
      brideBankOwner: brideName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toUpperCase(),
      giftMessage: `Mung cuoi ${groomName} & ${brideName}`,
      editPasscode: '686868',
      isPublished: true,
    },
    include: {
      _count: { select: { rsvps: true } },
    },
  });

  // Seed initial sample wishes ONLY if this sample invitation has 0 RSVPs yet (idempotent!)
  if (invitation._count.rsvps === 0 && profile.sampleWishes.length > 0) {
    await prisma.invitationRsvp.createMany({
      data: profile.sampleWishes.map((w) => ({
        invitationId: invitation.id,
        guestName: w.guestName,
        attendance: w.attendance,
        guestCount: w.guestCount,
        side: w.side,
        wishMessage: w.wishMessage,
      })),
    });
  }

  return {
    id: invitation.id,
    slug: invitation.slug,
    templateId: themeId,
    themeName: tpl.name,
    groomName: invitation.groomName,
    brideName: invitation.brideName,
    sourceAlbumId: album.id,
    sourceAlbumTitle: album.title,
    coverImage: invitation.coverImage,
    galleryCount: galleryImages.length,
  };
}

/**
 * Generates/refreshes all 4 Haute Couture Sample Wedding Invitations
 * directly from real published Albums in PostgreSQL (Zero-Fake-Image Policy).
 */
export async function seedSampleInvitationsFromAlbums() {
  const publishedAlbums = await prisma.album.findMany({
    where: { published: true },
    include: {
      media: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          url: true,
          altText: true,
          caption: true,
          width: true,
          height: true,
        },
      },
    },
    orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
  });

  // Only keep albums that have at least a real coverImage or media photo
  const eligibleAlbums = publishedAlbums
    .filter((a) => Boolean(a.coverImage?.trim()) || a.media.length > 0)
    .sort((a, b) => b.media.length - a.media.length);

  if (eligibleAlbums.length === 0) {
    return {
      createdCount: 0,
      samples: [],
      message: 'Hiện chưa có Album nào đang xuất bản trong database để sinh thiệp mẫu.',
    };
  }

  // Assign best matching distinct Album to each Fine-Art Theme
  const matchingPriority: FineArtThemeId[] = [
    'noir-photobooth',
    'imperial-crimson',
    'botanical-sage',
    'noir-velvet',
    'silk-champagne',
  ];

  const usedAlbumIds = new Set<string>();
  const assignments = new Map<FineArtThemeId, AlbumWithMedia>();

  for (const themeId of matchingPriority) {
    const unused = eligibleAlbums.filter((a) => !usedAlbumIds.has(a.id));
    const pool = unused.length > 0 ? unused : eligibleAlbums;

    let bestAlbum = pool[0];
    let bestScore = -1;
    for (const candidate of pool) {
      const s = scoreAlbumForTheme(candidate, themeId);
      if (s > bestScore) {
        bestScore = s;
        bestAlbum = candidate;
      }
    }

    if (bestAlbum) {
      assignments.set(themeId, bestAlbum);
      usedAlbumIds.add(bestAlbum.id);
    }
  }

  const samples = [];
  for (const themeId of CANONICAL_THEME_ORDER) {
    const album = assignments.get(themeId);
    if (!album) continue;
    const result = await upsertSampleInvitationForAlbum({ album, themeId });
    samples.push(result);
  }

  return {
    createdCount: samples.length,
    samples,
    message: `Đã đồng bộ thành công ${samples.length} thiệp cưới mẫu từ kho Album thật của PlusMoments.`,
  };
}

/**
 * Turns any 1 chosen CMS Album into a complete Bespoke Sample Wedding Invitation.
 */
export async function createSampleInvitationFromSingleAlbum(
  albumId: string,
  requestedThemeId?: FineArtThemeId
) {
  const album = await prisma.album.findUnique({
    where: { id: albumId },
    include: {
      media: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          url: true,
          altText: true,
          caption: true,
          width: true,
          height: true,
        },
      },
    },
  });

  if (!album) {
    throw new Error('Không tìm thấy Album trong hệ thống.');
  }

  // Auto-detect best matching theme if not explicitly chosen
  let themeId: FineArtThemeId = requestedThemeId || 'silk-champagne';
  if (!requestedThemeId) {
    let bestScore = -1;
    for (const candidateTheme of CANONICAL_THEME_ORDER) {
      const score = scoreAlbumForTheme(album, candidateTheme);
      if (score > bestScore) {
        bestScore = score;
        themeId = candidateTheme;
      }
    }
  }

  const shortSlug = slugifySafe(album.slug || album.title).slice(0, 42);
  const customSlug = `mau-thiep-${shortSlug || themeId}`;

  return upsertSampleInvitationForAlbum({
    album,
    themeId,
    customSlug,
  });
}

// Guard against concurrent auto-seeding on first cold visit to /thiep-cuoi-online
let autoSeedInFlight: Promise<void> | null = null;

/**
 * Ensures the live demo record for "Noir Photobooth & Silver Tray" (mau-thiep-noir-photobooth)
 * always exists in PostgreSQL, preferring real published CMS Album images and falling back
 * cleanly to real local PlusMoments photography if the Album table is empty.
 */
export async function ensureNoirPhotoboothDemoRecord(): Promise<void> {
  const slug = SAMPLE_INVITATION_SLUGS['noir-photobooth'];
  const existing = await prisma.weddingInvitation.findUnique({
    where: { slug },
    select: { id: true, isPublished: true, templateId: true },
  });

  if (existing && existing.isPublished && existing.templateId === 'noir-photobooth') {
    return;
  }

  // Try picking a real published Album with at least 3 photos first
  const albums = await prisma.album.findMany({
    where: { published: true },
    include: {
      media: {
        orderBy: { orderIndex: 'asc' },
        select: {
          id: true,
          url: true,
          altText: true,
          caption: true,
          width: true,
          height: true,
        },
      },
    },
    orderBy: [{ featured: 'desc' }, { orderIndex: 'asc' }, { createdAt: 'desc' }],
    take: 10,
  });

  const bestAlbum =
    albums.find((a) => a.media.length >= 3) ||
    albums.find((a) => a.coverImage && a.coverImage.trim().length > 0) ||
    null;

  if (bestAlbum) {
    await upsertSampleInvitationForAlbum({
      album: bestAlbum,
      themeId: 'noir-photobooth',
      customSlug: slug,
    });
    return;
  }

  // Fallback when DB has zero albums yet: use real PlusMoments local wedding photography
  const profile = THEME_PROFILES['noir-photobooth'];
  const tpl = INVITATION_TEMPLATES['noir-photobooth'];
  const fallbackCover = '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp';
  const fallbackGallery: InvitationGalleryImage[] = [
    {
      id: 'noir-pb-1',
      url: '/uploads/albums/pre-wedding/phim-truong-da-lat-01.webp',
      width: 1200,
      height: 1600,
      orientation: 'portrait',
      caption: `${profile.defaultGroom} & ${profile.defaultBride} — Photobooth #01`,
    },
    {
      id: 'noir-pb-2',
      url: '/uploads/albums/pre-wedding/phim-truong-da-lat-02.webp',
      width: 1200,
      height: 1600,
      orientation: 'portrait',
      caption: `${profile.defaultGroom} & ${profile.defaultBride} — Photobooth #02`,
    },
    {
      id: 'noir-pb-3',
      url: '/uploads/albums/pre-wedding/phim-truong-da-lat-03.webp',
      width: 1200,
      height: 1600,
      orientation: 'portrait',
      caption: `${profile.defaultGroom} & ${profile.defaultBride} — Photobooth #03`,
    },
    {
      id: 'noir-pb-4',
      url: '/uploads/albums/pre-wedding/phim-truong-da-lat-04.webp',
      width: 1600,
      height: 1067,
      orientation: 'landscape',
      caption: `${profile.defaultGroom} & ${profile.defaultBride} — Backdrop`,
    },
  ];

  const ceremonyDate = new Date(Date.now() + profile.daysAhead * 24 * 60 * 60 * 1000);
  ceremonyDate.setHours(profile.ceremonyHour, profile.ceremonyMinute, 0, 0);

  const created = await prisma.weddingInvitation.upsert({
    where: { slug },
    update: {
      templateId: 'noir-photobooth',
      themeColor: tpl.defaultThemeColor,
      isPublished: true,
    },
    create: {
      slug,
      templateId: 'noir-photobooth',
      themeColor: tpl.defaultThemeColor,
      fontFamily: profile.fontFamily,
      groomName: profile.defaultGroom,
      brideName: profile.defaultBride,
      groomParents: profile.groomParents,
      brideParents: profile.brideParents,
      groomBio: profile.groomBio,
      brideBio: profile.brideBio,
      ceremonyDate,
      ceremonyTimeText: '18:30 • Lễ Vu Quy & Tiệc Cưới',
      venueName: profile.venueName,
      venueAddress: profile.venueAddress,
      googleMapsUrl: profile.googleMapsUrl,
      storyTitle: profile.storyTitle,
      storyText: profile.storyText,
      coverImage: fallbackCover,
      galleryImages: fallbackGallery as any,
      musicPreset: profile.musicPreset,
      isPublished: true,
      editPasscode: '2026',
    },
  });

  const existingRsvps = await prisma.invitationRsvp.count({
    where: { invitationId: created.id },
  });
  if (existingRsvps === 0 && profile.sampleWishes.length > 0) {
    await prisma.invitationRsvp.createMany({
      data: profile.sampleWishes.map((w) => ({
        invitationId: created.id,
        guestName: w.guestName,
        attendance: w.attendance,
        guestCount: w.guestCount,
        side: w.side,
        wishMessage: w.wishMessage,
      })),
    });
  }
}

/**
 * Ensures ALL canonical sample invitations (including noir-photobooth) exist on production
 * whenever someone opens /thiep-cuoi or /thiep-cuoi-online before Admin runs sync.
 */
export async function ensureSampleInvitationsSeeded(): Promise<void> {
  try {
    const canonicalSlugs = Object.values(SAMPLE_INVITATION_SLUGS);
    const existingCanonical = await prisma.weddingInvitation.findMany({
      where: {
        slug: { in: canonicalSlugs },
        isPublished: true,
      },
      select: { slug: true },
    });

    const existingSet = new Set(existingCanonical.map((r) => r.slug));
    const hasAllCanonical = canonicalSlugs.every((s) => existingSet.has(s));
    if (hasAllCanonical) return;

    if (!autoSeedInFlight) {
      autoSeedInFlight = (async () => {
        await seedSampleInvitationsFromAlbums().catch((err) => {
          console.warn('[sample-invitations] Album-based seed skipped:', err);
        });
        await ensureNoirPhotoboothDemoRecord().catch((err) => {
          console.warn('[sample-invitations] Noir photobooth demo seed warning:', err);
        });
      })().finally(() => {
        autoSeedInFlight = null;
      });
    }
    await autoSeedInFlight;
  } catch (err) {
    console.warn('[sample-invitations] ensureSampleInvitationsSeeded failed:', err);
  }
}
