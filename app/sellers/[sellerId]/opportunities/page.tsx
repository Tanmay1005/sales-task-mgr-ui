import Link from 'next/link';
import { getSellerById } from '@/lib/database/sellers';
import { getOpportunitiesBySeller } from '@/lib/database/opportunities';
import { CurrencyDisplay } from '@/components/CurrencyDisplay';
import { DateDisplay } from '@/components/DateDisplay';
import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default function OpportunityListPage({
  params,
  searchParams,
}: {
  params: { sellerId: string };
  searchParams: { page?: string };
}) {
  const seller = getSellerById(params.sellerId);
  if (!seller) redirect('/');

  const page = Math.max(1, parseInt(searchParams.page || '1', 10) || 1);
  const pageSize = 25;
  const { opportunities, total } = getOpportunitiesBySeller(params.sellerId, page, pageSize);
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Opportunities — {seller.name}
        </h1>
        <p className="text-sm text-gray-500">{total} total</p>
      </div>

      {opportunities.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
          <p className="text-gray-600">
            No opportunities found — <Link href="/import" className="text-blue-600 hover:underline">import a CSV</Link> to get started.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
            <table className="min-w-full divide-y divide-gray-200">
              <caption className="sr-only">Opportunities for {seller.name}</caption>
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opportunity Name</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Account Name</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase" aria-sort="descending">Deal Size</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Stage</th>
                  <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Close Date</th>
                  <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Tasks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {opportunities.map((opp) => (
                  <tr key={opp.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm">
                      <Link
                        href={`/sellers/${params.sellerId}/opportunities/${opp.id}`}
                        className="text-blue-600 hover:underline font-medium"
                      >
                        {opp.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{opp.account_name}</td>
                    <td className="px-4 py-3 text-sm text-right font-medium">
                      <CurrencyDisplay value={opp.deal_size} />
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{opp.stage || '—'}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      <DateDisplay value={opp.close_date} />
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">{opp.task_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-4 flex items-center justify-center gap-2">
              {page > 1 && (
                <Link
                  href={`/sellers/${params.sellerId}/opportunities?page=${page - 1}`}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Previous
                </Link>
              )}
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <Link
                  key={p}
                  href={`/sellers/${params.sellerId}/opportunities?page=${p}`}
                  className={`rounded-md px-3 py-1.5 text-sm ${
                    p === page
                      ? 'bg-blue-600 text-white'
                      : 'border border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {p}
                </Link>
              ))}
              {page < totalPages && (
                <Link
                  href={`/sellers/${params.sellerId}/opportunities?page=${page + 1}`}
                  className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
