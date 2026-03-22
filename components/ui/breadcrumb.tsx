import Link from 'next/link';
import { tokens } from '@/lib/design-tokens';

type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" style={{ marginBottom: tokens.spacing.lg }}>
      <ol style={{
        display: 'flex',
        alignItems: 'center',
        gap: tokens.spacing.xs,
        listStyle: 'none',
        padding: 0,
        margin: 0,
        ...tokens.typography.caption,
      }}>
        {items.map((item, i) => (
          <li key={i} style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing.xs }}>
            {i > 0 && <span style={{ color: tokens.colors.gray[300] }}>/</span>}
            {item.href ? (
              <Link
                href={item.href}
                style={{ color: tokens.colors.primary[600], textDecoration: 'none' }}
                className="hover-text-primary-800"
              >
                {item.label}
              </Link>
            ) : (
              <span style={{ color: tokens.colors.gray[500] }}>{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
