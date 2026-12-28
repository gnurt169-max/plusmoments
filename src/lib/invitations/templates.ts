export interface InvitationGalleryImage {
  id: string;
  url: string;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  caption?: string;
}

export type FineArtThemeId =
  | 'noir-photobooth'
  | 'silk-champagne'
  | 'imperial-crimson'
  | 'noir-velvet'
  | 'botanical-garden'
  | 'vogue-editorial'
  | 'indochine-heritage'
  | 'coastal-pearl'
  | 'vintage-film'
  | 'blush-silk';

export type TemplateStyleCategory = 'ballroom' | 'editorial' | 'heritage' | 'outdoor';

export type TemplateLayoutVariant =
  | 'photobooth'
  | 'classic'
  | 'botanical'
  | 'vogue'
  | 'indochine'
  | 'coastal'
  | 'vintage-film'
  | 'blush-arch';

export interface StyleCategoryFilterOption {
  id: 'all' | TemplateStyleCategory;
  label: string;
}

export const TEMPLATE_STYLE_FILTERS: StyleCategoryFilterOption[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'ballroom', label: 'Sang Trọng / Ballroom' },
  { id: 'editorial', label: 'Hiện Đại / Editorial' },
  { id: 'heritage', label: 'Truyền Thống / Gia Tiên' },
  { id: 'outdoor', label: 'Ngoài Trời / Biển' },
];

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
  category: TemplateStyleCategory;
  categoryLabel: string;
  layoutVariant: TemplateLayoutVariant;
  showcaseSlug: string;
  seoStyleLabel: string;
  seoDescription: string;
  previewCover: string;
  defaultThemeColor: string;
  accentColors: { label: string; hex: string }[];
  dresscodePalette?: { name: string; hex: string }[];
  itineraryStops?: { time: string; title: string; subtitle: string }[];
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
  'noir-photobooth': {
    id: 'noir-photobooth',
    name: 'Noir Photobooth & Silver Tray',
    vietnameseName: 'Máy Ảnh Cổ Điển & Khay Bạc Đĩa Than',
    subtitle: 'Interactive Atelier • Photobooth 2 Màn Điện Ảnh',
    description:
      'Trải nghiệm tương tác 2 màn độc bản: máy ảnh lấy liền kim loại phay xước tự động nhả dải phim 3 khung hình đen trắng, mở ra khay bạc hoàng gia với phong bì lụa trắng & đĩa than phát nhạc.',
    badge: 'Tương Tác Độc Bản',
    occasion: 'Tiệc hiện đại • Luxury Black-Tie • Độc Bản',
    category: 'editorial',
    categoryLabel: 'Hiện Đại / Editorial',
    layoutVariant: 'photobooth',
    showcaseSlug: 'mau-thiep-noir-photobooth',
    seoStyleLabel: 'Tương Tác Photobooth & Đĩa Than Điện Ảnh',
    seoDescription:
      'Trải nghiệm trực tiếp mẫu thiệp cưới online Noir Photobooth & Silver Tray của PlusMoments — máy ảnh lấy liền cổ điển nhả dải phim đen trắng, khay bạc đĩa than phát nhạc, RSVP, chỉ đường Google Maps & album ảnh HD.',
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
  'silk-champagne': {
    id: 'silk-champagne',
    name: 'Silk & Champagne',
    vietnameseName: 'Kem Lụa & Vàng Đồng',
    subtitle: 'Quiet Luxury • Thanh Lịch & Vĩnh Cửu',
    description:
      'Giấy mỹ thuật kem lụa ấm áp, đường chỉ vàng đồng Champagne tinh tế và typography tạp chí Haute Couture cho tiệc cưới khách sạn 5 sao.',
    badge: 'Signature Best-Seller',
    occasion: 'Tiệc khách sạn 5 sao • Luxury Ballroom',
    category: 'ballroom',
    categoryLabel: 'Sang Trọng / Ballroom',
    layoutVariant: 'classic',
    showcaseSlug: 'mau-thiep-silk-champagne',
    seoStyleLabel: 'Kem Lụa Vàng Đồng Quiet Luxury',
    seoDescription:
      'Khám phá mẫu thiệp cưới online Silk & Champagne chuẩn giấy mỹ thuật kem lụa & vàng đồng từ PlusMoments — mở dấu sáp 3D, cá nhân hóa tên khách mời, RSVP thông minh, bản đồ & album cưới sắc nét.',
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
    category: 'heritage',
    categoryLabel: 'Truyền Thống / Gia Tiên',
    layoutVariant: 'classic',
    showcaseSlug: 'mau-thiep-imperial-crimson',
    seoStyleLabel: 'Đỏ Son Hoàng Gia & Ánh Vàng Kim',
    seoDescription:
      'Xem demo mẫu thiệp cưới online Imperial Crimson sắc đỏ son quyền quý & ép kim vàng từ PlusMoments — hoàn hảo cho Lễ Gia Tiên, Lễ Vu Quy với dấu sáp 3D, RSVP & mã QR mừng cưới kín đáo.',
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
      'Phong cách điện ảnh Black-Tie với nền đen nhung sâu lắng và sắc ngà bạch kim, làm nổi bật trọn vẹn từng khung hình cưới ánh sáng nghệ thuật.',
    badge: 'Luxury Black-Tie',
    occasion: 'Tiệc tối sang trọng • Ballroom Đêm',
    category: 'ballroom',
    categoryLabel: 'Sang Trọng / Ballroom',
    layoutVariant: 'classic',
    showcaseSlug: 'mau-thiep-noir-velvet',
    seoStyleLabel: 'Đen Nhung Black-Tie & Bạch Kim',
    seoDescription:
      'Trải nghiệm mẫu thiệp cưới điện tử Noir Velvet nền đen nhung điện ảnh & bạch kim cao cấp từ PlusMoments — mở phong bì 3D, nhạc nền du dương, xác nhận RSVP & bộ sưu tập ảnh cưới toàn màn hình.',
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
  'botanical-garden': {
    id: 'botanical-garden',
    name: 'Botanical Garden & Sage',
    vietnameseName: 'Xanh Rêu Sage & Giấy Lanh Hữu Cơ',
    subtitle: 'Garden Romance • Dấu Sáp & Họa Tiết Lá Ô-liu',
    description:
      'Tông xanh rêu trầm (#2F4538) hòa quyện nền kem giấy lanh (#F6F4EE) cùng nét vẽ lá ô-liu tối giản và khung vòm thảo mộc thanh khiết cho tiệc sân vườn & Đà Lạt.',
    badge: 'Garden & Đà Lạt',
    occasion: 'Tiệc sân vườn • Đà Lạt • Intimate Outdoor',
    category: 'outdoor',
    categoryLabel: 'Ngoài Trời / Biển',
    layoutVariant: 'botanical',
    showcaseSlug: 'mau-thiep-botanical-garden',
    seoStyleLabel: 'Tiệc Sân Vườn Xanh Rêu & Thảo Mộc',
    seoDescription:
      'Mở xem mẫu thiệp cưới online Botanical Garden & Sage tông xanh rêu & giấy lanh hữu cơ của PlusMoments — mở phong bì dấu sáp 3D, họa tiết lá ô-liu tinh tế, lịch đếm ngược, RSVP & bản đồ tiệc sân vườn.',
    previewCover: '/images/templates/botanical-silk.jpg',
    defaultThemeColor: '#2F4538',
    accentColors: [
      { label: 'Deep Sage', hex: '#2F4538' },
      { label: 'Olive Leaf', hex: '#5E7461' },
      { label: 'Champagne Moss', hex: '#9B8258' },
      { label: 'Warm Bark', hex: '#6B5744' },
    ],
    palette: {
      canvas: '#F6F4EE',
      surface: '#EAE7DC',
      card: '#FCFBF8',
      ink: '#1E2D24',
      muted: '#4E5F54',
      accent: '#2F4538',
      accentSoft: '#879B8A',
      border: 'rgba(47, 69, 56, 0.24)',
      envelopeTop: '#F9F7F1',
      envelopeBottom: '#E7E4D8',
      flapFill: '#F0EDE2',
      flapStroke: '#C5CEBF',
      waxSealFrom: '#6D8572',
      waxSealMid: '#3E5948',
      waxSealTo: '#22352A',
      waxSealInk: '#F6F4EE',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#F6F4EE]',
      cardBg: 'bg-[#FCFBF8]',
      borderAccent: 'border-[#2F4538]/25',
      textPrimary: 'text-[#1E2D24]',
      textSecondary: 'text-[#4E5F54]',
      goldAccent: 'text-[#2F4538]',
    },
  },
  'vogue-editorial': {
    id: 'vogue-editorial',
    name: 'Vogue Editorial Magazine',
    vietnameseName: 'Tạp Chí Thời Trang & Lookbook Hiện Đại',
    subtitle: 'High-Fashion Masthead • Trắng Ngà & Đen Mực',
    description:
      'Bố cục ấn phẩm tạp chí thời trang cao cấp với bìa Masthead chữ Serif khổ lớn, lưới ảnh Lookbook bất đối xứng và typography tương phản sắc sảo.',
    badge: 'High-Fashion Issue',
    occasion: 'Studio Hiện Đại • Fashion Editorial • Fine Art',
    category: 'editorial',
    categoryLabel: 'Hiện Đại / Editorial',
    layoutVariant: 'vogue',
    showcaseSlug: 'mau-thiep-vogue-editorial',
    seoStyleLabel: 'Tạp Chí Thời Trang Vogue Editorial',
    seoDescription:
      'Khám phá mẫu thiệp cưới online Vogue Editorial Magazine phong cách tạp chí thời trang trắng ngà & đen mực tại PlusMoments — bìa Masthead ấn tượng, lưới ảnh Lookbook bất đối xứng, RSVP & lưu lịch .ics.',
    previewCover: '/images/templates/timeless-ivory.jpg',
    defaultThemeColor: '#111111',
    accentColors: [
      { label: 'Editorial Ink', hex: '#111111' },
      { label: 'Champagne Rule', hex: '#A68256' },
      { label: 'Warm Graphite', hex: '#3A3835' },
      { label: 'Crimson Stamp', hex: '#7A1F24' },
    ],
    palette: {
      canvas: '#FAF9F6',
      surface: '#F1EFEA',
      card: '#FFFFFF',
      ink: '#111111',
      muted: '#525252',
      accent: '#111111',
      accentSoft: '#A68256',
      border: 'rgba(17, 17, 17, 0.2)',
      envelopeTop: '#FFFFFF',
      envelopeBottom: '#EFECE6',
      flapFill: '#F7F5F0',
      flapStroke: '#D4D0C8',
      waxSealFrom: '#3A3836',
      waxSealMid: '#1C1B1A',
      waxSealTo: '#090909',
      waxSealInk: '#FAF9F6',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#FAF9F6]',
      cardBg: 'bg-[#FFFFFF]',
      borderAccent: 'border-[#111111]/20',
      textPrimary: 'text-[#111111]',
      textSecondary: 'text-[#525252]',
      goldAccent: 'text-[#111111]',
    },
  },
  'indochine-heritage': {
    id: 'indochine-heritage',
    name: 'Indochine Heritage',
    vietnameseName: 'Đông Dương Ngọc Lục Bảo & Vàng Cổ Điển',
    subtitle: 'Tân Cổ Điển Đông Dương • Khung Viền Góc Nghệ Thuật',
    description:
      'Sắc xanh ngọc lục bảo Đông Dương (#163832) phối vàng đồng cổ (#C8A96A) và giấy kem ấm với hoa văn khung viền góc tân cổ điển, lý tưởng cho Lễ Gia Tiên & tiệc cưới sang trọng.',
    badge: 'Di Sản Đông Dương',
    occasion: 'Lễ Gia Tiên • Tiệc Sang Trọng • Tân Cổ Điển',
    category: 'heritage',
    categoryLabel: 'Truyền Thống / Gia Tiên',
    layoutVariant: 'indochine',
    showcaseSlug: 'mau-thiep-indochine-heritage',
    seoStyleLabel: 'Đông Dương Tân Cổ Điển & Vàng Cổ',
    seoDescription:
      'Trải nghiệm mẫu thiệp cưới online Indochine Heritage sắc xanh ngọc lục bảo & vàng cổ điển của PlusMoments — khung viền góc tân cổ điển, tách rõ Lễ Gia Tiên & Tiệc Cưới, RSVP & bản đồ 1 chạm.',
    previewCover: '/images/templates/imperial-crimson.jpg',
    defaultThemeColor: '#C8A96A',
    accentColors: [
      { label: 'Antique Gold', hex: '#C8A96A' },
      { label: 'Indochine Emerald', hex: '#163832' },
      { label: 'Warm Ivory', hex: '#F6F0E4' },
      { label: 'Imperial Amber', hex: '#A88446' },
    ],
    itineraryStops: [
      {
        time: '08:30',
        title: 'Lễ Gia Tiên & Nghi Thức Vu Quy',
        subtitle: 'Gia đình hai họ thực hiện nghi lễ dâng hương & trao sính lễ tại tư gia',
      },
      {
        time: '17:30',
        title: 'Đón Khách & Chụp Hình Lưu Niệm',
        subtitle: 'Gặp gỡ người thân, nâng ly khai vị tại sảnh tiệc Đông Dương',
      },
      {
        time: '19:00',
        title: 'Khai Tiệc & Nghi Thức Thành Hôn',
        subtitle: 'Nâng ly chúc phúc cùng gia đình và bạn bè thân hữu',
      },
    ],
    palette: {
      canvas: '#163832',
      surface: '#112C27',
      card: '#1D463E',
      ink: '#F7F1E5',
      muted: '#D7CDB9',
      accent: '#C8A96A',
      accentSoft: '#E2C994',
      border: 'rgba(200, 169, 106, 0.34)',
      envelopeTop: '#1C443D',
      envelopeBottom: '#102A25',
      flapFill: '#183C36',
      flapStroke: '#8F7748',
      waxSealFrom: '#E8CFA0',
      waxSealMid: '#C8A96A',
      waxSealTo: '#7E6434',
      waxSealInk: '#122925',
      isDark: true,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#163832]',
      cardBg: 'bg-[#1D463E]',
      borderAccent: 'border-[#C8A96A]/35',
      textPrimary: 'text-[#F7F1E5]',
      textSecondary: 'text-[#D7CDB9]',
      goldAccent: 'text-[#C8A96A]',
    },
  },
  'coastal-pearl': {
    id: 'coastal-pearl',
    name: 'Coastal Pearl & Sunset',
    vietnameseName: 'Ngọc Trai Biển & Nắng Hoàng Hôn',
    subtitle: 'Destination Wedding • Lịch Trình & Bảng Màu Dresscode',
    description:
      'Nền cát ngọc trai (#F5EFE6), xanh biển trầm (#3E5C76) và vàng nắng hoàng hôn (#D4A373), tích hợp lịch trình nhiều chặng và bảng màu Dresscode trực quan cho đám cưới biển & resort.',
    badge: 'Destination Wedding',
    occasion: 'Đám cưới biển • Resort Phú Quốc • Nha Trang',
    category: 'outdoor',
    categoryLabel: 'Ngoài Trời / Biển',
    layoutVariant: 'coastal',
    showcaseSlug: 'mau-thiep-coastal-pearl',
    seoStyleLabel: 'Đám Cưới Biển & Resort Hoàng Hôn',
    seoDescription:
      'Xem demo mẫu thiệp cưới online Coastal Pearl & Sunset phong cách Destination Wedding từ PlusMoments — tích hợp lịch trình cưới biển nhiều chặng, bảng màu Dresscode, RSVP & chỉ đường resort.',
    previewCover: '/images/templates/botanical-silk.jpg',
    defaultThemeColor: '#3E5C76',
    accentColors: [
      { label: 'Muted Ocean', hex: '#3E5C76' },
      { label: 'Sunset Gold', hex: '#D4A373' },
      { label: 'Deep Coastal', hex: '#284056' },
      { label: 'Warm Driftwood', hex: '#9C7E63' },
    ],
    dresscodePalette: [
      { name: 'Pearl Sand', hex: '#F5EFE6' },
      { name: 'Sunset Gold', hex: '#D4A373' },
      { name: 'Ocean Mist', hex: '#3E5C76' },
      { name: 'Ivory Linen', hex: '#FAF7F2' },
    ],
    itineraryStops: [
      {
        time: '15:30',
        title: 'Welcome Drink & Check-in Bãi Biển',
        subtitle: 'Đón nắng chiều, thưởng thức cocktail chào mừng bên bờ cát trắng',
      },
      {
        time: '16:45',
        title: 'Sunset Vow Ceremony',
        subtitle: 'Khoảnh khắc trao lời thề nguyện dưới ánh hoàng hôn rực rỡ trên biển',
      },
      {
        time: '18:30',
        title: 'Tiệc Tối Dưới Ánh Đèn & Acoustic',
        subtitle: 'Thưởng tiệc ngoài trời trong không gian âm nhạc mộc mạc gần gũi',
      },
      {
        time: '20:45',
        title: 'After Party Dưới Bầu Trời Sao',
        subtitle: 'Cùng nâng ly và khiêu vũ khép lại đêm tiệc đáng nhớ bên người thương',
      },
    ],
    palette: {
      canvas: '#F5EFE6',
      surface: '#EBE3D5',
      card: '#FCF9F4',
      ink: '#1E2D3B',
      muted: '#546473',
      accent: '#3E5C76',
      accentSoft: '#D4A373',
      border: 'rgba(62, 92, 118, 0.24)',
      envelopeTop: '#FAF6F0',
      envelopeBottom: '#E9DFCF',
      flapFill: '#F2EAE0',
      flapStroke: '#C8BCA8',
      waxSealFrom: '#E5BA8C',
      waxSealMid: '#C9935E',
      waxSealTo: '#8D6136',
      waxSealInk: '#FAF7F2',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#F5EFE6]',
      cardBg: 'bg-[#FCF9F4]',
      borderAccent: 'border-[#3E5C76]/25',
      textPrimary: 'text-[#1E2D3B]',
      textSecondary: 'text-[#546473]',
      goldAccent: 'text-[#3E5C76]',
    },
  },
  'vintage-film': {
    id: 'vintage-film',
    name: 'Vintage Film & Polaroid',
    vietnameseName: 'Cuộn Phim 35mm & Ảnh Polaroid Ký Ức',
    subtitle: 'Documentary Film • Khung Polaroid & Dải Phim 35mm',
    description:
      'Chất giấy ảnh ấm cổ điển (#F2ECE1), dải phim 35mm có lỗ kéo phim cùng bộ ảnh Polaroid in ngày viết tay, mang trọn nhịp thở phóng sự cưới giàu hoài niệm.',
    badge: '35mm Documentary',
    occasion: 'Phóng sự cưới • Cặp đôi yêu phim ảnh & nghệ thuật',
    category: 'editorial',
    categoryLabel: 'Hiện Đại / Editorial',
    layoutVariant: 'vintage-film',
    showcaseSlug: 'mau-thiep-vintage-film',
    seoStyleLabel: 'Cuộn Phim 35mm & Khung Ảnh Polaroid',
    seoDescription:
      'Trải nghiệm mẫu thiệp cưới online Vintage Film & Polaroid của PlusMoments — nền giấy ảnh cổ điển, dải phim 35mm, khung Polaroid ghi chú ngày tháng viết tay, nhạc nền & RSVP trực tuyến.',
    previewCover: '/images/templates/timeless-ivory.jpg',
    defaultThemeColor: '#8C6239',
    accentColors: [
      { label: 'Warm Sepia', hex: '#8C6239' },
      { label: 'Film Charcoal', hex: '#2B2520' },
      { label: 'Amber Kodak', hex: '#B47B3E' },
      { label: 'Vintage Rust', hex: '#944E3A' },
    ],
    palette: {
      canvas: '#F2ECE1',
      surface: '#E7DFCF',
      card: '#FAF6EE',
      ink: '#26211D',
      muted: '#5F554C',
      accent: '#8C6239',
      accentSoft: '#C59A6D',
      border: 'rgba(140, 98, 57, 0.28)',
      envelopeTop: '#F7F2E8',
      envelopeBottom: '#E6DCCA',
      flapFill: '#EFE7D8',
      flapStroke: '#C8B89E',
      waxSealFrom: '#C69566',
      waxSealMid: '#8C6239',
      waxSealTo: '#573A1E',
      waxSealInk: '#FAF6EE',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#F2ECE1]',
      cardBg: 'bg-[#FAF6EE]',
      borderAccent: 'border-[#8C6239]/28',
      textPrimary: 'text-[#26211D]',
      textSecondary: 'text-[#5F554C]',
      goldAccent: 'text-[#8C6239]',
    },
  },
  'blush-silk': {
    id: 'blush-silk',
    name: 'Blush Silk & Romantic',
    vietnameseName: 'Hồng Phấn Sương & Vàng Hồng Rose Gold',
    subtitle: 'Romantic Arch • Khung Vòm Mềm Mại & Lụa Hồng',
    description:
      'Sắc hồng phấn sương dịu dàng (#F9F0EE) kết hợp đường chỉ vàng hồng Rose Gold (#B98B82), khung ảnh vòm đôi mềm mại và typography bay bổng đầy lãng mạn.',
    badge: 'Romantic Rose Gold',
    occasion: 'Tiệc cưới lãng mạn • Ballroom Hoa Tươi • Princess',
    category: 'ballroom',
    categoryLabel: 'Sang Trọng / Ballroom',
    layoutVariant: 'blush-arch',
    showcaseSlug: 'mau-thiep-blush-silk',
    seoStyleLabel: 'Hồng Phấn Lãng Mạn & Vàng Hồng',
    seoDescription:
      'Mở trải nghiệm mẫu thiệp cưới online Blush Silk & Romantic tông hồng phấn sương & vàng hồng Rose Gold của PlusMoments — khung vòm mềm mại, dấu sáp 3D, nhạc dương cầm & sổ lưu bút lời chúc.',
    previewCover: '/images/templates/timeless-ivory.jpg',
    defaultThemeColor: '#B98B82',
    accentColors: [
      { label: 'Rose Gold', hex: '#B98B82' },
      { label: 'Dusty Mauve', hex: '#9E6F68' },
      { label: 'Blush Champagne', hex: '#C79F89' },
      { label: 'Warm Cocoa', hex: '#5D4440' },
    ],
    palette: {
      canvas: '#F9F0EE',
      surface: '#F1E3E0',
      card: '#FFFBF9',
      ink: '#3A2825',
      muted: '#735C58',
      accent: '#B98B82',
      accentSoft: '#D9B6AF',
      border: 'rgba(185, 139, 130, 0.3)',
      envelopeTop: '#FCF5F3',
      envelopeBottom: '#EEDCD8',
      flapFill: '#F6E8E5',
      flapStroke: '#DCBFB9',
      waxSealFrom: '#DFB6AD',
      waxSealMid: '#B98B82',
      waxSealTo: '#845951',
      waxSealInk: '#FFFBF9',
      isDark: false,
    },
    styleClasses: {
      fontSerif: 'font-serif',
      bgWrapper: 'bg-[#F9F0EE]',
      cardBg: 'bg-[#FFFBF9]',
      borderAccent: 'border-[#B98B82]/30',
      textPrimary: 'text-[#3A2825]',
      textSecondary: 'text-[#735C58]',
      goldAccent: 'text-[#B98B82]',
    },
  },
};

export const ALL_TEMPLATE_IDS: FineArtThemeId[] = [
  'noir-photobooth',
  'silk-champagne',
  'imperial-crimson',
  'noir-velvet',
  'botanical-garden',
  'vogue-editorial',
  'indochine-heritage',
  'coastal-pearl',
  'vintage-film',
  'blush-silk',
];

const LEGACY_TEMPLATE_MAP: Record<string, FineArtThemeId> = {
  'timeless-ivory': 'silk-champagne',
  'minimalist-story': 'silk-champagne',
  'cinematic-noir': 'noir-velvet',
  'botanical-silk': 'botanical-garden',
  'botanical-sage': 'botanical-garden',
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

export type InvitationFontCategory = 'serif' | 'sans' | 'script';

export interface InvitationFontOption {
  id: string;
  name: string;
  styleName: string;
  category: InvitationFontCategory;
  fontFamily: string;
  cssClass: string;
  sampleText: string;
  isScript?: boolean;
  isNew?: boolean;
  defaultAmpersandId: string;
}

export interface InvitationAmpersandOption {
  id: string;
  name: string;
  styleName: string;
  fontFamily: string;
  fontStyle: 'normal' | 'italic';
  fontWeight: number;
  scale: number;
}

/**
 * Single verified Google Fonts CSS2 URL for all 12 Vietnamese wedding fonts
 * plus iconic sculptural ampersand display faces (Pinyon Script, Baskervville, Bodoni Moda).
 */
export const INVITATION_GOOGLE_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=Alex+Brush&family=Baskervville:ital@0;1&family=Be+Vietnam+Pro:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400;1,6..96,500&family=Corinthia:wght@400;700&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Dancing+Script:wght@500;600;700&family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400&family=Great+Vibes&family=Josefin+Sans:wght@300;400;500;600&family=Lora:ital,wght@0,400;0,500;0,600;1,400&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Prata&display=swap';

export const INVITATION_FONTS: InvitationFontOption[] = [
  // Editorial & Quiet Luxury Serif (5)
  {
    id: 'cormorant',
    name: 'Cormorant Garamond',
    styleName: 'Cổ điển & Quý phái',
    category: 'serif',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    defaultAmpersandId: 'cormorant-italic',
  },
  {
    id: 'playfair',
    name: 'Playfair Display',
    styleName: 'Tạp chí Thời trang',
    category: 'serif',
    fontFamily: "'Playfair Display', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    defaultAmpersandId: 'baskervville-italic',
  },
  {
    id: 'fraunces',
    name: 'Fraunces',
    styleName: 'Serif Đương đại Mềm mại',
    category: 'serif',
    fontFamily: "'Fraunces', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isNew: true,
    defaultAmpersandId: 'baskervville-italic',
  },
  {
    id: 'prata',
    name: 'Prata',
    styleName: 'Didone Sắc nét Vogue',
    category: 'serif',
    fontFamily: "'Prata', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isNew: true,
    defaultAmpersandId: 'bodoni-italic',
  },
  {
    id: 'lora',
    name: 'Lora',
    styleName: 'Thanh lịch & Đương đại',
    category: 'serif',
    fontFamily: "'Lora', Georgia, serif",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isNew: true,
    defaultAmpersandId: 'cormorant-italic',
  },

  // Modern Minimalist Sans-Serif (3)
  {
    id: 'be-vietnam',
    name: 'Be Vietnam Pro',
    styleName: 'Hiện đại & Tinh gọn',
    category: 'sans',
    fontFamily: "'Be Vietnam Pro', system-ui, -apple-system, sans-serif",
    cssClass: 'font-sans',
    sampleText: 'Trăm Năm Hạnh Phúc',
    defaultAmpersandId: 'cormorant-italic',
  },
  {
    id: 'plus-jakarta',
    name: 'Plus Jakarta Sans',
    styleName: 'Tối giản Kiến trúc Mới',
    category: 'sans',
    fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    cssClass: 'font-sans',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isNew: true,
    defaultAmpersandId: 'bodoni-italic',
  },
  {
    id: 'josefin',
    name: 'Josefin Sans',
    styleName: 'Hình học Paris Art Deco',
    category: 'sans',
    fontFamily: "'Josefin Sans', system-ui, -apple-system, sans-serif",
    cssClass: 'font-sans',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isNew: true,
    defaultAmpersandId: 'pinyon',
  },

  // Romantic Calligraphy & Signature Script (4)
  {
    id: 'dancing',
    name: 'Dancing Script',
    styleName: 'Thư pháp Lãng mạn',
    category: 'script',
    fontFamily: "'Dancing Script', cursive",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isScript: true,
    defaultAmpersandId: 'pinyon',
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    styleName: 'Thư pháp Hoàng gia',
    category: 'script',
    fontFamily: "'Great Vibes', cursive",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isScript: true,
    isNew: true,
    defaultAmpersandId: 'great-vibes',
  },
  {
    id: 'alex-brush',
    name: 'Alex Brush',
    styleName: 'Nét cọ Lụa Mềm mại',
    category: 'script',
    fontFamily: "'Alex Brush', cursive",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isScript: true,
    isNew: true,
    defaultAmpersandId: 'alex-brush',
  },
  {
    id: 'corinthia',
    name: 'Corinthia',
    styleName: 'Chữ ký Bay bổng Hiện đại',
    category: 'script',
    fontFamily: "'Corinthia', cursive",
    cssClass: 'font-serif',
    sampleText: 'Trăm Năm Hạnh Phúc',
    isScript: true,
    isNew: true,
    defaultAmpersandId: 'pinyon',
  },
];

export const INVITATION_AMPERSAND_FONTS: InvitationAmpersandOption[] = [
  {
    id: 'auto',
    name: 'Tự động hài hòa',
    styleName: 'Phối chuẩn theo font chính',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    fontStyle: 'italic',
    fontWeight: 400,
    scale: 1.08,
  },
  {
    id: 'pinyon',
    name: 'Pinyon Script',
    styleName: 'Quý tộc Châu Âu',
    fontFamily: "'Pinyon Script', 'Cormorant Garamond', cursive",
    fontStyle: 'normal',
    fontWeight: 400,
    scale: 1.24,
  },
  {
    id: 'baskervville-italic',
    name: 'Baskervville Italic',
    styleName: 'Kinh điển Mỹ thuật',
    fontFamily: "'Baskervville', 'Cormorant Garamond', Georgia, serif",
    fontStyle: 'italic',
    fontWeight: 400,
    scale: 1.12,
  },
  {
    id: 'bodoni-italic',
    name: 'Bodoni Moda Italic',
    styleName: 'Haute Couture Ý',
    fontFamily: "'Bodoni Moda', 'Playfair Display', Georgia, serif",
    fontStyle: 'italic',
    fontWeight: 400,
    scale: 1.1,
  },
  {
    id: 'cormorant-italic',
    name: 'Cormorant Italic',
    styleName: 'Vogue Thanh mảnh',
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    fontStyle: 'italic',
    fontWeight: 400,
    scale: 1.12,
  },
  {
    id: 'great-vibes',
    name: 'Great Vibes',
    styleName: 'Thư pháp Lụa mềm',
    fontFamily: "'Great Vibes', cursive",
    fontStyle: 'normal',
    fontWeight: 400,
    scale: 1.22,
  },
  {
    id: 'alex-brush',
    name: 'Alex Brush',
    styleName: 'Nét cọ Hiện đại',
    fontFamily: "'Alex Brush', cursive",
    fontStyle: 'normal',
    fontWeight: 400,
    scale: 1.16,
  },
  {
    id: 'match',
    name: 'Đồng bộ chữ chính',
    styleName: 'Cùng font tên cặp đôi',
    fontFamily: 'inherit',
    fontStyle: 'italic',
    fontWeight: 400,
    scale: 1.0,
  },
];

export interface ParsedInvitationFontSetting {
  fontId: string;
  ampersandFontId: string;
}

/**
 * Parses stored `WeddingInvitation.fontFamily` value.
 * Supports both legacy single font IDs ("cormorant") and composite values ("prata|pinyon")
 * with zero database schema migration required.
 */
export function parseInvitationFontSetting(
  raw?: string | null
): ParsedInvitationFontSetting {
  const clean = (raw || '').trim();
  const [rawFontId, rawAmpId] = clean.split('|').map((s) => s.trim());

  const validFont = INVITATION_FONTS.find((f) => f.id === rawFontId);
  const fontId = validFont ? validFont.id : INVITATION_FONTS[0].id;

  const validAmp = INVITATION_AMPERSAND_FONTS.find((a) => a.id === rawAmpId);
  const ampersandFontId = validAmp ? validAmp.id : 'auto';

  return { fontId, ampersandFontId };
}

export function serializeInvitationFontSetting(
  fontId: string,
  ampersandFontId?: string | null
): string {
  const validFont = INVITATION_FONTS.find((f) => f.id === fontId) || INVITATION_FONTS[0];
  const cleanAmp = (ampersandFontId || 'auto').trim();
  const validAmp = INVITATION_AMPERSAND_FONTS.find((a) => a.id === cleanAmp);

  if (!validAmp || validAmp.id === 'auto') {
    return validFont.id;
  }
  return `${validFont.id}|${validAmp.id}`;
}

export function normalizeInvitationFontSetting(raw?: string | null): string {
  const { fontId, ampersandFontId } = parseInvitationFontSetting(raw);
  return serializeInvitationFontSetting(fontId, ampersandFontId);
}

export interface ResolvedInvitationTypography {
  fontOption: InvitationFontOption;
  ampersandSelectionId: string;
  ampersandOption: InvitationAmpersandOption;
  cssVariables: Record<string, string>;
}

/**
 * Resolves both the primary display font and the sculptural `&` ampersand font
 * between the groom and bride names into ready-to-apply CSS custom properties.
 */
export function resolveInvitationTypography(
  raw?: string | null
): ResolvedInvitationTypography {
  const { fontId, ampersandFontId } = parseInvitationFontSetting(raw);
  const fontOption =
    INVITATION_FONTS.find((f) => f.id === fontId) || INVITATION_FONTS[0];

  let ampersandOption: InvitationAmpersandOption;
  if (ampersandFontId === 'match') {
    ampersandOption = {
      id: 'match',
      name: 'Đồng bộ chữ chính',
      styleName: 'Cùng font tên cặp đôi',
      fontFamily: fontOption.fontFamily,
      fontStyle: fontOption.isScript ? 'normal' : 'italic',
      fontWeight: 400,
      scale: 1.0,
    };
  } else {
    const targetAmpId =
      ampersandFontId === 'auto' ? fontOption.defaultAmpersandId : ampersandFontId;
    ampersandOption =
      INVITATION_AMPERSAND_FONTS.find((a) => a.id === targetAmpId) ||
      INVITATION_AMPERSAND_FONTS[1];
  }

  // Optically balance sculptural `&` when paired with compact sans-serif couple names
  const effectiveScale =
    fontOption.category === 'sans' && ampersandFontId !== 'match'
      ? Number((ampersandOption.scale * 1.08).toFixed(2))
      : ampersandOption.scale;

  return {
    fontOption,
    ampersandSelectionId: ampersandFontId,
    ampersandOption: {
      ...ampersandOption,
      scale: effectiveScale,
    },
    cssVariables: {
      '--inv-font-serif': fontOption.fontFamily,
      '--inv-font-ampersand': ampersandOption.fontFamily,
      '--inv-ampersand-style': ampersandOption.fontStyle,
      '--inv-ampersand-weight': String(ampersandOption.fontWeight),
      '--inv-ampersand-scale': String(effectiveScale),
    },
  };
}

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

  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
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
