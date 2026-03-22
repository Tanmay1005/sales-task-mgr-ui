import { getSellerById } from '@/lib/db/sellers';
import { getOpportunitiesByAccount } from '@/lib/db/opportunities';
import { OpportunityListRow } from '@/components/opportunities/opportunity-list-row';
import { EmptyState } from '@/components/empty-state';
import { tokens } from '@/lib/design-tokens';
import Link from 'next/link';

type Props = {
  params: Promise<{ sellerId: string; accountId: string }>;
};

export default async function OpportunityListPage({ params }: Props) {
  const { sellerId, accountId } = await params;

  const seller = getSellerById(sellerId);
  if (!seller) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.danger[800] }}>Seller not found</h1>
        <Link href="/" className="btn btn-primary">Go to home</Link>
      </main>
    );
  }

  const opportunities = getOpportunitiesByAccount(accountId, sellerId);
  if (opportunities === null) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.danger[800] }}>Account not found</h1>
        <Link
          href={`/sellers/${sellerId}/accounts`}
          className="btn btn-secondary"
          style={{ marginTop: tokens.spacing.lg }}
        >
          Back to accounts
        </Link>
      </main>
    );
  }

  return (
    <main style={{ padding: tokens.spacing.xl, maxWidth: '64rem', margin: '0 auto' }}>
      <div style={{ marginBottom: tokens.spacing.xl }}>
        <Link
          href={`/sellers/${sellerId}/accounts`}
          style={{ ...tokens.typography.caption, color: tokens.colors.primary[600] }}
          className="hover-text-primary-800"
        >
          ← All Accounts
        </Link>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.spacing.lg, marginTop: tokens.spacing.sm }}>
          <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], margin: 0 }}>
            Opportunities
          </h1>
          <span style={{ ...tokens.typography.body, color: tokens.colors.gray[500] }}>
            {opportunities.length} {opportunities.length === 1 ? 'deal' : 'deals'}
          </span>
        </div>
      </div>

      {opportunities.length === 0 ? (
        <EmptyState message="No opportunities for this account" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing.sm }}>
          {opportunities.map((opp) => (
            <OpportunityListRow
              key={opp.id}
              opportunity={opp}
              sellerId={sellerId}
              accountId={accountId}
            />
          ))}
        </div>
      )}
    </main>
  );
}
