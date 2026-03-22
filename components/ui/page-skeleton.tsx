import { Skeleton } from './skeleton';
import { tokens } from '@/lib/design-tokens';

export function DashboardSkeleton() {
  return (
    <div style={{ padding: tokens.spacing.xl }}>
      <Skeleton width="200px" height="2rem" style={{ marginBottom: tokens.spacing.xl }} />
      {/* Stat cards row */}
      <div style={{ display: 'flex', gap: tokens.spacing.lg, marginBottom: tokens.spacing.xl }}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="card" style={{ flex: 1 }}>
            <Skeleton width="60%" height="0.75rem" style={{ marginBottom: tokens.spacing.sm }} />
            <Skeleton width="40%" height="1.5rem" />
          </div>
        ))}
      </div>
      {/* Section skeletons */}
      {[1, 2, 3].map((i) => (
        <div key={i} style={{ marginBottom: tokens.spacing.xl }}>
          <Skeleton width="150px" height="1.25rem" style={{ marginBottom: tokens.spacing.md }} />
          {[1, 2, 3].map((j) => (
            <Skeleton key={j} height="3rem" style={{ marginBottom: tokens.spacing.sm }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton() {
  return (
    <div style={{ padding: tokens.spacing.xl }}>
      <Skeleton width="200px" height="2rem" style={{ marginBottom: tokens.spacing.lg }} />
      <Skeleton height="2.5rem" style={{ marginBottom: tokens.spacing.sm }} />
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} height="3rem" style={{ marginBottom: tokens.spacing.xs }} />
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div style={{ padding: tokens.spacing.xl }}>
      <Skeleton width="300px" height="0.875rem" style={{ marginBottom: tokens.spacing.lg }} />
      <Skeleton width="250px" height="2rem" style={{ marginBottom: tokens.spacing.xl }} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: tokens.spacing.lg, marginBottom: tokens.spacing.xl }}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="card">
            <Skeleton width="40%" height="0.75rem" style={{ marginBottom: tokens.spacing.sm }} />
            <Skeleton width="70%" height="1.25rem" />
          </div>
        ))}
      </div>
      <Skeleton width="120px" height="1.25rem" style={{ marginBottom: tokens.spacing.md }} />
      {[1, 2, 3].map((i) => (
        <Skeleton key={i} height="3rem" style={{ marginBottom: tokens.spacing.sm }} />
      ))}
    </div>
  );
}
