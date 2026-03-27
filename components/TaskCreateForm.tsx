'use client';

import { useState, useRef } from 'react';
import { createTaskAction } from '@/app/actions';
import { InlineError } from './InlineError';

interface TaskCreateFormProps {
  opportunityId: string;
}

export function TaskCreateForm({ opportunityId }: TaskCreateFormProps) {
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(formData: FormData) {
    const title = (formData.get('title') as string || '').trim();
    if (!title) {
      setError('Title is required');
      return;
    }
    if (title.length > 500) {
      setError('Title must be 500 characters or fewer');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const result = await createTaskAction(opportunityId, formData);
      if (!result.success) {
        setError(result.message);
      } else {
        formRef.current?.reset();
      }
    } catch {
      setError('An unexpected error occurred');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form ref={formRef} action={handleSubmit} className="rounded-lg border border-gray-200 bg-white p-4">
      <div className="flex gap-3">
        <div className="flex-1">
          <label htmlFor="task-title" className="sr-only">Task title</label>
          <input
            id="task-title"
            name="title"
            type="text"
            placeholder="Add a new task..."
            aria-required="true"
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="task-owner" className="sr-only">Owner</label>
          <input
            id="task-owner"
            name="owner"
            type="text"
            placeholder="Owner"
            className="w-32 rounded-md border border-gray-300 px-3 py-2 text-sm placeholder-gray-400 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label htmlFor="task-due-date" className="sr-only">Due date</label>
          <input
            id="task-due-date"
            name="due_date"
            type="date"
            className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Adding...' : 'Add Task'}
        </button>
      </div>
      {error && <InlineError message={error} />}
    </form>
  );
}
