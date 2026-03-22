import { tokens } from '@/lib/design-tokens';

type SkeletonProps = {
  width?: string;
  height?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  style?: React.CSSProperties;
};

export function Skeleton({ width = '100%', height = '1rem', variant = 'text', style }: SkeletonProps) {
  return (
    <div
      className="skeleton"
      style={{
        width,
        height,
        borderRadius: variant === 'circular' ? '50%' : variant === 'text' ? tokens.radii.sm : tokens.radii.md,
        ...style,
      }}
    />
  );
}
