import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import {
  createProofingToken,
  getProofingCookieName,
  verifyProofingToken,
} from '@/lib/proofing-auth';
import { scanProofingFolderImages } from '@/lib/proofing-fs';
import { resolveMediaListDimensions } from '@/lib/server-image-dimensions';
import { getSystemSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

interface Props {
  params: { code: string };
}

export async function GET(request: Request, { params }: Props) {
  try {
    const { code } = params;
    if (!code) {
      return NextResponse.json({ success: false, error: 'Thiếu mã dự án.' }, { status: 400 });
    }

    const gallery = await prisma.clientGallery.findUnique({
      where: { code: code.toLowerCase().trim() },
    });

    if (!gallery) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy bộ sưu tập ảnh.' },
        { status: 404 }
      );
    }

    const settings = await getSystemSettings().catch(() => null);
    const studioInfo = {
      siteName: settings?.siteName || 'PlusMoments Wedding Pictures & Films',
      hotline: settings?.hotline || '0901 577 993',
      zalo: settings?.zaloNumber || settings?.hotline || '0901577993',
      email: settings?.contactEmail || 'contact@plusmoments.vn',
    };

    // Check PIN authentication cookie OR valid ?pin= query param for 1-tap Zalo auto-unlock
    const cookieStore = cookies();
    const cookieName = getProofingCookieName(gallery.code);
    const clientToken = cookieStore.get(cookieName)?.value;
    const { searchParams } = new URL(request.url);
    const queryPin = (searchParams.get('pin') || '').trim();

    let isAuthenticated = verifyProofingToken(gallery.code, gallery.pinCode, clientToken);
    let shouldSetAutoCookie = false;

    if (!isAuthenticated && queryPin && queryPin === gallery.pinCode) {
      isAuthenticated = true;
      shouldSetAutoCookie = true;
    }

    if (!isAuthenticated) {
      return NextResponse.json(
        {
          authenticated: false,
          coupleName: gallery.coupleName,
          shootDate: gallery.shootDate,
          coverImage: gallery.coverImage,
          studioMessage: gallery.studioMessage,
          studio: studioInfo,
        },
        { status: 401 }
      );
    }

    // Authenticated: load photos from either Google Drive JSON or local Media Folder
    let photos: any[] = [];
    if (gallery.sourceType === 'GOOGLE_DRIVE') {
      try {
        const parsed = JSON.parse(gallery.drivePhotosJson || '[]');
        photos = Array.isArray(parsed) ? parsed : [];
      } catch {
        photos = [];
      }
    } else {
      const rawPhotos = scanProofingFolderImages(gallery.folderSlug);
      photos = await resolveMediaListDimensions(rawPhotos);
    }

    let selections: Record<string, { photobook?: boolean; portrait?: boolean; note?: string }> = {};
    try {
      selections = JSON.parse(gallery.selectionsJson || '{}');
    } catch {
      selections = {};
    }

    const response = NextResponse.json({
      authenticated: true,
      gallery: {
        id: gallery.id,
        code: gallery.code,
        coupleName: gallery.coupleName,
        shootDate: gallery.shootDate,
        deliveryType: gallery.deliveryType,
        sourceType: gallery.sourceType,
        studioMessage: gallery.studioMessage,
        coverImage: gallery.coverImage,
        maxRetouch: gallery.maxRetouch,
        maxPhotobook: gallery.maxPhotobook,
        allowDownload: gallery.allowDownload,
        status: gallery.status,
        clientNote: gallery.clientNote,
        submittedAt: gallery.submittedAt,
        expiresAt: gallery.expiresAt,
      },
      photos,
      selections,
      studio: studioInfo,
    });

    if (shouldSetAutoCookie) {
      const token = createProofingToken(gallery.code, gallery.pinCode);
      response.cookies.set(cookieName, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }

    return response;
  } catch (error: any) {
    console.error('[PROOFING_GET_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Lỗi khi tải dữ liệu bộ ảnh.' },
      { status: 500 }
    );
  }
}
