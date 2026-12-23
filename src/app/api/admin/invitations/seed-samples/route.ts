import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAdminSession } from '@/lib/auth';
import {
  seedSampleInvitationsFromAlbums,
  createSampleInvitationFromSingleAlbum,
} from '@/lib/sample-invitations';
import {
  INVITATION_TEMPLATES,
  type FineArtThemeId,
} from '@/lib/invitations/templates';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: 'Chưa đăng nhập quản trị viên' },
        { status: 401 }
      );
    }

    let body: { albumId?: string; themeId?: string } = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    // Mode 1: Generate a sample invitation from 1 specifically selected Album
    if (body.albumId && typeof body.albumId === 'string') {
      const validThemeId =
        body.themeId && body.themeId in INVITATION_TEMPLATES
          ? (body.themeId as FineArtThemeId)
          : undefined;

      const sample = await createSampleInvitationFromSingleAlbum(
        body.albumId.trim(),
        validThemeId
      );

      revalidatePath('/thiep-cuoi-online');
      revalidatePath('/thiep-cuoi');
      revalidatePath('/thiep-cuoi/[slug]', 'page');
      revalidatePath(`/thiep-cuoi/${sample.slug}`);

      return NextResponse.json({
        success: true,
        mode: 'single',
        sample,
        message: `Đã tạo thiệp mẫu "${sample.groomName} & ${sample.brideName}" (${sample.themeName}) từ album "${sample.sourceAlbumTitle}"!`,
      });
    }

    // Mode 2: Generate / Refresh all 4 Haute Couture Sample Invitations from published Albums
    const result = await seedSampleInvitationsFromAlbums();

    revalidatePath('/thiep-cuoi-online');
    revalidatePath('/thiep-cuoi');
    revalidatePath('/thiep-cuoi/[slug]', 'page');
    revalidatePath('/sitemap.xml');
    for (const s of result.samples) {
      revalidatePath(`/thiep-cuoi/${s.slug}`);
    }

    return NextResponse.json({
      success: true,
      mode: 'all',
      ...result,
    });
  } catch (error: any) {
    console.error('[seed-samples] Error generating sample invitations:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Không thể sinh thiệp mẫu từ kho Album',
      },
      { status: 500 }
    );
  }
}
