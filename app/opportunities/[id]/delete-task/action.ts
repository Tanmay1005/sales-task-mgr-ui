'use server';

import { createApiError, createApiSuccess, type ApiResult } from '@/lib/api/errors';
import { deleteTask } from '@/lib/db/tasks';

export async function deleteTaskAction(
  taskId: string,
): Promise<ApiResult<{ deleted: true }>> {
  if (!taskId?.trim()) {
    return createApiError('VALIDATION_ERROR', 'Task ID is required');
  }

  try {
    const deleted = deleteTask(taskId.trim());

    if (!deleted) {
      return createApiError('NOT_FOUND', 'Task not found');
    }

    return createApiSuccess({ deleted: true });
  } catch (err) {
    console.error('Task delete error:', err instanceof Error ? err.message : 'unknown');
    return createApiError('INTERNAL_ERROR', 'Failed to delete task. Please try again.');
  }
}
