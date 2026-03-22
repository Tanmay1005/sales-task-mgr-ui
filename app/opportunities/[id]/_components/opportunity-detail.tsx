'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { OpportunityWithAccount } from '@/lib/db/opportunities';
import type { Task, UpdateTaskInput } from '@/lib/db/tasks';
import type { ApiResult } from '@/lib/api/errors';
import { TaskCreateForm } from './task-create-form';
import { TaskEditRow } from './task-edit-row';
import { StatusBadge } from '@/components/ui/status-badge';
import { StageBadge } from '@/components/ui/stage-badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { formatCurrency, formatPercent, formatDate, displayValue } from '@/lib/format-utils';
import { tokens } from '@/lib/design-tokens';

type Props = {
  opportunity: OpportunityWithAccount;
  tasks: Task[];
  totalTaskCount: number;
  createTask?: (
    opportunityId: string,
    input: { title: string; owner?: string; due_date?: string },
  ) => Promise<ApiResult<Task>>;
  updateTask?: (
    taskId: string,
    version: number,
    input: UpdateTaskInput,
  ) => Promise<ApiResult<Task>>;
  deleteTask?: (taskId: string) => Promise<ApiResult<{ deleted: true }>>;
};

const TASK_RENDER_LIMIT = 100;

const STATUS_ORDER: Record<string, number> = { open: 0, in_progress: 1, completed: 2 };
const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  completed: 'Completed',
};

// Primary fields shown at the top in a card grid
const PRIMARY_FIELDS = [
  { label: 'Deal Size', key: 'deal_size' as const, formatWithOpp: true, large: true },
  { label: 'Stage', key: 'stage' as const, badge: true },
  { label: 'Probability', key: 'probability' as const, format: (v: unknown) => formatPercent(v as number | null) },
  { label: 'Close Date', key: 'close_date' as const, format: (v: unknown) => formatDate(v as string | null) },
  { label: 'Account', key: 'account_name' as const },
  { label: 'Lead Source', key: 'lead_source' as const },
];

// Secondary fields in collapsible details
const SECONDARY_FIELDS = [
  { label: 'Next Step', key: 'next_step' as const },
  { label: 'Type', key: 'type' as const },
  { label: 'Age (days)', key: 'age' as const },
  { label: 'Created Date', key: 'created_date' as const },
  { label: 'Renewal', key: 'renewal' as const, format: (v: unknown) => (v ? 'Yes' : 'No') },
  { label: 'Fiscal Period', key: 'fiscal_period' as const },
];

function isOverdue(task: Task): boolean {
  if (!task.due_date || task.status === 'completed') return false;
  const today = new Date().toISOString().split('T')[0];
  return task.due_date < today;
}

export function OpportunityDetail({ opportunity, tasks, totalTaskCount, createTask, updateTask, deleteTask }: Props) {
  const router = useRouter();
  const [hideCompleted, setHideCompleted] = useState(false);

  const handleTaskCreated = useCallback(() => {
    router.refresh();
  }, [router]);

  const storageKey = `hideCompleted:${opportunity.id}`;
  const [initialized, setInitialized] = useState(false);
  if (!initialized && typeof window !== 'undefined') {
    const stored = sessionStorage.getItem(storageKey);
    if (stored === 'true' && !hideCompleted) {
      setHideCompleted(true);
    }
    setInitialized(true);
  }

  function toggleHideCompleted() {
    const next = !hideCompleted;
    setHideCompleted(next);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(storageKey, String(next));
    }
  }

  const visibleTasks = hideCompleted ? tasks.filter((t) => t.status !== 'completed') : tasks;

  const grouped = new Map<string, Task[]>();
  for (const task of visibleTasks) {
    const group = grouped.get(task.status) ?? [];
    group.push(task);
    grouped.set(task.status, group);
  }
  const statusGroups = Array.from(grouped.entries()).sort(
    ([a], [b]) => (STATUS_ORDER[a] ?? 99) - (STATUS_ORDER[b] ?? 99),
  );

  // Count by status for headers
  const statusCounts: Record<string, number> = {};
  for (const task of tasks) {
    statusCounts[task.status] = (statusCounts[task.status] ?? 0) + 1;
  }

  const metadataEntries = Object.entries(opportunity.metadata).filter(
    ([, v]) => v !== null && v !== undefined && v !== '',
  );

  const exceededLimit = totalTaskCount > TASK_RENDER_LIMIT;

  return (
    <div>
      {/* Breadcrumb */}
      <Breadcrumb items={[
        { label: opportunity.account_name, href: `/sellers/${opportunity.seller_id}/accounts` },
        { label: opportunity.name },
      ]} />

      {/* Header */}
      <h1 style={{ ...tokens.typography.pageTitle, color: tokens.colors.gray[900], marginBottom: tokens.spacing.xs }}>
        {opportunity.name}
      </h1>
      <p style={{ color: tokens.colors.gray[500], ...tokens.typography.body, marginBottom: tokens.spacing.xl }}>
        {opportunity.account_name}
      </p>

      {/* Primary fields — card grid */}
      <section style={{ marginBottom: tokens.spacing['2xl'] }}>
        <div className="stack-mobile" style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: tokens.spacing.md,
        }}>
          {PRIMARY_FIELDS.map((field) => {
            const value = opportunity[field.key];
            let displayText: string | React.ReactNode;
            if (field.badge) {
              displayText = undefined; // handled below
            } else if ('formatWithOpp' in field && field.formatWithOpp) {
              displayText = formatCurrency(value as number | null, opportunity.deal_currency);
            } else if (field.format) {
              displayText = field.format(value);
            } else {
              displayText = displayValue(value);
            }
            return (
              <div key={field.key} className="card">
                <div style={{ ...tokens.typography.label, color: tokens.colors.gray[500], marginBottom: tokens.spacing.xs }}>
                  {field.label}
                </div>
                {field.badge ? (
                  <StageBadge stage={value as string | null} />
                ) : (
                  <div style={{
                    fontWeight: field.large ? 700 : 500,
                    fontSize: field.large ? '1.25rem' : '0.875rem',
                    color: tokens.colors.gray[900],
                  }}>
                    {displayText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Secondary fields — collapsible */}
      {(SECONDARY_FIELDS.some(f => opportunity[f.key] != null && opportunity[f.key] !== '') || metadataEntries.length > 0) && (
        <section style={{ marginBottom: tokens.spacing['2xl'] }}>
          <details className="details-chevron">
            <summary style={{
              ...tokens.typography.cardTitle,
              color: tokens.colors.gray[700],
              cursor: 'pointer',
              padding: `${tokens.spacing.sm} 0`,
              display: 'flex',
              alignItems: 'center',
            }}>
              More Details
            </summary>
            <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: tokens.spacing.sm }}>
              <tbody>
                {SECONDARY_FIELDS.map(({ label, key, format }) => {
                  const raw = opportunity[key];
                  const display = format ? format(raw) : displayValue(raw);
                  return (
                    <tr key={key} style={{ borderBottom: `1px solid ${tokens.colors.gray[200]}` }}>
                      <td style={{ padding: `${tokens.spacing.sm} ${tokens.spacing.md}`, fontWeight: 500, color: tokens.colors.gray[700], width: '12rem', verticalAlign: 'top' }}>
                        {label}
                      </td>
                      <td style={{ padding: `${tokens.spacing.sm} ${tokens.spacing.md}`, color: tokens.colors.gray[900] }}>{display}</td>
                    </tr>
                  );
                })}
                {metadataEntries.map(([key, value]) => (
                  <tr key={`meta:${key}`} style={{ borderBottom: `1px solid ${tokens.colors.gray[200]}` }}>
                    <td style={{ padding: `${tokens.spacing.sm} ${tokens.spacing.md}`, fontWeight: 500, color: tokens.colors.gray[700], width: '12rem', verticalAlign: 'top' }}>
                      {key}
                    </td>
                    <td style={{ padding: `${tokens.spacing.sm} ${tokens.spacing.md}`, color: tokens.colors.gray[900] }}>
                      {displayValue(value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}

      {/* Task create form */}
      {createTask && (
        <section style={{ marginBottom: tokens.spacing['2xl'] }}>
          <TaskCreateForm
            opportunityId={opportunity.id}
            onCreated={handleTaskCreated}
            createTask={createTask}
          />
        </section>
      )}

      {/* Task list section */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: tokens.spacing.md }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing.lg }}>
            <h2 style={{ ...tokens.typography.sectionTitle, color: tokens.colors.gray[900], margin: 0 }}>
              Tasks ({totalTaskCount})
            </h2>
            {/* Status counts */}
            <div style={{ display: 'flex', gap: tokens.spacing.md }}>
              {Object.entries(statusCounts).sort(([a], [b]) => (STATUS_ORDER[a] ?? 99) - (STATUS_ORDER[b] ?? 99)).map(([s, count]) => (
                <span key={s} style={{ ...tokens.typography.caption, color: tokens.colors.gray[500] }}>
                  {STATUS_LABELS[s]} ({count})
                </span>
              ))}
            </div>
          </div>
          {tasks.some((t) => t.status === 'completed') && (
            <label style={{ ...tokens.typography.body, color: tokens.colors.gray[500], cursor: 'pointer', display: 'flex', alignItems: 'center', gap: tokens.spacing.xs }}>
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={toggleHideCompleted}
              />
              Hide completed
            </label>
          )}
        </div>

        {totalTaskCount === 0 ? (
          <div style={{
            padding: tokens.spacing['2xl'],
            textAlign: 'center',
            border: `1px dashed ${tokens.colors.gray[200]}`,
            borderRadius: tokens.radii.lg,
            color: tokens.colors.gray[400],
          }}>
            No tasks yet. Add your first task above.
          </div>
        ) : (
          <>
            {statusGroups.map(([status, groupTasks]) => (
              <div key={status} style={{ marginBottom: tokens.spacing.lg }}>
                <h3 style={{ ...tokens.typography.label, color: tokens.colors.gray[500], marginBottom: tokens.spacing.sm }}>
                  {STATUS_LABELS[status] ?? status}
                </h3>
                <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {groupTasks.map((task) =>
                    updateTask && deleteTask ? (
                      <TaskEditRow
                        key={task.id}
                        task={task}
                        onUpdated={handleTaskCreated}
                        updateTask={updateTask}
                        deleteTask={deleteTask}
                      />
                    ) : (
                      <li
                        key={task.id}
                        className="transition-colors hover-bg-gray-50"
                        style={{
                          padding: `${tokens.spacing.sm} ${tokens.spacing.md}`,
                          borderBottom: `1px solid ${tokens.colors.gray[100]}`,
                          opacity: task.status === 'completed' ? 0.5 : 1,
                          display: 'flex',
                          alignItems: 'center',
                          gap: tokens.spacing.md,
                        }}
                      >
                        {isOverdue(task) && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: tokens.spacing.xs }}>
                            <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: tokens.colors.danger[600] }} />
                            <span style={{ ...tokens.typography.caption, color: tokens.colors.danger[600], fontWeight: 500 }}>overdue</span>
                          </span>
                        )}
                        <StatusBadge status={task.status} />
                        <span style={{
                          flex: 1,
                          textDecoration: task.status === 'completed' ? 'line-through' : 'none',
                          color: tokens.colors.gray[900],
                        }}>
                          {task.title}
                        </span>
                        {task.owner && (
                          <span style={{ ...tokens.typography.caption, color: tokens.colors.gray[500] }}>{task.owner}</span>
                        )}
                        {task.due_date && (
                          <span style={{ ...tokens.typography.caption, color: tokens.colors.gray[500], whiteSpace: 'nowrap' }}>
                            {task.due_date}
                          </span>
                        )}
                      </li>
                    ),
                  )}
                </ul>
              </div>
            ))}

            {exceededLimit && (
              <p style={{ ...tokens.typography.body, color: tokens.colors.gray[500], fontStyle: 'italic' }}>
                Showing {TASK_RENDER_LIMIT} of {totalTaskCount} tasks.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
}
