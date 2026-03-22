import Link from 'next/link';
import { tokens } from '@/lib/design-tokens';

export default function NotFound() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '60vh',
      textAlign: 'center',
      padding: tokens.spacing['2xl'],
    }}>
      <h1 style={{
        fontSize: '4rem',
        fontWeight: 700,
        color: tokens.colors.gray[200],
        margin: `0 0 ${tokens.spacing.md}`,
        lineHeight: 1,
      }}>
        404
      </h1>
      <p style={{
        ...tokens.typography.sectionTitle,
        color: tokens.colors.gray[700],
        margin: `0 0 ${tokens.spacing.sm}`,
      }}>
        Page not found
      </p>
      <p style={{
        ...tokens.typography.body,
        color: tokens.colors.gray[500],
        margin: `0 0 ${tokens.spacing.xl}`,
      }}>
        The page you&apos;re looking for doesn&apos;t exist or has been moved.
      </p>
      <Link
        href="/"
        className="btn-primary focus-ring"
        style={{
          textDecoration: 'none',
          padding: `${tokens.spacing.sm} ${tokens.spacing.xl}`,
        }}
      >
        Go Home
      </Link>
    </div>
  );
}
