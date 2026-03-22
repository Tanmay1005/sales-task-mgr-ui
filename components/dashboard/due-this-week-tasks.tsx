import type { DashboardTask } from '@/lib/db/dashboard';
import { EmptyState } from '@/components/empty-state';
import { StatusBadge } from '@/components/ui/status-badge';
import { formatDate } from '@/lib/format-utils';
import Link from 'next/link';

type Props = {
  tasks: DashboardTask[];
  sellerId: string;
};

export function DueThisWeekTasks({ tasks, sellerId }: Props) {
  return (
    <section>
      <h2 style={{ fontSize: '1rem', fontWeight: 600, color: '#1e40af', marginBottom: '0.75rem' }}>
        Due This Week ({tasks.length})
      </h2>
      {tasks.length === 0 ? (
        <EmptyState message="No tasks due this week" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {tasks.map((task) => (
            <Link
              key={task.id}
              href={`/opportunities/${task.opportunity_id}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 1rem',
                backgroundColor: '#fff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                textDecoration: 'none',
                color: 'inherit',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500, fontSize: '0.875rem', color: '#111827' }}>
                  {task.title}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                  {task.opportunity_name} &middot; {task.account_name}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0, marginLeft: '1rem' }}>
                <StatusBadge status={task.status} />
                <span style={{ fontSize: '0.75rem', color: '#374151', fontWeight: 500 }}>
                  Due {formatDate(task.due_date)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
