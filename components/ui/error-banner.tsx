'use client';

import { tokens } from '@/lib/design-tokens';

type ErrorBannerProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: tokens.spacing.lg,
        backgroundColor: tokens.colors.danger[50],
        border: `1px solid ${tokens.colors.danger[100]}`,
        borderRadius: tokens.radii.lg,
        color: tokens.colors.danger[800],
        ...tokens.typography.body,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing.sm }}>
        <span style={{ fontWeight: 700 }}>✕</span>
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn btn-sm btn-secondary focus-ring"
        >
          Retry
        </button>
      )}
    </div>
  );
}
