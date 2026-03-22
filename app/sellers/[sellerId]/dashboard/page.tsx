import { getSellerById } from '@/lib/db/sellers';
import { getOverdueTasks, getDueThisWeekTasks, getTopDeals, getLastImportDate, getDashboardStats } from '@/lib/db/dashboard';
import { getTodayLocal, getEndOfWeekSunday } from '@/lib/date-utils';
import { OverdueTasks } from '@/components/dashboard/overdue-tasks';
import { DueThisWeekTasks } from '@/components/dashboard/due-this-week-tasks';
import { TopDeals } from '@/components/dashboard/top-deals';
import { LastImported } from '@/components/dashboard/last-imported';
import { StatCard } from '@/components/dashboard/stat-card';
import { formatCurrency } from '@/lib/format-utils';
import { tokens } from '@/lib/design-tokens';
import Link from 'next/link';

type Props = {
  params: Promise<{ sellerId: string }>;
};

export default async function DashboardPage({ params }: Props) {
  const { sellerId } = await params;
  const start = performance.now();

  const seller = getSellerById(sellerId);
  if (!seller) {
    return (
      <main style={{ padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.danger[800] }}>Seller not found</h1>
        <Link href="/" className="btn btn-primary" style={{ marginTop: tokens.spacing.lg }}>Go to home</Link>
      </main>
    );
  }

  const today = getTodayLocal();
  const endOfWeek = getEndOfWeekSunday();

  const overdueTasks = getOverdueTasks(sellerId, today);
  const dueThisWeek = getDueThisWeekTasks(sellerId, today, endOfWeek);
  const topDeals = getTopDeals(sellerId);
  const lastImport = getLastImportDate(sellerId);
  const stats = getDashboardStats(sellerId, today, endOfWeek);

  const loadMs = Math.round(performance.now() - start);
  console.log(`[dashboard] seller=${seller.name} overdue=${overdueTasks.length} load=${loadMs}ms`);

  return (
    <main style={{ padding: tokens.spacing.xl, maxWidth: '64rem', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'baseline', gap: tokens.spacing.lg, marginBottom: tokens.spacing.xl }}>
        <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], margin: 0 }}>
          Today
        </h1>
        <span style={{ ...tokens.typography.body, color: tokens.colors.gray[500] }}>{seller.name}</span>
        <LastImported lastImportDate={lastImport} />
      </div>

      {/* Stat Cards */}
      <div className="stack-mobile" style={{ display: 'flex', gap: tokens.spacing.lg, marginBottom: tokens.spacing['2xl'] }}>
        <StatCard
          label="Pipeline Value (USD)"
          value={formatCurrency(stats.pipelineValue)}
          accentColor={tokens.colors.gray[900]}
        />
        <StatCard
          label="Open Tasks"
          value={String(stats.openTasks)}
          accentColor={tokens.colors.primary[600]}
        />
        <StatCard
          label="Overdue"
          value={String(stats.overdueTasks)}
          accentColor={stats.overdueTasks > 0 ? tokens.colors.danger[600] : tokens.colors.gray[400]}
        />
        <StatCard
          label="Closing This Week"
          value={String(stats.closingThisWeek)}
          accentColor={tokens.colors.warning[600]}
        />
      </div>

      {/* Sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: tokens.spacing['2xl'] }}>
        <OverdueTasks tasks={overdueTasks} sellerId={sellerId} />
        <DueThisWeekTasks tasks={dueThisWeek} sellerId={sellerId} />
        <TopDeals deals={topDeals} sellerId={sellerId} />
      </div>
    </main>
  );
}
