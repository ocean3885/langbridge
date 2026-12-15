'use client';

import { useEffect, useRef } from 'react';

export function usePracticeEnterKey({
  enabled,
  onEnter,
}: {
  enabled: boolean;
  onEnter: () => void;
}) {
  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.key !== 'Enter' ||
        event.isComposing ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      ) {
        return;
      }

      if (typeof document !== 'undefined') {
        if (document.querySelector('[role="dialog"]')) {
          return;
        }

        const active = document.activeElement;
        if (active instanceof HTMLElement) {
          const tag = active.tagName;
          if (
            tag === 'INPUT' ||
            tag === 'TEXTAREA' ||
            tag === 'SELECT' ||
            tag === 'A' ||
            active.isContentEditable ||
            active.dataset.enterIgnore === 'true'
          ) {
            return;
          }
        }
      }

      event.preventDefault();
      onEnterRef.current();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled]);
}
