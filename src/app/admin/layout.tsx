import React from 'react';
import { headers } from 'next/headers';
import { MediaImportProvider } from '@/context/MediaImportContext';
import { AdminNavProvider } from '@/context/AdminNavContext';
import { BackgroundImportWidget } from '@/components/admin/BackgroundImportWidget';
import { AdminMediaJobBanner } from '@/components/admin/AdminMediaJobBanner';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminForbiddenView } from '@/components/admin/AdminForbiddenView';
import { ForceChangePasswordGate } from '@/components/admin/ForceChangePasswordGate';
import { GlobalAiProgressBar } from '@/components/admin/GlobalAiProgressBar';
import { getFreshAdminSession } from '@/lib/auth';
import {
  canAccessAdminPath,
  getRequiredScopeForAdminPath,
  isAdsCopilotOwner,
  isSuperAdminUser,
} from '@/lib/rbac';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = headers();
  const pathname = headersList.get('x-pathname') || '/admin';

  // If on login page, render clean full-page without admin sidebar & header
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  // Layer 2 Server Route Guard: check live DB role, mandatory password change & module permissions
  const session = await getFreshAdminSession();

  // Force first-login password change gate (blocks ALL /admin/* pages until activated)
  if (session?.mustChangePassword) {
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

  const isAuthorizedForRoute = session ? canAccessAdminPath(session, pathname) : true;
  const requiredScope = getRequiredScopeForAdminPath(pathname);
  const isSuperAdmin = Boolean(session && (isSuperAdminUser(session) || isAdsCopilotOwner(session)));

  return (
    <MediaImportProvider>
      <AdminNavProvider>
        <div className="flex h-screen w-screen overflow-hidden bg-[#F8F7F4] text-stone-900 font-sans">
          {/* RESPONSIVE SIDEBAR (Layer 1 UI Filtering) */}
          <AdminSidebar />

          {/* RIGHT CONTENT COLUMN */}
          <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
            {/* TOP ADMIN HEADER */}
            <AdminHeader />

            {/* SUPER-ADMIN EXCLUSIVE GLOBAL LIVE AI PROGRESS BAR */}
            {isSuperAdmin && <GlobalAiProgressBar />}

            {/* SCROLLABLE MAIN CONTENT AREA */}
            <main id="main-content" className="flex-1 overflow-y-auto bg-[#F8F7F4]">
              {session && !isAuthorizedForRoute ? (
                <AdminForbiddenView
                  user={session}
                  requiredScope={requiredScope}
                  attemptedPath={pathname}
                />
              ) : (
                children
              )}
            </main>
          </div>
        </div>
        <BackgroundImportWidget />
        <AdminMediaJobBanner />
      </AdminNavProvider>
    </MediaImportProvider>
  );
}
