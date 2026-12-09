export interface ScannedDrivePhoto {
  id: string;
  fileName: string;
  url: string;
  thumbUrl: string;
  smallUrl: string;
  sizeBytes: number;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|heic|avif)$/i;

export function extractDriveFolderId(rawUrl: string): string | null {
  const input = String(rawUrl || '').trim();
  if (!input) return null;

  // Direct folder ID
  if (/^[a-zA-Z0-9_-]{15,80}$/.test(input)) {
    return input;
  }

  // Standard Google Drive folder URLs:
  // https://drive.google.com/drive/folders/{ID}
  // https://drive.google.com/drive/u/0/folders/{ID}?usp=sharing
  // https://drive.google.com/open?id={ID}
  const folderMatch = input.match(/\/folders\/([a-zA-Z0-9_-]{15,80})/);
  if (folderMatch?.[1]) return folderMatch[1];

  const idMatch = input.match(/[?&]id=([a-zA-Z0-9_-]{15,80})/);
  if (idMatch?.[1]) return idMatch[1];

  return null;
}

function buildPhotoItem(fileId: string, fileName: string, sizeBytes = 0): ScannedDrivePhoto {
  return {
    id: fileId,
    fileName,
    url: `/api/media/drive-image/${fileId}?sz=w1600`,
    thumbUrl: `/api/media/drive-image/${fileId}?sz=w480`,
    smallUrl: `/api/media/drive-image/${fileId}?sz=w800`,
    sizeBytes,
  };
}

/**
 * Scans a public Google Drive folder for image files (JPG/JPEG/PNG/WEBP).
 * Uses Google Drive API v3 when GOOGLE_DRIVE_API_KEY is available,
 * otherwise parses the public embedded folder view cleanly.
 */
export async function scanPublicGoogleDriveFolder(
  folderUrlOrId: string
): Promise<{ folderId: string; photos: ScannedDrivePhoto[] }> {
  const folderId = extractDriveFolderId(folderUrlOrId);
  if (!folderId) {
    throw new Error('Link thư mục Google Drive không hợp lệ. Vui lòng kiểm tra lại đường dẫn.');
  }

  const apiKey = (process.env.GOOGLE_DRIVE_API_KEY || '').trim();

  // Method 1: Official Google Drive API v3 (if API key configured)
  if (apiKey) {
    const photos: ScannedDrivePhoto[] = [];
    let pageToken = '';

    for (let page = 0; page < 5; page++) {
      const q = encodeURIComponent(
        `'${folderId}' in parents and trashed = false and mimeType contains 'image/'`
      );
      const fields = encodeURIComponent('nextPageToken,files(id,name,mimeType,size)');
      const url = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=${fields}&pageSize=100&orderBy=name&key=${encodeURIComponent(
        apiKey
      )}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;

      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) break;
      const data = await res.json();
      if (Array.isArray(data.files)) {
        for (const f of data.files) {
          if (f?.id && f?.name) {
            photos.push(buildPhotoItem(f.id, f.name, Number(f.size || 0)));
          }
        }
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }

    if (photos.length > 0) {
      return { folderId, photos };
    }
  }

  // Method 2: Public embedded folder view HTML parser (zero API key needed for public folders)
  const embedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
    folderId
  )}#list`;
  const res = await fetch(embedUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      Accept: 'text/html,application/xhtml+xml',
    },
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    throw new Error(
      'Không thể truy cập thư mục Google Drive. Hãy đảm bảo thư mục đã bật chế độ chia sẻ "Bất kỳ ai có đường liên kết đều có thể xem".'
    );
  }

  const html = await res.text();
  if (
    html.includes('ServiceLogin') ||
    html.includes('accounts.google.com') ||
    html.includes('You need access')
  ) {
    throw new Error(
      'Thư mục Google Drive đang ở chế độ riêng tư. Vui lòng bật quyền "Bất kỳ ai có đường liên kết đều có thể xem".'
    );
  }

  const photos: ScannedDrivePhoto[] = [];
  const seen = new Set<string>();

  // Parse entries from embeddedfolderview list items:
  // id="entry-{FILE_ID}" ... <div class="flip-entry-title">{FILENAME}</div>
  const entryRegex =
    /id="entry-([a-zA-Z0-9_-]{15,80})"[\s\S]*?<div[^>]*class="flip-entry-title"[^>]*>([^<]+)<\/div>/gi;

  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const fileId = match[1]?.trim();
    const rawTitle = match[2]
      ?.replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    if (fileId && rawTitle && !seen.has(fileId) && IMAGE_EXT_REGEX.test(rawTitle)) {
      seen.add(fileId);
      photos.push(buildPhotoItem(fileId, rawTitle, 0));
    }
  }

  // Fallback regex for alternative Drive link structure
  if (photos.length === 0) {
    const linkRegex =
      /\/file\/d\/([a-zA-Z0-9_-]{15,80})\/view[^>]*>[\s\S]*?([a-zA-Z0-9_ .-]+\.(?:jpe?g|png|webp|heic))/gi;
    while ((match = linkRegex.exec(html)) !== null) {
      const fileId = match[1]?.trim();
      const rawTitle = match[2]?.trim();
      if (fileId && rawTitle && !seen.has(fileId)) {
        seen.add(fileId);
        photos.push(buildPhotoItem(fileId, rawTitle, 0));
      }
    }
  }

  if (photos.length === 0) {
    throw new Error(
      'Không tìm thấy file ảnh (.jpg, .png, .webp) nào trong thư mục Google Drive này, hoặc thư mục chưa được chia sẻ công khai.'
    );
  }

  photos.sort((a, b) => a.fileName.localeCompare(b.fileName, undefined, { numeric: true }));
  return { folderId, photos };
}
