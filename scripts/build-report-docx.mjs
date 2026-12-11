import fs from 'fs';
import path from 'path';
import archiver from 'archiver';

const ROOT = process.cwd();
const CHAPTERS_DIR = path.join(ROOT, 'docs', 'report_chapters');
const FULL_MD_PATH = path.join(ROOT, 'docs', 'FULL_REPORT_PLUSMOMENTS.md');
const DOCX_PATH = path.join(ROOT, 'docs', 'NhomXYZ.docx');

const CHAPTER_FILES = [
  '00_PHAN_MO_DAU.md',
  '01_CHUONG_1_TONG_QUAN.md',
  '02_CHUONG_2_PHAN_TICH_HE_THONG.md',
  '03_CHUONG_3_PHAT_TRIEN_MO_RONG.md',
  '04_CHUONG_4_SECURITY_TESTING.md',
  '05_CHUONG_5_KET_LUAN.md',
  '06_THAM_KHAO_VA_PHU_LUC.md',
];

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanMarkdownInline(text) {
  return text
    .replace(/<br\s*\/?>/gi, ' — ')
    .replace(/<\/?(?:div|span|strong|em|b|i|u)[^>]*>/gi, '')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
}

function renderInlineRuns(text, baseFont = 'Times New Roman', baseSize = 26, forceBold = false, forceItalic = false, color = '1C1917') {
  const cleaned = cleanMarkdownInline(text);
  // Tokenize **bold**, *italic*, `code`
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = cleaned.split(tokenRegex).filter((p) => p.length > 0);
  if (parts.length === 0) {
    return `<w:r><w:rPr><w:rFonts w:ascii="${baseFont}" w:hAnsi="${baseFont}" w:cs="${baseFont}"/><w:sz w:val="${baseSize}"/><w:szCs w:val="${baseSize}"/></w:rPr><w:t xml:space="preserve"></w:t></w:r>`;
  }

  return parts
    .map((part) => {
      let bold = forceBold;
      let italic = forceItalic;
      let font = baseFont;
      let size = baseSize;
      let runColor = color;
      let content = part;

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        bold = true;
        content = part.slice(2, -2);
      } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        font = 'Courier New';
        size = Math.max(20, baseSize - 4);
        runColor = '7C2D12';
        content = part.slice(1, -1);
      } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        italic = true;
        content = part.slice(1, -1);
      }

      return `<w:r>
        <w:rPr>
          <w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>
          ${bold ? '<w:b/><w:bCs/>' : ''}
          ${italic ? '<w:i/><w:iCs/>' : ''}
          <w:color w:val="${runColor}"/>
          <w:sz w:val="${size}"/>
          <w:szCs w:val="${size}"/>
        </w:rPr>
        <w:t xml:space="preserve">${escapeXml(content)}</w:t>
      </w:r>`;
    })
    .join('');
}

function makeParagraph(text, opts = {}) {
  const {
    size = 26, // 13pt
    bold = false,
    italic = false,
    align = 'both', // justified for academic prose
    spaceBefore = 60,
    spaceAfter = 120,
    line = 360, // 1.5 spacing
    pageBreakBefore = false,
    shading = null,
    borderLeft = null,
    indentLeft = 0,
    font = 'Times New Roman',
    color = '1C1917',
  } = opts;

  const pBdr = borderLeft
    ? `<w:pBdr>
        <w:left w:val="single" w:sz="18" w:space="8" w:color="${borderLeft}"/>
        <w:top w:val="single" w:sz="4" w:space="4" w:color="E7E0D6"/>
        <w:right w:val="single" w:sz="4" w:space="4" w:color="E7E0D6"/>
        <w:bottom w:val="single" w:sz="4" w:space="4" w:color="E7E0D6"/>
      </w:pBdr>`
    : '';

  const shd = shading ? `<w:shd w:val="clear" w:color="auto" w:fill="${shading}"/>` : '';
  const ind = indentLeft ? `<w:ind w:left="${indentLeft}"/>` : '';
  const pb = pageBreakBefore ? '<w:pageBreakBefore/>' : '';

  return `<w:p>
    <w:pPr>
      ${pb}
      <w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="${line}" w:lineRule="auto"/>
      <w:jc w:val="${align}"/>
      ${ind}
      ${pBdr}
      ${shd}
    </w:pPr>
    ${renderInlineRuns(text, font, size, bold, italic, color)}
  </w:p>`;
}

function makeTable(rows) {
  if (!rows || rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  const totalWidth = 9071; // usable A4 width in twips (11906 - 1701 - 1134)
  const colWidth = Math.floor(totalWidth / Math.max(1, colCount));

  const gridCols = Array.from({ length: colCount }, () => `<w:gridCol w:w="${colWidth}"/>`).join('');

  const trXml = rows
    .map((cells, rowIdx) => {
      const isHeader = rowIdx === 0;
      const tcXml = Array.from({ length: colCount }, (_, cIdx) => {
        const cellText = cells[cIdx] || '';
        return `<w:tc>
          <w:tcPr>
            <w:tcW w:w="${colWidth}" w:type="dxa"/>
            ${isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="F3EDE4"/>' : rowIdx % 2 === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="FCFBF8"/>' : ''}
            <w:tcMar>
              <w:top w:w="80" w:type="dxa"/>
              <w:bottom w:w="80" w:type="dxa"/>
              <w:left w:w="100" w:type="dxa"/>
              <w:right w:w="100" w:type="dxa"/>
            </w:tcMar>
          </w:tcPr>
          <w:p>
            <w:pPr>
              <w:spacing w:before="20" w:after="20" w:line="276" w:lineRule="auto"/>
              <w:jc w:val="left"/>
            </w:pPr>
            ${renderInlineRuns(cellText, 'Times New Roman', 22, isHeader, false, '1C1917')}
          </w:p>
        </w:tc>`;
      }).join('');
      return `<w:tr>${isHeader ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${tcXml}</w:tr>`;
    })
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="${totalWidth}" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="6" w:space="0" w:color="A68256"/>
        <w:bottom w:val="single" w:sz="6" w:space="0" w:color="A68256"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="D6CFC4"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="D6CFC4"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E7E0D6"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E7E0D6"/>
      </w:tblBorders>
    </w:tblPr>
    <w:tblGrid>${gridCols}</w:tblGrid>
    ${trXml}
  </w:tbl>
  <w:p><w:pPr><w:spacing w:before="0" w:after="100"/></w:pPr></w:p>`;
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isSeparatorRow(line) {
  return /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(line.trim());
}

function markdownToDocxBody(md) {
  const lines = md.split(/\r?\n/);
  const blocks = [];
  let i = 0;
  let firstH1Seen = false;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed || trimmed === '---' || trimmed === '<div align="center">' || trimmed === '</div>') {
      i++;
      continue;
    }

    // Code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const label = lang ? `[${lang.toUpperCase()}]` : '[CODE]';
      blocks.push(
        makeParagraph(`${label}\n${codeLines.join('\n')}`, {
          font: 'Courier New',
          size: 19, // 9.5pt
          align: 'left',
          line: 260,
          spaceBefore: 80,
          spaceAfter: 120,
          shading: 'F5F5F4',
          borderLeft: 'A68256',
          indentLeft: 180,
          color: '292524',
        })
      );
      continue;
    }

    // Table block
    if (trimmed.startsWith('|') && i + 1 < lines.length && isSeparatorRow(lines[i + 1])) {
      const tableRows = [parseTableRow(trimmed)];
      i += 2; // skip header & separator
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableRows.push(parseTableRow(lines[i]));
        i++;
      }
      blocks.push(makeTable(tableRows));
      continue;
    }

    // Blockquote (Screenshot guide boxes & academic notes)
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      for (const qLine of quoteLines) {
        if (!qLine) continue;
        blocks.push(
          makeParagraph(qLine, {
            size: 24, // 12pt
            align: 'left',
            line: 312,
            spaceBefore: 40,
            spaceAfter: 60,
            shading: 'FAF7F2',
            borderLeft: 'A68256',
            indentLeft: 240,
            color: '44403C',
          })
        );
      }
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const title = hMatch[2].trim();
      if (level === 1) {
        const pb = firstH1Seen;
        firstH1Seen = true;
        blocks.push(
          makeParagraph(title, {
            size: 32, // 16pt
            bold: true,
            align: 'center',
            spaceBefore: 200,
            spaceAfter: 180,
            pageBreakBefore: pb,
            color: '1C1917',
          })
        );
      } else if (level === 2) {
        blocks.push(
          makeParagraph(title, {
            size: 28, // 14pt
            bold: true,
            align: 'left',
            spaceBefore: 200,
            spaceAfter: 120,
            color: '1C1917',
          })
        );
      } else if (level === 3) {
        blocks.push(
          makeParagraph(title, {
            size: 26, // 13pt
            bold: true,
            align: 'left',
            spaceBefore: 160,
            spaceAfter: 100,
            color: '292524',
          })
        );
      } else {
        blocks.push(
          makeParagraph(title, {
            size: 26, // 13pt
            bold: true,
            italic: true,
            align: 'left',
            spaceBefore: 120,
            spaceAfter: 80,
            color: '44403C',
          })
        );
      }
      i++;
      continue;
    }

    // Bullet / numbered lists
    const listMatch = trimmed.match(/^([-*]|\d+\.)\s+(.+)$/);
    if (listMatch) {
      const bulletPrefix = /^\d+\./.test(listMatch[1]) ? `${listMatch[1]} ` : '• ';
      blocks.push(
        makeParagraph(`${bulletPrefix}${listMatch[2]}`, {
          size: 26,
          align: 'both',
          spaceBefore: 40,
          spaceAfter: 80,
          indentLeft: 360,
        })
      );
      i++;
      continue;
    }

    // Standard paragraph
    blocks.push(makeParagraph(trimmed));
    i++;
  }

  return blocks.join('\n');
}

async function createDocxFile(bodyXml, outputPath) {
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1417" w:right="1134" w:bottom="1417" w:left="1701" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    const archive = archiver('zip', { zlib: { level: 9 } });
    output.on('close', resolve);
    archive.on('error', reject);
    archive.pipe(output);
    archive.append(contentTypesXml, { name: '[Content_Types].xml' });
    archive.append(relsXml, { name: '_rels/.rels' });
    archive.append(documentXml, { name: 'word/document.xml' });
    archive.finalize();
  });
}

async function main() {
  const parts = [];
  for (const file of CHAPTER_FILES) {
    const fullPath = path.join(CHAPTERS_DIR, file);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Missing chapter file: ${fullPath}`);
    }
    parts.push(fs.readFileSync(fullPath, 'utf8').trim());
  }

  const combinedMd = parts.join('\n\n---\n\n') + '\n';
  fs.writeFileSync(FULL_MD_PATH, combinedMd, 'utf8');

  const bodyXml = markdownToDocxBody(combinedMd);
  await createDocxFile(bodyXml, DOCX_PATH);

  // Compute statistics
  const words = combinedMd.split(/\s+/).filter(Boolean).length;
  const screenshotBoxes = (combinedMd.match(/>\s*\*\*\[CHÈN HÌNH/g) || []).length;
  const tableHeadings = (combinedMd.match(/###\s*Bảng\s+[0-9A-D]+\.[0-9]+/g) || []).length;
  const mermaidBlocks = (combinedMd.match(/```mermaid/g) || []).length;
  const codeBlocks = (combinedMd.match(/```(?:typescript|tsx|bash|json)/g) || []).length;
  const docxSizeKb = (fs.statSync(DOCX_PATH).size / 1024).toFixed(1);
  // Estimated A4 pages (UEH Times New Roman 13pt, 1.5 line spacing ~280 words/page + 0.65 page per figure + 0.5 page per table)
  const estimatedPages = Math.round(words / 280 + screenshotBoxes * 0.65 + tableHeadings * 0.45);

  console.log('=== REPORT COMPILATION SUMMARY ===');
  console.log(`Combined Markdown : ${FULL_MD_PATH}`);
  console.log(`Exported MS Word  : ${DOCX_PATH} (${docxSizeKb} KB)`);
  console.log(`Chapters merged   : ${CHAPTER_FILES.length} files`);
  console.log(`Total words       : ${words.toLocaleString('en-US')} words`);
  console.log(`Screenshot boxes  : ${screenshotBoxes} boxes`);
  console.log(`Titled tables     : ${tableHeadings} tables`);
  console.log(`Mermaid diagrams  : ${mermaidBlocks} diagrams`);
  console.log(`Code blocks       : ${codeBlocks} blocks`);
  console.log(`Estimated A4 pages: ~${estimatedPages} pages (after inserting ${screenshotBoxes} screenshots)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
