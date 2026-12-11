import React from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/auth';
import { isAdsCopilotOwner } from '@/lib/rbac';
import { AdsCopilotClient } from '@/components/admin/AdsCopilotClient';

export const dynamic = 'force-dynamic';

export default async function AdminAdsCopilotServerPage() {
  const session = await getAdminSession();
  if (!isAdsCopilotOwner(session)) {
    redirect('/admin');
  }

  return <AdsCopilotClient />;
}
