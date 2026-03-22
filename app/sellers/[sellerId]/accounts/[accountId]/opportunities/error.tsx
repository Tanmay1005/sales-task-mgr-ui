'use client';

import { ErrorBanner } from '@/components/ui/error-banner';

export default function OpportunitiesError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div style={{ padding: '1.5rem' }}>
      <ErrorBanner message={error.message || 'Failed to load opportunities'} onRetry={reset} />
    </div>
  );
}
