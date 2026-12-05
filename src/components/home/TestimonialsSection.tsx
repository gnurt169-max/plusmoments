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
      <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#A68256]">
          Câu Chuyện Hạnh Phúc
        </p>
        <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl font-light text-[#1C1917]">
          {title}
        </h2>
        <ChampagneDivider className="w-24 mx-auto" />
        <p className="text-sm text-charcoal-600 font-light leading-relaxed">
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
              <article className="relative overflow-hidden w-full bg-white p-8 sm:p-9 rounded-2xl border border-[#C5A070]/30 shadow-[0_12px_40px_rgba(28,25,23,0.05)] hover:shadow-[0_20px_55px_rgba(166,130,86,0.14)] hover:-translate-y-1 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] flex flex-col justify-between">
                {/* Oversized Watermark Champagne Opening Quote */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute -top-4 right-6 font-serif text-[130px] leading-none text-[#C5A070]/18"
                >
                  &ldquo;
                </span>

                <div className="relative z-10">
                  <div className="flex items-center gap-1 text-[#A68256] mb-4">
                    {[...Array(test.rating || 5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-[#C5A070] text-[#C5A070]" />
                    ))}
                  </div>
                  <blockquote className="font-serif text-lg sm:text-xl font-light text-[#1C1917] italic mb-4 leading-relaxed">
                    &ldquo;{test.quote}&rdquo;
                  </blockquote>
                  <p className="text-xs sm:text-[13px] text-charcoal-600 font-light leading-relaxed mb-6">
                    {contentText}
                  </p>
                </div>

                <div className="relative z-10 flex items-center gap-4 pt-4 border-t border-[#FAF7F2]">
                  <div className="relative w-12 h-12 rounded-full overflow-hidden bg-champagne-light shrink-0 ring-2 ring-[#C5A070]/30">
                    <Image
                      src={avatar}
                      alt={test.coupleNames}
                      fill
                      sizes="48px"
                      className="object-cover"
                    />
                  </div>
                  <div>
                    <h3 className="font-serif text-sm font-medium text-[#1C1917]">
                      {test.coupleNames}
                    </h3>
                    {test.weddingDate && (
                      <p className="text-[11px] text-[#A68256] font-mono">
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

