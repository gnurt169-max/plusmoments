import React from 'react';
import { redirect } from 'next/navigation';
import { getFreshAdminSession } from '@/lib/auth';
import { ForceChangePasswordGate } from '@/components/admin/ForceChangePasswordGate';

export const dynamic = 'force-dynamic';

export default async function AdminChangePasswordPage() {
  const session = await getFreshAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  return (
    <ForceChangePasswordGate
      fullName={session.fullName}
      username={session.username}
      displayLabel={session.displayLabel}
      isBlankPassword={Boolean(session.hasBlankPassword)}
      hasBlankPassword={Boolean(session.hasBlankPassword)}
    />
  );
}
