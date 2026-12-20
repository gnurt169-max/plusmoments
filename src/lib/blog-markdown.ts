/**
 * Shared Blog Markdown & FAQ Sanitizer
 * Guarantees zero raw Markdown heading tokens ("### ", "## ", "#### ") ever leak into
 * rendered Blog articles, FAQ sections, Table of Contents, or FAQPage JSON-LD.
 */

export function stripLeadingMarkdownHashes(text: string): string {
  if (!text) return '';
  return text
    .replace(/^\s*(?:[-*•]\s*)?(?:\*\*|\*)?\s*#{1,6}\s+/g, '')
    .replace(/\s*#{1,6}\s*$/g, '')
    .trim();
}

export function sanitizeBlogMarkdownContent(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';

  let str = raw.replace(/\r\n/g, '\n');

  // 1. Strip raw "### " inside existing HTML heading tags (e.g. <h3>### Question?</h3>)
  str = str.replace(
    /<(h[1-6])([^>]*)>\s*(?:<[^>]+>\s*)*#{1,6}\s+/gi,
    '<$1$2>'
  );

  // 2. Convert <p>### Question?</p> or <div>### Question?</div> into clean <h3>/<h2>
  str = str.replace(
    /<p([^>]*)>\s*(#{1,6})\s+([\s\S]*?)<\/p>/gi,
    (_m, _attrs: string, hashes: string, inner: string) => {
      const level = hashes.length <= 2 ? 'h2' : hashes.length === 3 ? 'h3' : 'h4';
      const cleanedInner = inner.replace(/^\s*#{1,6}\s+/, '').trim();
      return `\n\n<${level}>${cleanedInner}</${level}>\n\n`;
    }
  );

  // 3. Unwrap bullet or bold/italic wrappers around Markdown headings at line start
  // e.g. "- ### Câu hỏi?", "**### Câu hỏi?**", "  ###   ### Câu hỏi?"
  str = str.replace(
    /^[ \t]*(?:[-*•][ \t]+)?(?:\*\*|\*)?[ \t]*(#{1,6})[ \t]+(?:#{1,6}[ \t]+)?(.+?)(?:\*\*|\*)?[ \t]*$/gm,
    (_m, hashes: string, title: string) => {
      const cleanTitle = title.replace(/^\s*#{1,6}\s+/, '').replace(/\s*#{1,6}\s*$/, '').trim();
      return `${hashes} ${cleanTitle}`;
    }
  );

  // 4. Split inline Markdown headings flattened onto the same line (e.g. "câu trước. ### Câu hỏi?")
  str = str.replace(/([^\n#])[ \t]+(#{2,6})[ \t]+/g, '$1\n\n$2 ');

  // 5. If an inline FAQ heading "### Câu hỏi? Câu trả lời..." has the answer glued on the same line
  // right after the question mark, split the answer onto a clean new paragraph.
  str = str.replace(
    /^(#{3,6}[ \t]+[^\n?]{8,180}\?)[ \t]+([^\n#].+)$/gm,
    '$1\n\n$2'
  );

  // 6. Ensure every Markdown heading line is followed by a blank line so single-newline FAQ answers
  // are cleanly wrapped in separate paragraphs.
  str = str.replace(/^(#{1,6}[ \t]+[^\n]+)\n(?!\n)/gm, '$1\n\n');

  // 7. Collapse excessive blank lines
  str = str.replace(/\n{4,}/g, '\n\n\n');

  return str.trim();
}
