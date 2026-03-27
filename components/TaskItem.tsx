'use client';

import { useState, useCallback } from 'react';
import { updateTaskAction, deleteTaskAction, toggleTaskCompletionAction } from '@/app/actions';
import { CompletionToggle } from './CompletionToggle';
import { InlineEditField } from './InlineEditField';
import { StatusDropdown } from './StatusDropdown';
import { DeleteTaskButton } from './DeleteTaskButton';
import { DateDisplay } from './DateDisplay';
import type { Task } from '@/lib/schemas';

interface TaskItemProps {
  task: Task;
}

export function TaskItem({ task }: TaskItemProps) {
  const [error, setError] = useState<string | null>(null);
  const isCompleted = task.status === 'completed';

  const handleUpdate = useCallback(async (field: string, value: string | null) => {
    setError(null);
    const result = await updateTaskAction(task.id, { [field]: value });
    if (!result.success) {
      setError(result.message);
    }
  }, [task.id]);

  const handleDelete = useCallback(async () => {
    setError(null);
    const result = await deleteTaskAction(task.id);
    if (!result.success) {
      setError(result.message);
    }
  }, [task.id]);

  const handleToggle = useCallback(async () => {
    setError(null);
    const result = await toggleTaskCompletionAction(task.id);
    if (!result.success) {
      setError(result.message);
    }
  }, [task.id]);

  return (
    <div
      className={`rounded-lg border bg-white px-4 py-3 ${
        isCompleted ? 'border-gray-100 bg-gray-50' : 'border-gray-200'
      }`}
      aria-label={isCompleted ? 'Completed task' : undefined}
    >
      <div className="flex items-start gap-3">
        <CompletionToggle completed={isCompleted} onToggle={handleToggle} />

        <div className="flex-1 min-w-0">
          <div className={isCompleted ? 'line-through text-gray-400' : ''}>
            <InlineEditField
              value={task.title}
              fieldName="title"
              onSave={(val) => handleUpdate('title', val)}
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-500">
            {task.owner && (
              <span className={isCompleted ? 'text-gray-400' : ''}>{task.owner}</span>
            )}
            <span className={isCompleted ? 'text-gray-400' : ''}>
              <DateDisplay value={task.due_date} />
            </span>
            <StatusDropdown
              status={task.status as 'open' | 'in_progress' | 'completed'}
              onChange={(status) => handleUpdate('status', status)}
            />
          </div>
        </div>

        <DeleteTaskButton taskId={task.id} taskTitle={task.title} onDelete={handleDelete} />
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>
      )}
    </div>
  );
}
