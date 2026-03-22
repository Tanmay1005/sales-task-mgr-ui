import { tokens } from '@/lib/design-tokens';
import Link from 'next/link';

type EmptyStateProps = {
  message: string;
  action?: { label: string; href: string };
};

export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <div
      style={{
        padding: tokens.spacing['2xl'],
        textAlign: 'center',
        color: tokens.colors.gray[400],
        ...tokens.typography.body,
        border: `1px dashed ${tokens.colors.gray[200]}`,
        borderRadius: tokens.radii.lg,
      }}
    >
      <p style={{ marginBottom: action ? tokens.spacing.lg : 0 }}>{message}</p>
      {action && (
        <Link href={action.href} className="btn btn-primary btn-sm focus-ring">
          {action.label} →
        </Link>
      )}
    </div>
  );
}
