import { redirect } from 'next/navigation';
import { getAllSellers } from '@/lib/db/sellers';
import { tokens } from '@/lib/design-tokens';

/**
 * Root page — redirects to the first seller's dashboard.
 * Cold-start guard: if no sellers, redirect to /import with console warning.
 */
export default function RootPage() {
  const sellers = getAllSellers();

  if (sellers.length > 0) {
    redirect(`/sellers/${sellers[0].id}/dashboard`);
  }

  // Cold-start: no sellers in DB
  console.warn('[sales-task-mgr] No sellers found. Run: npx tsx scripts/seed-demo.ts');

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      padding: tokens.spacing['2xl'],
      textAlign: 'center',
    }}>
      <div style={{
        fontSize: '3rem',
        marginBottom: tokens.spacing.lg,
      }}>
        📊
      </div>
      <h1 style={{
        ...tokens.typography.pageTitle,
        color: tokens.colors.gray[900],
        marginBottom: tokens.spacing.sm,
      }}>
        Welcome to Sales Task Manager
      </h1>
      <p style={{
        color: tokens.colors.gray[500],
        marginBottom: tokens.spacing.xl,
        maxWidth: '400px',
        ...tokens.typography.body,
      }}>
        No data yet. Import a Salesforce CSV to get started, or run the demo seed script.
      </p>
      <a
        href="/import"
        className="btn btn-primary focus-ring"
      >
        Import CSV →
      </a>
      <p style={{
        ...tokens.typography.caption,
        color: tokens.colors.gray[400],
        marginTop: tokens.spacing.xl,
      }}>
        Or run: <code style={{ backgroundColor: tokens.colors.gray[100], padding: '0.125rem 0.375rem', borderRadius: tokens.radii.sm }}>npx tsx scripts/seed-demo.ts</code>
      </p>
    </div>
  );
}
