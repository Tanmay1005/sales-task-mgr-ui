import Link from 'next/link';
import { ImportWizard } from '@/components/import/ImportWizard.js';
import { tokens } from '@/lib/design-tokens';
import { getDb } from '@/lib/db/connection';

export const dynamic = 'force-dynamic';

/**
 * /import — CSV Import Wizard page.
 * Server component shell that renders the client-side wizard.
 */
export default function ImportPage() {
  // Check if there are sellers to show a back link
  const db = getDb();
  const hasSellers = (db.prepare('SELECT COUNT(*) AS cnt FROM sellers').get() as { cnt: number }).cnt > 0;
  const firstSeller = hasSellers
    ? (db.prepare('SELECT id FROM sellers LIMIT 1').get() as { id: string } | undefined)
    : undefined;

  return (
    <main style={{ padding: '2rem 1rem', maxWidth: '900px', margin: '0 auto' }}>
      {firstSeller && (
        <Link
          href={`/sellers/${firstSeller.id}/dashboard`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: tokens.spacing.xs,
            ...tokens.typography.body,
            color: tokens.colors.primary[600],
            textDecoration: 'none',
            marginBottom: tokens.spacing.lg,
          }}
          className="hover-text-primary-800"
        >
          &larr; Back to Dashboard
        </Link>
      )}
      <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], marginBottom: tokens.spacing.xs }}>
        Import Salesforce CSV
      </h1>
      <p style={{ ...tokens.typography.body, color: tokens.colors.gray[500], marginBottom: tokens.spacing['2xl'] }}>
        Upload a Salesforce export to create or update accounts and opportunities.
      </p>
      <ImportWizard />
    </main>
  );
}
