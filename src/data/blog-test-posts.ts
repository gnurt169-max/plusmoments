import type { BlogCardData } from '@/components/blog/BlogCard';

export interface BlogTestSection {
  heading: string;
  paragraphs: string[];
  image: string;
  imageAlt: string;
  caption: string;
}

export interface BlogTestPost extends BlogCardData {
  category: string;
  author: string;
  publishedAt: string;
  coverImage: string;
  summary: string;
  keywords: string[];
  sections: BlogTestSection[];
}

const imageFiles = [
  'tai-nguyen-1/hd_00024-1793935425648-gnzq-md.webp',
  'tai-nguyen-1/hd_00085-1793935433174-hmwi-md.webp',
  'tai-nguyen-1/hd_09203-1793935442285-ofgk-md.webp',
  'tai-nguyen-1/hd_09253-1793935449691-wthn-md.webp',
  'tai-nguyen-1/hd_09384-1793935456781-z9bz-md.webp',
  'tai-nguyen-1/hd_09419-1793935463255-vypk-md.webp',
  'tai-nguyen-1/hd_09432-1793935470452-r982-md.webp',
  'tai-nguyen-1/hd_09636-1793935478176-mi2b-md.webp',
  'tai-nguyen-1/nhd01209-1793935485301-83ak-md.webp',
  'tai-nguyen-1/nhd01242-1793935492413-n4oa-md.webp',
  'tai-nguyen-1/nhd01344-1793935499144-w6sn-md.webp',
  'tai-nguyen-1/nhd01533-1793935506048-83sr-md.webp',
  'tai-nguyen-1/nhd01540-1793935512878-bc9w-md.webp',
  'tai-nguyen-1/nhd01602-1793935520263-r2wd-md.webp',
  'tai-nguyen-2/hd_05419-1793935525781-qg81-md.webp',
];

const sourcePosts = [
  {
    slug: 'bai-mau',
    title: 'Bí quyết chọn váy cưới và chụp ảnh ngày trọng đại',
    category: 'Concept & Trang Phục',
    summary: 'Từ chiếc váy cưới vừa vặn đến lịch chụp ảnh hợp lý, từng lựa chọn nhỏ giúp câu chuyện ngày cưới của bạn tự nhiên và trọn vẹn hơn.',
    keywords: ['váy cưới', 'chụp ảnh', 'ngày cưới'],
    focus: 'Lắng nghe sở thích cá nhân và thử váy trong điều kiện ánh sáng gần với địa điểm tổ chức.',
  },
  {
    slug: 'chuan-bi-vay-cuoi',
    title: 'Chọn váy cưới theo vóc dáng và phong cách riêng',
    category: 'Concept & Trang Phục',
    summary: 'Một thiết kế phù hợp giúp cô dâu thoải mái di chuyển, tự tin trong nghi thức và có những khung hình thật tự nhiên.',
    keywords: ['váy cưới', 'trang phục', 'cô dâu'],
    focus: 'Ưu tiên sự vừa vặn, chất liệu dễ vận động và đường nét tôn lên cá tính của cô dâu.',
  },
  {
    slug: 'phoi-do-anh-cuoi',
    title: 'Phối trang phục cho bộ ảnh cưới thanh lịch',
    category: 'Concept & Trang Phục',
    summary: 'Cách phối màu, chất liệu và phụ kiện để bộ ảnh cưới có sự đồng điệu mà vẫn giữ nét riêng của hai bạn.',
    keywords: ['chụp ảnh', 'trang phục', 'concept'],
    focus: 'Chọn bảng màu gọn gàng, tránh họa tiết quá nổi và thống nhất tinh thần giữa hai bộ trang phục.',
  },
  {
    slug: 'ke-hoach-chup-anh',
    title: 'Lên lịch chụp ảnh cưới nhẹ nhàng trong một ngày',
    category: 'Phóng Sự Cưới',
    summary: 'Lịch trình có khoảng nghỉ hợp lý giúp ekip ghi lại cảm xúc chân thật thay vì chỉ chạy theo danh sách khung hình.',
    keywords: ['chụp ảnh', 'lịch trình', 'phóng sự cưới'],
    focus: 'Gom các hoạt động theo khu vực và dành thời gian dự phòng cho di chuyển, thay trang phục.',
  },
  {
    slug: 'khoanh-khac-phong-su',
    title: 'Những khoảnh khắc đáng lưu giữ trong ngày cưới',
    category: 'Phóng Sự Cưới',
    summary: 'Một bộ ảnh phóng sự kể lại những cái nhìn, lời chúc và khoảnh khắc gần gũi bên gia đình.',
    keywords: ['chụp ảnh', 'phóng sự cưới', 'gia đình'],
    focus: 'Chia sẻ trước với nhiếp ảnh gia về những người thân và nghi thức bạn muốn được lưu giữ.',
  },
  {
    slug: 'anh-cuoi-tu-nhien',
    title: 'Tạo dáng tự nhiên khi chụp ảnh cưới',
    category: 'Phóng Sự Cưới',
    summary: 'Không cần tạo dáng cầu kỳ: tương tác, trò chuyện và di chuyển chậm giúp cảm xúc trong ảnh chân thật hơn.',
    keywords: ['chụp ảnh', 'ảnh cưới', 'tự nhiên'],
    focus: 'Tập trung vào tương tác của hai bạn, để nhiếp ảnh gia hướng dẫn nhẹ nhàng thay vì gò dáng.',
  },
  {
    slug: 'dia-diem-ngoai-troi',
    title: 'Chọn địa điểm chụp ảnh cưới ngoài trời',
    category: 'Địa Điểm & Ánh Sáng',
    summary: 'Cân nhắc khoảng cách, ánh sáng và quy định địa điểm để buổi chụp diễn ra thoải mái, an toàn.',
    keywords: ['địa điểm', 'chụp ảnh', 'ngoài trời'],
    focus: 'Khảo sát trước lối đi, khung giờ nắng đẹp và phương án dự phòng khi thời tiết thay đổi.',
  },
  {
    slug: 'anh-sang-vang',
    title: 'Canh ánh sáng đẹp cho bộ ảnh cưới',
    category: 'Địa Điểm & Ánh Sáng',
    summary: 'Hiểu hướng nắng và đặc điểm không gian giúp ekip chọn được thời điểm phù hợp cho từng khung hình.',
    keywords: ['địa điểm', 'ánh sáng', 'chụp ảnh'],
    focus: 'Trao đổi giờ chụp với ekip để tận dụng ánh sáng dịu và hạn chế nắng gắt giữa ngày.',
  },
  {
    slug: 'dia-diem-tphcm',
    title: 'Gợi ý địa điểm chụp ảnh cưới tại TP.HCM',
    category: 'Địa Điểm & Ánh Sáng',
    summary: 'Từ không gian xanh đến kiến trúc đô thị, hãy chọn địa điểm phù hợp câu chuyện và thời gian của hai bạn.',
    keywords: ['địa điểm', 'TP.HCM', 'ảnh cưới'],
    focus: 'Chọn ít điểm đến nhưng có sự khác biệt về bối cảnh để hạn chế di chuyển và giữ sức.',
  },
  {
    slug: 'nghi-thuc-gia-tien',
    title: 'Chuẩn bị lễ gia tiên chỉn chu và ấm cúng',
    category: 'Lễ Gia Tiên',
    summary: 'Danh sách việc cần chuẩn bị trước giúp gia đình đón khách thong thả và giữ trọn ý nghĩa nghi thức.',
    keywords: ['lễ gia tiên', 'nghi thức', 'gia đình'],
    focus: 'Thống nhất giờ giấc, vị trí bàn lễ và người phụ trách từng phần với hai bên gia đình.',
  },
  {
    slug: 'trang-tri-ban-gia-tien',
    title: 'Trang trí bàn lễ gia tiên hài hòa với ngôi nhà',
    category: 'Lễ Gia Tiên',
    summary: 'Một không gian lễ gia tiên đẹp bắt đầu từ cách sắp xếp gọn gàng, ánh sáng dễ chịu và chi tiết có ý nghĩa.',
    keywords: ['lễ gia tiên', 'trang trí', 'không gian'],
    focus: 'Đo đạc khu vực đặt bàn lễ và chọn hoa, màu sắc hài hòa với kiến trúc sẵn có.',
  },
  {
    slug: 'luu-giu-nghi-thuc',
    title: 'Chụp ảnh lễ gia tiên sao cho trọn vẹn cảm xúc',
    category: 'Lễ Gia Tiên',
    summary: 'Trao đổi trước về trình tự nghi thức giúp nhiếp ảnh gia ghi lại những khoảnh khắc quan trọng mà vẫn tôn trọng không gian gia đình.',
    keywords: ['lễ gia tiên', 'chụp ảnh', 'nghi thức'],
    focus: 'Gửi lịch nghi thức và lưu ý trong gia đình cho ekip trước ngày diễn ra buổi lễ.',
  },
  {
    slug: 'checklist-ngay-cuoi',
    title: 'Checklist chuẩn bị đám cưới theo từng giai đoạn',
    category: 'Kinh Nghiệm Cưới',
    summary: 'Chia việc chuẩn bị thành từng mốc giúp hai bạn theo dõi ngân sách, dịch vụ và lịch trình dễ dàng hơn.',
    keywords: ['kinh nghiệm cưới', 'checklist', 'ngày cưới'],
    focus: 'Ghi rõ người phụ trách và hạn hoàn thành cho mỗi đầu việc, sau đó rà soát định kỳ.',
  },
  {
    slug: 'lam-viec-voi-ekip',
    title: 'Cách làm việc hiệu quả với ekip chụp ảnh',
    category: 'Kinh Nghiệm Cưới',
    summary: 'Một buổi trao đổi rõ mong muốn, danh sách người thân và lịch trình sẽ giúp ekip hỗ trợ đúng điều bạn cần.',
    keywords: ['chụp ảnh', 'ekip', 'kinh nghiệm cưới'],
    focus: 'Chuẩn bị một bảng tham khảo ngắn và nói rõ điều gì quan trọng nhất với hai bạn.',
  },
  {
    slug: 'ngan-sach-cuoi',
    title: 'Sắp xếp ngân sách cưới để ưu tiên điều quan trọng',
    category: 'Kinh Nghiệm Cưới',
    summary: 'Xác định ưu tiên từ đầu giúp ngân sách minh bạch và hạn chế những khoản phát sinh không cần thiết.',
    keywords: ['kinh nghiệm cưới', 'ngân sách', 'lập kế hoạch'],
    focus: 'Dành một khoản dự phòng và thống nhất tiêu chí lựa chọn dịch vụ giữa hai bạn.',
  },
];

export const BLOG_TEST_POSTS: BlogTestPost[] = sourcePosts.map((post, index) => {
  const image = `/uploads/folders/${imageFiles[index]}`;
  const nextImage = `/uploads/folders/${imageFiles[(index + 1) % imageFiles.length]}`;

  return {
    id: `blog-test-${index + 1}`,
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    category: post.category,
    author: ['Minh Anh', 'Bảo Trân', 'PlusMoments Editorial Team'][index % 3],
    publishedAt: `2026-${String(11 - Math.floor(index / 2)).padStart(2, '0')}-${String(17 - index).padStart(2, '0')}T03:00:00.000Z`,
    createdAt: `2026-${String(11 - Math.floor(index / 2)).padStart(2, '0')}-${String(17 - index).padStart(2, '0')}T03:00:00.000Z`,
    coverImage: image,
    keywords: post.keywords,
    sections: [
      {
        heading: 'Bắt đầu từ điều quan trọng với hai bạn',
        paragraphs: [
          post.summary,
          `Với chủ đề ${post.category.toLowerCase()}, ${post.focus}`,
        ],
        image,
        imageAlt: `${post.title} - hình ảnh minh họa`,
        caption: 'Chọn một không gian và nhịp điệu phù hợp với câu chuyện của hai bạn.',
      },
      {
        heading: 'Lên kế hoạch để mọi thứ thật thoải mái',
        paragraphs: [
          `Hãy ghi lại những mong muốn liên quan đến ${post.keywords.join(', ')}, sau đó chia sẻ với gia đình và ekip phụ trách.`,
          'Một lịch trình vừa phải, có thời gian nghỉ và phương án dự phòng sẽ giúp mọi người tận hưởng ngày đặc biệt thay vì vội vàng.',
        ],
        image: nextImage,
        imageAlt: `Không gian gợi ý cho bài viết ${post.title}`,
        caption: 'Trao đổi trước giúp các thành viên phối hợp nhẹ nhàng hơn.',
      },
      {
        heading: 'Lưu lại những chi tiết giàu cảm xúc',
        paragraphs: [
          'Đừng quên dành chỗ cho những khoảnh khắc tự nhiên bên người thân. Đó thường là những hình ảnh khiến cả gia đình muốn xem lại nhiều năm sau.',
          'Sau cùng, hãy chọn những phương án phù hợp với ngân sách và phong cách riêng của hai bạn; không có một khuôn mẫu duy nhất cho ngày cưới.',
        ],
        image,
        imageAlt: `Khoảnh khắc ngày cưới trong ${post.category}`,
        caption: 'Những chi tiết giản dị thường làm nên ký ức đáng nhớ.',
      },
    ],
  };
});
