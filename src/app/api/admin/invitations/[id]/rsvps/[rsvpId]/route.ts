import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function DELETE(
  request: Request,
  { params }: { params: { id: string; rsvpId: string } }
) {
  try {
    const auth = await requirePermission('INVITATIONS');
    if (!auth.authorized) return auth.response;

    await prisma.invitationRsvp.delete({
      where: { id: params.rsvpId },
    });

    return NextResponse.json({ success: true, message: 'Đã xóa phản hồi / lời chúc thành công' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
