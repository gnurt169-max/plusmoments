'use client';

import React, { useRef } from 'react';
import {
  motion,
  useScroll,
  useSpring,
  useMotionValue,
  useReducedMotion,
} from 'framer-motion';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';

/**
 * 2px Champagne Gold (#A68256) reading/scroll progress bar docked along bottom of Header.
 * Powered by GPU-only scaleX with spring smoothing.
 */
export function ChampagneScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 130,
    damping: 26,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX, transformOrigin: '0% 50%' }}
      className="absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#A68256] via-[#C5A070] to-[#A68256] pointer-events-none z-50"
    />
  );
}

/**
 * Cinematic Curtain Image Reveal:
 * clip-path curtain unveil + soft inner scale(1.08 -> 1) over 1.1s Expo Out.
 */
export function CinematicCurtainReveal({
  children,
  delay = 0,
  className = '',
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ clipPath: 'inset(10% 0% 0% 0%)', opacity: 0.01 }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
      viewport={LUXURY_VIEWPORT}
      transition={{ duration: 1.1, delay, ease: LUXURY_EASE }}
      className={`overflow-hidden ${className}`}
    >
      <motion.div
        initial={{ scale: 1.08 }}
        whileInView={{ scale: 1 }}
        viewport={LUXURY_VIEWPORT}
        transition={{ duration: 1.1, delay, ease: LUXURY_EASE }}
        className="w-full h-full will-change-transform"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/**
 * Editorial Line Reveal for Serif Titles:
 * Each line slides up from translateY(100%) inside an overflow-hidden mask with 0.08s stagger.
 * SSR-friendly: text stays directly in the semantic heading DOM.
 */
export function EditorialLineReveal({
  lines,
  className = '',
  lineClassName = '',
  delay = 0,
  immediate = false,
}: {
  lines: React.ReactNode[];
  className?: string;
  lineClassName?: string;
  delay?: number;
  immediate?: boolean;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <span className={className}>
      {lines.map((line, index) => (
        <span key={index} className={`block overflow-hidden ${lineClassName}`}>
          {prefersReduced ? (
            <span className="block">{line}</span>
          ) : immediate ? (
            <motion.span
              className="block will-change-transform"
              initial={{ y: '100%', opacity: 0.01 }}
              animate={{ y: '0%', opacity: 1 }}
              transition={{
                duration: 0.85,
                delay: delay + index * 0.08,
                ease: LUXURY_EASE,
              }}
            >
              {line}
            </motion.span>
          ) : (
            <motion.span
              className="block will-change-transform"
              initial={{ y: '100%', opacity: 0.01 }}
              whileInView={{ y: '0%', opacity: 1 }}
              viewport={LUXURY_VIEWPORT}
              transition={{
                duration: 0.85,
                delay: delay + index * 0.08,
                ease: LUXURY_EASE,
              }}
            >
              {line}
            </motion.span>
          )}
        </span>
      ))}
    </span>
  );
}

/**
 * Magnetic Champagne Wrapper (±4px subtle desktop pointer attraction).
 * Auto-disabled on touch devices & reduced-motion.
 */
export function MagneticWrap({
  children,
  className = '',
  maxOffset = 4,
}: {
  children: React.ReactNode;
  className?: string;
  maxOffset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 220, damping: 20, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 220, damping: 20, mass: 0.4 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const relX = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const relY = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    x.set(Math.max(-maxOffset, Math.min(maxOffset, relX * maxOffset)));
    y.set(Math.max(-maxOffset, Math.min(maxOffset, relY * maxOffset)));
  };

  const handlePointerLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={prefersReduced ? undefined : { x: springX, y: springY }}
      className={`inline-flex ${className}`}
    >
      {children}
    </motion.div>
  );
}

/**
 * Self-drawing Champagne Gold Hairline Divider (scaleX: 0 -> 1).
 */
export function ChampagneDivider({
  className = 'w-24 mx-auto',
  delay = 0.1,
}: {
  className?: string;
  delay?: number;
}) {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return (
      <div
        aria-hidden="true"
        className={`h-px bg-gradient-to-r from-transparent via-[#A68256] to-transparent ${className}`}
      />
    );
  }

  return (
    <motion.div
      aria-hidden="true"
      initial={{ scaleX: 0, opacity: 0.2 }}
      whileInView={{ scaleX: 1, opacity: 1 }}
      viewport={LUXURY_VIEWPORT}
      transition={{ duration: 0.9, delay, ease: LUXURY_EASE }}
      style={{ transformOrigin: '50% 50%' }}
      className={`h-px bg-gradient-to-r from-transparent via-[#A68256] to-transparent ${className}`}
    />
  );
}

/**
 * Brand Philosophy & Signature Impressions Section (Homepage):
 * Staggered reveal for brand pillars & numbers + self-drawing champagne divider.
 */
export function BrandPhilosophySection({
  stats,
  brandBio,
}: {
  stats: Array<{ label: string; value: string }>;
  brandBio?: string | null;
}) {
  const pillars = [
    {
      num: '01',
      title: 'Ánh Sáng & Tĩnh Lặng',
      desc: 'Chúng tôi ưu tiên nguồn sáng tự nhiên và nhịp dẫn dắt nhẹ nhàng để hai bạn luôn thoải mái là chính mình.',
    },
    {
      num: '02',
      title: 'Ngôn Ngữ Phóng Sự Điện Ảnh',
      desc: 'Từng cái nắm tay, ánh nhìn và giọt nước mắt hạnh phúc được ghi lại trọn vẹn như thước phim vượt thời gian.',
    },
    {
      num: '03',
      title: 'Dấu Ấn Độc Bản',
      desc: 'Mỗi bộ ảnh cưới đều được thiết kế concept, bảng màu và phục trang riêng theo cá tính của từng cặp đôi.',
    },
  ];

  const displayStats =
    stats && stats.length > 0
      ? stats.slice(0, 3)
      : [
          { value: '500+', label: 'Cặp Đôi Hạnh Phúc' },
          { value: '100%', label: 'Concept Độc Bản' },
          { value: '5.0 ★', label: 'Đánh Giá Tuyệt Đối' },
        ];

  return (
    <section className="w-full bg-[#F3EDE4] border-y border-[#A68256]/22 py-24 md:py-32">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Asymmetric 2-Column Editorial Brand Manifesto */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-0 items-start">
          {/* LEFT COLUMN (5 COLS): Eyebrow + Display Serif + Editorial Story */}
          <div className="lg:col-span-5 lg:pr-12 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={LUXURY_VIEWPORT}
              transition={{ duration: 0.7, ease: LUXURY_EASE }}
              className="inline-flex items-center gap-2.5 text-[11px] font-sans uppercase tracking-[0.22em] text-[#A68256] font-medium"
            >
              <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
              <span>✦ Brand Manifesto</span>
            </motion.div>

            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] font-normal leading-[1.12] tracking-tight text-[#1C1917]">
              <EditorialLineReveal
                lines={[
                  'Lưu Giữ Rung Cảm',
                  <span key="italic-accent" className="italic text-[#A68256]">
                    Thuần Khiết &amp; Vượt Thời Gian
                  </span>,
                ]}
              />
            </h2>

            <ChampagneDivider className="w-20" delay={0.18} />

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={LUXURY_VIEWPORT}
              transition={{ duration: 0.8, delay: 0.15, ease: LUXURY_EASE }}
              className="text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.75] max-w-[65ch]"
            >
              {brandBio?.trim() ||
                'Tại PlusMoments, mỗi bộ ảnh cưới không chạy theo khuôn mẫu dàn dựng mà được kể bằng cảm xúc thật, bố cục tạp chí và sắc màu bền vững sau hàng thập kỷ.'}
            </motion.p>
          </div>

          {/* RIGHT COLUMN (7 COLS): Vertical Hairline Border + Metrics + 3 Pillars */}
          <div className="lg:col-span-7 lg:pl-12 lg:border-l lg:border-[#A68256]/22 space-y-10">
            {/* Signature Metrics Row */}
            <div className="grid grid-cols-3 gap-4 sm:gap-8 pb-8 border-b border-[#A68256]/22">
              {displayStats.map((stat, idx) => (
                <motion.div
                  key={`${stat.label}-${idx}`}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={LUXURY_VIEWPORT}
                  transition={{ duration: 0.75, delay: idx * 0.1, ease: LUXURY_EASE }}
                  className="space-y-1"
                >
                  <p className="font-serif text-2xl sm:text-4xl font-normal text-[#1C1917] tracking-tight">
                    {stat.value}
                  </p>
                  <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#8C8275] font-medium">
                    {stat.label}
                  </p>
                </motion.div>
              ))}
            </div>

            {/* 3 Service Commitment Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-7">
              {pillars.map((pillar, idx) => (
                <motion.div
                  key={pillar.num}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={LUXURY_VIEWPORT}
                  transition={{ duration: 0.8, delay: idx * 0.12, ease: LUXURY_EASE }}
                  className="space-y-2.5"
                >
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.2em] text-[#A68256] font-medium">
                    <span>✦</span>
                    <span>{pillar.num}</span>
                  </span>
                  <h3 className="font-serif text-lg sm:text-xl font-normal leading-snug text-[#1C1917]">
                    {pillar.title}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#57534E] font-light leading-[1.75]">
                    {pillar.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
