'use client';

import { useState, useCallback, useRef } from 'react';

interface CompletionToggleProps {
  completed: boolean;
  onToggle: () => Promise<void>;
}

export function CompletionToggle({ completed, onToggle }: CompletionToggleProps) {
  const [isToggling, setIsToggling] = useState(false);
  const lastToggleRef = useRef(0);

  const handleToggle = useCallback(async () => {
    // Debounce: ignore clicks within 300ms
    const now = Date.now();
    if (now - lastToggleRef.current < 300) return;
    lastToggleRef.current = now;

    if (isToggling) return;
    setIsToggling(true);
    try {
      await onToggle();
    } finally {
      setIsToggling(false);
    }
  }, [isToggling, onToggle]);

  return (
    <input
      type="checkbox"
      checked={completed}
      onChange={handleToggle}
      disabled={isToggling}
      aria-label="Mark task as completed"
      className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer disabled:opacity-50"
    />
  );
}
