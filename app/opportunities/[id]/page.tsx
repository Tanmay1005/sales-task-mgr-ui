import { notFound } from 'next/navigation';
import { getOpportunityWithAccount } from '@/lib/db/opportunities';
import { listTasksByOpportunity } from '@/lib/db/tasks';
import { OpportunityDetail } from './_components/opportunity-detail';
import { createTaskAction } from './create-task/action';
import { updateTaskAction } from './update-task/action';
import { deleteTaskAction } from './delete-task/action';

const TASK_RENDER_LIMIT = 100;

type Props = {
  params: Promise<{ id: string }>;
};

/**
 * /opportunities/[id] — Opportunity detail page (REQ-010).
 * Server component: fetches opportunity + tasks, passes to client component.
 */
export default async function OpportunityDetailPage({ params }: Props) {
  const { id } = await params;

  const opportunity = getOpportunityWithAccount(id);
  if (!opportunity) {
    notFound();
  }

  const allTasks = listTasksByOpportunity(id);
  const taskCount = allTasks.length;
  const tasks = allTasks.slice(0, TASK_RENDER_LIMIT);

  return (
    <main style={{ padding: '2rem 1rem', maxWidth: '64rem', margin: '0 auto' }}>
      <OpportunityDetail
        opportunity={opportunity}
        tasks={tasks}
        totalTaskCount={taskCount}
        createTask={createTaskAction}
        updateTask={updateTaskAction}
        deleteTask={deleteTaskAction}
      />
    </main>
  );
}
