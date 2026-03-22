'use client';

import { useCallback, useRef, useState } from 'react';
import { isApiError, type ApiResult } from '@/lib/api/errors';
import type { Task, UpdateTaskInput } from '@/lib/db/tasks';
import { getStatusColors } from '@/lib/design-tokens';

type Props = {
  task: Task;
  onUpdated: () => void;
  updateTask: (taskId: string, version: number, input: UpdateTaskInput) => Promise<ApiResult<Task>>;
  deleteTask: (taskId: string) => Promise<ApiResult<{ deleted: true }>>;
};

const STATUS_OPTIONS: { value: Task['status']; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];


export function TaskEditRow({ task, onUpdated, updateTask, deleteTask }: Props) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [owner, setOwner] = useState(task.owner ?? '');
  const [dueDate, setDueDate] = useState(task.due_date ?? '');
  const [status, setStatus] = useState(task.status);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const resetForm = useCallback(() => {
    setTitle(task.title);
    setOwner(task.owner ?? '');
    setDueDate(task.due_date ?? '');
    setStatus(task.status);
    setError('');
    setConfirmDelete(false);
  }, [task]);

  const handleCancel = useCallback(() => {
    resetForm();
    setEditing(false);
  }, [resetForm]);

  const handleEdit = useCallback(() => {
    setEditing(true);
    setTimeout(() => titleRef.current?.focus(), 0);
  }, []);

  const handleSave = useCallback(async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Title is required');
      return;
    }

    const input: UpdateTaskInput = {};
    if (trimmedTitle !== task.title) input.title = trimmedTitle;
    const newOwner = owner.trim() || null;
    if (newOwner !== task.owner) input.owner = newOwner;
    const newDueDate = dueDate || null;
    if (newDueDate !== task.due_date) input.due_date = newDueDate;
    if (status !== task.status) input.status = status;

    // No changes
    if (Object.keys(input).length === 0) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setError('');

    const result = await updateTask(task.id, task.version, input);

    if (isApiError(result)) {
      setSaving(false);
      setError(result.message);
      return;
    }

    setSaving(false);
    setEditing(false);
    onUpdated();
  }, [title, owner, dueDate, status, task, updateTask, onUpdated]);

  const handleDelete = useCallback(async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setSaving(true);
    setError('');

    const result = await deleteTask(task.id);

    if (isApiError(result)) {
      setSaving(false);
      setError(result.message);
      return;
    }

    setSaving(false);
    onUpdated();
  }, [confirmDelete, task.id, deleteTask, onUpdated]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSave();
      }
      if (e.key === 'Escape') {
        handleCancel();
      }
    },
    [handleSave, handleCancel],
  );

  const c = getStatusColors(task.status);

  // Inline status change via native <select> (Phase 4A)
  const handleInlineStatusChange = useCallback(async (newStatus: Task['status']) => {
    if (newStatus === task.status) return;
    setSaving(true);
    const result = await updateTask(task.id, task.version, { status: newStatus });
    setSaving(false);
    if (!isApiError(result)) {
      onUpdated();
    }
  }, [task, updateTask, onUpdated]);

  if (!editing) {
    return (
      <li
        className="transition-colors hover-bg-gray-50"
        style={{
          padding: '0.5rem 0.75rem',
          borderBottom: '1px solid #f3f4f6',
          opacity: task.status === 'completed' ? 0.5 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
        }}
      >
        {/* Native <select> styled as badge */}
        <select
          value={task.status}
          onChange={(e) => handleInlineStatusChange(e.target.value as Task['status'])}
          disabled={saving}
          aria-label={`Change status for task: ${task.title}`}
          className="focus-ring"
          style={{
            appearance: 'none',
            WebkitAppearance: 'none',
            padding: '0.125rem 1.25rem 0.125rem 0.5rem',
            borderRadius: '9999px',
            fontSize: '0.75rem',
            fontWeight: 500,
            backgroundColor: c.bg,
            color: c.text,
            border: 'none',
            cursor: 'pointer',
            backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='${encodeURIComponent(c.text)}'/%3E%3C/svg%3E")`,
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.375rem center',
            backgroundSize: '8px',
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <span
          style={{
            flex: 1,
            textDecoration: task.status === 'completed' ? 'line-through' : 'none',
            color: '#111827',
            cursor: 'pointer',
          }}
          onClick={handleEdit}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleEdit(); }
          }}
        >
          {task.title}
        </span>
        {task.owner && (
          <span style={{ fontSize: '0.8125rem', color: '#6b7280' }}>{task.owner}</span>
        )}
        {task.due_date && (
          <span style={{ fontSize: '0.8125rem', color: '#6b7280', whiteSpace: 'nowrap' }}>
            {task.due_date}
          </span>
        )}
      </li>
    );
  }

  return (
    <li
      style={{
        padding: '0.75rem',
        borderBottom: '1px solid #f3f4f6',
        backgroundColor: '#f9fafb',
        borderRadius: '0.375rem',
      }}
    >
      {error && (
        <div role="alert" style={{ color: '#dc2626', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
        {/* Title */}
        <div style={{ flex: '1 1 200px', minWidth: '200px' }}>
          <input
            ref={titleRef}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Task title"
            aria-label="Task title"
            disabled={saving}
            style={{
              width: '100%',
              padding: '0.375rem 0.5rem',
              border: '1px solid #d1d5db',
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
            }}
          />
        </div>

        {/* Status */}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as Task['status'])}
          disabled={saving}
          aria-label="Task status"
          style={{
            padding: '0.375rem 0.5rem',
            border: '1px solid #d1d5db',
            borderRadius: '0.375rem',
            fontSize: '0.875rem',
            backgroundColor: '#fff',
          }}
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        {/* Owner */}
        <div style={{ flex: '0 1 130px', minWidth: '100px' }}>
          <input
            type="text"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Owner"
            aria-label="Task owner"
            disabled={saving}
            style={{
              width: '100%',
              padding: '0.375rem 0.5rem',
              border: '1px solid #d1d5db',
              borderRadius: '0.375rem',
              fontSize: '0.875rem',
            }}
          />
        </div>

        {/* Due Date */}
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label="Due date"
          disabled={saving}
          style={{
            padding: '0.375rem 0.5rem',
            border: '1px solid #d1d5db',
            borderRadius: '0.375rem',
            fontSize: '0.875rem',
          }}
        />
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem', alignItems: 'center' }}>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          style={{
            padding: '0.25rem 0.75rem',
            backgroundColor: saving ? '#9ca3af' : '#2563eb',
            color: '#fff',
            border: 'none',
            borderRadius: '0.375rem',
            fontSize: '0.8125rem',
            cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          disabled={saving}
          style={{
            padding: '0.25rem 0.75rem',
            backgroundColor: '#fff',
            color: '#374151',
            border: '1px solid #d1d5db',
            borderRadius: '0.375rem',
            fontSize: '0.8125rem',
            cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          Cancel
        </button>
        <div style={{ flex: 1 }} />
        <button
          type="button"
          onClick={handleDelete}
          disabled={saving}
          style={{
            padding: '0.25rem 0.75rem',
            backgroundColor: confirmDelete ? '#dc2626' : '#fff',
            color: confirmDelete ? '#fff' : '#dc2626',
            border: `1px solid ${confirmDelete ? '#dc2626' : '#fca5a5'}`,
            borderRadius: '0.375rem',
            fontSize: '0.8125rem',
            cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          {confirmDelete ? 'Confirm Delete' : 'Delete'}
        </button>
      </div>
    </li>
  );
}
