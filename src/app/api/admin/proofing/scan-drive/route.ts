import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth';
import { scanPublicGoogleDriveFolder } from '@/lib/drive-folder-scanner';

export const dynamic = 'force-dynamic';

const scanSchema = z.object({
  driveFolderUrl: z.string().min(10, 'Vui lòng nhập đường dẫn thư mục Google Drive.'),
});

export async function POST(request: Request) {
  try {
    const auth = await requirePermission('ALBUMS');
    if (!auth.authorized) return auth.response;

    const json = await request.json();
    const parsed = scanSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'URL không hợp lệ.' },
        { status: 400 }
      );
    }

    const { folderId, photos } = await scanPublicGoogleDriveFolder(
      parsed.data.driveFolderUrl
    );

    return NextResponse.json({
      success: true,
      folderId,
      totalPhotos: photos.length,
      photos,
    });
  } catch (error: any) {
    console.error('[POST /api/admin/proofing/scan-drive ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Không thể quét thư mục Google Drive.',
      },
      { status: 400 }
    );
  }
}
