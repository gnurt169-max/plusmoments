import { NextResponse } from 'next/server';
import { getSystemSettings } from '@/lib/settings';
import {
  DEFAULT_EMAIL,
  DEFAULT_PHONE,
  DEFAULT_PHONE_DISPLAY,
  DEFAULT_STUDIO_ADDRESS,
  buildZaloUrl,
} from '@/lib/constants/contact';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSystemSettings();
    const resolvedHotline = settings.hotline || DEFAULT_PHONE;

    const contact = {
      hotline: resolvedHotline,
      hotlineDisplay: settings.hotlineDisplay || resolvedHotline || DEFAULT_PHONE_DISPLAY,
      zaloPhone: settings.zaloNumber || resolvedHotline || DEFAULT_PHONE,
      zaloUrl: buildZaloUrl(settings.zaloUrl, settings.zaloNumber || resolvedHotline),
      messengerUrl: settings.messengerUrl || '',
      promoText: settings.promoText || 'Đặt Lịch Tư Vấn Concept Riêng',
      address: settings.studioAddress || DEFAULT_STUDIO_ADDRESS,
      email: settings.email || DEFAULT_EMAIL,
      googleMapsUrl: settings.googleMapsUrl || '',
      openingHours: settings.openingHours || '',
      logoType: settings.logoType || 'TEXT',
      brandNamePart1: settings.brandNamePart1 || 'PLUS',
      brandNamePart2: settings.brandNamePart2 || 'MOMENTS',
      brandSubtitle: settings.brandSubtitle || 'LUXURY WEDDING STUDIO',
      logoLightUrl: settings.logoLightUrl || null,
      logoDarkUrl: settings.logoDarkUrl || null,
      logoTextPrimary: settings.logoTextPrimary || 'PLUS MOMENTS',
      logoTextSecondary: settings.logoTextSecondary || 'LUXURY WEDDING STUDIO',
      logoFontFamily: settings.logoFontFamily || 'Playfair Display',
      logoFontSize: settings.logoFontSize ?? 24,
      logoFontWeight: settings.logoFontWeight || '600',
      logoLetterSpacing: settings.logoLetterSpacing || '0.15em',
      logoColorLight: settings.logoColorLight || '#1A1614',
      logoColorDark: settings.logoColorDark || '#F5F2EB',
      logoAccentColor: settings.logoAccentColor || '#C5A880',
      themePrimaryColor: settings.themePrimaryColor || '#C5A880',
      themeBgColor: settings.themeBgColor || '#FAF8F5',
      themeTextColor: settings.themeTextColor || '#1C1917',
    };

    return NextResponse.json(
      { success: true, contact },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=10, stale-while-revalidate=59',
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}

