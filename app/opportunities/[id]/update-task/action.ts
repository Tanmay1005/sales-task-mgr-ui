'use server';

import { createApiError, createApiSuccess, type ApiResult } from '@/lib/api/errors';
import { getTaskById, updateTask, validateUpdateInput, type Task, type UpdateTaskInput } from '@/lib/db/tasks';

export async function updateTaskAction(
  taskId: string,
  version: number,
  input: UpdateTaskInput,
): Promise<ApiResult<Task>> {
  if (!taskId?.trim()) {
    return createApiError('VALIDATION_ERROR', 'Task ID is required');
  }

  const errors = validateUpdateInput(input);
  if (errors.length > 0) {
    return createApiError('VALIDATION_ERROR', errors[0].message, {
      fields: errors,
    });
  }

  try {
    const result = updateTask(taskId.trim(), input, version);

    if (result === null) {
      return createApiError('NOT_FOUND', 'Task not found');
    }

    if (result === 'conflict') {
      const current = getTaskById(taskId.trim());
      return createApiError('VALIDATION_ERROR', 'This task was modified by someone else. Please refresh and try again.', {
        currentVersion: current?.version,
      });
    }

    return createApiSuccess(result);
  } catch (err) {
    console.error('Task update error:', err instanceof Error ? err.message : 'unknown');
    return createApiError('INTERNAL_ERROR', 'Failed to update task. Please try again.');
  }
}
