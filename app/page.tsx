import { redirect } from 'next/navigation';
import { hasSellers, getAllSellers } from '@/lib/database/sellers';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasData = hasSellers();

  if (hasData) {
    const sellers = getAllSellers();
    redirect(`/sellers/${sellers[0].id}`);
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900">Sales Task Manager</h1>
        <p className="mt-3 text-gray-600">
          Import your Salesforce CSV export to get started.
        </p>
        <Link
          href="/import"
          className="mt-6 inline-flex items-center gap-2 rounded-md bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Import CSV
        </Link>
      </div>
    </main>
  );
}
