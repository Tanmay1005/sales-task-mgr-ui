import Link from 'next/link';
import type { OpportunitySummary } from '@/lib/db/opportunities';
import { formatCurrency, formatDate, formatPercent } from '@/lib/format-utils';
import { StageBadge } from '@/components/ui/stage-badge';

type Props = {
  opportunity: OpportunitySummary;
  sellerId: string;
  accountId: string;
};

export function OpportunityListRow({ opportunity, sellerId, accountId }: Props) {
  const { id, name, dealSize, dealCurrency, stage, closeDate, probability, openTaskCount } = opportunity;

  return (
    <Link
      href={`/opportunities/${id}`}
      className="card card-hover transition-shadow hover-bg-gray-50"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        textDecoration: 'none',
        color: 'inherit',
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, fontSize: '0.875rem', color: '#111827' }}>
          {name}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          flexShrink: 0,
          marginLeft: '1rem',
        }}
      >
        <span
          style={{
            fontWeight: 600,
            fontSize: '0.875rem',
            color: '#111827',
            minWidth: '5rem',
            textAlign: 'right',
          }}
        >
          {formatCurrency(dealSize, dealCurrency)}
        </span>
        <StageBadge stage={stage} />
        <span style={{ fontSize: '0.75rem', color: '#6b7280', minWidth: '5.5rem' }}>
          {formatDate(closeDate)}
        </span>
        <span style={{ fontSize: '0.75rem', color: '#6b7280', minWidth: '2rem', textAlign: 'right' }}>
          {formatPercent(probability)}
        </span>
        <span
          style={{
            fontSize: '0.75rem',
            color: openTaskCount > 0 ? '#2563eb' : '#9ca3af',
            minWidth: '6rem',
            textAlign: 'right',
          }}
        >
          {openTaskCount} open {openTaskCount === 1 ? 'task' : 'tasks'}
        </span>
      </div>
    </Link>
  );
}
