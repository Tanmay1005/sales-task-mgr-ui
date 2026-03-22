import { tokens } from '@/lib/design-tokens';
import Link from 'next/link';

type StatCardProps = {
  label: string;
  value: string;
  accentColor?: string;
  href?: string;
};

export function StatCard({ label, value, accentColor = tokens.colors.gray[700], href }: StatCardProps) {
  const content = (
    <div
      className={href ? 'card card-hover transition-shadow' : 'card'}
      style={{ flex: 1, minWidth: '140px' }}
    >
      <div style={{ ...tokens.typography.caption, color: tokens.colors.gray[500], marginBottom: tokens.spacing.xs }}>
        {label}
      </div>
      <div style={{ fontSize: '1.5rem', fontWeight: 700, color: accentColor, lineHeight: '2rem' }}>
        {value}
      </div>
    </div>
  );

  if (href) {
    return <Link href={href} style={{ textDecoration: 'none', flex: 1, display: 'flex' }}>{content}</Link>;
  }
  return content;
}
