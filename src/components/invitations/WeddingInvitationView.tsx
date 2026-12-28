'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  MapPin,
  Heart,
  Send,
  Navigation,
  QrCode,
  Aperture,
  CheckCircle2,
  ChevronDown,
  CalendarPlus,
  Copy,
  Check,
  X,
  Maximize2,
} from 'lucide-react';
import { ProgressiveImage } from '@/components/ui/ProgressiveImage';
import {
  INVITATION_GOOGLE_FONTS_HREF,
  VIETQR_BANKS,
  buildVietQrUrl,
  downloadWeddingIcs,
  formatEditorialWeddingDate,
  resolveInvitationTemplate,
  resolveInvitationThemeId,
  resolveInvitationTypography,
  InvitationGalleryImage,
} from '@/lib/invitations/templates';
import { PhotoboothSilverTrayTemplate } from './templates/PhotoboothSilverTrayTemplate';
import {
  BespokeCoverHero,
  BespokeSpecialSection,
  BespokeGallerySection,
} from './templates/BespokeTemplateChapters';
import { ShowcaseModeFloatingBar } from './ShowcaseModeFloatingBar';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
import { AmbientParticles } from './AmbientParticles';
import { InvitationSectionReveal } from './InvitationSectionReveal';
import { SaveTheDateCalendar } from './SaveTheDateCalendar';
import { AnimatedCountdown } from './AnimatedCountdown';
import { SpinningVinylPlayer } from './SpinningVinylPlayer';
import { CelebrationConfetti } from './CelebrationConfetti';
import { CustomerPinModal } from './CustomerPinModal';
import { FullscreenImageLightbox, LightboxImageItem } from './FullscreenImageLightbox';
import { WaxSealEnvelope } from './WaxSealEnvelope';
import { useWeddingDirections } from './useWeddingDirections';
import { weddingAudioSynth } from '@/lib/invitations/wedding-audio-synth';

function formatDisplayDateVN(dateInput: string | Date | undefined | null): string {
  if (!dateInput) return '';
  let d: Date;
  if (
    typeof dateInput === 'string' &&
    /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/.test(dateInput.trim())
  ) {
    const withTime = dateInput.trim().includes('T')
      ? dateInput.trim()
      : `${dateInput.trim()}T00:00:00`;
    d = new Date(`${withTime}+07:00`);
  } else {
    d = new Date(dateInput);
  }
  if (isNaN(d.getTime())) return '';

  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

export interface InvitationViewData {
  id?: string;
  slug: string;
  templateId: string;
  themeColor: string;
  groomName: string;
  brideName: string;
  groomParents?: string | null;
  brideParents?: string | null;
  groomImage?: string | null;
  brideImage?: string | null;
  groomBio?: string | null;
  brideBio?: string | null;
  ceremonyDate: string | Date;
  ceremonyTimeText?: string | null;
  venueName: string;
  venueAddress: string;
  googleMapsUrl?: string | null;
  storyTitle?: string | null;
  storyText?: string | null;
  coverImage: string;
  galleryImages: InvitationGalleryImage[];
  musicPreset?: string;
  musicUrl?: string | null;
  fontFamily?: string | null;
  bankQrImage?: string | null;
  bankInfoText?: string | null;
  bankId?: string | null;
  bankAccount?: string | null;
  bankOwner?: string | null;
  brideBankId?: string | null;
  brideBankAccount?: string | null;
  brideBankOwner?: string | null;
  brideBankQrImage?: string | null;
  giftAmount?: number | string | null;
  giftMessage?: string | null;
  isShowcase?: boolean;
  allowIndex?: boolean;
  rsvps?: Array<{
    id: string;
    guestName: string;
    attendance: string;
    guestCount: number;
    side: string;
    wishMessage?: string | null;
    createdAt: string | Date;
  }>;
}

export interface CuratedServicePackage {
  id: string;
  name: string;
  slug: string;
  subtitle?: string | null;
  price: number;
  originalPrice?: number | null;
  unit?: string;
  coverImage?: string;
  highlightPoints?: string[];
  category?: string;
  badgeText?: string | null;
}

interface WeddingInvitationViewProps {
  data: InvitationViewData;
  recipientName?: string | null;
  isPreview?: boolean;
  servicePackages?: CuratedServicePackage[];
  showEnvelopePreview?: boolean;
  onEnvelopeClose?: () => void;
  forceSlideInTrigger?: number;
}

type GalleryRow =
  | { type: 'wide'; item: InvitationGalleryImage; index: number }
  | { type: 'pair'; items: [{ item: InvitationGalleryImage; index: number }, { item: InvitationGalleryImage; index: number }] };

function buildEditorialGalleryRows(images: InvitationGalleryImage[]): GalleryRow[] {
  const rows: GalleryRow[] = [];
  let i = 0;
  let lastWasWide = false;

  while (i < images.length) {
    const curr = images[i];
    const next = images[i + 1];
    const currOrientation =
      curr.orientation || (curr.height > curr.width ? 'portrait' : 'landscape');
    const nextOrientation = next
      ? next.orientation || (next.height > next.width ? 'portrait' : 'landscape')
      : null;

    if (currOrientation === 'portrait' && next && nextOrientation === 'portrait') {
      rows.push({
        type: 'pair',
        items: [
          { item: curr, index: i },
          { item: next, index: i + 1 },
        ],
      });
      i += 2;
      lastWasWide = false;
    } else if (
      currOrientation === 'landscape' &&
      lastWasWide &&
      next &&
      nextOrientation === 'landscape'
    ) {
      rows.push({
        type: 'pair',
        items: [
          { item: curr, index: i },
          { item: next, index: i + 1 },
        ],
      });
      i += 2;
      lastWasWide = false;
    } else {
      rows.push({ type: 'wide', item: curr, index: i });
      i += 1;
      lastWasWide = currOrientation === 'landscape';
    }
  }
  return rows;
}

export function WeddingInvitationView(props: WeddingInvitationViewProps) {
  const resolvedThemeId = resolveInvitationThemeId(props.data.templateId);
  const templateCfg = resolveInvitationTemplate(props.data.templateId);
  const showShowcaseBar = Boolean(
    !props.isPreview &&
      (props.data.isShowcase || props.data.slug?.startsWith('mau-thiep-'))
  );

  if (resolvedThemeId === 'noir-photobooth') {
    return (
      <>
        <PhotoboothSilverTrayTemplate
          data={props.data}
          recipientName={props.recipientName}
          isPreview={props.isPreview}
        />
        {showShowcaseBar && (
          <ShowcaseModeFloatingBar
            templateId={templateCfg.id}
            templateName={templateCfg.name}
          />
        )}
      </>
    );
  }
  return <ClassicFineArtInvitationView {...props} />;
}

function ClassicFineArtInvitationView({
  data,
  recipientName = null,
  isPreview = false,
  showEnvelopePreview = false,
  onEnvelopeClose,
  forceSlideInTrigger,
}: WeddingInvitationViewProps) {
  // Personalized Guest Name from SSR prop or client URL (?to= / ?guest=)
  const [resolvedGuestName, setResolvedGuestName] = useState<string>(
    recipientName?.trim() || ''
  );

  useEffect(() => {
    if (recipientName?.trim()) {
      setResolvedGuestName(recipientName.trim());
      return;
    }
    if (typeof window !== 'undefined' && !isPreview) {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = (params.get('to') || params.get('guest') || '').trim();
      if (fromUrl) {
        setResolvedGuestName(fromUrl.slice(0, 80));
      }
    }
  }, [recipientName, isPreview]);

  // Envelope states
  const [isOpenEnvelope, setIsOpenEnvelope] = useState<boolean>(
    isPreview ? !showEnvelopePreview : false
  );

  useEffect(() => {
    if (isPreview) {
      setIsOpenEnvelope(!showEnvelopePreview);
    }
  }, [isPreview, showEnvelopePreview]);

  // Music states (supports custom MP3 URL with fallback to weddingAudioSynth)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState<boolean>(false);
  const hasCustomMusicUrl = Boolean(data.musicUrl && data.musicUrl.trim().length > 4);

  // Modal & interaction states
  const [showGiftModal, setShowGiftModal] = useState<boolean>(false);
  const [giftTab, setGiftTab] = useState<'groom' | 'bride'>('groom');
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState<boolean>(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState<boolean>(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState<boolean>(false);
  const [lightboxInitialIndex, setLightboxInitialIndex] = useState<number>(0);

  // Portraits directional reveal ref
  const [portraitsInView, setPortraitsInView] = useState<boolean>(false);
  const portraitsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = portraitsRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setPortraitsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isOpenEnvelope]);

  useEffect(() => {
    if (forceSlideInTrigger) {
      setPortraitsInView(false);
      const timer = setTimeout(() => {
        setPortraitsInView(true);
        portraitsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [forceSlideInTrigger]);

  // Sync preset when synth is used
  useEffect(() => {
    if (data.musicPreset) {
      weddingAudioSynth.setPreset(data.musicPreset);
    }
  }, [data.musicPreset]);

  // Stop audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      try {
        weddingAudioSynth.pause();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const startMusic = useCallback(() => {
    if (hasCustomMusicUrl && audioRef.current) {
      audioRef.current.volume = 0.08;
      audioRef.current
        .play()
        .then(() => {
          setIsMusicPlaying(true);
          // Smooth volume fade-in
          let vol = 0.08;
          const fade = setInterval(() => {
            if (!audioRef.current) {
              clearInterval(fade);
              return;
            }
            vol = Math.min(0.55, vol + 0.05);
            audioRef.current.volume = vol;
            if (vol >= 0.55) clearInterval(fade);
          }, 120);
        })
        .catch(() => {
          // Fallback to synth if MP3 blocked
          try {
            weddingAudioSynth.init();
            weddingAudioSynth.play();
            setIsMusicPlaying(true);
          } catch {
            // Ignore audio fallback failure
          }
        });
      return;
    }

    try {
      weddingAudioSynth.init();
      weddingAudioSynth.play();
      setIsMusicPlaying(true);
    } catch {
      // Ignore WebAudio errors
    }
  }, [hasCustomMusicUrl]);

  const handleToggleMusic = useCallback(() => {
    if (hasCustomMusicUrl && audioRef.current) {
      if (isMusicPlaying) {
        audioRef.current.pause();
        setIsMusicPlaying(false);
      } else {
        startMusic();
      }
      return;
    }

    weddingAudioSynth.init();
    const playing = weddingAudioSynth.toggle();
    setIsMusicPlaying(playing);
  }, [hasCustomMusicUrl, isMusicPlaying, startMusic]);

  // RSVP states (pre-filled with personalized guest name!)
  const [guestName, setGuestName] = useState(recipientName?.trim() || '');
  const [attendance, setAttendance] = useState<'ATTENDING' | 'DECLINED'>('ATTENDING');
  const [guestCount, setGuestCount] = useState<number>(1);
  const [side, setSide] = useState<'GROOM' | 'BRIDE' | 'BOTH'>('BOTH');
  const [wishMessage, setWishMessage] = useState('');
  const [isSubmittingRsvp, setIsSubmittingRsvp] = useState(false);
  const [rsvpSuccessMsg, setRsvpSuccessMsg] = useState('');
  const [rsvpsList, setRsvpsList] = useState(data.rsvps || []);
  const [newlyAddedRsvpId, setNewlyAddedRsvpId] = useState<string | null>(null);

  useEffect(() => {
    if (resolvedGuestName && !guestName) {
      setGuestName(resolvedGuestName);
    }
  }, [resolvedGuestName, guestName]);

  // Resolve Fine-Art Theme & Palette
  const templateConfig = useMemo(
    () => resolveInvitationTemplate(data.templateId),
    [data.templateId]
  );
  const palette = templateConfig.palette;
  const accentColor = data.themeColor || palette.accent;
  const typography = useMemo(
    () => resolveInvitationTypography(data.fontFamily),
    [data.fontFamily]
  );

  // Monogram initials
  const groomInitial =
    (data.groomName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
  const brideInitial =
    (data.brideName || '').trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || '';
  const monogram =
    groomInitial || brideInitial
      ? `${groomInitial}${groomInitial && brideInitial ? ' & ' : ''}${brideInitial}`
      : '';

  // Gallery & Lightbox
  const galleryItems = useMemo(
    () => (Array.isArray(data.galleryImages) ? data.galleryImages.filter((g) => g?.url) : []),
    [data.galleryImages]
  );
  const galleryRows = useMemo(() => buildEditorialGalleryRows(galleryItems), [galleryItems]);

  const allLightboxImages: LightboxImageItem[] = useMemo(() => {
    const list: LightboxImageItem[] = [];
    if (data.coverImage) {
      list.push({
        url: data.coverImage,
        title: `${data.groomName} & ${data.brideName}`,
        caption: 'Ảnh Bìa Thiệp Cưới',
        tag: 'Cover',
      });
    }
    if (data.groomImage) {
      list.push({
        url: data.groomImage,
        title: `Chú Rể — ${data.groomName || ''}`.trim(),
        caption: data.groomBio ? `"${data.groomBio}"` : 'The Groom',
        tag: 'The Groom',
      });
    }
    if (data.brideImage) {
      list.push({
        url: data.brideImage,
        title: `Cô Dâu — ${data.brideName || ''}`.trim(),
        caption: data.brideBio ? `"${data.brideBio}"` : 'The Bride',
        tag: 'The Bride',
      });
    }
    galleryItems.forEach((img, idx) => {
      list.push({
        url: img.url,
        title: `${data.groomName} & ${data.brideName}`,
        caption: img.caption || `Khoảnh khắc cưới #${idx + 1}`,
        tag: `Frame ${String(idx + 1).padStart(2, '0')}`,
      });
    });
    return list;
  }, [
    data.coverImage,
    data.groomImage,
    data.brideImage,
    data.groomName,
    data.brideName,
    data.groomBio,
    data.brideBio,
    galleryItems,
  ]);

  const openLightboxAtUrl = useCallback(
    (targetUrl: string) => {
      const foundIdx = allLightboxImages.findIndex((img) => img.url === targetUrl);
      setLightboxInitialIndex(foundIdx >= 0 ? foundIdx : 0);
      setIsLightboxOpen(true);
    },
    [allLightboxImages]
  );

  // Dual Groom & Bride Gift QR Resolution
  const groomQrUrl = useMemo(() => {
    if (data.bankQrImage?.trim()) return data.bankQrImage.trim();
    if (data.bankId && data.bankAccount) {
      return buildVietQrUrl({
        bankId: data.bankId,
        bankAccount: data.bankAccount,
        bankOwner: data.bankOwner,
        giftAmount: data.giftAmount,
        giftMessage: data.giftMessage,
      });
    }
    return null;
  }, [
    data.bankQrImage,
    data.bankId,
    data.bankAccount,
    data.bankOwner,
    data.giftAmount,
    data.giftMessage,
  ]);

  const brideQrUrl = useMemo(() => {
    if (data.brideBankQrImage?.trim()) return data.brideBankQrImage.trim();
    if (data.brideBankId && data.brideBankAccount) {
      return buildVietQrUrl({
        bankId: data.brideBankId,
        bankAccount: data.brideBankAccount,
        bankOwner: data.brideBankOwner,
        giftAmount: data.giftAmount,
        giftMessage: data.giftMessage,
      });
    }
    return null;
  }, [
    data.brideBankQrImage,
    data.brideBankId,
    data.brideBankAccount,
    data.brideBankOwner,
    data.giftAmount,
    data.giftMessage,
  ]);

  const hasGroomGift = Boolean(groomQrUrl || data.bankAccount?.trim() || data.bankInfoText?.trim());
  const hasBrideGift = Boolean(brideQrUrl || data.brideBankAccount?.trim());
  const hasAnyGift = hasGroomGift || hasBrideGift;

  useEffect(() => {
    if (!hasGroomGift && hasBrideGift) {
      setGiftTab('bride');
    } else {
      setGiftTab('groom');
    }
  }, [hasGroomGift, hasBrideGift]);

  const handleCopyAccount = (account: string, key: string) => {
    if (!account) return;
    navigator.clipboard?.writeText(account).catch(() => { });
    setCopiedAccountKey(key);
    setTimeout(() => setCopiedAccountKey(null), 2000);
  };

  // Editorial Date Display
  const editorialDateLine = useMemo(
    () => formatEditorialWeddingDate(data.ceremonyDate),
    [data.ceremonyDate]
  );

  // Device-aware Google Maps Directions & mobile-only Save to Calendar
  const { directionsUrl, travelMode, isMobileDevice, handleDirectionsClick } =
    useWeddingDirections({
      googleMapsUrl: data.googleMapsUrl,
      venueName: data.venueName,
      venueAddress: data.venueAddress,
    });

  // Presence flags (strict real data)
  const hasCoupleNames = Boolean(data.groomName?.trim() || data.brideName?.trim());
  const hasCeremonyDate = Boolean(data.ceremonyDate && String(data.ceremonyDate).trim());
  const hasParents = Boolean(data.groomParents?.trim() || data.brideParents?.trim());
  const hasPortraits = Boolean(
    data.groomImage?.trim() ||
    data.brideImage?.trim() ||
    data.groomBio?.trim() ||
    data.brideBio?.trim()
  );
  const hasStory = Boolean(data.storyText?.trim());
  const hasVenue = Boolean(data.venueName?.trim() || data.venueAddress?.trim());

  const handleEnvelopeOpen = () => {
    if (!isPreview) {
      startMusic();
    }
    setTimeout(() => {
      setIsOpenEnvelope(true);
      onEnvelopeClose?.();
    }, 1150);
  };

  const isShowcaseDemo = Boolean(
    data.isShowcase || data.slug?.startsWith('mau-thiep-')
  );

  const handleRsvpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestName.trim()) return;

    if (isPreview || isShowcaseDemo) {
      const mockId = `preview-${Date.now()}`;
      setRsvpsList((prev) => [
        {
          id: mockId,
          guestName: guestName.trim(),
          attendance,
          guestCount,
          side,
          wishMessage: wishMessage.trim() || undefined,
          createdAt: new Date(),
        },
        ...prev,
      ]);
      setNewlyAddedRsvpId(mockId);
      setRsvpSuccessMsg(
        isShowcaseDemo
          ? 'Cảm ơn bạn đã trải nghiệm gửi RSVP & lời chúc trên thiệp mẫu! (Chế độ xem mẫu — dữ liệu không lưu vào sổ khách thật)'
          : 'Cảm ơn bạn đã gửi xác nhận tham dự & lời chúc trân quý!'
      );
      setShowConfetti(true);
      setWishMessage('');
      return;
    }

    try {
      setIsSubmittingRsvp(true);
      setRsvpSuccessMsg('');
      const res = await fetch(`/api/invitations/${data.slug}/rsvp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName,
          attendance,
          guestCount,
          side,
          wishMessage,
        }),
      });
      const result = await res.json();
      if (result.success) {
        setRsvpSuccessMsg('Cảm ơn bạn đã gửi xác nhận tham dự & lời chúc trân quý!');
        setRsvpsList((prev) => [result.rsvp, ...prev]);
        setNewlyAddedRsvpId(result.rsvp.id);
        setShowConfetti(true);
        setWishMessage('');
      } else {
        alert(result.error || 'Có lỗi xảy ra khi gửi phản hồi RSVP');
      }
    } catch (err: any) {
      alert('Không thể kết nối đến máy chủ: ' + err.message);
    } finally {
      setIsSubmittingRsvp(false);
    }
  };

  const activeGiftSide = giftTab === 'bride' && hasBrideGift ? 'bride' : 'groom';
  const isCustomVariant = templateConfig.layoutVariant !== 'classic';

  return (
    <div
      className={`relative invitation-root ${isPreview && !isOpenEnvelope ? 'h-full overflow-hidden' : 'min-h-screen'
        } font-sans ${isShowcaseDemo && !isPreview ? 'pb-28' : 'pb-16'}`}
      data-inv-script={typography.fontOption.isScript ? 'true' : 'false'}
      style={
        {
          '--inv-accent': accentColor,
          ...typography.cssVariables,
          backgroundColor: palette.canvas,
          color: palette.ink,
        } as React.CSSProperties
      }
    >
      {/* Hidden HTML5 Audio element when custom MP3 URL is provided */}
      {hasCustomMusicUrl && (
        <audio ref={audioRef} src={data.musicUrl!} loop preload="metadata" />
      )}

      <AmbientParticles />

      <CelebrationConfetti
        active={showConfetti}
        onComplete={() => setShowConfetti(false)}
      />

      {/* ================================================================= */}
      {/* INTERACTIVE 3D WAX-SEAL ENVELOPE OPENING                          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {!isOpenEnvelope && (
          <WaxSealEnvelope
            groomName={data.groomName}
            brideName={data.brideName}
            guestName={resolvedGuestName}
            ceremonyDateText={
              data.ceremonyTimeText || editorialDateLine || formatDisplayDateVN(data.ceremonyDate)
            }
            coverImage={data.coverImage}
            palette={palette}
            accentColor={accentColor}
            isPreview={isPreview}
            onOpen={handleEnvelopeOpen}
            onDismissPreview={() => {
              setIsOpenEnvelope(true);
              onEnvelopeClose?.();
            }}
          />
        )}
      </AnimatePresence>

      {/* Top-Right Spinning Vinyl Music Disc Controller */}
      {isOpenEnvelope && (
        <SpinningVinylPlayer
          isPlaying={isMusicPlaying}
          onToggle={handleToggleMusic}
          position="top-right"
          isPreview={isPreview}
        />
      )}

      {/* ================================================================= */}
      {/* CHƯƠNG 1: BÌA THIỆP & CHỮ LỒNG MONOGRAM                           */}
      {/* ================================================================= */}
      {isCustomVariant ? (
        <BespokeCoverHero
          template={templateConfig}
          palette={palette}
          accentColor={accentColor}
          monogram={monogram}
          groomName={data.groomName}
          brideName={data.brideName}
          editorialDateLine={editorialDateLine || formatDisplayDateVN(data.ceremonyDate)}
          ceremonyTimeText={data.ceremonyTimeText}
          venueName={data.venueName}
          coverImage={data.coverImage}
          recipientName={resolvedGuestName}
          onOpenLightbox={openLightboxAtUrl}
        />
      ) : (
      <section className="relative pt-14 sm:pt-20 pb-16 px-5 sm:px-8 max-w-3xl mx-auto text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: LUXURY_EASE }}
          className="space-y-6"
        >
          {/* Monogram Medallion */}
          <div className="flex flex-col items-center gap-3">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center font-serif text-lg tracking-[0.14em]"
              style={{
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: accentColor,
              }}
            >
              {monogram}
            </div>
            <span
              className="text-[10px] sm:text-[11px] uppercase tracking-[0.28em] font-medium"
              style={{ color: accentColor }}
            >
              The Wedding Invitation
            </span>
          </div>

          {/* Display Serif Couple Names */}
          {hasCoupleNames && (
            <h1
              className="inv-couple-title font-serif font-normal text-4xl sm:text-5xl md:text-6xl leading-[1.12] tracking-tight"
              style={{ color: palette.ink }}
            >
              <span>{data.groomName}</span>
              {data.groomName && data.brideName && (
                <span
                  className="inv-ampersand inline-block mx-3 sm:mx-4"
                  style={{ color: accentColor }}
                >
                  &amp;
                </span>
              )}
              <span>{data.brideName}</span>
            </h1>
          )}

          {/* Editorial Date Line (SATURDAY • 12 . 12 . 2026) */}
          {hasCeremonyDate && (
            <div className="space-y-1.5">
              <p
                className="text-xs sm:text-sm font-mono uppercase tracking-[0.26em]"
                style={{ color: palette.muted }}
              >
                {editorialDateLine || formatDisplayDateVN(data.ceremonyDate)}
              </p>
              {data.ceremonyTimeText && (
                <p
                  className="font-serif italic text-sm sm:text-base"
                  style={{ color: accentColor }}
                >
                  {data.ceremonyTimeText}
                </p>
              )}
            </div>
          )}

          {/* Portrait-Safe Hero Cover Photo (Arch Editorial Frame, object-[50%_18%]) */}
          {data.coverImage && (
            <div className="pt-4">
              <button
                type="button"
                onClick={() => openLightboxAtUrl(data.coverImage)}
                aria-label="Xem toàn màn hình ảnh bìa thiệp cưới"
                className="group relative block w-full max-w-md mx-auto overflow-hidden rounded-t-[200px] rounded-b-xl p-2.5 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070]"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <div className="relative w-full aspect-[3/4] overflow-hidden rounded-t-[192px] rounded-b-lg">
                  <ProgressiveImage
                    src={data.coverImage}
                    alt={`${data.groomName} & ${data.brideName}`}
                    priority
                    className="w-full h-full"
                    imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes="(max-width: 640px) 92vw, 448px"
                  />
                  <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#12100E]/70 backdrop-blur-xs text-[10px] uppercase tracking-wider text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3 h-3" />
                    <span>Phóng to</span>
                  </span>
                </div>
              </button>
            </div>
          )}

          <div className="pt-2 flex justify-center">
            <ChevronDown
              className="w-5 h-5 opacity-55 motion-safe:animate-bounce"
              style={{ color: accentColor }}
            />
          </div>
        </motion.div>
      </section>
      )}

      {/* Template-Specific Editorial / Itinerary / Dresscode Chapter */}
      {isCustomVariant && (
        <BespokeSpecialSection
          template={templateConfig}
          palette={palette}
          accentColor={accentColor}
          ceremonyTimeText={data.ceremonyTimeText}
          venueName={data.venueName}
        />
      )}

      {/* ================================================================= */}
      {/* CHƯƠNG 2: LỜI NGỎ & GIA ĐÌNH HAI HỌ                               */}
      {/* ================================================================= */}
      <section className="max-w-2xl mx-auto px-5 sm:px-8 py-14 sm:py-20 text-center">
        <InvitationSectionReveal showGoldDivider>
          <span
            className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] font-medium block mb-2.5"
            style={{ color: accentColor }}
          >
            Trân Trọng Kính Mời
          </span>

          {resolvedGuestName && (
            <p
              className="font-serif italic text-xl sm:text-2xl mb-3"
              style={{ color: accentColor }}
            >
              {resolvedGuestName}
            </p>
          )}

          <h2
            className="font-serif text-2xl sm:text-4xl font-normal leading-tight mb-4"
            style={{ color: palette.ink }}
          >
            Đến Chung Vui Lễ Thành Hôn
          </h2>

          <p
            className="text-sm sm:text-[15px] leading-[1.85] font-light max-w-[52ch] mx-auto"
            style={{ color: palette.muted }}
          >
            Sự hiện diện và lời chúc phúc của Quý vị là niềm vinh hạnh lớn lao, góp phần làm nên khoảnh khắc khởi đầu trọn vẹn cho hành trình mới của hai chúng con.
          </p>
        </InvitationSectionReveal>

        {/* Balanced 2-Column Family Block (Nhà Trai — Nhà Gái) */}
        {hasParents && (
          <InvitationSectionReveal delay={120}>
            <div
              className="mt-10 py-8 grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-0 relative"
              style={{
                borderTop: `1px solid ${palette.border}`,
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              {/* Center vertical hairline on sm+ */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute left-1/2 top-6 bottom-6 w-px -translate-x-1/2"
                style={{ backgroundColor: palette.border }}
              />

              <div className="sm:px-6 space-y-2">
                <div
                  className="text-[11px] uppercase tracking-[0.24em] font-semibold"
                  style={{ color: accentColor }}
                >
                  Nhà Trai
                </div>
                <div
                  className="font-serif text-sm sm:text-base leading-relaxed whitespace-pre-line"
                  style={{ color: palette.ink }}
                >
                  {data.groomParents || 'Gia đình Nhà Trai'}
                </div>
                {data.groomName && (
                  <div
                    className="pt-1 text-xs italic font-serif"
                    style={{ color: palette.muted }}
                  >
                    Chú rể: {data.groomName}
                  </div>
                )}
              </div>

              <div className="sm:px-6 space-y-2">
                <div
                  className="text-[11px] uppercase tracking-[0.24em] font-semibold"
                  style={{ color: accentColor }}
                >
                  Nhà Gái
                </div>
                <div
                  className="font-serif text-sm sm:text-base leading-relaxed whitespace-pre-line"
                  style={{ color: palette.ink }}
                >
                  {data.brideParents || 'Gia đình Nhà Gái'}
                </div>
                {data.brideName && (
                  <div
                    className="pt-1 text-xs italic font-serif"
                    style={{ color: palette.muted }}
                  >
                    Cô dâu: {data.brideName}
                  </div>
                )}
              </div>
            </div>
          </InvitationSectionReveal>
        )}

        {/* Groom & Bride Portraits (Strict Portrait-Safe object-[50%_18%]) */}
        {hasPortraits && (
          <div ref={portraitsRef} className="mt-14 overflow-x-hidden">
            <span
              className="text-[10px] uppercase tracking-[0.26em] font-medium block mb-2"
              style={{ color: accentColor }}
            >
              The Couple             </span>
            <h3
              className="font-serif text-2xl sm:text-3xl font-normal mb-8"
              style={{ color: palette.ink }}
            >
              Chú Rể &amp; Cô Dâu
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 text-left">
              {/* Groom Card */}
              <div
                className={`rounded-xl p-5 space-y-4 transition-all duration-1000 ease-[cubic-bezier(0.22,1,0.36,1)] ${portraitsInView ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-10'
                  }`}
                style={{
                  backgroundColor: palette.card,
                  border: `1px solid ${palette.border}`,
                }}
              >
                {data.groomImage && (
                  <button
                    type="button"
                    onClick={() => openLightboxAtUrl(data.groomImage!)}
                    className="group relative block w-full aspect-[3/4] rounded-lg overflow-hidden cursor-zoom-in"
                    style={{ border: `1px solid ${palette.border}` }}
                  >
                    <ProgressiveImage
                      src={data.groomImage}
                      alt={`Chú Rể ${data.groomName}`}
                      className="w-full h-full"
                      imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 group-hover:scale-[1.03]"
                      sizes="(max-width: 640px) 88vw, 300px"
                    />
                  </button>
                )}
                <div>
                  <span
                    className="text-[10px] uppercase tracking-[0.24em] font-medium block"
                    style={{ color: accentColor }}
                  >
                    The Groom
                  </span>
                  <h4
                    className="font-serif text-2xl font-normal mt-0.5"
                    style={{ color: palette.ink }}
                  >
                    {data.groomName}
                  </h4>
                  {data.groomBio && (
                    <p
                      className="text-xs sm:text-[13px] italic leading-relaxed mt-2"
                      style={{ color: palette.muted }}
                    >
                      &ldquo;{data.groomBio}&rdquo;
                    </p>
                  )}
                </div>
              </div>

              {/* Bride Card */}
              <div
                className={`rounded-xl p-5 space-y-4 sm:mt-8 transition-all duration-1000 delay-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${portraitsInView ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-10'
                  }`}
                style={{
                  backgroundColor: palette.card,
                  border: `1px solid ${palette.border}`,
                }}
              >
                {data.brideImage && (
                  <button
                    type="button"
                    onClick={() => openLightboxAtUrl(data.brideImage!)}
                    className="group relative block w-full aspect-[3/4] rounded-lg overflow-hidden cursor-zoom-in"
                    style={{ border: `1px solid ${palette.border}` }}
                  >
                    <ProgressiveImage
                      src={data.brideImage}
                      alt={`Cô Dâu ${data.brideName}`}
                      className="w-full h-full"
                      imageClassName="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 group-hover:scale-[1.03]"
                      sizes="(max-width: 640px) 88vw, 300px"
                    />
                  </button>
                )}
                <div>
                  <span
                    className="text-[10px] uppercase tracking-[0.24em] font-medium block"
                    style={{ color: accentColor }}
                  >
                    The Bride
                  </span>
                  <h4
                    className="font-serif text-2xl font-normal mt-0.5"
                    style={{ color: palette.ink }}
                  >
                    {data.brideName}
                  </h4>
                  {data.brideBio && (
                    <p
                      className="text-xs sm:text-[13px] italic leading-relaxed mt-2"
                      style={{ color: palette.muted }}
                    >
                      &ldquo;{data.brideBio}&rdquo;
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Love Story Note */}
        {hasStory && (
          <InvitationSectionReveal delay={180} showGoldDivider>
            <div
              className="mt-14 rounded-xl p-7 sm:p-10 text-center space-y-3"
              style={{
                backgroundColor: palette.surface,
                border: `1px solid ${palette.border}`,
              }}
            >
              <span
                className="text-[10px] uppercase tracking-[0.26em] font-medium block"
                style={{ color: accentColor }}
              >
                Our Love Story               </span>
              {data.storyTitle && (
                <h3
                  className="font-serif italic text-xl sm:text-2xl font-normal"
                  style={{ color: palette.ink }}
                >
                  &ldquo;{data.storyTitle}&rdquo;
                </h3>
              )}
              <p
                className="text-sm sm:text-[15px] leading-[1.85] font-light whitespace-pre-line max-w-[54ch] mx-auto"
                style={{ color: palette.muted }}
              >
                {data.storyText}
              </p>
            </div>
          </InvitationSectionReveal>
        )}
      </section>

      {/* ================================================================= */}
      {/* CHƯƠNG 3: ĐỒNG HỒ ĐẾM NGƯỢC (MINIMALIST COUNTDOWN & CALENDAR)     */}
      {/* ================================================================= */}
      {hasCeremonyDate && (
        <section className="max-w-2xl mx-auto px-5 sm:px-8 py-10 text-center space-y-6">
          <InvitationSectionReveal showGoldDivider>
            <SaveTheDateCalendar
              ceremonyDate={data.ceremonyDate}
              themeColor={accentColor}
              isDark={palette.isDark}
            />
          </InvitationSectionReveal>

          <InvitationSectionReveal delay={120}>
            <AnimatedCountdown
              ceremonyDate={data.ceremonyDate}
              isDark={palette.isDark}
            />
          </InvitationSectionReveal>
        </section>
      )}

      {/* ================================================================= */}
      {/* CHƯƠNG 4: BỘ ẢNH KỶ NIỆM (EDITORIAL LOOKBOOK MINI-GALLERY)        */}
      {/* ================================================================= */}
      {galleryItems.length > 0 && isCustomVariant ? (
        <BespokeGallerySection
          template={templateConfig}
          palette={palette}
          accentColor={accentColor}
          groomName={data.groomName}
          brideName={data.brideName}
          editorialDateLine={editorialDateLine || formatDisplayDateVN(data.ceremonyDate)}
          galleryItems={galleryItems}
          onOpenLightbox={openLightboxAtUrl}
        />
      ) : galleryItems.length > 0 && (
        <section className="max-w-3xl mx-auto px-5 sm:px-8 py-14 sm:py-20">
          <InvitationSectionReveal showGoldDivider>
            <div className="text-center mb-10 space-y-2">
              <span
                className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] font-medium block"
                style={{ color: accentColor }}
              >
                Wedding Lookbook               </span>
              <h3
                className="font-serif text-2xl sm:text-4xl font-normal"
                style={{ color: palette.ink }}
              >
                Khoảnh Khắc Hạnh Phúc
              </h3>
              <p
                className="text-xs font-serif italic"
                style={{ color: palette.muted }}
              >
                Chạm vào từng bức ảnh để thưởng lãm toàn màn hình
              </p>
            </div>
          </InvitationSectionReveal>

          <div className="space-y-5 sm:space-y-8">
            {galleryRows.map((row, rowIdx) => {
              if (row.type === 'wide') {
                return (
                  <motion.figure
                    key={row.item.id || `wide-${rowIdx}`}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={LUXURY_VIEWPORT}
                    transition={{ duration: 0.7, ease: LUXURY_EASE }}
                    className="group relative"
                  >
                    <button
                      type="button"
                      onClick={() => openLightboxAtUrl(row.item.url)}
                      className="block w-full overflow-hidden rounded-sm cursor-zoom-in relative"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      <img
                        src={row.item.url}
                        alt={
                          row.item.caption ||
                          `${data.groomName} & ${data.brideName} — Khung hình #${row.index + 1}`
                        }
                        width={row.item.width || undefined}
                        height={row.item.height || undefined}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-auto block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
                      />
                      <span className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#12100E]/70 backdrop-blur-xs text-[10px] uppercase tracking-wider text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="w-3 h-3" />
                        <span>Xem lớn</span>
                      </span>
                    </button>
                    {row.item.caption && (
                      <figcaption
                        className="mt-2.5 text-center font-serif italic text-xs"
                        style={{ color: palette.muted }}
                      >
                        {row.item.caption}
                      </figcaption>
                    )}
                  </motion.figure>
                );
              }

              return (
                <div
                  key={`pair-${rowIdx}`}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-7 items-start"
                >
                  {row.items.map((entry, colIdx) => (
                    <motion.figure
                      key={entry.item.id || `pair-${rowIdx}-${colIdx}`}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={LUXURY_VIEWPORT}
                      transition={{
                        duration: 0.7,
                        delay: colIdx * 0.08,
                        ease: LUXURY_EASE,
                      }}
                      className="group relative"
                    >
                      <button
                        type="button"
                        onClick={() => openLightboxAtUrl(entry.item.url)}
                        className="block w-full overflow-hidden rounded-sm cursor-zoom-in relative"
                        style={{
                          backgroundColor: palette.surface,
                          border: `1px solid ${palette.border}`,
                        }}
                      >
                        <img
                          src={entry.item.url}
                          alt={
                            entry.item.caption ||
                            `${data.groomName} & ${data.brideName} — Khung hình #${entry.index + 1}`
                          }
                          width={entry.item.width || undefined}
                          height={entry.item.height || undefined}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-auto block transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
                        />
                        <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#12100E]/70 backdrop-blur-xs text-[10px] text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 className="w-3 h-3" />
                        </span>
                      </button>
                      {entry.item.caption && (
                        <figcaption
                          className="mt-2 text-center font-serif italic text-xs"
                          style={{ color: palette.muted }}
                        >
                          {entry.item.caption}
                        </figcaption>
                      )}
                    </motion.figure>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* CHƯƠNG 5: THỜI GIAN, ĐỊA ĐIỂM, GOOGLE MAPS & LƯU LỊCH (.ICS)      */}
      {/* ================================================================= */}
      {hasVenue && (
        <section className="max-w-2xl mx-auto px-5 sm:px-8 py-14 sm:py-20 text-center">
          <InvitationSectionReveal showGoldDivider>
            <div
              className="rounded-xl p-7 sm:p-11 space-y-6"
              style={{
                backgroundColor: palette.card,
                border: `1px solid ${palette.border}`,
              }}
            >
              <span
                className="text-[10px] sm:text-[11px] uppercase tracking-[0.26em] font-medium block"
                style={{ color: accentColor }}
              >
                Wedding Ceremony &amp; Reception               </span>

              <h3
                className="font-serif text-2xl sm:text-3xl font-normal"
                style={{ color: palette.ink }}
              >
                Thời Gian &amp; Địa Điểm Tổ Chức
              </h3>

              {/* Time */}
              {(data.ceremonyTimeText || hasCeremonyDate) && (
                <div
                  className="py-5 space-y-1.5"
                  style={{
                    borderTop: `1px solid ${palette.border}`,
                    borderBottom: `1px solid ${palette.border}`,
                  }}
                >
                  <Clock
                    className="w-4 h-4 mx-auto mb-1.5"
                    style={{ color: accentColor }}
                  />
                  <div
                    className="font-serif text-lg sm:text-xl"
                    style={{ color: palette.ink }}
                  >
                    {data.ceremonyTimeText || formatDisplayDateVN(data.ceremonyDate)}
                  </div>
                  {editorialDateLine && (
                    <div
                      className="text-[11px] font-mono uppercase tracking-[0.2em]"
                      style={{ color: palette.muted }}
                    >
                      {editorialDateLine}
                    </div>
                  )}
                </div>
              )}

              {/* Venue */}
              <div className="space-y-2">
                <MapPin
                  className="w-4 h-4 mx-auto"
                  style={{ color: accentColor }}
                />
                {data.venueName && (
                  <div
                    className="font-serif text-xl sm:text-2xl font-medium"
                    style={{ color: palette.ink }}
                  >
                    {data.venueName}
                  </div>
                )}
                {data.venueAddress && (
                  <p
                    className="text-sm leading-relaxed max-w-md mx-auto font-light"
                    style={{ color: palette.muted }}
                  >
                    {data.venueAddress}
                  </p>
                )}
              </div>

              {/* 1-Tap Actions: Google Maps + Save to Calendar (.ics on mobile phones only) */}
              {(directionsUrl || (hasCeremonyDate && isMobileDevice)) && (
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                  {directionsUrl && (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={handleDirectionsClick}
                      aria-label={
                        travelMode === 'two-wheeler'
                          ? 'Chỉ đường Google Maps bằng xe máy'
                          : 'Chỉ đường Google Maps bằng ô tô'
                      }
                      title={
                        travelMode === 'two-wheeler'
                          ? 'Mở chỉ đường Google Maps (Xe máy)'
                          : 'Mở chỉ đường Google Maps (Ô tô)'
                      }
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs uppercase tracking-[0.16em] font-medium transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: accentColor,
                        color: palette.isDark ? '#161412' : '#FAF7F2',
                      }}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Chỉ Đường Google Maps</span>
                    </a>
                  )}

                  {hasCeremonyDate && isMobileDevice && (
                    <button
                      type="button"
                      onClick={() =>
                        downloadWeddingIcs({
                          groomName: data.groomName,
                          brideName: data.brideName,
                          ceremonyDate: data.ceremonyDate,
                          venueName: data.venueName,
                          venueAddress: data.venueAddress,
                          slug: data.slug,
                        })
                      }
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full text-xs uppercase tracking-[0.16em] font-medium transition-colors cursor-pointer"
                      style={{
                        border: `1px solid ${palette.border}`,
                        color: palette.ink,
                        backgroundColor: palette.surface,
                      }}
                    >
                      <CalendarPlus className="w-3.5 h-3.5" style={{ color: accentColor }} />
                      <span>Lưu Vào Lịch (.ics)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </InvitationSectionReveal>
        </section>
      )}

      {/* ================================================================= */}
      {/* CHƯƠNG 6: XÁC NHẬN THAM DỰ (RSVP) & SỔ LƯU BÚT LỜI CHÚC           */}
      {/* ================================================================= */}
      <section className="max-w-xl mx-auto px-5 sm:px-8 py-14">
        <InvitationSectionReveal showGoldDivider>
          <div
            className="rounded-xl p-6 sm:p-10 space-y-6"
            style={{
              backgroundColor: palette.card,
              border: `1px solid ${palette.border}`,
            }}
          >
            <div className="text-center space-y-2">
              <Heart
                className="w-5 h-5 mx-auto"
                style={{ color: accentColor, fill: `${accentColor}26` }}
              />
              <span
                className="text-[10px] uppercase tracking-[0.26em] font-medium block"
                style={{ color: accentColor }}
              >
                R.S.V.P &amp; Guestbook               </span>
              <h3
                className="font-serif text-2xl sm:text-3xl font-normal"
                style={{ color: palette.ink }}
              >
                Xác Nhận Tham Dự &amp; Lời Chúc
              </h3>
              <p
                className="text-xs sm:text-sm font-light leading-relaxed"
                style={{ color: palette.muted }}
              >
                Xin vui lòng xác nhận sự hiện diện để gia đình chuẩn bị đón tiếp chu đáo nhất.
              </p>
            </div>

            {rsvpSuccessMsg ? (
              <div
                className="p-5 rounded-xl text-center space-y-2"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                }}
              >
                <CheckCircle2
                  className="w-7 h-7 mx-auto"
                  style={{ color: accentColor }}
                />
                <p
                  className="text-sm font-medium leading-relaxed"
                  style={{ color: palette.ink }}
                >
                  {rsvpSuccessMsg}
                </p>
                <button
                  type="button"
                  onClick={() => setRsvpSuccessMsg('')}
                  className="text-xs underline underline-offset-4 opacity-80 hover:opacity-100 cursor-pointer"
                  style={{ color: accentColor }}
                >
                  Gửi thêm lời chúc khác
                </button>
              </div>
            ) : (
              <form onSubmit={handleRsvpSubmit} className="space-y-4">
                <div>
                  <label
                    className="block text-[11px] uppercase tracking-[0.14em] font-medium mb-1.5"
                    style={{ color: palette.muted }}
                  >
                    Tên Quý Khách / Gia Đình *
                  </label>
                  <input
                    type="text"
                    required
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="VD: Anh Minh & Gia Đình"
                    className="w-full h-11 px-3.5 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      color: palette.ink,
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      className="block text-[11px] uppercase tracking-[0.14em] font-medium mb-1.5"
                      style={{ color: palette.muted }}
                    >
                      Tham Dự?
                    </label>
                    <select
                      value={attendance}
                      onChange={(e) =>
                        setAttendance(e.target.value as 'ATTENDING' | 'DECLINED')
                      }
                      className="w-full h-11 px-3 rounded-lg text-sm focus:outline-none"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        color: palette.ink,
                      }}
                    >
                      <option value="ATTENDING">Sẽ tham dự</option>
                      <option value="DECLINED">Xin phép vắng mặt</option>
                    </select>
                  </div>

                  <div>
                    <label
                      className="block text-[11px] uppercase tracking-[0.14em] font-medium mb-1.5"
                      style={{ color: palette.muted }}
                    >
                      Số Người Đi Cùng
                    </label>
                    <select
                      value={guestCount}
                      disabled={attendance === 'DECLINED'}
                      onChange={(e) => setGuestCount(Number(e.target.value))}
                      className="w-full h-11 px-3 rounded-lg text-sm focus:outline-none disabled:opacity-45"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        color: palette.ink,
                      }}
                    >
                      <option value={1}>1 người</option>
                      <option value={2}>2 người</option>
                      <option value={3}>3 người</option>
                      <option value={4}>4 người</option>
                      <option value={5}>5 người</option>
                      <option value={6}>6 người (Gia đình)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    className="block text-[11px] uppercase tracking-[0.14em] font-medium mb-1.5"
                    style={{ color: palette.muted }}
                  >
                    Khách Mời Phía
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'GROOM', label: 'Nhà Trai' },
                        { id: 'BRIDE', label: 'Nhà Gái' },
                        { id: 'BOTH', label: 'Cả Hai' },
                      ] as const
                    ).map((opt) => {
                      const active = side === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSide(opt.id)}
                          className="h-9 rounded-lg text-xs font-medium transition-colors cursor-pointer"
                          style={
                            active
                              ? {
                                backgroundColor: accentColor,
                                color: palette.isDark ? '#161412' : '#FAF7F2',
                                border: `1px solid ${accentColor}`,
                              }
                              : {
                                backgroundColor: palette.surface,
                                color: palette.ink,
                                border: `1px solid ${palette.border}`,
                              }
                          }
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label
                    className="block text-[11px] uppercase tracking-[0.14em] font-medium mb-1.5"
                    style={{ color: palette.muted }}
                  >
                    Lời Chúc Phúc / Ghi Chú (Ăn chay, dị ứng...)
                  </label>
                  <textarea
                    rows={3}
                    value={wishMessage}
                    onChange={(e) => setWishMessage(e.target.value)}
                    placeholder="Gửi lời chúc tốt đẹp nhất tới hai bạn..."
                    className="w-full p-3 rounded-lg text-sm focus:outline-none"
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      color: palette.ink,
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingRsvp}
                  className="w-full h-11 rounded-full text-xs uppercase tracking-[0.18em] font-medium flex items-center justify-center gap-2 transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundColor: accentColor,
                    color: palette.isDark ? '#161412' : '#FAF7F2',
                  }}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {isSubmittingRsvp ? 'Đang gửi...' : 'Gửi Xác Nhận & Lời Chúc'}
                  </span>
                </button>
              </form>
            )}

            {/* Guestbook Wall */}
            {rsvpsList.length > 0 && (
              <div
                className="pt-6 space-y-3"
                style={{ borderTop: `1px solid ${palette.border}` }}
              >
                <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.18em]">
                  <span style={{ color: palette.ink }}>Sổ Lưu Bút Lời Chúc</span>
                  <span className="font-mono" style={{ color: accentColor }}>
                    {rsvpsList.length} lời chúc
                  </span>
                </div>

                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {rsvpsList.map((item) => {
                    const isNew = item.id === newlyAddedRsvpId;
                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-lg text-xs space-y-1"
                        style={{
                          backgroundColor: palette.surface,
                          border: isNew
                            ? `1px solid ${accentColor}`
                            : `1px solid ${palette.border}`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-medium"
                            style={{ color: palette.ink }}
                          >
                            {item.guestName}
                          </span>
                          <span
                            className="text-[10px] opacity-75"
                            style={{ color: palette.muted }}
                          >
                            {item.attendance === 'ATTENDING'
                              ? `Tham dự (${item.guestCount || 1})`
                              : 'Gửi lời chúc'}
                          </span>
                        </div>
                        {item.wishMessage && (
                          <p
                            className="font-serif italic text-[13px] leading-relaxed"
                            style={{ color: palette.muted }}
                          >
                            &ldquo;{item.wishMessage}&rdquo;
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </InvitationSectionReveal>
      </section>

      {/* ================================================================= */}
      {/* CHƯƠNG 7: HỘP MỪNG CƯỚI TINH TẾ (DISCRETE GIFT BOX BUTTON/MODAL)  */}
      {/* ================================================================= */}
      {hasAnyGift && (
        <section className="max-w-xl mx-auto px-5 sm:px-8 pt-4 pb-12 text-center">
          <InvitationSectionReveal>
            <div
              className="rounded-xl p-7 sm:p-9 space-y-4"
              style={{
                backgroundColor: palette.surface,
                border: `1px solid ${palette.border}`,
              }}
            >
              <span
                className="text-[10px] uppercase tracking-[0.26em] font-medium block"
                style={{ color: accentColor }}
              >
                Wedding Gift Box               </span>
              <p
                className="font-serif italic text-sm sm:text-base leading-relaxed max-w-sm mx-auto"
                style={{ color: palette.muted }}
              >
                Sự hiện diện của Quý vị là món quà trân quý nhất. Nếu không thể trực tiếp chung vui, Quý vị có thể gửi lời chúc phúc tới đôi trẻ tại đây.
              </p>
              <button
                type="button"
                onClick={() => setShowGiftModal(true)}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full text-xs uppercase tracking-[0.18em] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                style={{
                  border: `1px solid ${accentColor}`,
                  color: accentColor,
                  backgroundColor: palette.card,
                }}
              >
                <QrCode className="w-4 h-4" />
                <span>Gửi Mừng Cưới</span>
              </button>
            </div>
          </InvitationSectionReveal>
        </section>
      )}

      {/* Discrete Gift Box Modal (Supports Groom & Bride QR Tabs + 1-Click Copy STK) */}
      <AnimatePresence>
        {showGiftModal && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: LUXURY_EASE }}
            onClick={() => setShowGiftModal(false)}
            className={`${isPreview ? 'absolute inset-0 z-50' : 'fixed inset-0 z-50'
              } flex items-center justify-center p-4 bg-[#12100E]/85 backdrop-blur-md`}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.35, ease: LUXURY_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl p-6 text-center max-h-[90vh] overflow-y-auto space-y-4 relative"
              style={{
                backgroundColor: palette.card,
                border: `1px solid ${palette.border}`,
                color: palette.ink,
              }}
            >
              <button
                type="button"
                onClick={() => setShowGiftModal(false)}
                aria-label="Đóng hộp mừng cưới"
                className="absolute top-4 right-4 p-1.5 rounded-full opacity-70 hover:opacity-100 cursor-pointer"
                style={{ color: palette.ink }}
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-1">
                <span
                  className="text-[10px] uppercase tracking-[0.24em] font-medium block"
                  style={{ color: accentColor }}
                >
                  Hộp Mừng Cưới                 </span>
                <h4
                  className="font-serif text-xl font-normal"
                  style={{ color: palette.ink }}
                >
                  Gửi Lời Chúc Phúc
                </h4>
              </div>

              {/* Dual Side Tabs when BOTH Groom and Bride accounts exist */}
              {hasGroomGift && hasBrideGift && (
                <div
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-full text-xs"
                  style={{
                    backgroundColor: palette.surface,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setGiftTab('groom')}
                    className="py-1.5 rounded-full font-medium transition-colors cursor-pointer"
                    style={
                      activeGiftSide === 'groom'
                        ? {
                          backgroundColor: accentColor,
                          color: palette.isDark ? '#161412' : '#FAF7F2',
                        }
                        : { color: palette.muted }
                    }
                  >
                    Mừng Chú Rể
                  </button>
                  <button
                    type="button"
                    onClick={() => setGiftTab('bride')}
                    className="py-1.5 rounded-full font-medium transition-colors cursor-pointer"
                    style={
                      activeGiftSide === 'bride'
                        ? {
                          backgroundColor: accentColor,
                          color: palette.isDark ? '#161412' : '#FAF7F2',
                        }
                        : { color: palette.muted }
                    }
                  >
                    Mừng Cô Dâu
                  </button>
                </div>
              )}

              {/* Active QR Display */}
              {activeGiftSide === 'groom' ? (
                <div className="space-y-3">
                  {groomQrUrl && (
                    <div className="w-52 h-52 mx-auto rounded-xl overflow-hidden bg-white p-2 border border-stone-200">
                      <img
                        src={groomQrUrl}
                        alt="Mã QR Mừng Cưới Chú Rể"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  {(data.bankId || data.bankAccount || data.bankOwner) && (
                    <div
                      className="rounded-xl p-3.5 text-left text-xs space-y-2"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      {data.bankId && (
                        <div className="flex justify-between gap-2">
                          <span style={{ color: palette.muted }}>Ngân hàng:</span>
                          <span className="font-medium" style={{ color: palette.ink }}>
                            {VIETQR_BANKS.find((b) => b.id === data.bankId)?.shortName ||
                              data.bankId}
                          </span>
                        </div>
                      )}
                      {data.bankAccount && (
                        <div className="flex items-center justify-between gap-2">
                          <span style={{ color: palette.muted }}>Số tài khoản:</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono font-semibold"
                              style={{ color: palette.ink }}
                            >
                              {data.bankAccount}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyAccount(data.bankAccount!, 'groom-acc')
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer"
                              style={{
                                backgroundColor: `${accentColor}22`,
                                color: accentColor,
                              }}
                            >
                              {copiedAccountKey === 'groom-acc' ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                      {data.bankOwner && (
                        <div className="flex justify-between gap-2">
                          <span style={{ color: palette.muted }}>Chủ tài khoản:</span>
                          <span
                            className="font-medium uppercase"
                            style={{ color: palette.ink }}
                          >
                            {data.bankOwner}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {data.bankInfoText && (
                    <div
                      className="rounded-xl p-3 text-xs font-mono leading-relaxed whitespace-pre-line"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        color: palette.ink,
                      }}
                    >
                      {data.bankInfoText}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {brideQrUrl && (
                    <div className="w-52 h-52 mx-auto rounded-xl overflow-hidden bg-white p-2 border border-stone-200">
                      <img
                        src={brideQrUrl}
                        alt="Mã QR Mừng Cưới Cô Dâu"
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}

                  {(data.brideBankId || data.brideBankAccount || data.brideBankOwner) && (
                    <div
                      className="rounded-xl p-3.5 text-left text-xs space-y-2"
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                      }}
                    >
                      {data.brideBankId && (
                        <div className="flex justify-between gap-2">
                          <span style={{ color: palette.muted }}>Ngân hàng:</span>
                          <span className="font-medium" style={{ color: palette.ink }}>
                            {VIETQR_BANKS.find((b) => b.id === data.brideBankId)
                              ?.shortName || data.brideBankId}
                          </span>
                        </div>
                      )}
                      {data.brideBankAccount && (
                        <div className="flex items-center justify-between gap-2">
                          <span style={{ color: palette.muted }}>Số tài khoản:</span>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="font-mono font-semibold"
                              style={{ color: palette.ink }}
                            >
                              {data.brideBankAccount}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyAccount(data.brideBankAccount!, 'bride-acc')
                              }
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer"
                              style={{
                                backgroundColor: `${accentColor}22`,
                                color: accentColor,
                              }}
                            >
                              {copiedAccountKey === 'bride-acc' ? (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Đã chép</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                      {data.brideBankOwner && (
                        <div className="flex justify-between gap-2">
                          <span style={{ color: palette.muted }}>Chủ tài khoản:</span>
                          <span
                            className="font-medium uppercase"
                            style={{ color: palette.ink }}
                          >
                            {data.brideBankOwner}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGiftModal(false)}
                className="w-full h-10 rounded-full text-xs uppercase tracking-[0.16em] font-medium cursor-pointer"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                  color: palette.ink,
                }}
              >
                Đóng Cửa Sổ
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* PLUSMOMENTS BRAND SIGNATURE FOOTER                                */}
      {/* ================================================================= */}
      <footer className="max-w-xl mx-auto px-5 pt-8 pb-6 text-center space-y-3">
        <div
          className="w-12 h-px mx-auto opacity-50"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />

        <p className="text-[11px] sm:text-xs font-serif tracking-wide">
          <Link
            href="https://plusmoments.vn"
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-80 hover:opacity-100 transition-opacity"
            style={{ color: palette.muted }}
          >
            Crafted with love by{' '}
            <span
              className="font-medium underline underline-offset-4"
              style={{ color: accentColor }}
            >
              PlusMoments — Wedding Pictures &amp; Films
            </span>
          </Link>
        </p>

        {!isPreview && (
          <div className="flex items-center justify-center gap-4 text-[11px]">
            <Link
              href="/thiep-cuoi-online"
              className="opacity-65 hover:opacity-100 transition-opacity"
              style={{ color: palette.muted }}
            >
              Khám phá Thiệp Bespoke
            </Link>
            <span className="opacity-30" style={{ color: palette.muted }}>
              •
            </span>
            <button
              type="button"
              onClick={() => setIsPinModalOpen(true)}
              className="opacity-65 hover:opacity-100 transition-opacity cursor-pointer"
              style={{ color: palette.muted }}
            >
              Chỉnh sửa thiệp (PIN)
            </button>
          </div>
        )}
      </footer>

      {/* Fullscreen Lightbox */}
      <FullscreenImageLightbox
        isOpen={isLightboxOpen}
        onClose={() => setIsLightboxOpen(false)}
        images={allLightboxImages}
        initialIndex={lightboxInitialIndex}
        themeColor={accentColor}
      />

      {/* Quick PIN Modal for Couple */}
      {!isPreview && (
        <CustomerPinModal
          isOpen={isPinModalOpen}
          onClose={() => setIsPinModalOpen(false)}
          defaultSlug={data.slug}
        />
      )}

      {/* Showcase Mode Floating Bar (Only on Demo Showcase Invitations) */}
      {isShowcaseDemo && !isPreview && (
        <ShowcaseModeFloatingBar
          templateId={templateConfig.id}
          templateName={templateConfig.name}
        />
      )}

      {/* Typography Fonts */}
      <link
        rel="stylesheet"
        href={INVITATION_GOOGLE_FONTS_HREF}
      />

      <style jsx global>{`
        .invitation-root .font-serif {
          font-family: var(--inv-font-serif, 'Cormorant Garamond', Georgia, serif) !important;
        }
        .invitation-root .inv-ampersand {
          font-family: var(--inv-font-ampersand, 'Cormorant Garamond', Georgia, serif) !important;
          font-style: var(--inv-ampersand-style, italic) !important;
          font-weight: var(--inv-ampersand-weight, 400) !important;
          font-size: calc(1em * var(--inv-ampersand-scale, 1.08));
          line-height: 0.85;
          text-transform: none !important;
          letter-spacing: 0 !important;
          vertical-align: -0.02em;
        }
        .invitation-root[data-inv-script='true'] .inv-couple-title {
          text-transform: none !important;
          letter-spacing: 0.01em !important;
          font-style: normal !important;
        }
      `}</style>
    </div>
  );
}
