'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import {
  Copy,
  Check,
  Sparkles,
  Download,
  Share2,
  ExternalLink,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  RotateCcw,
  Loader2,
  Bot,
  HelpCircle,
  FileText,
} from 'lucide-react';
import { Modal } from '@/components/ui/Modal';

export interface FacebookPostData {
  id?: string;
  albumId?: string;
  title: string;
  slug?: string;
  type: 'ALBUM' | 'BLOG' | 'PACKAGE';
  concept?: string;
  category?: string;
  coupleNames?: string;
  location?: string;
  summary?: string;
  description?: string;
  content?: string;
  coverImage?: string;
  author?: string;
  images?: Array<string | { url: string; alt?: string; caption?: string }>;
  // Package-specific fields
  subtitle?: string;
  price?: number | string | null;
  originalPrice?: number | string | null;
  unit?: string;
  highlights?: string[] | string | null;
  features?: string[] | string | null;
  deliverables?: string | null;
  deliveryTime?: string | null;
  linkedAlbums?: Array<{ title: string; slug: string }>;
}

function formatPriceVND(val: any): string {
  if (val === undefined || val === null || val === '') return '';
  const num = typeof val === 'number' ? val : parseInt(String(val).replace(/[^0-9]/g, ''), 10);
  if (isNaN(num)) return String(val);
  return new Intl.NumberFormat('vi-VN').format(num) + ' VNĐ';
}

interface FacebookPostGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: FacebookPostData;
  hotline?: string;
  address?: string;
  brandName?: string;
}

type ToneType = 'LUXURY' | 'ROMANTIC' | 'MODERN' | 'CONCISE';

// Module-level in-memory cache for dynamic studio settings
let cachedStudioContact: { hotline: string; address: string; brandName: string } | null = null;

export function FacebookPostGeneratorModal({
  isOpen,
  onClose,
  data,
  hotline,
  address,
  brandName,
}: FacebookPostGeneratorModalProps) {
  const [selectedTone, setSelectedTone] = useState<ToneType>('LUXURY');
  const [postContent, setPostContent] = useState('');
  const [isCopied, setIsCopied] = useState(false);
  const [isCopiedLinks, setIsCopiedLinks] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [loadingStatusText, setLoadingStatusText] = useState('Đang đọc dữ liệu Chunks & tối ưu bài viết...');
  const [curationMap, setCurationMap] = useState<Record<string, { role: string; label: string; reason: string }>>({});
  const [chunksUsed, setChunksUsed] = useState<string[]>([]);
  const [detectedCostumes, setDetectedCostumes] = useState<string[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'content' | 'media'>('content');
  const [hasUserEdited, setHasUserEdited] = useState(false);

  // Dynamic Studio Contact Info state
  const [studioContact, setStudioContact] = useState<{
    hotline: string;
    address: string;
    brandName: string;
  }>(() => {
    return {
      hotline: hotline || cachedStudioContact?.hotline || '0901577993',
      address: address || cachedStudioContact?.address || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh',
      brandName: brandName || cachedStudioContact?.brandName || 'PLUSMOMENTS - LUXURY WEDDING STUDIO',
    };
  });

  // Normalize image list
  const allImages = useMemo(() => {
    const list: string[] = [];
    if (data.coverImage && data.coverImage.trim()) {
      list.push(data.coverImage.trim());
    }

    if (Array.isArray(data.images)) {
      for (const item of data.images) {
        const url = typeof item === 'string' ? item : item?.url;
        if (url && url.trim() && !list.includes(url.trim())) {
          list.push(url.trim());
        }
      }
    }

    return list;
  }, [data.coverImage, data.images]);

  // Selected images state (default select up to 4 images for Facebook layout)
  const [selectedImages, setSelectedImages] = useState<string[]>([]);

  useEffect(() => {
    if (isOpen) {
      // Auto select first 4 images (cover + 3 grid thumbnails)
      setSelectedImages(allImages.slice(0, 4));
    }
  }, [isOpen, allImages]);

  // Fetch dynamic studio contact info from Database / SystemSettings
  useEffect(() => {
    let isMounted = true;
    if (isOpen) {
      fetch('/api/settings/contact')
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!isMounted || !json?.contact) return;
          const c = json.contact;
          const liveHotline = hotline || c.hotlineDisplay || c.hotline || '0901577993';
          const liveAddress = address || c.address || c.studioAddress || '32/35 Cao Thắng, Bàn Cờ, TP. Hồ Chí Minh';
          const rawBrand =
            brandName ||
            (c.logoTextPrimary && c.logoTextSecondary
              ? `${c.logoTextPrimary} - ${c.logoTextSecondary}`
              : c.brandName || 'PLUSMOMENTS - LUXURY WEDDING STUDIO');
          const liveBrand = rawBrand.toUpperCase();

          const updated = {
            hotline: liveHotline,
            address: liveAddress,
            brandName: liveBrand,
          };
          cachedStudioContact = updated;
          setStudioContact(updated);
        })
        .catch((err) => {
          console.warn('Failed to load contact settings:', err);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [isOpen, hotline, address, brandName]);

  // Generate standard high-converting Facebook copywriting
  const generateTemplate = (
    tone: ToneType = selectedTone,
    contact: { hotline: string; address: string; brandName: string } = studioContact
  ) => {
    // 1. SPECIFIC TEMPLATE FOR WEDDING SERVICE PACKAGES
    if (data.type === 'PACKAGE') {
      const cleanTitle = (data.title || 'Gói Dịch Vụ Cưới Trọn Gói').toUpperCase();
      const headline = `💎 BẢNG GIÁ DỊCH VỤ CƯỚI: ${cleanTitle}`;

      let openingHook = '';
      if (tone === 'ROMANTIC') {
        openingHook = `“Hạnh phúc giản đơn là khi nhìn lại ngày trọng đại, hai bạn vẫn thấy ánh mắt đong đầy yêu thương thuở ban đầu.”\n\nVới ${data.title}, hành trình chuẩn bị ngày vui của hai bạn sẽ trở nên nhẹ nhàng, thảnh thơi hơn bao giờ hết. PlusMoments nâng niu từng nhịp đập cảm xúc, ghi lại trọn vẹn những cái nắm tay, nụ cười hạnh phúc mà không hề có sự gượng gạo hay âu lo khâu hậu cần.`;
      } else if (tone === 'MODERN') {
        openingHook = `Mùa cưới này, dâu rể thế hệ mới ưu tiên điều gì nhất? Concept độc bản, phong cách tự nhiên và bảng giá minh bạch, trọn gói 100% không lo phát sinh chi phí!\n\nGói ${data.title} chính là lựa chọn "chân ái" cho các cặp đôi thích sự hiện đại, tinh gọn nhưng vẫn cực kỳ thời thượng. Từ trang phục bắt trend đến màu ảnh sang xịn mịn, PlusMoments lo từ A-Z để hai bạn chỉ việc tỏa sáng rực rỡ nhất!`;
      } else if (tone === 'CONCISE') {
        openingHook = `CÔNG BỐ BẢNG GIÁ ƯU ĐÃI: ${cleanTitle} - GIẢI PHÁP TRỌN GÓI HOÀN HẢO CHO NGÀY CƯỚI!\n\nTối ưu chi phí - Trọn vẹn quyền lợi - Cam kết chất lượng hình ảnh & thời gian bàn giao chuẩn chỉnh 100%. Dành riêng cho các cặp đôi đặt lịch sớm trong mùa cưới này.`;
      } else {
        // LUXURY (Default)
        openingHook = `“Đám cưới là sự kiện chỉ diễn ra một lần trong đời, và từng khoảnh khắc xứng đáng được lưu giữ bằng những chuẩn mực hoàn mỹ nhất.”\n\nGói dịch vụ ${data.title} tại PlusMoments được thiết kế riêng dành cho các cặp đôi tìm kiếm trải nghiệm cưới cao cấp, chỉn chu từ khâu lên concept nghệ thuật, trang phục thiết kế đến từng khung hình điện ảnh tráng lệ. Ekip tận tâm, giàu kinh nghiệm cam kết mang đến những tác phẩm nghệ thuật vượt thời gian.`;
      }

      // Price section
      let priceSection = '';
      if (data.price) {
        const formattedPrice = formatPriceVND(data.price);
        const unit = data.unit || 'trọn gói';
        if (data.originalPrice) {
          const formattedOriginal = formatPriceVND(data.originalPrice);
          priceSection = `💰 Chi phí đầu tư: ${formattedPrice} / ${unit} (Giá niêm yết: ${formattedOriginal} - Tiết kiệm ngay ưu đãi mùa cưới!)\nCam kết 100% chi phí minh bạch, không phát sinh trong suốt quá trình thực hiện.\n\n`;
        } else {
          priceSection = `💰 Chi phí đầu tư: ${formattedPrice} / ${unit}\nCam kết 100% chi phí minh bạch, trọn gói không phát sinh.\n\n`;
        }
      }

      // Highlights & Features section
      const rawHighlights = Array.isArray(data.highlights)
        ? data.highlights
        : data.highlights ? [data.highlights] : [];
      const rawFeatures = Array.isArray(data.features)
        ? data.features
        : data.features ? [data.features] : [];
      const combinedHighlights = Array.from(new Set([...rawHighlights, ...rawFeatures].filter(Boolean)));

      let highlightsSection = '';
      if (combinedHighlights.length > 0) {
        highlightsSection = `✨ QUYỀN LỢI & SẢN PHẨM BÀN GIAO NỔI BẬT:\n${combinedHighlights.slice(0, 5).map((h) => `• ${h}`).join('\n')}\n\n`;
      }

      // Delivery section
      const deliveryText = data.deliveryTime || data.deliverables || 'Cam kết bàn giao đúng tiến độ: 07 - 10 ngày làm việc (trả toàn bộ file gốc trong vòng 24h)';
      const deliverySection = `⏱️ Cam kết tiến độ bàn giao:\n• ${deliveryText}\n\n`;

      // Linked Albums section (auto insert only if linkedAlbums.length > 0)
      let linkedAlbumsSection = '';
      if (Array.isArray(data.linkedAlbums) && data.linkedAlbums.length > 0) {
        const valid = data.linkedAlbums.filter((a) => a && a.slug);
        if (valid.length > 0) {
          linkedAlbumsSection = `📸 Xem bộ ảnh thực tế khách hàng đã thực hiện với gói này:\n${valid.map((a) => `• ${a.title || 'Bộ ảnh thực tế'}: https://plusmoments.vn/bo-suu-tap/${a.slug}`).join('\n')}\n\n`;
        }
      }

      const websiteSection = `🌐 Chi tiết toàn bộ bảng giá và ưu đãi mùa cưới: https://plusmoments.vn/bang-gia\n\n`;
      const ctaSection = `👉 Nhắn tin ngay cho PlusMoments để nhận bảng tư vấn chi tiết và giữ slot ưu đãi cho ngày trọng đại của hai bạn nhé! ✨`;

      const hashtags = `#PlusMoments #BangGiaChupAnhCuoi #PhongSuCuoi #PreWeddingTPHCM #StudioAnhCuoiTPHCM #ChupAnhCuoiTronGoi #AnhCuoiLuxury`;

      return `${headline}

${openingHook}

${priceSection}${highlightsSection}${deliverySection}${linkedAlbumsSection}${websiteSection}${ctaSection}

---
💍 ${contact.brandName}
Hotline / Zalo: ${contact.hotline}
Địa chỉ: ${contact.address}

${hashtags}`;
    }

    // 2. TEMPLATE FOR ALBUM OR BLOG
    const isAlbum = data.type === 'ALBUM';
    const postConcept = data.concept || data.category || 'Pre-Wedding Luxury';
    const postLocation = data.location || 'Studio & Ngoại cảnh';
    const coupleOrTitle = data.coupleNames || data.title || 'Hai bạn uyên ương';
    const postUrl = `https://plusmoments.vn/${isAlbum ? 'bo-suu-tap' : 'blog'}/${data.slug || ''}`;

    // Select emoji based on concept
    let icon = '💍';
    if (postConcept.toLowerCase().includes('gia tiên') || postConcept.toLowerCase().includes('truyền thống')) {
      icon = '🕊️';
    } else if (postConcept.toLowerCase().includes('studio') || postConcept.toLowerCase().includes('editorial')) {
      icon = '✨';
    } else if (postConcept.toLowerCase().includes('ngoại cảnh') || postConcept.toLowerCase().includes('pre-wedding')) {
      icon = '🌿';
    }

    // Headline
    const cleanTitle = (data.title || 'Khoảnh Khắc Tình Yêu Đẹp Nhất').toUpperCase();
    const headline = `${icon} ${cleanTitle}`;

    // Determine if traditional costume / Vu Quy / Gia Tien
    const isTraditionalOrAoDai =
      `${data.title} ${postConcept} ${data.summary || ''} ${data.description || ''}`.toLowerCase().includes('áo dài') ||
      `${data.title} ${postConcept}`.toLowerCase().includes('vu quy') ||
      `${data.title} ${postConcept}`.toLowerCase().includes('gia tiên') ||
      `${data.title} ${postConcept}`.toLowerCase().includes('đính hôn');

    // Opening hook based on tone
    let openingHook = '';
    if (isTraditionalOrAoDai) {
      openingHook = `“Hạnh phúc ngày Vu Quy đong đầy trong sắc đỏ duyên dáng của tà áo dài truyền thống, nơi từng ánh mắt trao nhau và nụ cười rạng rỡ của ${coupleOrTitle} trở thành những hồi ức vô giá.”\n\nKhông gian gia tiên ấm cúng, trọn vẹn từng nghi thức thiêng liêng được PlusMoments nâng niu ghi lại bằng ngôn ngữ ánh sáng tự nhiên và cảm xúc chân thật nhất.`;
    } else if (tone === 'ROMANTIC') {
      openingHook = `“Có những khoảnh khắc chỉ diễn ra trong một cái chớp mắt, nhưng đủ để khiến hai trái tim rung động suốt cả cuộc đời.”\n\nTình yêu của ${coupleOrTitle} tựa như một bản tình ca êm dịu, ngọt ngào và ngập tràn ánh mắt yêu thương được PlusMoments ghi lại trọn vẹn từng nhịp đập cảm xúc.`;
    } else if (tone === 'MODERN') {
      openingHook = `Ai bảo chụp ảnh cưới là phải gò bó tạo dáng? Cùng ngắm nhìn bộ ảnh siêu ngọt ngào và đầy năng lượng của ${coupleOrTitle} tại ${postLocation}!\n\nTự nhiên, tinh tế và đậm cá tính riêng – đó chính là tinh thần mà PlusMoments luôn muốn gửi gắm đến từng cặp đôi dâu rể thế hệ mới.`;
    } else if (tone === 'CONCISE') {
      openingHook = `Bộ sưu tập cưới mới nhất tại PlusMoments: "${data.title || coupleOrTitle}".\n\nSự hòa quyện tuyệt vời giữa phong cách tối giản sang trọng và ánh sáng điện ảnh cao cấp, tôn vinh trọn vẹn vẻ đẹp rạng rỡ của cô dâu chú rể.`;
    } else {
      // LUXURY (Default)
      openingHook = `Một câu chuyện tình yêu mang đậm dấu ấn điện ảnh và vẻ đẹp vượt thời gian của ${coupleOrTitle}.\n\nKhông cần phô trương, sự sang trọng toát lên từ những ánh nhìn trao nhau tinh tế, phong thái thanh lịch và từng khung hình được chăm chút tỉ mỉ dưới lăng kính nghệ thuật của PlusMoments.`;
    }

    // Story / Excerpt quote
    const storySnippet = data.summary || data.description || '';
    const storySection = storySnippet
      ? `\n💭 "${storySnippet.trim().slice(0, 260)}${storySnippet.length > 260 ? '...' : ''}"\n`
      : '';

    // Hashtags
    const conceptTag = postConcept.replace(/[^a-zA-Z0-9À-ỹ]/g, '');
    const locationTag = postLocation.replace(/[^a-zA-Z0-9À-ỹ]/g, '');
    const hashtags = `#PlusMoments #StudioAnhCuoi #AnhCuoiLuxury #PreWeddingEditorial #ChupAnhCuoiTPHCM #PhongSuNgayCuoi${
      conceptTag ? ` #${conceptTag}` : ''
    }${locationTag ? ` #${locationTag}` : ''}`;

    return `${headline}

${openingHook}
${storySection}
📸 Thông tin ${isAlbum ? 'bộ ảnh' : 'bài viết'}:
• Dâu & Rể: ${coupleOrTitle}
• Concept: ${postConcept}
• Nhiếp ảnh & Hậu kỳ: PlusMoments Team
• Địa điểm: ${postLocation}

👉 Inbox ngay cho PlusMoments để cùng chúng mình thiết kế concept cưới độc bản dành riêng cho hai bạn trong mùa cưới này nhé! ✨

---
💍 ${contact.brandName}
Hotline / Zalo: ${contact.hotline}
Website chi tiết: ${postUrl}
Địa chỉ: ${contact.address}

${hashtags}`;
  };

  // Central RAG Copywriting & Smart Photo Curation API Call
  const generateWithRAG = async (toneToUse: ToneType = selectedTone) => {
    try {
      setIsGeneratingAI(true);
      setLoadingStatusText('Đang đọc dữ liệu Chunks & tối ưu bài viết...');

      const res = await fetch('/api/admin/social/generate-facebook-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          albumId: data.albumId || data.id,
          slug: data.slug,
          title: data.title,
          type: data.type,
          concept: data.concept || data.category,
          category: data.category,
          coupleNames: data.coupleNames,
          location: data.location,
          summary: data.summary || data.description,
          description: data.description,
          content: data.content,
          coverImage: data.coverImage,
          images: allImages,
          tone: toneToUse,
          hotline: studioContact.hotline,
          address: studioContact.address,
          brandName: studioContact.brandName,
          // Package specific fields
          price: data.price,
          originalPrice: data.originalPrice,
          unit: data.unit,
          highlights: data.highlights,
          features: data.features,
          deliverables: data.deliverables,
          deliveryTime: data.deliveryTime,
          linkedAlbums: data.linkedAlbums,
        }),
      });

      const resData = await res.json();
      if (!res.ok || !resData.success) {
        throw new Error(resData.error || 'Lỗi xử lý bài viết với AI.');
      }

      if (resData.postContent) {
        setPostContent(resData.postContent.trim());
        setHasUserEdited(false);
      }

      if (Array.isArray(resData.curatedPhotos) && resData.curatedPhotos.length > 0) {
        const map: Record<string, { role: string; label: string; reason: string }> = {};
        const curatedUrls: string[] = [];
        resData.curatedPhotos.forEach((p: any) => {
          map[p.url] = {
            role: p.role,
            label: p.label,
            reason: p.reason,
          };
          curatedUrls.push(p.url);
        });
        setCurationMap(map);
        setSelectedImages(curatedUrls);
      }

      if (Array.isArray(resData.chunksUsed)) {
        setChunksUsed(resData.chunksUsed);
      }
      if (Array.isArray(resData.detectedCostumes)) {
        setDetectedCostumes(resData.detectedCostumes);
      }
    } catch (err: any) {
      console.warn('[FACEBOOK_RAG_GEN_WARN]:', err);
      // Fallback gracefully to template
      setPostContent(generateTemplate(toneToUse, studioContact));
    } finally {
      setIsGeneratingAI(false);
    }
  };

  // Pre-fetch smart photo curation and knowledge chunks in background without generating text
  const fetchCurationOnly = async () => {
    try {
      const res = await fetch('/api/admin/social/generate-facebook-post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          albumId: data.albumId || data.id,
          slug: data.slug,
          title: data.title,
          type: data.type,
          concept: data.concept || data.category,
          category: data.category,
          images: allImages,
          coverImage: data.coverImage,
          onlyCuration: true,
        }),
      });
      const resData = await res.json();
      if (res.ok && resData?.success) {
        if (Array.isArray(resData.curatedPhotos) && resData.curatedPhotos.length > 0) {
          const map: Record<string, { role: string; label: string; reason: string }> = {};
          const curatedUrls: string[] = [];
          resData.curatedPhotos.forEach((p: any) => {
            map[p.url] = {
              role: p.role,
              label: p.label,
              reason: p.reason,
            };
            curatedUrls.push(p.url);
          });
          setCurationMap(map);
          setSelectedImages(curatedUrls);
        }
        if (Array.isArray(resData.chunksUsed)) {
          setChunksUsed(resData.chunksUsed);
        }
        if (Array.isArray(resData.detectedCostumes)) {
          setDetectedCostumes(resData.detectedCostumes);
        }
      }
    } catch (e) {
      console.warn('[FETCH_CURATION_WARN]:', e);
    }
  };

  // Smart 4-Photo selection handler
  const handleSmartCuration = () => {
    const curatedUrls = Object.keys(curationMap);
    if (curatedUrls.length >= 4) {
      setSelectedImages(curatedUrls.slice(0, 4));
      return;
    }
    // If not curated yet, fetch curation
    fetchCurationOnly();
  };

  // Initialize content on open: textarea starts BLANK ("") per user requirement
  useEffect(() => {
    if (isOpen) {
      setIsCopied(false);
      setIsCopiedLinks(false);
      setHasUserEdited(false);
      // Strictly blank textarea on open
      setPostContent('');
      // Auto select first 4 images immediately as initial state
      setSelectedImages(allImages.slice(0, 4));
      // Pre-fetch smart photo curation and knowledge chunks in background without filling text
      fetchCurationOnly();
    }
  }, [isOpen]);

  // Handle tone change
  const handleToneChange = (tone: ToneType) => {
    setSelectedTone(tone);
    setHasUserEdited(false);
    // If user already generated content, re-generate in new tone
    if (postContent.trim()) {
      generateWithRAG(tone);
    }
  };

  // Call AI write / rewrite button
  const handleAIRewrite = () => {
    generateWithRAG(selectedTone);
  };

  // 1-Click Copy content
  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(postContent);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 3000);
    } catch (err) {
      alert('Không thể truy cập clipboard.');
    }
  };

  // Copy selected image URLs
  const handleCopyImageLinks = async () => {
    if (selectedImages.length === 0) {
      alert('Vui lòng chọn ít nhất 1 ảnh để copy link!');
      return;
    }
    try {
      await navigator.clipboard.writeText(selectedImages.join('\n'));
      setIsCopiedLinks(true);
      setTimeout(() => setIsCopiedLinks(false), 3000);
    } catch (err) {
      alert('Không thể copy link.');
    }
  };

  // Toggle image selection
  const toggleImage = (url: string) => {
    setSelectedImages((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  // Download selected images as ZIP
  const handleDownloadSelected = async () => {
    if (selectedImages.length === 0) {
      alert('Vui lòng chọn ít nhất 1 hình ảnh để tải về!');
      return;
    }

    try {
      setIsDownloading(true);

      const res = await fetch('/api/admin/media/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: selectedImages,
          asZip: true,
        }),
      });

      if (!res.ok) {
        throw new Error('Lỗi khi chuẩn bị file tải về.');
      }

      const blob = await res.blob();
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      const cleanSlug = data.slug || 'facebook-media-pack';
      a.download = `PlusMoments_${cleanSlug}_FB_Media.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (err: any) {
      alert(err.message || 'Lỗi tải ảnh về máy.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-5xl"
      title={
        data.type === 'PACKAGE'
          ? '📱 Trợ Lý Đăng Bài Fanpage - Gói Dịch Vụ Cưới'
          : data.type === 'BLOG'
          ? '📱 Trợ Lý Đăng Bài Fanpage - Bài Viết Cẩm Nang'
          : '📱 Trợ Lý Đăng Bài Fanpage Facebook PlusMoments'
      }
      subtitle={
        data.type === 'PACKAGE'
          ? 'Tự động tạo bài đăng tư vấn gói cưới, chèn link album thực tế, tối ưu quyền lợi và giá gói sẵn sàng đăng Fanpage.'
          : 'Tự động tối ưu nội dung copywriting, bố cục hình ảnh và bộ hashtag sẵn sàng đăng Fanpage.'
      }
    >
      <div className="space-y-6">
        {/* TABS SELECTOR FOR MOBILE / DESKTOP SWITCH */}
        <div className="flex items-center justify-between border-b border-stone-200 pb-3">
          <div className="inline-flex p-1 bg-stone-100 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('content')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'content'
                  ? 'bg-white text-charcoal-900 shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              <span>1. Nội Dung Bài Đăng (Copywriting)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('media')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab === 'media'
                  ? 'bg-white text-charcoal-900 shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>2. Bố Cục & Chọn Ảnh ({selectedImages.length}/{allImages.length})</span>
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-stone-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse" />
            <span>Format chuẩn Luxury & Cinematic</span>
          </div>
        </div>

        {/* MAIN BODY CONTENT: GRID 2 COLUMNS ON DESKTOP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* =========================================================================
              LEFT COLUMN: READY-TO-POST COPYWRITING
          ========================================================================= */}
          <div className={`space-y-4 ${activeTab === 'content' ? 'block' : 'hidden lg:block'} lg:col-span-7`}>
            {/* Tone Selector & AI Action */}
            <div className="p-3.5 bg-gradient-to-r from-amber-50/70 via-stone-50 to-amber-50/70 border border-amber-200/60 rounded-2xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-charcoal-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Chọn phong cách giọng văn:</span>
                </span>

                <button
                  type="button"
                  disabled={isGeneratingAI}
                  onClick={handleAIRewrite}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-charcoal-900 hover:bg-charcoal-800 text-luxury-300 hover:text-luxury-200 border border-luxury-500/30 text-xs font-medium rounded-lg shadow-2xs transition disabled:opacity-50 cursor-pointer"
                  title="Sử dụng Gemini AI để viết lại nội dung với nhiều góc nhìn độc đáo"
                >
                  {isGeneratingAI ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-luxury-400" />
                  ) : (
                    <Bot className="w-3.5 h-3.5 text-luxury-400" />
                  )}
                  <span>
                    {isGeneratingAI
                      ? 'AI Đang Viết...'
                      : postContent.trim() === ''
                      ? '✨ AI Viết Bài'
                      : '✨ AI Viết Lại'}
                  </span>
                </button>
              </div>

              {/* Tone Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { key: 'LUXURY', label: '👑 Sang trọng', desc: 'Editorial & Điện ảnh' },
                  { key: 'ROMANTIC', label: '💖 Lãng mạn', desc: 'Ngọt ngào & Thơ mộng' },
                  { key: 'MODERN', label: '⚡ Trẻ trung', desc: 'Trendy & Năng động' },
                  { key: 'CONCISE', label: '🎯 Súc tích', desc: 'Ngắn gọn & Trực diện' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => handleToneChange(t.key as ToneType)}
                    className={`p-2 rounded-xl text-left border transition-all cursor-pointer ${
                      selectedTone === t.key
                        ? 'bg-white border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                        : 'bg-white/60 border-stone-200 hover:bg-white hover:border-stone-300'
                    }`}
                  >
                    <div className="text-xs font-semibold text-charcoal-900">{t.label}</div>
                    <div className="text-[10px] text-stone-500">{t.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Studio Contact Info Indicator */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-stone-50 border border-stone-200/80 rounded-xl text-[11px] text-stone-600">
              <span className="flex items-center gap-1.5 font-medium text-charcoal-700">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
                <span>Hotline: <strong className="text-stone-900">{studioContact.hotline}</strong></span>
              </span>
              <span className="truncate max-w-[320px] text-stone-500" title={studioContact.address}>
                Địa chỉ: <strong className="text-stone-800">{studioContact.address}</strong>
              </span>
            </div>

            {/* Editable Content Box */}
            <div className="space-y-2 relative">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-charcoal-700">Nội dung bài viết:</span>
                  {chunksUsed.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-medium border border-emerald-300/60 inline-flex items-center gap-1 shadow-2xs">
                      <Sparkles className="w-2.5 h-2.5 text-emerald-600" />
                      <span>Đã nạp {chunksUsed.length} Knowledge Chunks</span>
                    </span>
                  )}
                  {(() => {
                    const fullContextLower = `${data.title} ${data.concept || ''} ${data.category || ''} ${data.description || ''} ${data.summary || ''}`.toLowerCase();
                    const isTrad =
                      fullContextLower.includes('vu quy') ||
                      fullContextLower.includes('gia tiên') ||
                      fullContextLower.includes('áo dài') ||
                      fullContextLower.includes('sắc đỏ') ||
                      fullContextLower.includes('truyền thống') ||
                      fullContextLower.includes('đính hôn') ||
                      fullContextLower.includes('rước dâu');
                    const isModern =
                      fullContextLower.includes('pre-wedding') ||
                      fullContextLower.includes('studio') ||
                      fullContextLower.includes('editorial') ||
                      fullContextLower.includes('vogue') ||
                      fullContextLower.includes('tiệc cưới');

                    const badgeText = isTrad
                      ? 'Trang phục: Áo dài cưới & Lễ phục truyền thống'
                      : isModern
                      ? 'Trang phục: Váy cưới & Vest'
                      : detectedCostumes.length > 0 && !detectedCostumes[0].toLowerCase().includes('váy')
                      ? `Trang phục: ${detectedCostumes[0]}`
                      : isTrad
                      ? 'Trang phục: Áo dài cưới & Lễ phục truyền thống'
                      : 'Trang phục: Váy cưới & Vest';

                    return (
                      <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-medium border border-amber-300/60 truncate max-w-[280px]">
                        {badgeText}
                      </span>
                    );
                  })()}
                </div>
                <span className="font-mono text-[11px]">{postContent.length} ký tự</span>
              </div>

              {isGeneratingAI && (
                <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center gap-2.5 text-xs text-amber-900 animate-pulse">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                  <span className="font-medium">{loadingStatusText}</span>
                </div>
              )}

              <textarea
                value={postContent}
                onChange={(e) => {
                  setPostContent(e.target.value);
                  setHasUserEdited(true);
                }}
                rows={16}
                className="w-full p-4 text-xs font-sans text-charcoal-900 bg-white border border-stone-300 rounded-2xl shadow-inner focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500 leading-relaxed font-normal"
                placeholder="Nhập nội dung bài đăng Fanpage của bạn tại đây, hoặc chọn phong cách giọng văn bên trên và bấm '✨ AI Viết Bài' để AI tự động soạn thảo từ dữ liệu Chunks..."
              />
            </div>

            {/* Bottom Actions for Copywriting */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setHasUserEdited(false);
                  setPostContent(generateTemplate(selectedTone, studioContact));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-xl transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Hoàn nguyên mẫu gốc</span>
              </button>

              <button
                type="button"
                onClick={handleCopyContent}
                className={`inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs uppercase tracking-wider font-semibold shadow-md transition-all cursor-pointer ${
                  isCopied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white hover:shadow-lg'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Đã Sao Chép Bài Đăng!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>📋 Sao Chép Nội Dung 1-Click</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* =========================================================================
              RIGHT COLUMN: MEDIA GUIDE & SELECTOR FOR FACEBOOK LAYOUT
          ========================================================================= */}
          <div className={`space-y-4 ${activeTab === 'media' ? 'block' : 'hidden lg:block'} lg:col-span-5`}>
            {/* Visual Guide Box */}
            <div className="p-4 bg-stone-900 text-stone-200 rounded-2xl space-y-3 shadow-sm border border-stone-800">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {data.type === 'PACKAGE'
                    ? 'Bố cục ảnh Facebook cho Gói Dịch Vụ Cưới'
                    : 'Quy tắc bố cục ảnh Facebook (4 Photos Grid)'}
                </span>
              </h4>

              <div className="space-y-2 text-[11px] leading-relaxed text-stone-300">
                <div className="flex items-start gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0 text-[10px]">
                    Ảnh 1
                  </span>
                  <span>
                    <strong className="text-white">
                      {data.type === 'PACKAGE' ? 'Ảnh bìa đại diện gói:' : 'Ảnh bìa chính (Góc rộng):'}
                    </strong>{' '}
                    {data.type === 'PACKAGE'
                      ? 'Hình ảnh đại diện bắt mắt nhất của gói cưới hoặc card báo giá sang trọng.'
                      : 'Khung hình toàn cảnh bắt mắt nhất, tỉ lệ 3:2, 16:9 ngang hoặc 3:4 dọc.'}
                  </span>
                </div>

                <div className="flex items-start gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold shrink-0 text-[10px]">
                    Ảnh 2, 3, 4
                  </span>
                  <span>
                    <strong className="text-white">
                      {data.type === 'PACKAGE' ? 'Ảnh demo thực tế & sản phẩm:' : 'Cận cảnh cảm xúc:'}
                    </strong>{' '}
                    {data.type === 'PACKAGE'
                      ? 'Bộ ảnh mẫu chụp thực tế với gói này, photobook fine art hoặc ảnh cổng tráng gương.'
                      : 'Khoảnh khắc trao nhẫn, ánh mắt, nụ cười hạnh phúc hoặc chi tiết váy cưới.'}
                  </span>
                </div>

                <div className="flex items-start gap-2">
                  <span className="px-1.5 py-0.5 rounded bg-stone-700 text-stone-300 font-bold shrink-0 text-[10px]">
                    Ảnh +N
                  </span>
                  <span>
                    <strong className="text-white">
                      {data.type === 'PACKAGE' ? 'Thư viện ảnh khách hàng:' : 'Mạch thời gian:'}
                    </strong>{' '}
                    {data.type === 'PACKAGE'
                      ? 'Thêm các góc ảnh thực tế đa dạng concept để khách hàng dễ dàng hình dung và lựa chọn.'
                      : 'Sắp xếp tiếp nối theo tiến trình buổi chụp/lễ hôn phối để người xem lướt ảnh.'}
                  </span>
                </div>
              </div>
            </div>

            {/* Media Selector Header & Quick Actions */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs uppercase tracking-wider text-charcoal-700 font-bold flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-stone-600" />
                  <span>Chọn ảnh đăng kèm ({selectedImages.length} ảnh):</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSmartCuration}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white font-medium text-[11px] shadow-2xs transition-all cursor-pointer active:scale-95"
                    title="Tự động phân tích và chọn 4 ảnh tối ưu nhất theo quy tắc bố cục Facebook Grid (Ảnh bìa toàn cảnh, nghi lễ, cận cảnh cảm xúc, góc rộng kết thúc)"
                  >
                    <Sparkles className="w-3 h-3 text-amber-200" />
                    <span>✨ AI Chọn 4 Ảnh Đẹp Nhất</span>
                  </button>
                  <span className="text-stone-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedImages(allImages.slice(0, 4))}
                    className="text-amber-800 hover:text-amber-950 underline font-medium cursor-pointer"
                  >
                    4 ảnh đầu
                  </button>
                  <span className="text-stone-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedImages([...allImages])}
                    className="text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    Tất cả
                  </button>
                  <span className="text-stone-300">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedImages([])}
                    className="text-stone-600 hover:text-stone-900 cursor-pointer"
                  >
                    Bỏ chọn
                  </button>
                </div>
              </div>

              {/* Media Thumbnails Grid */}
              {allImages.length === 0 ? (
                <div className="p-8 text-center bg-stone-50 border border-dashed border-stone-300 rounded-2xl text-xs text-stone-400">
                  Chưa có hình ảnh nào được tải lên trong bài viết/album này.
                </div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto p-2 bg-white rounded-2xl border border-stone-200 grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {allImages.map((url, idx) => {
                    const isSelected = selectedImages.includes(url);
                    const selectedIdx = selectedImages.indexOf(url);
                    const curationInfo = curationMap[url];

                    return (
                      <div
                        key={idx}
                        onClick={() => toggleImage(url)}
                        title={curationInfo?.reason || `Ảnh ${idx + 1}`}
                        className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all cursor-pointer group bg-stone-100 ${
                          isSelected
                            ? 'border-amber-600 shadow-sm ring-2 ring-amber-500/30'
                            : 'border-transparent hover:border-stone-300 opacity-60 hover:opacity-100'
                        }`}
                      >
                        <Image
                          src={url}
                          alt={`Media ${idx + 1}`}
                          fill
                          sizes="120px"
                          className="object-cover"
                        />

                        {/* Selection Badge with Layout Role (Top-Left) */}
                        {isSelected && (
                          <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-amber-600 text-white text-[9px] font-bold shadow-xs">
                            {selectedIdx === 0
                              ? '👑 Bìa #1'
                              : selectedIdx < 4
                              ? `📸 Lưới #${selectedIdx + 1}`
                              : `#${selectedIdx + 1}`}
                          </div>
                        )}

                        {/* Checkbox Icon (Top-Right) */}
                        <div className="absolute top-1 right-1">
                          <div
                            className={`w-4 h-4 rounded-full flex items-center justify-center transition ${
                              isSelected
                                ? 'bg-amber-600 text-white'
                                : 'bg-black/40 text-white/70 group-hover:bg-black/60'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </div>
                        </div>

                        {/* Smart Curation Reason / Role Pill (Bottom) */}
                        {isSelected && (
                          <div
                            className="absolute bottom-0 inset-x-0 bg-black/80 backdrop-blur-2xs text-amber-200 text-[8.5px] px-1 py-0.5 truncate text-center font-medium"
                            title={curationInfo?.reason || `Ảnh thứ ${selectedIdx + 1}`}
                          >
                            {curationInfo?.label || (selectedIdx === 0 ? 'Bìa #1 • Toàn cảnh' : `Lưới #${selectedIdx + 1}`)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Media Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-2 pt-2">
              <button
                type="button"
                disabled={selectedImages.length === 0 || isDownloading}
                onClick={handleDownloadSelected}
                className="w-full sm:w-auto flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white text-xs font-medium rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                title="Nén toàn bộ ảnh đã chọn thành file .zip để tải về máy đăng bài"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang nén ZIP...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5 text-amber-300" />
                    <span>Tải {selectedImages.length} ảnh đã chọn (.ZIP)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={selectedImages.length === 0}
                onClick={handleCopyImageLinks}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 text-charcoal-700 text-xs font-medium rounded-xl transition disabled:opacity-50 cursor-pointer"
                title="Sao chép danh sách URL ảnh đã chọn"
              >
                {isCopiedLinks ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Đã copy link!</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5 text-stone-500" />
                    <span>Copy link ảnh</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* FOOTER CLOSE BUTTON */}
        <div className="flex items-center justify-end pt-4 border-t border-stone-200">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 bg-stone-200 hover:bg-stone-300 text-charcoal-800 rounded-xl text-xs font-semibold transition cursor-pointer"
          >
            Đóng Cửa Sổ
          </button>
        </div>
      </div>
    </Modal>
  );
}

