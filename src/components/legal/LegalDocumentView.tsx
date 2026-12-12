import React from 'react';
import Link from 'next/link';
import { ShieldCheck, FileText, MapPin, Phone, Mail, Clock, ArrowRight } from 'lucide-react';
import { slugifyHeading, type LegalDocType, type LegalStudioContext, type LegalTocItem } from '@/lib/legal-content';

interface LegalDocumentViewProps {
  type: LegalDocType;
  title: string;
  eyebrow: string;
  subtitle: string;
  effectiveDate: string;
  content: string;
  toc: LegalTocItem[];
  contact: LegalStudioContext;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(Boolean);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1C1917]">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-[#F3EDE4] text-[#8C6D46] text-[12px] font-mono"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderLegalMarkdownBlocks(markdown: string): React.ReactNode[] {
  const lines = String(markdown || '').split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  const usedIds = new Set<string>();
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // H2 section heading
    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      const headingText = h2[1].trim();
      let id = slugifyHeading(headingText);
      let suffix = 2;
      while (usedIds.has(id)) {
        id = `${slugifyHeading(headingText)}-${suffix++}`;
      }
      usedIds.add(id);

      nodes.push(
        <h2
          key={`h2-${i}`}
          id={id}
          className="scroll-mt-32 pt-8 first:pt-0 pb-3 mb-4 border-b border-[#A68256]/25 font-serif text-2xl sm:text-[1.65rem] font-normal text-[#1C1917] leading-snug"
        >
          {headingText}
        </h2>
      );
      i++;
      continue;
    }

    // H3 subheading
    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      nodes.push(
        <h3
          key={`h3-${i}`}
          className="pt-4 pb-1.5 font-serif text-lg font-medium text-[#1C1917]"
        >
          {h3[1].trim()}
        </h3>
      );
      i++;
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i++;
      }
      nodes.push(
        <ul key={`ul-${i}`} className="my-4 space-y-2.5 pl-1">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 text-[15px] text-[#44403C] font-light leading-[1.8]"
            >
              <span className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#A68256] shrink-0" aria-hidden="true" />
              <span>{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      nodes.push(
        <ol key={`ol-${i}`} className="my-4 space-y-2.5 pl-1">
          {items.map((item, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3 text-[15px] text-[#44403C] font-light leading-[1.8]"
            >
              <span className="font-mono text-xs font-semibold text-[#A68256] mt-1 shrink-0">
                0{idx + 1}.
              </span>
              <span>{renderInlineMarkdown(item)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Regular paragraph
    nodes.push(
      <p
        key={`p-${i}`}
        className="my-3.5 text-[15px] text-[#44403C] font-light leading-[1.85]"
      >
        {renderInlineMarkdown(trimmed)}
      </p>
    );
    i++;
  }

  return nodes;
}

export function LegalDocumentView({
  type,
  title,
  eyebrow,
  subtitle,
  effectiveDate,
  content,
  toc,
  contact,
}: LegalDocumentViewProps) {
  const isPrivacy = type === 'privacy';
  const siblingHref = isPrivacy ? '/dieu-khoan-dich-vu' : '/chinh-sach-bao-mat';
  const siblingLabel = isPrivacy ? 'Điều Khoản Dịch Vụ' : 'Chính Sách Quyền Riêng Tư';

  return (
    <div className="bg-[#FAF7F2] text-[#1C1917] pt-32 md:pt-36 pb-24 md:pb-32">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* EDITORIAL HEADER */}
        <header className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-3 text-[11px] font-sans uppercase tracking-[0.24em] text-[#A68256] font-medium">
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
            <span>✦ {eyebrow}</span>
            <span className="w-7 h-px bg-[#D4B996]" aria-hidden="true" />
          </div>

          <h1 className="mt-4 font-serif text-3xl sm:text-5xl font-normal leading-[1.14] tracking-tight text-[#1C1917]">
            {title}
          </h1>

          <p className="mt-4 text-sm sm:text-[15px] text-[#57534E] font-light leading-[1.78] max-w-[64ch] mx-auto">
            {subtitle}
          </p>

          <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-3 text-[11px] font-mono uppercase tracking-[0.16em] text-[#8C8275]">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FDFBF7] border border-[#E5DDD0] text-[#57534E]">
              {isPrivacy ? (
                <ShieldCheck className="w-3.5 h-3.5 text-[#A68256]" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-[#A68256]" />
              )}
              <span>Cập nhật gần nhất: {effectiveDate}</span>
            </span>
            <span className="text-[#A68256]">•</span>
            <span>{contact.brandName}</span>
          </div>
        </header>

        {/* Double Editorial Rule */}
        <div className="mt-8 space-y-[3px]" aria-hidden="true">
          <div className="h-px w-full bg-[#A68256]/35" />
          <div className="h-px w-full bg-[#A68256]/15" />
        </div>

        {/* 2-COLUMN EDITORIAL BODY: STICKY TOC + DOCUMENT */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* LEFT STICKY TABLE OF CONTENTS */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 space-y-5">
            <div className="p-6 rounded-2xl bg-[#FDFBF7] border border-[#E5DDD0]">
              <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#A68256] font-semibold mb-4">
                ✦ Mục Lục Nhanh
              </p>
              <nav aria-label="Mục lục tài liệu pháp lý" className="space-y-2">
                {toc.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block text-xs sm:text-[13px] text-[#57534E] hover:text-[#1C1917] hover:translate-x-0.5 transition-all py-1 leading-relaxed border-l-2 border-transparent hover:border-[#A68256] pl-3"
                  >
                    {item.title}
                  </a>
                ))}
              </nav>
            </div>

            <Link
              href={siblingHref}
              className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#1C1917] hover:bg-[#2A2622] text-[#FAF7F2] transition-colors text-xs"
            >
              <div>
                <p className="text-[10px] font-mono uppercase tracking-wider text-[#D4B996]">
                  Tài liệu liên quan
                </p>
                <p className="font-serif text-sm mt-0.5">Xem {siblingLabel}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#D4B996] shrink-0" />
            </Link>
          </aside>

          {/* RIGHT LEGAL PROSE ARTICLE */}
          <article className="lg:col-span-8 bg-[#FDFBF7] rounded-2xl border border-[#E5DDD0] p-6 sm:p-10 shadow-2xs">
            <div className="prose-legal">{renderLegalMarkdownBlocks(content)}</div>

            {/* VERIFIED STUDIO CONTACT FOOTER CARD */}
            <div className="mt-10 pt-8 border-t border-[#E5DDD0]">
              <p className="text-[10px] font-mono uppercase tracking-[0.22em] text-[#A68256] font-semibold mb-3">
                ✦ Thông Tin Xác Thực Đơn Vị Chủ Quản
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs text-[#57534E]">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#A68256] shrink-0 mt-0.5" />
                  <span>{contact.address}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#A68256] shrink-0" />
                  <a href={`tel:${contact.hotline.replace(/[^0-9+]/g, '')}`} className="hover:text-[#1C1917] font-mono">
                    {contact.hotline}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Mail className="w-4 h-4 text-[#A68256] shrink-0" />
                  <a href={`mailto:${contact.email}`} className="hover:text-[#1C1917]">
                    {contact.email}
                  </a>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#A68256] shrink-0" />
                  <span>{contact.workingHours}</span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
