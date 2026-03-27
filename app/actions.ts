'use server';

import { revalidatePath } from 'next/cache';
import { taskCreateSchema, taskUpdateSchema } from '@/lib/schemas';
import { createTask, updateTask, deleteTask, getTaskById } from '@/lib/database/tasks';
import { getOpportunityById } from '@/lib/database/opportunities';
import { actionError, formatZodError } from '@/lib/errors';

export async function createTaskAction(opportunityId: string, formData: FormData) {
  const raw = {
    title: formData.get('title') as string,
    description: (formData.get('description') as string) || null,
    owner: (formData.get('owner') as string) || null,
    due_date: (formData.get('due_date') as string) || null,
    status: (formData.get('status') as string) || 'open',
  };

  const parsed = taskCreateSchema.safeParse(raw);
  if (!parsed.success) {
    return actionError('validation_error', formatZodError(parsed.error));
  }

  const opportunity = getOpportunityById(opportunityId);
  if (!opportunity) {
    return actionError('opportunity_not_found', 'Opportunity not found');
  }

  const task = createTask(opportunityId, parsed.data);
  revalidatePath(`/sellers/${opportunity.seller_id}/opportunities/${opportunityId}`);
  return { success: true as const, task };
}

export async function updateTaskAction(taskId: string, data: Record<string, unknown>) {
  const parsed = taskUpdateSchema.safeParse(data);
  if (!parsed.success) {
    return actionError('validation_error', formatZodError(parsed.error));
  }

  const task = updateTask(taskId, parsed.data);
  if (!task) {
    return actionError('task_not_found', 'This task has been deleted.');
  }

  const opportunity = getOpportunityById(task.opportunity_id);
  if (opportunity) {
    revalidatePath(`/sellers/${opportunity.seller_id}/opportunities/${task.opportunity_id}`);
  }
  return { success: true as const, task };
}

export async function deleteTaskAction(taskId: string) {
  const existing = getTaskById(taskId);
  if (!existing) {
    return actionError('task_not_found', 'This task has been deleted.');
  }

  const deleted = deleteTask(taskId);
  if (!deleted) {
    return actionError('task_not_found', 'This task has been deleted.');
  }

  const opportunity = getOpportunityById(existing.opportunity_id);
  if (opportunity) {
    revalidatePath(`/sellers/${opportunity.seller_id}/opportunities/${existing.opportunity_id}`);
  }
  return { success: true as const, deleted: true };
}

export async function toggleTaskCompletionAction(taskId: string) {
  const existing = getTaskById(taskId);
  if (!existing) {
    return actionError('task_not_found', 'This task has been deleted.');
  }

  const newStatus = existing.status === 'completed' ? 'open' : 'completed';
  const task = updateTask(taskId, { status: newStatus });
  if (!task) {
    return actionError('task_not_found', 'This task has been deleted.');
  }

  const opportunity = getOpportunityById(task.opportunity_id);
  if (opportunity) {
    revalidatePath(`/sellers/${opportunity.seller_id}/opportunities/${task.opportunity_id}`);
  }
  return { success: true as const, task };
}
