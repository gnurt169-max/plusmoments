import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getProofingCookieName, verifyProofingToken } from '@/lib/proofing-auth';
import { sanitizePlainText } from '@/lib/security';

export const dynamic = 'force-dynamic';

interface Props {
  params: { code: string };
}

interface SelectionEntry {
  retouch?: boolean;
  photobook?: boolean;
  portrait?: boolean; // legacy alias
  note?: string;
}

export async function PATCH(request: Request, { params }: Props) {
  try {
    const { code } = params;
    const gallery = await prisma.clientGallery.findUnique({
      where: { code: code.toLowerCase().trim() },
    });

    if (!gallery) {
      return NextResponse.json(
        { success: false, error: 'Không tìm thấy bộ sưu tập.' },
        { status: 404 }
      );
    }

    const cookieStore = cookies();
    const cookieName = getProofingCookieName(gallery.code);
    const clientToken = cookieStore.get(cookieName)?.value;

    if (!verifyProofingToken(gallery.code, gallery.pinCode, clientToken)) {
      return NextResponse.json(
        { success: false, error: 'Phiên đăng nhập hết hạn hoặc chưa nhập mã PIN.' },
        { status: 401 }
      );
    }

    if (gallery.status === 'SUBMITTED' || gallery.status === 'COMPLETED') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Danh sách chọn ảnh đang được khóa. Vui lòng liên hệ PlusMoments nếu hai bạn cần mở khóa để chỉnh sửa lại.',
        },
        { status: 400 }
      );
    }

    const body = await request.json();

    // Support Reset All Selections (when gallery is OPEN)
    if (body.resetAll === true) {
      await prisma.clientGallery.update({
        where: { id: gallery.id },
        data: { selectionsJson: '{}' },
      });
      return NextResponse.json({
        success: true,
        selections: {},
        counts: { retouch: 0, photobook: 0 },
      });
    }

    const fileName = String(body.fileName || '').trim();

    if (!fileName) {
      return NextResponse.json(
        { success: false, error: 'Thiếu tên tệp ảnh.' },
        { status: 400 }
      );
    }

    let selections: Record<string, SelectionEntry> = {};
    try {
      selections = JSON.parse(gallery.selectionsJson || '{}');
    } catch {
      selections = {};
    }

    const currentItem: SelectionEntry = { ...(selections[fileName] || {}) };

    // 1. Retouch toggle (also accepts legacy portrait key gracefully)
    if (body.retouch !== undefined) {
      currentItem.retouch = Boolean(body.retouch);
    } else if (body.portrait !== undefined) {
      currentItem.retouch = Boolean(body.portrait);
    }

    // 2. Photobook toggle
    if (body.photobook !== undefined) {
      currentItem.photobook = Boolean(body.photobook);
    }

    // 3. Retouch note (auto-enables retouch if note is non-empty)
    if (body.note !== undefined) {
      const cleanNote = sanitizePlainText(body.note, 500);
      currentItem.note = cleanNote;
      if (cleanNote.length > 0) {
        currentItem.retouch = true;
      }
    }

    if (!currentItem.retouch && !currentItem.photobook && !currentItem.note) {
      delete selections[fileName];
    } else {
      selections[fileName] = {
        retouch: Boolean(currentItem.retouch),
        photobook: Boolean(currentItem.photobook),
        note: currentItem.note || '',
      };
    }

    await prisma.clientGallery.update({
      where: { id: gallery.id },
      data: {
        selectionsJson: JSON.stringify(selections),
      },
    });

    const retouchCount = Object.values(selections).filter(
      (s) => Boolean(s?.retouch || s?.portrait)
    ).length;
    const photobookCount = Object.values(selections).filter((s) => Boolean(s?.photobook)).length;

    let overLimitWarning: string | null = null;
    if (body.retouch && retouchCount > gallery.maxRetouch) {
      overLimitWarning = `Bạn đã chọn ${retouchCount}/${gallery.maxRetouch} ảnh Chỉnh Ảnh (vượt ${retouchCount - gallery.maxRetouch} ảnh so với hạn mức gói — Studio sẽ ghi nhận khi chốt danh sách).`;
    } else if (body.photobook && photobookCount > gallery.maxPhotobook) {
      overLimitWarning = `Bạn đã chọn ${photobookCount}/${gallery.maxPhotobook} ảnh In Photobook (vượt ${photobookCount - gallery.maxPhotobook} ảnh so với hạn mức gói — Studio sẽ ghi nhận khi chốt danh sách).`;
    }

    return NextResponse.json({
      success: true,
      selections,
      counts: {
        retouch: retouchCount,
        photobook: photobookCount,
      },
      overLimitWarning,
    });
  } catch (error: any) {
    console.error('[PROOFING_SELECT_ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Không thể lưu lựa chọn ảnh lúc này.' },
      { status: 500 }
    );
  }
}
