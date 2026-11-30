import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function extractJsonFromText(text: string): any {
  if (!text) return null;
  // Try clean JSON parse directly
  try {
    return JSON.parse(text.trim());
  } catch {}

  // Try extracting from markdown code block ```json ... ```
  const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      return JSON.parse(jsonMatch[1].trim());
    } catch {}
  }

  // Try extracting the first {...}
  const firstBrace = text.indexOf('{');
  const lastBrace = text.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try {
      return JSON.parse(text.substring(firstBrace, lastBrace + 1));
    } catch {}
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { taskType, promptOverride, model: customModel, temperature: customTemp, tone: customTone } = body;
    const inputContext = { ...body, ...(body.inputContext || {}) };

    if (!taskType) {
      return NextResponse.json(
        { success: false, error: 'Thiếu loại tác vụ (taskType).' },
        { status: 400 }
      );
    }

    // 1. Fetch system settings
    const setting = await prisma.systemSetting.findUnique({
      where: { id: 'default' },
    });

    const apiKey = setting?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Chưa cấu hình Google Gemini API Key. Vui lòng vào trang Cài Đặt (/admin/settings) -> Tab Gemini AI để nhập API Key.',
        },
        { status: 400 }
      );
    }

    const preferredModel = (customModel || setting?.geminiModel || 'gemini-3.1-flash-lite').replace(/^models\//, '').trim();
    const candidateModels = [
      preferredModel,
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3-flash-preview',
      'gemini-3.8-flash',
    ].filter((m, idx, arr) => m && !m.includes('2.5') && !m.includes('2.0') && !m.includes('1.5') && arr.indexOf(m) === idx);

    let cleanModel = candidateModels[0] || 'gemini-3.1-flash-lite';

    const temperature = customTemp !== undefined ? Number(customTemp) : (setting?.geminiTemperature ?? 0.7);
    const selectedTone = customTone || setting?.geminiTone || 'LUXURY_CINEMATIC';

    // Tone guide mapping
    const toneGuides: Record<string, string> = {
      LUXURY_CINEMATIC:
        'Sang trọng, điện ảnh và giàu chất thơ. Sử dụng ngôn từ tinh tế, gợi cảm giác về những khung hình ánh sáng huyền ảo, tình yêu thanh xuân vĩnh cửu.',
      ROMANTIC_POETIC:
        'Lãng mạn, tha thiết và đậm chất tự sự. Tập trung vào những rung cảm tinh khôi, ánh mắt yêu thương và lời ước hẹn trăm năm.',
      MINIMALIST_MODERN:
        'Thanh lịch, hiện đại, tối giản và có chiều sâu. Ngắn gọn, súc tích, tôn vinh vẻ đẹp tự nhiên và cá tính riêng của dâu rể.',
      WARM_INTIMATE:
        'Ấm áp, chân thành, gần gũi và ân cần như một người bạn thân thiết đồng hành trong ngày trọng đại.',
    };

    const currentToneGuide = toneGuides[selectedTone] || toneGuides.LUXURY_CINEMATIC;

    // Base System Instruction
    const systemInstruction = `Bạn là Giám đốc Sáng tạo và Chuyên gia Soạn thảo Nội dung cao cấp của PlusMoments Wedding Studio (Studio ảnh cưới chuẩn phong cách Luxury, Minimalist & Cinematic Art).
- Tôn chỉ thương hiệu: Sang trọng (Luxury), Tinh tế (Minimalist), Giàu cảm xúc, Ngôn ngữ ánh sáng điện ảnh (Cinematic Art).
- Phạm vi hoạt động: Chỉ sáng tạo nội dung xoay quanh dịch vụ chụp ảnh cưới Pre-Wedding, phóng sự cưới (Wedding Journalism), váy cưới cao cấp, concept nghệ thuật và tư vấn cặp đôi uyên ương. Tuyệt đối không trả lời lan man ngoài phạm vi studio cưới.
- Giọng văn thương hiệu: ${currentToneGuide}
- Luôn sử dụng tiếng Việt chuẩn mực, giàu tính gợi hình, trau chuốt và tôn vinh tình yêu đôi lứa.`;

    // Dynamic Studio Contact & Brand Name from settings/inputContext
    const effectiveHotline =
      inputContext.hotline?.trim() ||
      setting?.hotlineDisplay?.trim() ||
      setting?.hotline?.trim() ||
      '0901577993';

    const effectiveAddress =
      inputContext.address?.trim() ||
      setting?.studioAddress?.trim() ||
      setting?.address?.trim() ||
      '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';

    const rawBrandName =
      inputContext.brandName?.trim() ||
      (setting?.logoTextPrimary && setting?.logoTextSecondary
        ? `${setting.logoTextPrimary} - ${setting.logoTextSecondary}`
        : setting?.brandName || 'PLUSMOMENTS - LUXURY WEDDING STUDIO');
    const effectiveBrandName = rawBrandName.toUpperCase();

    // 2. Build contextual prompt according to taskType
    let userPrompt = '';
    let expectJson = false;

    switch (taskType) {
      case 'BLOG_POST': {
        const { title, category, keywords } = inputContext;
        expectJson = true;
        userPrompt = `Hãy viết một bài viết cẩm nang cưới hoàn chỉnh, chuẩn SEO và giàu cảm xúc cho PlusMoments Studio.
Thông tin đầu vào:
- Tiêu đề bài viết: "${title || 'Bí quyết chụp ảnh cưới đẹp'}"
- Chuyên mục: "${category || 'Cẩm nang cưới'}"
${keywords ? `- Từ khóa chính: ${keywords}` : ''}

Yêu cầu nội dung:
1. Độ dài khoảng 600 - 1000 từ, định dạng Markdown rõ ràng (sử dụng ##, ###, gạch đầu dòng).
2. Mở đầu chạm đến tâm lý và cảm xúc của cặp đôi đang chuẩn bị đám cưới.
3. Các phần thân bài chia mạch lạc, đưa ra lời khuyên thực tế, hữu ích, tinh tế từ góc nhìn nhiếp ảnh gia chuyên nghiệp của PlusMoments.
4. Chèn tự nhiên các placeholder ảnh: [image:1], [image:2], [image:3] tại những điểm nhấn đắt giá để người biên tập chèn ảnh portfolio cưới.
5. Kết bài ấm áp, truyền cảm hứng và khéo léo mời dâu rể liên hệ PlusMoments để được tư vấn concept riêng.
6. Trả về định dạng JSON thuần túy theo cấu trúc sau (không kèm văn bản ngoài JSON):
{
  "content": "...nội dung bài viết markdown...",
  "summary": "...đoạn tóm tắt bài viết khoảng 150-200 ký tự...",
  "metaTitle": "...tiêu đề SEO tối ưu dưới 65 ký tự...",
  "metaDescription": "...mô tả SEO tối ưu dưới 160 ký tự..."
}`;
        break;
      }

      case 'BLOG_EXCERPT': {
        const { title, category, content } = inputContext;
        userPrompt = `Dựa vào tiêu đề bài viết "${title || ''}" thuộc chuyên mục "${category || ''}" ${content ? `và nội dung tóm tắt: "${content.slice(0, 300)}..."` : ''}, hãy viết một đoạn mô tả tóm tắt (excerpt) thật lôi cuốn, tinh tế và sang trọng trong khoảng 140 - 180 ký tự. Chỉ trả về trực tiếp đoạn văn đó, không thêm bất kỳ lời dẫn nào.`;
        break;
      }

      case 'ALBUM_STORY': {
        const { title, concept, location, coupleNames, notes } = inputContext;
        userPrompt = `Hãy sáng tác một câu chuyện tình yêu (Album Love Story) giàu cảm xúc và mang đậm chất điện ảnh để làm lời tựa giới thiệu cho bộ ảnh cưới này tại PlusMoments Studio:
- Tên album: "${title || 'Khoảnh Khắc Tình Yêu'}"
- Tên cặp đôi: "${coupleNames || 'Hai bạn uyên ương'}"
- Concept chụp: "${concept || 'Pre-Wedding Cinematic'}"
- Địa điểm: "${location || 'Đà Lạt'}"
${notes ? `- Ghi chú thêm: "${notes}"` : ''}

Yêu cầu:
- Độ dài: khoảng 150 - 250 từ.
- Lời văn đẹp như thơ, gợi tả được không gian ánh sáng, cảm xúc chân thực và sự gắn kết vô giá giữa hai tâm hồn.
- Chỉ trả về đoạn văn câu chuyện tình yêu hoàn chỉnh, không thêm tiêu đề hay lời dẫn.`;
        break;
      }

      case 'PACKAGE_HIGHLIGHTS': {
        const { name, category, price, inclusions } = inputContext;
        expectJson = true;
        userPrompt = `Hãy sáng tạo các điểm nhấn đắt giá và lời tựa cho gói chụp ảnh cưới cao cấp của PlusMoments Studio:
- Tên gói: "${name || 'Gói Dịch Vụ Cưới'}"
- Phân loại: "${category || 'PRE_WEDDING'}"
${price ? `- Mức giá: ${price} VNĐ` : ''}
${inclusions ? `- Quyền lợi hiện có: ${inclusions}` : ''}

Nguyên tắc nội dung:
- Phải bám sát thông tin thực tế từ tên gói và quyền lợi hiện có.
- Tuyệt đối không dùng các câu sáo rỗng hoặc mẫu rập khuôn (như "Kể chuyện bằng cảm xúc", "Góc nhìn điện ảnh", "Chất lượng đẳng cấp").
- Nếu người dùng chưa cung cấp sản phẩm bàn giao trong quyền lợi, deliverables có thể để chuỗi rỗng "".

Yêu cầu trả về định dạng JSON thuần túy (không kèm văn bản ngoài):
{
  "subtitle": "...câu định vị phong cách ngắn gọn, sang trọng (dưới 15 từ)...",
  "highlightPoints": [
    "...điểm nhấn 1 (súc tích, đắt giá, đánh trúng tâm lý cặp đôi)...",
    "...điểm nhấn 2 (về trang phục, địa điểm hoặc trải nghiệm)...",
    "...điểm nhấn 3 (về chất lượng ảnh in, bảo hành hoặc file gốc)..."
  ],
  "deliverables": "...sản phẩm bàn giao thực tế tương ứng với gói hoặc để trống..."
}`;
        break;
      }

      case 'PACKAGE_LUXURY_HIGHLIGHTS': {
        const { name, category, inclusions, currentHighlights } = inputContext;
        expectJson = true;
        userPrompt = `Bạn là Giám đốc Sáng tạo của PlusMoments Wedding Studio.
Nhiệm vụ: Chuyển đổi các mô tả thiết bị / kỹ thuật khô khan (như "1 máy chụp", "1 máy quay", "file gốc", "váy cưới", "ảnh phóng") thành ĐÚNG 3 ĐIỂM NHẤN TRẢI NGHIỆM CAO CẤP (Luxury Editorial Experience Highlights) để hiển thị ngoài thẻ dịch vụ.

Thông tin gói dịch vụ:
- Tên gói: "${name || 'Gói Dịch Vụ Cưới'}"
- Phân loại / Concept: "${category || 'PRE_WEDDING'}"
${inclusions ? `- Danh sách quyền lợi / thiết bị hiện có: "${inclusions}"` : ''}
${currentHighlights ? `- Các điểm nhấn hiện tại: "${currentHighlights}"` : ''}

Quy tắc biên tập Luxury:
1. Tránh hoàn toàn cách viết kỹ thuật khô cứng, thiết bị máy móc (như "1 máy chụp truyền thống", "1 máy quay", "1 thợ chụp").
2. Chuyển ngữ thành trải nghiệm cảm xúc & đặc quyền cao cấp:
   - Thay "1 máy chụp truyền thống" bằng: "Nhiếp ảnh gia chính ghi trọn nghi lễ truyền thống & chân dung gia đình".
   - Thay "1 máy quay phóng sự" bằng: "Quay phim phóng sự bắt trọn cảm xúc tự nhiên & khoảnh khắc thăng hoa".
   - Thay "Photobook / album" bằng: "Tặng kèm Photobook nghệ thuật cao cấp thiết kế độc bản".
   - Thay "Trang phục / váy cưới" bằng: "Trang phục cưới cao cấp thiết kế riêng cùng layout makeup nghệ thuật".
3. Trả về đúng 3 điểm nhấn súc tích, đắt giá, mỗi điểm nhấn dưới 18 từ.

BẮT BUỘC TRẢ VỀ JSON THUẦN TÚY:
{
  "highlightPoints": [
    "...Điểm nhấn trải nghiệm 1...",
    "...Điểm nhấn trải nghiệm 2...",
    "...Điểm nhấn trải nghiệm 3..."
  ]
}`;
        break;
      }

      case 'LEAD_REPLY': {
        const { customerName, phone, weddingDate, expectedPackage, estimatedBudget, notes } = inputContext;
        userPrompt = `Khách hàng (cặp đôi dâu rể) vừa gửi thông tin liên hệ tư vấn chụp ảnh cưới trên website PlusMoments:
- Tên khách hàng: "${customerName || 'Bạn dâu rể'}"
${phone ? `- Số điện thoại: ${phone}` : ''}
${weddingDate ? `- Ngày cưới dự kiến: ${weddingDate}` : ''}
${expectedPackage ? `- Gói dịch vụ quan tâm: ${expectedPackage}` : ''}
${estimatedBudget ? `- Ngân sách dự kiến: ${estimatedBudget}` : ''}
${notes ? `- Lời nhắn của khách hàng: "${notes}"` : ''}

Hãy soạn một tin nhắn tư vấn gửi dâu rể qua Zalo hoặc Messenger:
- Mở đầu: Lịch thiệp, ấm áp, gọi tên dâu rể thân mật và chúc mừng hạnh phúc.
- Thân bài: Giải đáp đúng gói họ đang quan tâm hoặc gợi ý giải pháp phù hợp với ngày cưới và ngân sách.
- Lời mời: Nhẹ nhàng, tinh tế mời dâu rể ghé studio uống cà phê, trò chuyện trực tiếp và thử váy cưới/xem chất liệu photobook thực tế mà không hề tạo cảm giác chèo kéo.
- Ký tên: "${effectiveBrandName} - Hotline/Zalo: ${effectiveHotline}".
Chỉ trả về nội dung tin nhắn, không thêm lời giải thích nào.`;
        break;
      }

      case 'SEO_METADATA': {
        const { title, summary, description, category, concept, coupleNames, location, type = 'bài viết' } = inputContext;
        expectJson = true;
        userPrompt = `Bạn là Chuyên gia Tối ưu hóa Tìm kiếm (Technical SEO Specialist) cho PlusMoments Wedding Studio.
Hãy viết cặp thẻ SEO Meta Title và SEO Meta Description đạt điểm tối đa trên Google cho ${type}:
- Tiêu đề / Tên: "${title || coupleNames || 'Dịch vụ chụp ảnh cưới'}"
${category ? `- Chuyên mục / Phân loại: "${category}"` : ''}
${concept ? `- Concept: "${concept}"` : ''}
${location ? `- Địa điểm: "${location}"` : ''}
${summary || description ? `- Nội dung tóm tắt: "${(summary || description).slice(0, 300)}"` : ''}

Tiêu chuẩn kỹ thuật bắt buộc:
1. metaTitle:
   - Độ dài: Từ 50 đến 65 ký tự (chuẩn Google SERP, không vượt quá 65 ký tự).
   - Chứa từ khóa chính và đuôi thương hiệu: " | PlusMoments".
2. metaDescription:
   - Độ dài: Từ 130 đến 155 ký tự (không quá 160 ký tự).
   - Câu từ tinh tế, kích thích người tìm kiếm click xem ngay.

Trả về định dạng JSON thuần túy (không kèm bất kỳ văn bản nào ngoài JSON):
{
  "metaTitle": "...tiêu đề chuẩn SEO...",
  "metaDescription": "...mô tả chuẩn SEO..."
}`;
        break;
      }

      case 'FACEBOOK_POST': {
        const {
          title,
          type = 'ALBUM',
          concept,
          category,
          coupleNames,
          location,
          summary,
          description,
          content,
          postUrl,
          tone = 'LUXURY',
          price,
          originalPrice,
          unit,
          highlights,
          features,
          deliverables,
          deliveryTime,
          linkedAlbums,
        } = inputContext;

        if (type === 'PACKAGE') {
          let toneInstruction =
            'Sang trọng (Editorial & Chuyên nghiệp): Nhấn mạnh trải nghiệm trọn gói đẳng cấp, đội ngũ ekip tận tâm, cam kết chất lượng hình ảnh/phim cưới và thời gian bàn giao chuẩn chỉnh.';
          if (tone === 'ROMANTIC') {
            toneInstruction =
              'Lãng mạn (Cảm xúc & Tinh tế): Gợi mở hành trình lưu giữ ngày trọng đại nhẹ nhàng, trọn vẹn từng khoảnh khắc mà dâu rể không phải lo toan khâu hậu cần.';
          } else if (tone === 'HUMOROUS' || tone === 'MODERN') {
            toneInstruction =
              'Trẻ trung (Bắt trend & Năng động): Giọng văn gần gũi, hào hứng, đánh trúng tâm lý các cặp đôi gen Z/hiện đại thích sự chỉn chu, rõ ràng, không phát sinh chi phí.';
          } else if (tone === 'CONCISE') {
            toneInstruction =
              'Súc tích (Ngắn gọn & Chốt sale trực diện): Liệt kê mạch lạc các quyền lợi đắt giá nhất của gói, cam kết bàn giao file nhanh và lời kêu gọi inbox nhận ưu đãi mùa cưới.';
          }

          let albumLines = '';
          if (Array.isArray(linkedAlbums) && linkedAlbums.length > 0) {
            const list = linkedAlbums
              .filter((a: any) => a && a.slug)
              .map(
                (a: any) => `• ${a.title || 'Bộ ảnh cưới thực tế'}: https://plusmoments.vn/bo-suu-tap/${a.slug}`
              );
            if (list.length > 0) {
              albumLines = `📸 Xem bộ ảnh thực tế khách hàng đã thực hiện với gói này:\n${list.join('\n')}`;
            }
          }

          const rawHighlights = Array.isArray(highlights) ? highlights.join('; ') : highlights || '';
          const rawFeatures = Array.isArray(features) ? features.join('; ') : features || '';

          userPrompt = `Bạn là Chuyên gia Sáng tạo Nội dung Fanpage Facebook (Facebook Content Creator) chuyên ngành cưới cao cấp cho PlusMoments Wedding Studio.
Hãy viết một bài đăng Facebook Fanpage hoàn chỉnh, cực kỳ thu hút, khơi gợi nhu cầu và tối ưu tỷ lệ nhắn tin (inbox) nhận báo giá cho Gói Dịch Vụ Cưới này.

Thông tin gói dịch vụ cưới:
- Tên gói cưới: "${title || 'Gói Dịch Vụ Cưới Trọn Gói'}"
${category ? `- Phân loại gói: "${category}"` : ''}
${summary || description ? `- Mô tả ngắn / Định vị: "${summary || description}"` : ''}
${price ? `- Giá gói dịch vụ: ${price} ${unit || 'trọn gói'}` : ''}
${originalPrice ? `- Giá niêm yết gốc: ${originalPrice}` : ''}
${rawHighlights ? `- Điểm nhấn quyền lợi cốt lõi: ${rawHighlights}` : ''}
${rawFeatures ? `- Quyền lợi & sản phẩm bàn giao chi tiết: ${rawFeatures}` : ''}
${deliverables ? `- Sản phẩm & file hoàn thiện: ${deliverables}` : ''}
${deliveryTime ? `- Thời gian cam kết bàn giao: ${deliveryTime}` : ''}
${albumLines ? `- Danh sách link Album thực tế đã thực hiện:\n${albumLines}` : ''}
- Phong cách giọng văn yêu cầu: ${toneInstruction}
- Link bảng giá: https://plusmoments.vn/bang-gia

Cấu trúc bài đăng bắt buộc (Format Facebook Fanpage):
1. Icon thu hút (💎 / 💍 / ✨) + Tiêu đề giật tít truyền cảm hứng / bảng giá gói cưới IN HOA (dưới 15 từ).
2. Đoạn mở đầu (Hook) 2-3 câu thể hiện đúng phong cách giọng văn đã chọn, chạm đúng tâm lý dâu rể đang tìm hiểu bảng giá cưới.
3. Chi phí đầu tư trọn gói: Nêu rõ mức giá, nhấn mạnh cam kết trọn gói 100% không phát sinh chi phí phụ.
4. Tóm tắt quyền lợi & sản phẩm bàn giao nổi bật (3-5 gạch đầu dòng ngắn gọn, đắt giá nhất về trang phục, makeup, album photobook, ảnh cổng, file gốc).
5. Cam kết tiến độ bàn giao đúng hẹn (${deliveryTime || deliverables || '07 - 10 ngày làm việc'}).
6. ${albumLines ? `Chèn phần link xem Album thực tế:\n${albumLines}\n` : 'Nếu không có link album thì tuyệt đối không tạo dòng trống.'}
7. Link xem chi tiết bảng giá: https://plusmoments.vn/bang-gia
8. Lời kêu gọi hành động (Call To Action): "👉 Inbox ngay cho PlusMoments để nhận bảng tư vấn chi tiết và giữ slot ưu đãi cho ngày trọng đại của hai bạn nhé! ✨"
9. Phần chữ ký studio:
   ---
   💍 ${effectiveBrandName}
   Hotline / Zalo: ${effectiveHotline}
   Địa chỉ: ${effectiveAddress}
10. Bộ hashtag chuyên ngành cưới & bảng giá: #PlusMoments #BangGiaChupAnhCuoi #PhongSuCuoi #PreWeddingTPHCM #StudioAnhCuoiTPHCM #ChupAnhCuoiTronGoi #AnhCuoiLuxury

Chỉ trả về toàn bộ nội dung bài đăng Facebook hoàn chỉnh, sẵn sàng copy đăng ngay, không kèm lời dẫn của AI.`;
        } else {
          let toneInstruction = 'Sang trọng, đẳng cấp, mang hơi thở điện ảnh và nghệ thuật cao cấp.';
          if (tone === 'ROMANTIC') toneInstruction = 'Lãng mạn, ngọt ngào, bay bổng, chạm đến trái tim đôi lứa.';
          if (tone === 'HUMOROUS' || tone === 'MODERN')
            toneInstruction = 'Trẻ trung, tươi vui, hóm hỉnh nhẹ nhàng, bắt trend giới trẻ.';
          if (tone === 'CONCISE')
            toneInstruction = 'Ngắn gọn, súc tích, dứt khoát, tập trung vào ưu đãi và lời kêu gọi hành động (CTA).';

          userPrompt = `Bạn là Chuyên gia Sáng tạo Nội dung Fanpage Facebook (Facebook Content Creator) cho PlusMoments Wedding Studio.
Hãy viết một bài đăng Facebook Fanpage hoàn chỉnh, cực kỳ thu hút và tối ưu tỷ lệ tương tác & nhắn tin (inbox) cho ${type === 'ALBUM' ? 'bộ ảnh cưới' : 'bài viết cẩm nang cưới'} này.

Thông tin đầu vào:
- Tiêu đề: "${title || 'Bộ Ảnh Cưới Nghệ Thuật'}"
${concept || category ? `- Concept / Phân loại: "${concept || category}"` : ''}
${coupleNames ? `- Tên Dâu & Rể: "${coupleNames}"` : ''}
${location ? `- Địa điểm: "${location}"` : ''}
${summary || description ? `- Nội dung tóm tắt: "${(summary || description).slice(0, 400)}"` : ''}
${content ? `- Trích đoạn nội dung: "${content.slice(0, 400)}"` : ''}
- Giọng văn yêu cầu: ${toneInstruction}
- Link website: ${postUrl || 'https://plusmoments.vn'}

Cấu trúc bài đăng bắt buộc (Format Facebook):
1. Icon phù hợp mở đầu (🕊️ / 💍 / ✨) + Tiêu đề giật tít cảm xúc IN HOA (dưới 15 từ).
2. Đoạn dẫn 2-3 câu khơi gợi cảm xúc, triết lý tình yêu hoặc nét đặc biệt của cô dâu chú rể/concept.
3. Phần thông tin bullet points:
   📸 Thông tin bộ ảnh:
   • Dâu & Rể: ${coupleNames || title || 'Hai bạn uyên ương'}
   • Concept: ${concept || category || 'Pre-Wedding Luxury'}
   • Nhiếp ảnh & Hậu kỳ: PlusMoments Team
   • Địa điểm: ${location || 'Studio & Ngoại cảnh'}
4. Đoạn chia sẻ ngắn cảm xúc hoặc hậu trường thú vị.
5. Lời kêu gọi hành động (Call to action): "Inbox ngay cho PlusMoments để được tư vấn thiết kế concept riêng biệt cho ngày trọng đại của bạn! ✨"
6. Phần chữ ký studio:
   ---
   💍 ${effectiveBrandName}
   Hotline / Zalo: ${effectiveHotline}
   Website chi tiết: ${postUrl || 'https://plusmoments.vn'}
   Địa chỉ: ${effectiveAddress}
7. Bộ hashtag tối ưu: #PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #PhongSuNgayCuoi và các hashtag liên quan concept/địa điểm.

Chỉ trả về toàn bộ nội dung bài đăng Facebook hoàn chỉnh, sẵn sàng đăng ngay, không kèm lời dẫn của AI.`;
        }
        break;
      }

      default:
        userPrompt = promptOverride || 'Hãy gợi ý nội dung chất lượng cao cho studio chụp ảnh cưới.';
    }

    if (promptOverride) {
      userPrompt = `${userPrompt}\n\nLưu ý bổ sung từ biên tập viên: ${promptOverride}`;
    }

    // 3. Call Google Gemini API
    const googleEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const payload = {
      system_instruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature,
      },
    };

    let rawText = '';
    let usedModel = cleanModel;
    let lastErrorMsg = '';

    for (const modelName of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
        });

        const data = await res.json().catch(() => null);

        if (!res.ok || !data) {
          lastErrorMsg = data?.error?.message || `Google Gemini API gặp lỗi (Mã: ${res.status})`;
          console.warn(`[GEMINI_GEN_WARN] Model ${modelName} returned error: ${lastErrorMsg}. Trying fallback...`);
          continue;
        }

        const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (candidateText) {
          rawText = candidateText;
          usedModel = modelName;
          break;
        }
      } catch (err: any) {
        lastErrorMsg = err.message || 'Timeout / Network error';
        console.warn(`[GEMINI_GEN_WARN] Model ${modelName} failed: ${lastErrorMsg}. Trying fallback...`);
      }
    }

    if (!rawText) {
      let errMsg = lastErrorMsg || 'Google Gemini không trả về kết quả nào cho yêu cầu này.';
      if (lastErrorMsg.includes('Quota exceeded') || lastErrorMsg.includes('limit: 0') || lastErrorMsg.includes('RESOURCE_EXHAUSTED')) {
        errMsg = `Tài khoản Google AI của bạn đã hết hạn ngạch gọi miễn phí trong ngày (Quota Limit 0). Vui lòng chọn dòng model Flash hoặc kích hoạt Pay-as-you-go trên Google AI Studio.`;
      }
      return NextResponse.json({ success: false, error: errMsg }, { status: 500 });
    }

    let parsedData = null;
    if (expectJson) {
      parsedData = extractJsonFromText(rawText);
    }

    return NextResponse.json({
      success: true,
      modelUsed: usedModel,
      rawText,
      data: parsedData,
      result: parsedData || (taskType === 'LEAD_REPLY' ? { replyMessage: rawText } : taskType === 'ALBUM_STORY' ? { story: rawText } : { text: rawText }),
    });
  } catch (error: any) {
    console.error('Gemini generate error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi gọi trí tuệ nhân tạo Gemini.' },
      { status: 500 }
    );
  }
}

