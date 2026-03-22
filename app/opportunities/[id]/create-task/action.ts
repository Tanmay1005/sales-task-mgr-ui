'use server';

import { createApiError, createApiSuccess, type ApiResult } from '@/lib/api/errors';
import { getOpportunityById } from '@/lib/db/opportunities';
import { createTask, validateCreateInput, type Task } from '@/lib/db/tasks';

export async function createTaskAction(
  opportunityId: string,
  input: { title: string; owner?: string; due_date?: string },
): Promise<ApiResult<Task>> {
  if (!opportunityId?.trim()) {
    return createApiError('VALIDATION_ERROR', 'Opportunity ID is required');
  }

  const createInput = {
    title: input.title,
    owner: input.owner || null,
    due_date: input.due_date || null,
    opportunity_id: opportunityId.trim(),
  };

  const errors = validateCreateInput(createInput);
  if (errors.length > 0) {
    return createApiError('VALIDATION_ERROR', errors[0].message, {
      fields: errors,
    });
  }

  const opportunity = getOpportunityById(opportunityId.trim());
  if (!opportunity) {
    return createApiError('NOT_FOUND', 'Opportunity not found');
  }

  try {
    const task = createTask(createInput);
    return createApiSuccess(task);
  } catch (err) {
    console.error('Task creation error:', err instanceof Error ? err.message : 'unknown');
    return createApiError('INTERNAL_ERROR', 'Failed to create task. Please try again.');
  }
}
