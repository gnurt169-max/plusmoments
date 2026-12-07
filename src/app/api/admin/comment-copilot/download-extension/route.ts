import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { getFreshAdminSession } from '@/lib/auth';
import { hasModulePermission } from '@/lib/rbac';
import { getGroupReaderCookieConfig } from '@/lib/comment-copilot';

export const dynamic = 'force-dynamic';

// Standard CRC32 table for pure-Node PKZIP generation (zero external dependencies)
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ name: string; data: Buffer }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = entry.data;
    const checksum = crc32(dataBuf);
    const size = dataBuf.length;

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // compression method: 0 (STORE)
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(size, 18); // compressed size
    localHeader.writeUInt32LE(size, 22); // uncompressed size
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, dataBuf);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(0, 10); // method: STORE
    centralHeader.writeUInt16LE(0, 12); // mod time
    centralHeader.writeUInt16LE(0, 14); // mod date
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(size, 20);
    centralHeader.writeUInt32LE(size, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset of local header

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);

  // End of Central Directory Record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // signature
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // disk with central dir
  eocd.writeUInt16LE(entries.length, 8); // entries on this disk
  eocd.writeUInt16LE(entries.length, 10); // total entries
  eocd.writeUInt32LE(centralDir.length, 12); // size of central dir
  eocd.writeUInt32LE(offset, 16); // offset of central dir
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([...localParts, centralDir, eocd]);
}

/**
 * GET /api/admin/comment-copilot/download-extension
 * Dynamically packages public/extensions/plusmoments-connector/ + pre-configured default-config.json
 * into plusmoments-chrome-connector.zip for instant 1-click Admin download.
 */
export async function GET(request: Request) {
  try {
    const session = await getFreshAdminSession();
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const allowed =
      hasModulePermission(session, 'ADMIN_ONLY') ||
      hasModulePermission(session, 'CONTACT') ||
      hasModulePermission(session, 'BLOG');
    if (!allowed) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const extDir = path.join(process.cwd(), 'public', 'extensions', 'plusmoments-connector');
    if (!fs.existsSync(extDir)) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy thư mục Chrome Extension trên máy chủ.' },
        { status: 404 }
      );
    }

    const { ingestKey } = await getGroupReaderCookieConfig();
    const reqUrl = new URL(request.url);
    const serverUrl =
      reqUrl.hostname === 'localhost' || reqUrl.hostname === '127.0.0.1'
        ? reqUrl.origin
        : 'https://plusmoments.vn';

    const fileNames = fs.readdirSync(extDir).filter((f) => !f.startsWith('.'));
    const entries: Array<{ name: string; data: Buffer }> = [];

    for (const fileName of fileNames) {
      const fullPath = path.join(extDir, fileName);
      if (fs.statSync(fullPath).isFile()) {
        entries.push({
          name: `plusmoments-chrome-connector/${fileName}`,
          data: fs.readFileSync(fullPath),
        });
      }
    }

    // Pre-bundle default-config.json so the Admin does not need to manually paste syncToken on first use
    const defaultConfig = JSON.stringify(
      {
        serverUrl,
        syncToken: ingestKey,
      },
      null,
      2
    );
    entries.push({
      name: 'plusmoments-chrome-connector/default-config.json',
      data: Buffer.from(defaultConfig, 'utf8'),
    });

    const zipBuffer = buildZipBuffer(entries);

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': 'attachment; filename="plusmoments-chrome-connector.zip"',
        'Content-Length': String(zipBuffer.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: any) {
    console.error('[DOWNLOAD_EXTENSION_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Lỗi tạo gói tải Chrome Extension.' },
      { status: 500 }
    );
  }
}
