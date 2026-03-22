'use client';

import { ErrorBanner } from '@/components/ui/error-banner';

export default function ImportError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ padding: '1.5rem' }}>
      <ErrorBanner message={error.message || 'Failed to load import page'} onRetry={reset} />
    </div>
  );
}
