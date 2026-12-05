import { NextResponse } from 'next/server';
import { requireMediaAdminAction } from '@/lib/auth';
import { DELETE as foldersDeleteHandler } from '../route';

export const dynamic = 'force-dynamic';

export async function DELETE(request: Request) {
  const auth = await requireMediaAdminAction();
  if (!auth.authorized) return auth.response;
  return foldersDeleteHandler(request);
}

export async function POST(request: Request) {
  const auth = await requireMediaAdminAction();
  if (!auth.authorized) return auth.response;
  return foldersDeleteHandler(request);
}

