import { notFound } from 'next/navigation';
import { getOpportunityById } from '@/lib/database/opportunities';
import { getTasksByOpportunityId } from '@/lib/database/tasks';
import { OpportunityMetadata } from '@/components/OpportunityMetadata';
import { TaskList } from '@/components/TaskList';
import { TaskCreateForm } from '@/components/TaskCreateForm';

export const dynamic = 'force-dynamic';

export default function OpportunityDetailPage({
  params,
}: {
  params: { sellerId: string; opportunityId: string };
}) {
  const opportunity = getOpportunityById(params.opportunityId);

  if (!opportunity) {
    notFound();
  }

  const tasks = getTasksByOpportunityId(params.opportunityId);

  return (
    <div>
      <article>
        <h1 className="text-2xl font-bold text-gray-900 mb-1">{opportunity.name}</h1>
        <p className="text-sm text-gray-500 mb-6">{opportunity.account_name}</p>

        <OpportunityMetadata opportunity={opportunity} />
      </article>

      <section className="mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Tasks ({tasks.length})
          </h2>
        </div>

        <TaskCreateForm opportunityId={params.opportunityId} />

        {tasks.length === 0 ? (
          <div className="mt-4 rounded-lg border border-gray-200 bg-white p-8 text-center">
            <p className="text-gray-600">Add your first task</p>
          </div>
        ) : (
          <TaskList tasks={tasks} />
        )}
      </section>
    </div>
  );
}
