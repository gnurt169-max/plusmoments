'use client';

import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  buildGoogleMapsDirectionsUrl,
  getDefaultWeddingTravelMode,
  type GoogleMapsTravelMode,
  type WeddingDirectionsTarget,
} from '@/lib/maps-converter';

export interface WeddingDirectionsState {
  directionsUrl: string;
  travelMode: GoogleMapsTravelMode;
  handleDirectionsClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/**
 * Hydration-safe client hook that builds a device-aware Google Maps Directions link:
 * - Mobile phones -> motorbike (`two-wheeler`)
 * - Desktops / computers -> car (`driving`)
 */
export function useWeddingDirections(
  target: WeddingDirectionsTarget
): WeddingDirectionsState {
  // Keep SSR and initial hydration identical (`driving`), then immediately sync to the live device.
  const [travelMode, setTravelMode] = useState<GoogleMapsTravelMode>('driving');

  useEffect(() => {
    const syncTravelMode = () => {
      setTravelMode(getDefaultWeddingTravelMode());
    };

    syncTravelMode();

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

    const detachCoarse = attachChangeListener(coarseMq, syncTravelMode);
    const detachWidth = attachChangeListener(widthMq, syncTravelMode);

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
      const liveMode = getDefaultWeddingTravelMode();
      const liveUrl = buildGoogleMapsDirectionsUrl(
        {
          googleMapsUrl: target.googleMapsUrl,
          venueName: target.venueName,
          venueAddress: target.venueAddress,
        },
        liveMode
      );

      if (liveMode !== travelMode) {
        setTravelMode(liveMode);
      }
      if (liveUrl && event.currentTarget.href !== liveUrl) {
        event.currentTarget.href = liveUrl;
      }
    },
    [target.googleMapsUrl, target.venueName, target.venueAddress, travelMode]
  );

  return {
    directionsUrl,
    travelMode,
    handleDirectionsClick,
  };
}
