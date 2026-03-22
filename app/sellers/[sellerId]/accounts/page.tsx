import { getSellerById } from '@/lib/db/sellers';
import { getAccountsBySellerWithSummary } from '@/lib/db/accounts';
import { AccountListRow } from '@/components/accounts/account-list-row';
import { EmptyState } from '@/components/empty-state';
import { tokens } from '@/lib/design-tokens';
import Link from 'next/link';

type Props = {
  params: Promise<{ sellerId: string }>;
};

export default async function AccountListPage({ params }: Props) {
  const { sellerId } = await params;

  const seller = getSellerById(sellerId);
  if (!seller) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.danger[800] }}>Seller not found</h1>
        <Link href="/" className="btn btn-primary" style={{ marginTop: tokens.spacing.lg }}>Go to home</Link>
      </main>
    );
  }

  const accounts = getAccountsBySellerWithSummary(sellerId);

  return (
    <main style={{ padding: tokens.spacing.xl, maxWidth: '64rem', margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.spacing.lg, marginBottom: tokens.spacing.xl }}>
        <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], margin: 0 }}>
          Accounts
        </h1>
        <span style={{ ...tokens.typography.body, color: tokens.colors.gray[500] }}>
          {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
        </span>
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          message="No accounts yet. Import a CSV to get started."
          action={{ label: 'Import CSV', href: '/import' }}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing.sm }}>
          {accounts.map((account) => (
            <AccountListRow key={account.id} account={account} sellerId={sellerId} />
          ))}
        </div>
      )}
    </main>
  );
}
