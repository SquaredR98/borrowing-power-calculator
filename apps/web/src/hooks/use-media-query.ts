'use client';

import { useSyncExternalStore } from 'react';

/**
 * True while the CSS media query matches. On the server (and during hydration)
 * it reports false, so the first render is the same on both sides.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
