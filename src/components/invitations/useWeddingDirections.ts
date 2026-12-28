'use client';

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  buildGoogleMapsDirectionsUrl,
  getDefaultWeddingTravelMode,
  isMobilePhoneDevice,
  type GoogleMapsTravelMode,
  type WeddingDirectionsTarget,
} from '@/lib/maps-converter';

export interface WeddingDirectionsState {
  directionsUrl: string;
  travelMode: GoogleMapsTravelMode;
  isMobileDevice: boolean;
  handleDirectionsClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Hydration-safe client hook that detects mobile phone vs desktop/computer:
 * - Mobile phones -> motorbike (`two-wheeler`) directions + show Save-to-Calendar button
 * - Desktops / computers -> car (`driving`) directions + hide Save-to-Calendar button
 */
export function useWeddingDirections(
  target: WeddingDirectionsTarget
): WeddingDirectionsState {
  // Keep SSR and initial hydration identical (`false` / `driving`), then immediately sync to the live device.
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(false);
  const travelMode = getDefaultWeddingTravelMode(isMobileDevice);

  useEffect(() => {
    const syncDevice = () => {
      setIsMobileDevice(isMobilePhoneDevice());
    };

    syncDevice();

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const coarseMq = window.matchMedia('(pointer: coarse)');
    const widthMq = window.matchMedia('(max-width: 767px)');

    const attachChangeListener = (mq: MediaQueryList, cb: () => void) => {
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', cb);
        return () => mq.removeEventListener('change', cb);
      }
      mq.addListener(cb);
      return () => mq.removeListener(cb);
    };

    const detachCoarse = attachChangeListener(coarseMq, syncDevice);
    const detachWidth = attachChangeListener(widthMq, syncDevice);

    return () => {
      detachCoarse();
      detachWidth();
    };
  }, []);

  const directionsUrl = useMemo(
    () =>
      buildGoogleMapsDirectionsUrl(
        {
          googleMapsUrl: target.googleMapsUrl,
          venueName: target.venueName,
          venueAddress: target.venueAddress,
        },
        travelMode
      ),
    [target.googleMapsUrl, target.venueName, target.venueAddress, travelMode]
  );

  const handleDirectionsClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const liveIsMobile = isMobilePhoneDevice();
      const liveMode = getDefaultWeddingTravelMode(liveIsMobile);
      const liveUrl = buildGoogleMapsDirectionsUrl(
        {
          googleMapsUrl: target.googleMapsUrl,
          venueName: target.venueName,
          venueAddress: target.venueAddress,
        },
        liveMode
      );

      if (liveIsMobile !== isMobileDevice) {
        setIsMobileDevice(liveIsMobile);
      }
      if (liveUrl && event.currentTarget.href !== liveUrl) {
        event.currentTarget.href = liveUrl;
      }
    },
    [target.googleMapsUrl, target.venueName, target.venueAddress, isMobileDevice]
  );

  return {
    directionsUrl,
    travelMode,
    isMobileDevice,
    handleDirectionsClick,
  };
}
