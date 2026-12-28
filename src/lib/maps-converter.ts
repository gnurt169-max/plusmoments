/**
 * Smart Google Maps URL Auto-Converter
 * Automatically parses any user-provided Google Maps input (iframe embed code,
 * mobile share link maps.app.goo.gl, desktop place link, or text address)
 * into both an iframe embed URL and a direct share / navigation URL.
 */

export interface GoogleMapsResolved {
  embedUrl: string;
  shareUrl: string;
}

export function resolveGoogleMapsUrl(
  inputUrl?: string | null,
  fallbackAddress?: string | null
): GoogleMapsResolved {
  const cleanInput = (inputUrl || '').trim();

  // 1. If user pasted a full <iframe> snippet, extract src="..."
  const iframeMatch = cleanInput.match(/src=["'](.*?)["']/i);
  let rawUrl = (iframeMatch ? iframeMatch[1] : cleanInput).trim();

  // If input is empty
  if (!rawUrl) {
    if (fallbackAddress && fallbackAddress.trim()) {
      const encoded = encodeURIComponent(fallbackAddress.trim());
      return {
        embedUrl: `https://www.google.com/maps?q=${encoded}&output=embed`,
        shareUrl: `https://www.google.com/maps/dir/?api=1&destination=${encoded}`,
      };
    }
    return { embedUrl: '', shareUrl: '' };
  }

  // 2. If user typed plain address text without protocol
  if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    // If it looks like a domain without scheme (e.g. maps.app.goo.gl/xyz or google.com/maps/...)
    if (rawUrl.includes('google.com') || rawUrl.includes('goo.gl')) {
      rawUrl = `https://${rawUrl}`;
    } else {
      // Plain text address
      const encoded = encodeURIComponent(rawUrl);
      return {
        embedUrl: `https://www.google.com/maps?q=${encoded}&output=embed`,
        shareUrl: `https://www.google.com/maps/dir/?api=1&destination=${encoded}`,
      };
    }
  }

  // 3. If already a standard Google Maps Embed URL (/maps/embed)
  if (rawUrl.includes('/maps/embed')) {
    return {
      embedUrl: rawUrl,
      shareUrl: rawUrl.replace('/maps/embed', '/maps'),
    };
  }

  // 4. If it contains a place path: /maps/place/LOCATION_NAME
  const placeMatch = rawUrl.match(/\/place\/([^/@?]+)/);
  if (placeMatch && placeMatch[1]) {
    const placeName = decodeURIComponent(placeMatch[1].replace(/\+/g, ' '));
    return {
      embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(placeName)}&output=embed`,
      shareUrl: rawUrl,
    };
  }

  // 5. If it contains a search query parameter ?q=LOCATION
  const qMatch = rawUrl.match(/[?&]q=([^&]+)/);
  if (qMatch && qMatch[1]) {
    const qVal = decodeURIComponent(qMatch[1].replace(/\+/g, ' '));
    return {
      embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(qVal)}&output=embed`,
      shareUrl: rawUrl,
    };
  }

  // 6. If it's a mobile shortened link (maps.app.goo.gl or goo.gl/maps)
  // Shortened URLs cannot be embedded directly in an iframe due to X-Frame-Options: SAMEORIGIN.
  // We use fallbackAddress (or search query) for the iframe embed, and the short link for direct share!
  if (rawUrl.includes('goo.gl') || rawUrl.includes('maps.app.goo.gl')) {
    const embedQuery = fallbackAddress && fallbackAddress.trim()
      ? fallbackAddress.trim()
      : rawUrl;
    return {
      embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(embedQuery)}&output=embed`,
      shareUrl: rawUrl,
    };
  }

  // 7. Generic fallback for any other Google Maps link
  const embedTarget = fallbackAddress && fallbackAddress.trim()
    ? fallbackAddress.trim()
    : rawUrl;
  return {
    embedUrl: `https://www.google.com/maps?q=${encodeURIComponent(embedTarget)}&output=embed`,
    shareUrl: rawUrl,
  };
}

export type GoogleMapsTravelMode = 'two-wheeler' | 'driving';

export interface WeddingDirectionsTarget {
  googleMapsUrl?: string | null;
  venueName?: string | null;
  venueAddress?: string | null;
}

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function buildFallbackDestination(
  venueName?: string | null,
  venueAddress?: string | null
): string {
  const name = (venueName || '').trim();
  const address = (venueAddress || '').trim();
  const isGenericAddress = /^tư\s*gia$/i.test(address);
  const usableAddress = isGenericAddress ? '' : address;

  if (name && usableAddress) {
    if (usableAddress.toLowerCase().includes(name.toLowerCase())) {
      return usableAddress;
    }
    return `${name}, ${usableAddress}`;
  }
  return usableAddress || name;
}

function isGoogleMapsHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'maps.app.goo.gl' ||
    host === 'goo.gl' ||
    host === 'maps.google.com' ||
    host === 'maps.google.com.vn' ||
    /(^|\.)google\.[a-z.]+$/i.test(host)
  );
}

function isShortGoogleMapsHost(hostname: string, pathname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'maps.app.goo.gl' ||
    (host === 'goo.gl' && pathname.toLowerCase().startsWith('/maps'))
  );
}

function extractPinCoordsFromUrl(rawHref: string): string | null {
  const exactPinMatch =
    rawHref.match(/!8m2!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
    rawHref.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (exactPinMatch) {
    return `${exactPinMatch[1]},${exactPinMatch[2]}`;
  }
  return null;
}

/**
 * Detect whether the current viewer is on a mobile phone.
 * Mobile phones default to motorbike (`two-wheeler`), while desktops/laptops default to car (`driving`).
 */
export function isMobilePhoneDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return false;
  }

  const ua = navigator.userAgent || '';

  // 1. Explicit mobile phone User-Agent (iPhone, Android Mobile, Zalo/Facebook mobile WebViews, etc.)
  const isPhoneUa =
    /iPhone|iPod|Windows Phone|BlackBerry|IEMobile|Opera Mini/i.test(ua) ||
    (/Android/i.test(ua) && /Mobile/i.test(ua));
  if (isPhoneUa) {
    return true;
  }

  // 2. Modern User-Agent Client Hints (Chromium Android & mobile emulation)
  const navWithUaData = navigator as Navigator & {
    userAgentData?: { mobile?: boolean };
  };
  if (navWithUaData.userAgentData?.mobile === true) {
    return true;
  }

  // 3. Fallback for mobile WebViews or responsive touch-phone emulation
  const isCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const isPhoneViewport =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(max-width: 767px)').matches;

  return isCoarsePointer && isPhoneViewport;
}

export function getDefaultWeddingTravelMode(isMobile?: boolean): GoogleMapsTravelMode {
  const mobile = typeof isMobile === 'boolean' ? isMobile : isMobilePhoneDevice();
  return mobile ? 'two-wheeler' : 'driving';
}

function composeGoogleMapsDirUrl(
  destination: string,
  travelMode: GoogleMapsTravelMode,
  extras?: {
    origin?: string | null;
    originPlaceId?: string | null;
    destinationPlaceId?: string | null;
    waypoints?: string | null;
  }
): string {
  const params = new URLSearchParams();
  params.set('api', '1');
  if (extras?.origin?.trim()) {
    params.set('origin', extras.origin.trim());
  }
  if (extras?.originPlaceId?.trim()) {
    params.set('origin_place_id', extras.originPlaceId.trim());
  }
  params.set('destination', destination.trim());
  if (extras?.destinationPlaceId?.trim()) {
    params.set('destination_place_id', extras.destinationPlaceId.trim());
  }
  if (extras?.waypoints?.trim()) {
    params.set('waypoints', extras.waypoints.trim());
  }
  params.set('travelmode', travelMode);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Convert any stored Google Maps URL (search, place, dir, embed, short link) or venue address
 * into a Google Maps Directions URL with the requested travel mode (`two-wheeler` or `driving`).
 */
export function buildGoogleMapsDirectionsUrl(
  target: WeddingDirectionsTarget,
  travelMode: GoogleMapsTravelMode
): string {
  const cleanInput = (target.googleMapsUrl || '').trim();
  const iframeMatch = cleanInput.match(/src=["'](.*?)["']/i);
  let rawUrl = (iframeMatch ? iframeMatch[1] : cleanInput).trim();
  const fallbackDestination = buildFallbackDestination(
    target.venueName,
    target.venueAddress
  );

  // Empty URL -> build directly from venueName / venueAddress
  if (!rawUrl) {
    return fallbackDestination
      ? composeGoogleMapsDirUrl(fallbackDestination, travelMode)
      : '';
  }

  // Guard against unsafe protocols (e.g. javascript:, data:)
  if (/^[a-z][a-z0-9+.-]*:/i.test(rawUrl) && !/^https?:\/\//i.test(rawUrl)) {
    return fallbackDestination
      ? composeGoogleMapsDirUrl(fallbackDestination, travelMode)
      : '';
  }

  // Plain text without protocol
  if (!/^https?:\/\//i.test(rawUrl)) {
    if (rawUrl.includes('google.com') || rawUrl.includes('goo.gl')) {
      rawUrl = `https://${rawUrl}`;
    } else {
      return composeGoogleMapsDirUrl(rawUrl, travelMode);
    }
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return fallbackDestination
      ? composeGoogleMapsDirUrl(fallbackDestination, travelMode)
      : '';
  }

  if (!isGoogleMapsHost(parsedUrl.hostname)) {
    return rawUrl;
  }

  // Shortened mobile links (maps.app.goo.gl / goo.gl/maps) ignore query params on redirect,
  // so use the structured venue destination when available to guarantee directions + travelmode.
  if (isShortGoogleMapsHost(parsedUrl.hostname, parsedUrl.pathname)) {
    return fallbackDestination
      ? composeGoogleMapsDirUrl(fallbackDestination, travelMode)
      : rawUrl;
  }

  const pathname = parsedUrl.pathname;
  const searchParams = parsedUrl.searchParams;

  // 1. Existing Google Maps Directions URL with ?destination=...
  const existingDestination = searchParams.get('destination')?.trim();
  if (existingDestination) {
    return composeGoogleMapsDirUrl(existingDestination, travelMode, {
      origin: searchParams.get('origin'),
      originPlaceId: searchParams.get('origin_place_id'),
      destinationPlaceId: searchParams.get('destination_place_id'),
      waypoints: searchParams.get('waypoints'),
    });
  }

  // 2. Embed URL (/maps/embed?pb=...)
  if (pathname.includes('/maps/embed')) {
    const qEmbed = searchParams.get('q')?.trim();
    if (qEmbed) {
      return composeGoogleMapsDirUrl(qEmbed, travelMode);
    }
    const pb = searchParams.get('pb') || '';
    const embedCoordMatch = pb.match(/!2d(-?\d+(?:\.\d+)?)!3d(-?\d+(?:\.\d+)?)/);
    if (embedCoordMatch) {
      return composeGoogleMapsDirUrl(
        `${embedCoordMatch[2]},${embedCoordMatch[1]}`,
        travelMode
      );
    }
    const embedPlaceMatch = pb.match(/!2s([^!]+)/);
    if (embedPlaceMatch?.[1]) {
      const decoded = safeDecodeURIComponent(embedPlaceMatch[1].replace(/\+/g, ' ')).trim();
      if (decoded) {
        return composeGoogleMapsDirUrl(decoded, travelMode);
      }
    }
    return fallbackDestination
      ? composeGoogleMapsDirUrl(fallbackDestination, travelMode)
      : rawUrl.replace('/maps/embed', '/maps');
  }

  // 3. Query-based Google Maps links (?query=..., ?q=..., ?daddr=..., ?ll=...)
  const queryDest = (
    searchParams.get('query') ||
    searchParams.get('q') ||
    searchParams.get('daddr') ||
    searchParams.get('ll') ||
    ''
  ).trim();
  if (queryDest) {
    return composeGoogleMapsDirUrl(queryDest, travelMode, {
      destinationPlaceId:
        searchParams.get('query_place_id') || searchParams.get('destination_place_id'),
    });
  }

  // 4. Path-based /maps/dir/<origin>/<destination>/...
  const dirPathMatch = pathname.match(/\/maps\/dir\/(.+)/i);
  if (dirPathMatch?.[1]) {
    const pinCoords = extractPinCoordsFromUrl(parsedUrl.href);
    if (pinCoords) {
      return composeGoogleMapsDirUrl(pinCoords, travelMode);
    }
    const segments = dirPathMatch[1]
      .split('/')
      .map((seg) => safeDecodeURIComponent(seg.replace(/\+/g, ' ')).trim())
      .filter((seg) => seg && !seg.startsWith('@') && !seg.startsWith('data='));
    const lastSegment = segments[segments.length - 1];
    if (lastSegment) {
      return composeGoogleMapsDirUrl(lastSegment, travelMode);
    }
  }

  // 5. Place URL (/maps/place/NAME/@lat,lng/data=...!3dLAT!4dLNG)
  if (/\/maps\/place\//i.test(pathname)) {
    const pinCoords = extractPinCoordsFromUrl(parsedUrl.href);
    if (pinCoords) {
      return composeGoogleMapsDirUrl(pinCoords, travelMode);
    }
    const placeMatch = pathname.match(/\/place\/([^/@?]+)/i);
    if (placeMatch?.[1]) {
      const placeName = safeDecodeURIComponent(placeMatch[1].replace(/\+/g, ' ')).trim();
      if (placeName) {
        return composeGoogleMapsDirUrl(placeName, travelMode);
      }
    }
  }

  // 6. Bare viewport coordinates URL (/maps/@lat,lng,17z)
  const atCoordMatch = pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atCoordMatch) {
    return composeGoogleMapsDirUrl(`${atCoordMatch[1]},${atCoordMatch[2]}`, travelMode);
  }

  // 7. Fallback to venueName / venueAddress if the link had no extractable target
  if (fallbackDestination) {
    return composeGoogleMapsDirUrl(fallbackDestination, travelMode);
  }

  return rawUrl;
}

