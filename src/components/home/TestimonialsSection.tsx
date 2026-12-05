'use client';

import React from 'react';
import Image from 'next/image';
import { Star } from 'lucide-react';
import { motion } from 'framer-motion';
import { LUXURY_EASE, LUXURY_VIEWPORT } from '@/lib/motion-tokens';
import { ChampagneDivider } from '@/components/motion/LuxuryPrimitives';

export interface TestimonialItem {
  id: string;
  coupleNames: string;
  quote?: string | null;
  content?: string | null;
  reviewContent?: string | null;
  avatarUrl?: string | null;
  coverImageUrl?: string | null;
  weddingDate?: string | null;
  rating?: number | null;
}

export interface TestimonialsSectionProps {
  testimonials: TestimonialItem[];
  title?: string;
  subtitle?: string;
}

export function TestimonialsSection({
  testimonials,
  title = 'Cảm Xúc Của Các Dâu Rể',
  subtitle = 'Hạnh phúc của bạn chính là niềm tự hào lớn nhất của ekip sáng tạo PlusMoments.',
}: TestimonialsSectionProps) {
  if (!testimonials || testimonials.length === 0) return null;

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center max-w-2xl mx-auto space-y-3.5 mb-14 sm:mb-16">
        <div className="inline-flex items-center gap-2.5 text-[11px] font-sans uppercase tracking-[0.22em] text-[#A68256] font-medium">
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
          <span>✦ Thư Tình &amp; Hồi Ức</span>
          <span className="w-6 h-px bg-[#D4B996]" aria-hidden="true" />
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-normal leading-[1.12] text-[#1C1917]">
          {title}
        </h2>
        <ChampagneDivider className="w-24 mx-auto" />
        <p className="text-sm text-[#57534E] font-light leading-[1.75] max-w-[65ch] mx-auto">
          {subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {testimonials.map((test, index) => {
          const avatar =
            test.avatarUrl ||
            test.coverImageUrl ||
            '';
          const contentText = test.content || test.reviewContent || '';

          return (
            <motion.div
              key={test.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={LUXURY_VIEWPORT}
              transition={{
                duration: 0.85,
                delay: (index % 2) * 0.12,
                ease: LUXURY_EASE,
              }}
              className="flex"
            >
              <article className="relative overflow-hidden w-full bg-[#FDFBF7] p-8 sm:p-10 rounded-xl border border-[#A68256]/22 hover:border-[#A68256]/45 shadow-[0_10px_34px_rgba(28,25,23,0.03)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between">
                {/* Oversized Watermark Champagne Serif Opening Quote (#A68256/20) */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -top-5 right-6 font-serif text-[140px] leading-none text-[#A68256]/20"
                >
                  &ldquo;
                </span>

                <div className="relative z-10">
                  <div className="flex items-center gap-1 text-[#A68256] mb-5">
                    {[...Array(test.rating || 5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-[#A68256] text-[#A68256]" />
                    ))}
                  </div>
                  <blockquote className="font-serif text-lg sm:text-xl font-normal text-[#1C1917] italic mb-4 leading-[1.55]">
                    &ldquo;{test.quote}&rdquo;
                  </blockquote>
                  <p className="text-xs sm:text-[14px] text-[#57534E] font-light leading-[1.75] max-w-[65ch] mb-7">
                    {contentText}
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-4 pt-5 border-t border-[#A68256]/20">
                  {avatar && (
                    <div className="relative w-12 h-12 rounded-sm overflow-hidden bg-[#F3EDE4] shrink-0 border border-[#A68256]/25">
                      <Image
                        src={avatar}
                        alt={test.coupleNames}
                        fill
                        sizes="48px"
                        className="object-cover object-[50%_18%]"
                      />
                    </div>
                  )}
                  <div>
                    <h3 className="font-serif text-base font-medium text-[#1C1917]">
                      {test.coupleNames}
                    </h3>
                    {test.weddingDate && (
                      <p className="text-[11px] text-[#8C8275] font-mono tracking-wider uppercase mt-0.5">
                        {test.weddingDate}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

export default TestimonialsSection;

