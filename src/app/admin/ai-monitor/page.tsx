import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner, isSuperAdminUser } from '@/lib/rbac';
import AiMonitorClient from '@/components/admin/AiMonitorClient';

export const dynamic = 'force-dynamic';

export default async function AdminAiMonitorPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect('/admin/login');
  }
  if (!isSuperAdminUser(session) && !isAdsCopilotOwner(session)) {
    redirect('/admin?error=forbidden');
  }

  return <AiMonitorClient />;
}
