import { getDb } from '@/lib/db/connection';
import { tokens } from '@/lib/design-tokens';
import { ExportCards } from './export-cards';

export const dynamic = 'force-dynamic';

type Params = { sellerId: string };

export default async function ExportPage({ params }: { params: Promise<Params> }) {
  const { sellerId } = await params;
  const db = getDb();

  const seller = db.prepare('SELECT name FROM sellers WHERE id = ?').get(sellerId) as
    | { name: string }
    | undefined;

  if (!seller) {
    return (
      <div style={{ padding: tokens.spacing['2xl'], color: tokens.colors.danger[600] }}>
        Seller not found.
      </div>
    );
  }

  const oppCount = (
    db.prepare(`
      SELECT COUNT(*) AS cnt FROM opportunities o
      JOIN accounts a ON o.account_id = a.id
      WHERE a.seller_id = ?
    `).get(sellerId) as { cnt: number }
  ).cnt;

  const taskCount = (
    db.prepare(`
      SELECT COUNT(*) AS cnt FROM tasks t
      JOIN opportunities o ON t.opportunity_id = o.id
      JOIN accounts a ON o.account_id = a.id
      WHERE a.seller_id = ?
    `).get(sellerId) as { cnt: number }
  ).cnt;

  return (
    <div>
      <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], marginBottom: tokens.spacing.xs }}>
        Export Data
      </h1>
      <p style={{ ...tokens.typography.body, color: tokens.colors.gray[500], marginBottom: tokens.spacing['2xl'] }}>
        Download your data as CSV files.
      </p>

      <ExportCards
        sellerId={sellerId}
        opportunityCount={oppCount}
        taskCount={taskCount}
      />
    </div>
  );
}
