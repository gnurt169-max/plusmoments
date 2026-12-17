'use client';

import { ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';

interface BlogArticleTableOfContentsProps {
  headings: Array<{ id: string; text: string }>;
}

export function BlogArticleTableOfContents({
  headings,
}: BlogArticleTableOfContentsProps) {
  const [activeHeadingId, setActiveHeadingId] = useState('');

  useEffect(() => {
    if (headings.length === 0) return;

    let animationFrame = 0;

    const updateReadingPosition = () => {
      animationFrame = 0;
      const activationLine = 128;
      let nextActiveHeadingId = '';

      for (const heading of headings) {
        const element = document.getElementById(heading.id);
        if (!element) continue;
        if (element.getBoundingClientRect().top > activationLine) break;
        nextActiveHeadingId = heading.id;
      }

      setActiveHeadingId((current) =>
        current === nextActiveHeadingId ? current : nextActiveHeadingId
      );
    };

    const handleScrollOrResize = () => {
      if (animationFrame === 0) {
        animationFrame = window.requestAnimationFrame(updateReadingPosition);
      }
    };

    updateReadingPosition();
    window.addEventListener('scroll', handleScrollOrResize, { passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize);
      window.removeEventListener('resize', handleScrollOrResize);
      if (animationFrame !== 0) window.cancelAnimationFrame(animationFrame);
    };
  }, [headings]);

  if (headings.length < 2) return null;

  return (
    <>
      <nav
        id="article-table-of-contents"
        aria-label="Mục lục bài viết"
        className="not-prose my-8 scroll-mt-28 rounded-sm border border-[#A68256]/25 bg-[#F3EDE4]/70 overflow-hidden"
      >
        <details open className="group">
          <summary className="flex min-h-14 cursor-pointer select-none items-center justify-between border-b border-[#A68256]/15 px-5 py-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A68256] sm:px-6">
            <span className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8E6D45]">
              <span>✦ Mục Lục Bài Viết</span>
              <span className="text-[10px] font-mono font-normal text-[#78716C]">
                ({headings.length} phần)
              </span>
            </span>
            <span className="text-[11px] font-mono text-[#8E6D45] transition-transform duration-200 group-open:rotate-180">
              ▾
            </span>
          </summary>
          <ol className="space-y-1 px-3 py-3 text-sm text-[#44403C] sm:px-4 sm:py-4">
            {headings.map((heading, index) => {
              const isActive = activeHeadingId === heading.id;

              return (
                <li key={heading.id}>
                  <a
                    href={`#${heading.id}`}
                    aria-current={isActive ? 'location' : undefined}
                    className={`grid min-h-11 grid-cols-[2rem_1fr] items-center gap-2 rounded-sm border-l-2 px-3 py-2 leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A68256] sm:gap-3 sm:px-4 ${
                      isActive
                        ? 'border-[#A68256] bg-[#EAE0D2]/70 text-[#6F5132]'
                        : 'border-transparent text-[#44403C] hover:bg-[#F3EDE4] hover:text-[#8E6D45]'
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] ${
                        isActive ? 'text-[#8E6D45]' : 'text-[#A68256]'
                      }`}
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>{heading.text}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </details>
      </nav>

      <a
        href="#article-table-of-contents"
        aria-label="Quay lại mục lục bài viết"
        aria-hidden={!activeHeadingId}
        tabIndex={activeHeadingId ? 0 : -1}
        className={`fixed bottom-24 right-4 z-30 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[#A68256]/45 bg-[#1C1917]/95 px-3 text-[#FAF7F2] shadow-[0_8px_24px_rgba(28,25,23,0.2)] transition-[opacity,background-color] duration-300 hover:bg-[#8E6D45] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A68256] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF7F2] md:right-6 md:px-4 ${
          activeHeadingId ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <ArrowUp className="h-4 w-4 text-[#D4B996]" aria-hidden="true" />
        <span className="hidden text-xs font-medium sm:inline">Về mục lục</span>
        <span className="sr-only sm:hidden">Về mục lục</span>
      </a>
    </>
  );
}
