'use client';

import { useCallback, useEffect, useState } from 'react';
import { tokens } from '@/lib/design-tokens';

const SHORTCUTS = [
  { keys: ['Cmd', 'K'], description: 'Open command palette' },
  { keys: ['?'], description: 'Show keyboard shortcuts' },
  { keys: ['Esc'], description: 'Close dialog / palette' },
];

function Kbd({ children }: { children: string }) {
  return (
    <kbd style={{
      display: 'inline-block',
      padding: `${tokens.spacing.xs} ${tokens.spacing.sm}`,
      backgroundColor: tokens.colors.gray[100],
      border: `1px solid ${tokens.colors.gray[300]}`,
      borderRadius: tokens.radii.sm,
      fontSize: '0.75rem',
      fontFamily: 'system-ui, sans-serif',
      fontWeight: 500,
      color: tokens.colors.gray[700],
      lineHeight: 1,
      minWidth: '1.5rem',
      textAlign: 'center',
    }}>
      {children}
    </kbd>
  );
}

export function KeyboardShortcutsDialog() {
  const [open, setOpen] = useState(false);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      setOpen(true);
    }
    if (e.key === 'Escape' && open) {
      setOpen(false);
    }
  }, [open]);

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (!open) return null;

  return (
    <>
      <div
        className="overlay"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-label="Keyboard shortcuts"
        aria-modal="true"
        style={{
          position: 'fixed',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '100%',
          maxWidth: '360px',
          backgroundColor: tokens.colors.white,
          borderRadius: tokens.radii.lg,
          boxShadow: tokens.shadows.lg,
          zIndex: 100,
          padding: tokens.spacing.xl,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: tokens.spacing.lg }}>
          <h2 style={{ ...tokens.typography.cardTitle, color: tokens.colors.gray[900], margin: 0 }}>
            Keyboard Shortcuts
          </h2>
          <button
            onClick={() => setOpen(false)}
            className="btn btn-ghost btn-icon focus-ring"
            aria-label="Close"
            style={{ fontSize: '1rem', color: tokens.colors.gray[400] }}
          >
            &times;
          </button>
        </div>

        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {SHORTCUTS.map(({ keys, description }) => (
            <li
              key={description}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: `${tokens.spacing.sm} 0`,
                borderBottom: `1px solid ${tokens.colors.gray[100]}`,
              }}
            >
              <span style={{ ...tokens.typography.body, color: tokens.colors.gray[700] }}>
                {description}
              </span>
              <span style={{ display: 'flex', gap: tokens.spacing.xs }}>
                {keys.map((key, i) => (
                  <Kbd key={i}>{key}</Kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
