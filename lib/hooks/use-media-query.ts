'use client';

import { useState, useEffect } from 'react';

/**
 * Reactive media query hook for responsive rendering decisions.
 * Returns true when viewport is at or below the given breakpoint.
 *
 * Usage: const isMobile = useMediaQuery(768);
 */
export function useMediaQuery(maxWidth: number): boolean {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${maxWidth}px)`);
    setMatches(mql.matches);

    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [maxWidth]);

  return matches;
}
