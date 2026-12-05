'use client';

import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface SpinningVinylPlayerProps {
  isPlaying: boolean;
  onToggle: () => void;
  position?: 'top-right' | 'bottom-right';
  isPreview?: boolean;
}

export function SpinningVinylPlayer({
  isPlaying,
  onToggle,
  position = 'top-right',
  isPreview = false,
}: SpinningVinylPlayerProps) {
  const positionClass = isPreview
    ? position === 'top-right'
      ? 'absolute top-3.5 right-3.5 z-40'
      : 'absolute bottom-4 right-4 z-40'
    : position === 'top-right'
      ? 'fixed top-5 right-5 sm:top-6 sm:right-6 z-40'
      : 'fixed bottom-6 right-6 z-40';

  return (
    <div className={`${positionClass} flex items-center gap-2`}>
      {/* Subtle Playing Pill */}
      {isPlaying && !isPreview && (
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#161412]/75 backdrop-blur-md border border-[#D4B996]/30 text-[10px] uppercase tracking-[0.16em] text-[#FAF7F2]">
          <span className="flex items-end gap-0.5 h-3">
            <span className="w-0.5 bg-[#D4B996] rounded-full animate-[equalizer_0.9s_ease-in-out_infinite]" style={{ height: '45%' }} />
            <span className="w-0.5 bg-[#D4B996] rounded-full animate-[equalizer_1.2s_ease-in-out_infinite_0.2s]" style={{ height: '90%' }} />
            <span className="w-0.5 bg-[#D4B996] rounded-full animate-[equalizer_1s_ease-in-out_infinite_0.35s]" style={{ height: '60%' }} />
          </span>
          <span>Music</span>
        </div>
      )}

      {/* Spinning Vinyl Disc Toggle */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={isPlaying ? 'Tạm dừng nhạc nền thiệp cưới' : 'Phát nhạc nền thiệp cưới'}
        title={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
        className="group relative w-11 h-11 rounded-full transition-transform hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A070] cursor-pointer"
      >
        <div
          className={`w-full h-full rounded-full border border-[#C5A070]/45 flex items-center justify-center transition-all ${
            isPlaying ? 'motion-safe:animate-[spin_8s_linear_infinite]' : ''
          }`}
          style={{
            background: 'radial-gradient(circle, #2A2623 0%, #161412 72%, #0C0B0A 100%)',
            boxShadow: '0 6px 18px rgba(0, 0, 0, 0.38), inset 0 0 4px rgba(255, 255, 255, 0.08)',
          }}
        >
          {/* Vinyl Grooves */}
          <div className="absolute inset-1.5 rounded-full border border-white/10 pointer-events-none" />
          <div className="absolute inset-3 rounded-full border border-white/10 pointer-events-none" />

          {/* Champagne Center Label */}
          <div
            className="w-4.5 h-4.5 rounded-full flex items-center justify-center border border-[#D4B996]/60"
            style={{
              background: 'radial-gradient(circle, #E6C896 0%, #A68256 100%)',
            }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-[#161412]" />
          </div>
        </div>

        {/* Audio Status Indicator */}
        <span className="absolute -bottom-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-[#FAF7F2] border border-[#A68256]/40 flex items-center justify-center shadow-xs">
          {isPlaying ? (
            <Volume2 className="w-2.5 h-2.5 text-[#A68256]" />
          ) : (
            <VolumeX className="w-2.5 h-2.5 text-[#57534E]" />
          )}
        </span>
      </button>

      <style jsx>{`
        @keyframes equalizer {
          0%, 100% { height: 28%; }
          50% { height: 100%; }
        }
      `}</style>
    </div>
  );
}
