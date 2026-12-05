'use client';

import React, { useEffect } from 'react';
import { MotionConfig } from 'framer-motion';
import Lenis from 'lenis';

interface LuxuryMotionProviderProps {
  children: React.ReactNode;
}

/**
 * Public-only Luxury Motion Provider for plusmoments.vn:
 * - Wraps public routes with Framer Motion `reducedMotion="user"`.
 * - Activates silky Lenis smooth scroll on Desktop pointer devices (auto-disabled on touch & reduced-motion for 60fps).
 * - Never wraps `/admin` routes so CMS interactions stay snappy.
 */
export function LuxuryMotionProvider({ children }: LuxuryMotionProviderProps) {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isTouchDevice =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    // Keep native iOS/Android inertia on touch devices and respect reduced-motion
    if (isTouchDevice || prefersReducedMotion) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.95,
      syncTouch: false,
      prevent: (node) => {
        if (!node) return false;
        return Boolean(
          node.closest('[data-lenis-prevent]') ||
            node.closest('[role="dialog"]')
        );
      },
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    return () => {
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export default LuxuryMotionProvider;
