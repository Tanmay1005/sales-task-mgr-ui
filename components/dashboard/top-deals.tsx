import type { DashboardOpportunity } from '@/lib/db/dashboard';
import { EmptyState } from '@/components/empty-state';
import { StageBadge } from '@/components/ui/stage-badge';
import { formatCurrency, formatDate } from '@/lib/format-utils';
import Link from 'next/link';

type Props = {
  deals: DashboardOpportunity[];
  sellerId: string;
};

export function TopDeals({ deals, sellerId }: Props) {
  return (
    <section>
      <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#111827', marginBottom: '0.75rem' }}>
        Top Deals by Value
      </h2>
      {deals.length === 0 ? (
        <EmptyState message="No opportunities yet" />
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {deals.map((deal) => (
              <Link
                key={deal.id}
                href={`/opportunities/${deal.id}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#fff',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  textDecoration: 'none',
                  color: 'inherit',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: '0.875rem', color: '#111827' }}>
                    {deal.name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                    {deal.account_name}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0, marginLeft: '1rem' }}>
                  <StageBadge stage={deal.stage} />
                  <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                    Close {formatDate(deal.close_date)}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: '0.875rem', color: '#111827', minWidth: '5rem', textAlign: 'right' }}>
                    {formatCurrency(deal.deal_size, deal.deal_currency)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
          <div style={{ marginTop: '1rem' }}>
            <Link
              href={`/sellers/${sellerId}/accounts`}
              style={{
                fontSize: '0.875rem',
                color: '#2563eb',
                textDecoration: 'underline',
                fontWeight: 500,
              }}
            >
              View All Opportunities
            </Link>
          </div>
        </>
      )}
    </section>
  );
}
