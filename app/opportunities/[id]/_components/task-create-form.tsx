'use client';

import { useCallback, useRef, useState } from 'react';
import { isApiError, type ApiResult } from '@/lib/api/errors';
import type { Task } from '@/lib/db/tasks';

type Props = {
  opportunityId: string;
  onCreated?: (task: Task) => void;
  createTask: (
    opportunityId: string,
    input: { title: string; owner?: string; due_date?: string },
  ) => Promise<ApiResult<Task>>;
};

type FieldErrors = {
  title?: string;
  owner?: string;
  due_date?: string;
};

export function TaskCreateForm({ opportunityId, onCreated, createTask }: Props) {
  const [title, setTitle] = useState('');
  const [owner, setOwner] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const titleRef = useRef<HTMLInputElement>(null);

  const validate = useCallback((): FieldErrors => {
    const errors: FieldErrors = {};
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      errors.title = 'Title is required';
    } else if (trimmedTitle.length > 500) {
      errors.title = 'Title must be 500 characters or fewer';
    }
    if (owner.trim().length > 200) {
      errors.owner = 'Owner must be 200 characters or fewer';
    }
    if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      errors.due_date = 'Invalid date format. Use YYYY-MM-DD';
    }
    return errors;
  }, [title, owner, dueDate]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setServerError('');

      const errors = validate();
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) return;

      setSubmitting(true);

      const input: { title: string; owner?: string; due_date?: string } = {
        title: title.trim(),
      };
      if (owner.trim()) input.owner = owner.trim();
      if (dueDate) input.due_date = dueDate;

      const result = await createTask(opportunityId, input);

      if (isApiError(result)) {
        setSubmitting(false);
        setServerError(result.message);
        return;
      }

      setSubmitting(false);
      setTitle('');
      setOwner('');
      setDueDate('');
      setFieldErrors({});
      titleRef.current?.focus();
      onCreated?.(result.data);
    },
    [title, owner, dueDate, opportunityId, createTask, onCreated, validate],
  );

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Create new task"
      style={{ marginTop: '1rem' }}
    >
      <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', color: '#111827' }}>
        Add Task
      </h3>

      {serverError && (
        <div role="alert" style={{ color: '#dc2626', marginBottom: '0.5rem', fontSize: '0.875rem' }}>
          {serverError}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Title */}
        <div style={{ flex: '1 1 200px', minWidth: '200px' }}>
          <input
            ref={titleRef}
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
            }}
            placeholder="e.g., Send pricing proposal to CFO"
            aria-label="Task title"
            aria-required="true"
            aria-invalid={!!fieldErrors.title}
            aria-describedby={fieldErrors.title ? 'title-error' : undefined}
            disabled={submitting}
            style={{
              width: '100%',
              padding: '0.375rem 0.5rem',
              border: `1px solid ${fieldErrors.title ? '#dc2626' : '#d1d5db'}`,
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
            }}
          />
          {fieldErrors.title && (
            <div id="title-error" role="alert" style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.125rem' }}>
              {fieldErrors.title}
            </div>
          )}
        </div>

        {/* Owner */}
        <div style={{ flex: '0 1 150px', minWidth: '120px' }}>
          <input
            type="text"
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              if (fieldErrors.owner) setFieldErrors((prev) => ({ ...prev, owner: undefined }));
            }}
            placeholder="Owner (optional)"
            aria-label="Task owner"
            aria-invalid={!!fieldErrors.owner}
            aria-describedby={fieldErrors.owner ? 'owner-error' : undefined}
            disabled={submitting}
            style={{
              width: '100%',
              padding: '0.375rem 0.5rem',
              border: `1px solid ${fieldErrors.owner ? '#dc2626' : '#d1d5db'}`,
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
            }}
          />
          {fieldErrors.owner && (
            <div id="owner-error" role="alert" style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.125rem' }}>
              {fieldErrors.owner}
            </div>
          )}
        </div>

        {/* Due Date */}
        <div style={{ flex: '0 0 auto' }}>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => {
              setDueDate(e.target.value);
              if (fieldErrors.due_date) setFieldErrors((prev) => ({ ...prev, due_date: undefined }));
            }}
            aria-label="Due date"
            aria-invalid={!!fieldErrors.due_date}
            aria-describedby={fieldErrors.due_date ? 'due-date-error' : undefined}
            disabled={submitting}
            style={{
              padding: '0.375rem 0.5rem',
              border: `1px solid ${fieldErrors.due_date ? '#dc2626' : '#d1d5db'}`,
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
            }}
          />
          {fieldErrors.due_date && (
            <div id="due-date-error" role="alert" style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.125rem' }}>
              {fieldErrors.due_date}
            </div>
          )}
        </div>

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: '0.375rem 1rem',
            backgroundColor: submitting ? '#9ca3af' : '#2563eb',
            color: '#fff',
            border: 'none',
            borderRadius: '0.375rem',
            fontSize: '0.875rem',
            cursor: submitting ? 'not-allowed' : 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {submitting ? 'Adding…' : 'Add Task'}
        </button>
      </div>
    </form>
  );
}
