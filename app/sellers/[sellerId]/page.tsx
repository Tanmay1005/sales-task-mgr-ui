import Link from 'next/link';
import { getSellerById } from '@/lib/database/sellers';
import { getDashboardTasks } from '@/lib/database/dashboard';
import { getTopDeals } from '@/lib/database/opportunities';
import { CurrencyDisplay } from '@/components/CurrencyDisplay';
import { ExportButtons } from '@/components/ExportButtons';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function SellerDashboard({ params }: { params: { sellerId: string } }) {
  const seller = getSellerById(params.sellerId);
  if (!seller) redirect('/');

  const { overdueTasks, thisWeekTasks, unscheduledTasks } = getDashboardTasks(params.sellerId);
  const topDeals = getTopDeals(params.sellerId, 5);
  const hasTasks = overdueTasks.length > 0 || thisWeekTasks.length > 0 || unscheduledTasks.length > 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Today — {seller.name}</h1>
        <ExportButtons sellerId={params.sellerId} />
      </div>

      {!hasTasks && topDeals.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-600">
            No opportunities found — <Link href="/import" className="text-blue-600 hover:underline">import a CSV</Link> to get started.
          </p>
        </div>
      )}

      {!hasTasks && topDeals.length > 0 && (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center mb-6">
          <p className="text-gray-600">
            No tasks yet — import a CSV and create tasks to see your daily priorities.
          </p>
        </div>
      )}

      {overdueTasks.length > 0 && (
        <section className="mb-6" aria-label="Overdue tasks">
          <h2 className="text-lg font-semibold text-red-700 mb-3">
            Overdue ({overdueTasks.length})
          </h2>
          <div className="rounded-lg border border-red-200 bg-red-50 divide-y divide-red-100">
            {overdueTasks.map((task) => (
              <Link
                key={task.id}
                href={`/sellers/${params.sellerId}/opportunities/${task.opportunity_id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-red-100 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{task.title}</p>
                  <p className="text-xs text-gray-600">{task.opportunity_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-red-700">{task.days_overdue} days overdue</p>
                  {task.owner && <p className="text-xs text-gray-500">{task.owner}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {thisWeekTasks.length > 0 && (
        <section className="mb-6" aria-label="Tasks due this week">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            This Week ({thisWeekTasks.length})
          </h2>
          <div className="rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
            {thisWeekTasks.map((task) => (
              <Link
                key={task.id}
                href={`/sellers/${params.sellerId}/opportunities/${task.opportunity_id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{task.title}</p>
                  <p className="text-xs text-gray-600">{task.opportunity_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-700">
                    {task.due_date && new Date(task.due_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </p>
                  {task.owner && <p className="text-xs text-gray-500">{task.owner}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {unscheduledTasks.length > 0 && (
        <section className="mb-6" aria-label="Unscheduled tasks">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            Unscheduled ({unscheduledTasks.length})
          </h2>
          <div className="rounded-lg border border-gray-200 bg-white divide-y divide-gray-100">
            {unscheduledTasks.map((task) => (
              <Link
                key={task.id}
                href={`/sellers/${params.sellerId}/opportunities/${task.opportunity_id}`}
                className="flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
              >
                <div>
                  <p className="text-sm font-medium text-gray-900">{task.title}</p>
                  <p className="text-xs text-gray-600">{task.opportunity_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-gray-400">No due date</p>
                  {task.owner && <p className="text-xs text-gray-500">{task.owner}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {topDeals.length > 0 && (
        <section aria-label="Top deals">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">
            Top Deals
          </h2>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table className="min-w-full divide-y divide-gray-200">
              <caption className="sr-only">Top opportunities by deal size</caption>
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opportunity</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Account</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase" aria-sort="descending">Deal Size</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {topDeals.map((opp) => (
                  <tr key={opp.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      <Link href={`/sellers/${params.sellerId}/opportunities/${opp.id}`} className="text-blue-600 hover:underline">
                        {opp.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{opp.account_name}</td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      <CurrencyDisplay value={opp.deal_size} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{opp.stage || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
