'use client';

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { tokens } from '@/lib/design-tokens';

type ToastType = 'success' | 'error' | 'warning' | 'info';

type Toast = {
  id: number;
  message: string;
  type: ToastType;
  exiting?: boolean;
};

type ToastContextValue = {
  toast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

const TYPE_STYLES: Record<ToastType, { bg: string; border: string; icon: string }> = {
  success: { bg: tokens.colors.success[50], border: tokens.colors.success[600], icon: '✓' },
  error: { bg: tokens.colors.danger[50], border: tokens.colors.danger[600], icon: '✕' },
  warning: { bg: tokens.colors.warning[50], border: tokens.colors.warning[600], icon: '⚠' },
  info: { bg: tokens.colors.primary[50], border: tokens.colors.primary[600], icon: 'ℹ' },
};

let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = nextId++;
    setToasts((prev) => [...prev, { id, message, type }]);

    // Start exit animation after 3.5s, remove after 4s
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
    }, 3500);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ toast: addToast }}>
      {children}
      <div
        aria-live="polite"
        style={{
          position: 'fixed',
          bottom: tokens.spacing.lg,
          right: tokens.spacing.lg,
          zIndex: 100,
          display: 'flex',
          flexDirection: 'column',
          gap: tokens.spacing.sm,
          maxWidth: '360px',
        }}
      >
        {toasts.map((t) => {
          const style = TYPE_STYLES[t.type];
          return (
            <div
              key={t.id}
              className={t.exiting ? 'toast-exit' : 'toast-enter'}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: tokens.spacing.sm,
                padding: `${tokens.spacing.md} ${tokens.spacing.lg}`,
                backgroundColor: style.bg,
                borderLeft: `3px solid ${style.border}`,
                borderRadius: tokens.radii.md,
                boxShadow: tokens.shadows.md,
                ...tokens.typography.body,
                color: tokens.colors.gray[900],
              }}
            >
              <span style={{ fontWeight: 700, color: style.border }}>{style.icon}</span>
              <span>{t.message}</span>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                style={{
                  marginLeft: 'auto',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: tokens.colors.gray[400],
                  fontSize: '1rem',
                  padding: '0 0.25rem',
                }}
                aria-label="Dismiss"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
