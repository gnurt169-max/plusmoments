import { prisma } from '@/lib/prisma';
import {
  ALL_TEMPLATE_IDS,
  INVITATION_TEMPLATES,
  type FineArtThemeId,
  type InvitationGalleryImage,
} from '@/lib/invitations/templates';

export const SAMPLE_INVITATION_SLUGS: Record<FineArtThemeId, string> = {
  'noir-photobooth': 'mau-thiep-noir-photobooth',
  'silk-champagne': 'mau-thiep-silk-champagne',
  'imperial-crimson': 'mau-thiep-imperial-crimson',
  'noir-velvet': 'mau-thiep-noir-velvet',
  'botanical-garden': 'mau-thiep-botanical-garden',
  'vogue-editorial': 'mau-thiep-vogue-editorial',
  'indochine-heritage': 'mau-thiep-indochine-heritage',
  'coastal-pearl': 'mau-thiep-coastal-pearl',
  'vintage-film': 'mau-thiep-vintage-film',
  'blush-silk': 'mau-thiep-blush-silk',
};

export const CANONICAL_THEME_ORDER: FineArtThemeId[] = [...ALL_TEMPLATE_IDS];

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
    keywords: ['đêm tiệc', 'dem tiec', 'đen trắng', 'den trang', 'noir', 'black', 'photobooth', 'phóng sự', 'hùng', 'nhung'],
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
    daysAhead: 62,
    ceremonyHour: 18,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Hoàng Nam & Bảo Châu',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BOTH',
        wishMessage:
          'Mẫu thiệp photobooth kết hợp đĩa than quá ấn tượng! Chúc hai bạn trăm năm hạnh phúc viên mãn!',
      },
      {
        guestName: 'Khánh Linh',
        attendance: 'ATTENDING',
        guestCount: 1,
        side: 'BRIDE',
        wishMessage:
          'Mở thiệp ra thật sự bất ngờ, đậm chất điện ảnh! Hẹn gặp hai bạn tại Park Hyatt nhé.',
      },
    ],
  },
  'silk-champagne': {
    id: 'silk-champagne',
    slug: SAMPLE_INVITATION_SLUGS['silk-champagne'],
    keywords: ['ánh sáng', 'anh sang', 'symphony', 'studio', 'minimal', 'luxury', 'ballroom', 'ngân', 'trung', 'giao hưởng'],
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
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Gem+Center+08+Nguyen+Binh+Khiem+Quan+1+TPHCM',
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
          'Thiệp đẹp như ấn phẩm tạp chí cao cấp! Nhất định sẽ có mặt sớm để chung vui cùng hai bạn.',
      },
    ],
  },
  'imperial-crimson': {
    id: 'imperial-crimson',
    slug: SAMPLE_INVITATION_SLUGS['imperial-crimson'],
    keywords: ['sắc đỏ', 'sac do', 'vu quy', 'gia tiên', 'gia tien', 'áo dài', 'ao dai', 'truyền thống', 'chung đôi'],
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
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=The+Reverie+Saigon+22+Nguyen+Hue+Quan+1+TPHCM',
    storyTitle: 'Sắc Son Ngày Chung Đôi — Duyên Trăm Năm Bền Chặt',
    storyText:
      'Trong khoảnh khắc thiêng liêng trước bàn thờ gia tiên và sự chứng giám của hai bên gia đình, chúng con trân trọng gửi lời cảm ơn sâu sắc đến người thân, bạn bè đã luôn yêu thương và chúc phúc.',
    musicPreset: 'gentle-strings',
    fontFamily: 'playfair',
    daysAhead: 74,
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
    keywords: ['đen trắng', 'den trang', 'noir', 'đêm tiệc', 'dem tiec', 'black', 'b&w', 'tương phản', 'tuấn', 'ngọc'],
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
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Park+Hyatt+Saigon+2+Lam+Son+Square+Quan+1+TPHCM',
    storyTitle: 'Một Đêm Tiệc Điện Ảnh Dành Cho Những Người Thương',
    storyText:
      'Dưới ánh nến ấm áp và tiếng dương cầm trầm bổng, chúng mình mong được nâng ly cùng những người bạn, người thân đã cùng đi qua thanh xuân rực rỡ nhất của hai đứa.',
    musicPreset: 'cinematic-orchestral',
    fontFamily: 'cormorant',
    daysAhead: 78,
    ceremonyHour: 18,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Nhóm Bạn Kiến Trúc',
        attendance: 'ATTENDING',
        guestCount: 4,
        side: 'BOTH',
        wishMessage:
          'Đúng chuẩn phong cách Black-Tie! Cả nhóm đã chuẩn bị sẵn dresscode đến chung vui cùng hai bạn.',
      },
    ],
  },
  'botanical-garden': {
    id: 'botanical-garden',
    slug: SAMPLE_INVITATION_SLUGS['botanical-garden'],
    keywords: ['mưa hoa', 'bloom', 'hoa', 'garden', 'ngoại cảnh', 'sân vườn', 'đà lạt', 'thiên nhiên', 'outdoor', 'l & t', 'linh'],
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
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Villa+Song+Saigon+197+Nguyen+Van+Huong+Thao+Dien',
    storyTitle: 'Chuyện Tình Dịu Êm Dưới Tán Lá Xanh',
    storyText:
      'Không gì tuyệt vời hơn khi được đón chào những người thân yêu nhất trong một buổi tiệc sân vườn ven sông thoáng đãng, nơi âm nhạc mộc mạc hòa cùng nụ cười hạnh phúc.',
    musicPreset: 'acoustic-love',
    fontFamily: 'cormorant',
    daysAhead: 81,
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
  'vogue-editorial': {
    id: 'vogue-editorial',
    slug: SAMPLE_INVITATION_SLUGS['vogue-editorial'],
    keywords: ['editorial', 'studio', 'timeless', 'modern', 'fusion', 'vogue', 'fine art', 'minh & an', 'kiều oanh'],
    defaultGroom: 'Đăng Khoa',
    defaultBride: 'Kiều Oanh',
    groomParents: 'Ông Nguyễn Đăng Quang\nBà Vũ Thị Thanh Hương',
    brideParents: 'Ông Lê Văn Thành\nBà Trần Ngọc Bích',
    groomBio:
      'Tối giản trong phong cách, sâu sắc trong từng khoảnh khắc đồng hành cùng người bạn đời.',
    brideBio:
      'Nàng thơ hiện đại tìm thấy sự trọn vẹn trong từng khung hình thời trang đầy cảm xúc.',
    venueName: 'Chloe Gallery — Waterfront Hall',
    venueAddress: '02–06 Phan Văn Chương, Phú Mỹ Hưng, Quận 7, TP. Hồ Chí Minh',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Chloe+Gallery+Phu+My+Hung+Quan+7+TPHCM',
    storyTitle: 'The Wedding Issue — A Modern Love Story',
    storyText:
      'Mỗi chặng đường bên nhau đều đáng được trân trọng như một trang tạp chí nghệ thuật. Hôm nay, chúng mình trân trọng mời bạn trở thành một phần không thể thiếu của chương mới đẹp nhất cuộc đời.',
    musicPreset: 'cinematic-orchestral',
    fontFamily: 'playfair',
    daysAhead: 84,
    ceremonyHour: 18,
    ceremonyMinute: 0,
    sampleWishes: [
      {
        guestName: 'Minh Thư & Hoàng Long',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BOTH',
        wishMessage:
          'Bố cục thiệp y hệt tạp chí Vogue luôn! Chúc cặp đôi trăm năm gắn kết và thật nhiều tiếng cười.',
      },
    ],
  },
  'indochine-heritage': {
    id: 'indochine-heritage',
    slug: SAMPLE_INVITATION_SLUGS['indochine-heritage'],
    keywords: ['ngày hỷ', 'sum vầy', 'gia tiên', 'vu quy', 'bản tình ca truyền thống', 'ngọc bích', 'nguyên', 'thy', 'minh & phương'],
    defaultGroom: 'Hoàng Thành',
    defaultBride: 'Ngọc Bích',
    groomParents: 'Ông Phan Hoàng Minh\nBà Nguyễn Thị Kim Dung',
    brideParents: 'Ông Võ Thanh Hải\nBà Đặng Thị Thu Trang',
    groomBio:
      'Nâng niu nét đẹp giao hòa giữa truyền thống gia đình và hơi thở kiến trúc Đông Dương vượt thời gian.',
    brideBio:
      'Mang trong mình nét thanh tao cổ điển, dịu dàng vun đắp mái ấm nhỏ vẹn tròn yêu thương.',
    venueName: 'Hotel Majestic Saigon — Prima Ballroom',
    venueAddress: '01 Đồng Khởi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Hotel+Majestic+Saigon+1+Dong+Khoi+District+1',
    storyTitle: 'Hồi Ức Đông Dương — Duyên Phận Trăm Năm',
    storyText:
      'Trong không gian giao thoa giữa nét duyên cổ điển Sài Gòn xưa và sự ấm cúng của tình thân, chúng con kính mời Quý gia đình và bạn bè đến chung vui cùng Lễ Gia Tiên & Tiệc Cưới thân mật.',
    musicPreset: 'gentle-strings',
    fontFamily: 'cormorant',
    daysAhead: 86,
    ceremonyHour: 18,
    ceremonyMinute: 0,
    sampleWishes: [
      {
        guestName: 'Gia Đình Chú Bảy & Cô Hoa',
        attendance: 'ATTENDING',
        guestCount: 3,
        side: 'GROOM',
        wishMessage:
          'Tông xanh ngọc và vàng đồng Đông Dương sang trọng quá! Chúc hai cháu hạnh phúc bền lâu.',
      },
    ],
  },
  'coastal-pearl': {
    id: 'coastal-pearl',
    slug: SAMPLE_INVITATION_SLUGS['coastal-pearl'],
    keywords: ['hạnh phúc', 'hanh phuc', 'biển', 'coastal', 'sunset', 'thu & nhân', 'khoa & ngân', 'nắng'],
    defaultGroom: 'Duy Khoa',
    defaultBride: 'Khánh Ngân',
    groomParents: 'Ông Đinh Duy Lâm\nBà Hồ Thị Minh Nguyệt',
    brideParents: 'Ông Cao Xuân Trường\nBà Nguyễn Thanh Mai',
    groomBio:
      'Yêu tiếng sóng biển chiều hoàng hôn và những hành trình cùng em đi khắp thế gian.',
    brideBio:
      'Cô gái có nụ cười trong veo như nắng sớm, sẵn sàng cho chương mới rực rỡ bên bờ biển xanh.',
    venueName: 'InterContinental Phu Quoc — Sunset Beach Lawn',
    venueAddress: 'Bãi Trường, Xã Dương Tơ, TP. Phú Quốc, Kiên Giang',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=InterContinental+Phu+Quoc+Long+Beach+Resort',
    storyTitle: 'Hẹn Ước Dưới Ánh Hoàng Hôn Bên Biển',
    storyText:
      'Chúng mình đã mơ về một buổi chiều ngập nắng bên bờ cát trắng, nơi chỉ có những người thân yêu nhất cùng lắng nghe lời thề nguyện và nâng ly dưới bầu trời đầy sao.',
    musicPreset: 'acoustic-love',
    fontFamily: 'cormorant',
    daysAhead: 88,
    ceremonyHour: 16,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Hải Đăng & Thùy Dương',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BOTH',
        wishMessage:
          'Đã đặt vé bay Phú Quốc và chọn sẵn trang phục đúng bảng màu Dresscode rồi nhé! Chúc hai bạn thật hạnh phúc!',
      },
    ],
  },
  'vintage-film': {
    id: 'vintage-film',
    slug: SAMPLE_INVITATION_SLUGS['vintage-film'],
    keywords: ['giao hưởng', 'chuyện tình', 'film', 'analog', 'ngọc & hà', 'phóng sự', 'ký ức', 'hạnh phúc'],
    defaultGroom: 'Quang Huy',
    defaultBride: 'Ngọc Hà',
    groomParents: 'Ông Đỗ Quang Dũng\nBà Phạm Thị Bích Thủy',
    brideParents: 'Ông Trịnh Văn Tùng\nBà Lê Thị Kim Hoa',
    groomBio:
      'Người thích lưu giữ ký ức trên từng thước phim 35mm, nơi mọi cảm xúc đều vẹn nguyên theo năm tháng.',
    brideBio:
      'Yêu sự chân thành mộc mạc và những tấm ảnh Polaroid cất giữ trọn vẹn nụ cười ngày chung đôi.',
    venueName: 'The Deck Saigon — Riverside Lounge',
    venueAddress: '38 Nguyễn Ư Dĩ, Thảo Điền, TP. Thủ Đức, TP. Hồ Chí Minh',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=The+Deck+Saigon+38+Nguyen+U+Di+Thao+Dien',
    storyTitle: 'Cuộn Phim 35mm Mang Tên Chúng Ta',
    storyText:
      'Giữa thế giới vội vã, hai đứa thích chậm lại để ghi nhớ từng ánh mắt, cái nắm tay và nụ cười chân thật nhất. Hẹn gặp bạn trong thước phim đẹp nhất cuộc đời chúng mình.',
    musicPreset: 'acoustic-love',
    fontFamily: 'cormorant',
    daysAhead: 90,
    ceremonyHour: 17,
    ceremonyMinute: 30,
    sampleWishes: [
      {
        guestName: 'Nhóm Nhiếp Ảnh Sài Gòn',
        attendance: 'ATTENDING',
        guestCount: 3,
        side: 'GROOM',
        wishMessage:
          'Đúng gu phim 35mm & Polaroid siêu nghệ thuật! Chúc cặp đôi mãi giữ được chất tình như ngày đầu.',
      },
    ],
  },
  'blush-silk': {
    id: 'blush-silk',
    slug: SAMPLE_INVITATION_SLUGS['blush-silk'],
    keywords: ['mưa hoa', 'eternal bloom', 'hoa', 'mạnh hà', 'phương nhi', 'lãng mạn', 'blush', 'romantic'],
    defaultGroom: 'Mạnh Hà',
    defaultBride: 'Phương Nhi',
    groomParents: 'Ông Vũ Mạnh Cường\nBà Nguyễn Thị Hồng Nhung',
    brideParents: 'Ông Hoàng Minh Tâm\nBà Bùi Thị Thanh Loan',
    groomBio:
      'Luôn muốn dành cho em những điều dịu dàng, ngọt ngào và bình yên nhất suốt quãng đời còn lại.',
    brideBio:
      'Tin vào những câu chuyện cổ tích có thật, nơi tình yêu nở hoa trong vòng tay người thương.',
    venueName: 'White Palace — Hall of Blooms',
    venueAddress: '194 Hoàng Văn Thụ, Phường 9, Quận Phú Nhuận, TP. Hồ Chí Minh',
    googleMapsUrl:
      'https://www.google.com/maps/search/?api=1&query=White+Palace+194+Hoang+Van+Thu+Phu+Nhuan+TPHCM',
    storyTitle: 'Bản Tình Ca Dưới Mưa Hoa Hồng Phấn',
    storyText:
      'Cảm ơn cuộc đời đã mang chúng mình đến bên nhau thật dịu dàng. Sự hiện diện của bạn trong ngày lễ thành hôn là món quà ngọt ngào nhất tô điểm cho khu vườn hạnh phúc của hai đứa.',
    musicPreset: 'romantic-piano',
    fontFamily: 'cormorant',
    daysAhead: 93,
    ceremonyHour: 18,
    ceremonyMinute: 0,
    sampleWishes: [
      {
        guestName: 'Bảo Trân & Gia Đình',
        attendance: 'ATTENDING',
        guestCount: 2,
        side: 'BRIDE',
        wishMessage:
          'Màu hồng phấn và khung vòm nhìn dịu mắt, sang quá trời! Chúc hai em mãi ngọt ngào hạnh phúc nhé!',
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

  const fromCouple = trySplitPair(album.coupleNames);
  if (fromCouple) return fromCouple;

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
    album.slug,
    album.coupleNames || '',
    album.concept || '',
    album.location || '',
    album.description || '',
  ]
    .join(' ')
    .toLowerCase();

  let score = 0;
  for (const kw of profile.keywords) {
    if (haystack.includes(kw.toLowerCase())) {
      score += kw.length > 5 ? 12 : 7;
    }
  }
  score += Math.min(album.media.length, 20) * 0.35;
  if (album.featured) score += 2;
  return score;
}

function buildCeremonyDateFuture(daysAhead: number, hour: number, minute: number): {
  date: Date;
  timeText: string;
} {
  const target = new Date();
  target.setDate(target.getDate() + daysAhead);
  const dayOfWeek = target.getDay();
  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7;
  target.setDate(target.getDate() + daysUntilSaturday);

  const yyyy = target.getFullYear();
  const mm = String(target.getMonth() + 1).padStart(2, '0');
  const dd = String(target.getDate()).padStart(2, '0');
  const hh = String(hour).padStart(2, '0');
  const min = String(minute).padStart(2, '0');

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

  if (album.coverImage) {
    pushPhoto(`cover-${album.id}`, album.coverImage, 1200, 1500, undefined);
  }
  for (const m of album.media) {
    pushPhoto(m.id, m.url, m.width, m.height, m.caption || undefined);
  }

  const coverImage = album.coverImage?.trim() || allPhotos[0]?.url || '';
  const mediaPhotos = allPhotos.filter((p) => p.url !== coverImage);
  // Pick 6–8 curated studio photos per showcase invitation
  const chosenGallery = (mediaPhotos.length >= 6 ? mediaPhotos : allPhotos).slice(0, 8);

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

  const cleanOwner = (name: string) =>
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toUpperCase();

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
      bankOwner: cleanOwner(groomName),
      brideBankId: 'TCB',
      brideBankAccount: '1903847562',
      brideBankOwner: cleanOwner(brideName),
      giftMessage: `Mung cuoi ${groomName} & ${brideName}`,
      isPublished: true,
      isShowcase: true,
      allowIndex: true,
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
      bankOwner: cleanOwner(groomName),
      brideBankId: 'TCB',
      brideBankAccount: '1903847562',
      brideBankOwner: cleanOwner(brideName),
      giftMessage: `Mung cuoi ${groomName} & ${brideName}`,
      editPasscode: '686868',
      isPublished: true,
      isShowcase: true,
      allowIndex: true,
    },
    include: {
      _count: { select: { rsvps: true } },
    },
  });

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
    isShowcase: invitation.isShowcase,
    allowIndex: invitation.allowIndex,
  };
}

/**
 * Generates/refreshes all 10 Bespoke Public Showcase Wedding Invitations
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

  // Assign distinct real Albums to each of the 10 templates by highest concept keyword score
  const matchingPriority: FineArtThemeId[] = [
    'imperial-crimson',
    'noir-velvet',
    'vogue-editorial',
    'blush-silk',
    'noir-photobooth',
    'indochine-heritage',
    'botanical-garden',
    'coastal-pearl',
    'vintage-film',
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

  // Demote legacy mau-thiep-botanical-sage from showcase/index so mau-thiep-botanical-garden is canonical
  await prisma.weddingInvitation
    .updateMany({
      where: { slug: 'mau-thiep-botanical-sage' },
      data: { isShowcase: false, allowIndex: false },
    })
    .catch(() => {});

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
    message: `Đã đồng bộ thành công ${samples.length} thiệp cưới mẫu công khai từ kho Album thật của PlusMoments.`,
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

let autoSeedInFlight: Promise<void> | null = null;

/**
 * Ensures ALL 10 canonical showcase invitations exist in PostgreSQL
 * whenever someone visits /thiep-cuoi or /thiep-cuoi-online before seeding.
 */
export async function ensureSampleInvitationsSeeded(): Promise<void> {
  try {
    const canonicalSlugs = Object.values(SAMPLE_INVITATION_SLUGS);
    const existingCanonical = await prisma.weddingInvitation.findMany({
      where: {
        slug: { in: canonicalSlugs },
        isPublished: true,
        isShowcase: true,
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
      })().finally(() => {
        autoSeedInFlight = null;
      });
    }
    await autoSeedInFlight;
  } catch (err) {
    console.warn('[sample-invitations] ensureSampleInvitationsSeeded failed:', err);
  }
}
