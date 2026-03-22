import Link from 'next/link';
import type { AccountSummary } from '@/lib/db/accounts';
import { formatCurrency } from '@/lib/format-utils';

type Props = {
  account: AccountSummary;
  sellerId: string;
};

export function AccountListRow({ account, sellerId }: Props) {
  return (
    <Link
      href={`/sellers/${sellerId}/accounts/${account.id}/opportunities`}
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
          {account.name}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '1rem',
          flexShrink: 0,
          marginLeft: '1rem',
        }}
      >
        <span style={{ fontSize: '0.8125rem', color: '#6b7280' }}>
          {account.opportunityCount} {account.opportunityCount === 1 ? 'opportunity' : 'opportunities'}
        </span>
        <span
          style={{
            fontWeight: 600,
            fontSize: '0.875rem',
            color: '#111827',
            minWidth: '5rem',
            textAlign: 'right',
          }}
        >
          {formatCurrency(account.totalDealValue)}
        </span>
      </div>
    </Link>
  );
}
