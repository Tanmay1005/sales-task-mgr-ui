'use client';

import { useState } from 'react';

export type PreviewTask = {
  title: string;
  owner: string;
  due_date: string;
};

type Props = {
  initialTasks: PreviewTask[];
  onSave: (tasks: PreviewTask[]) => void;
  onDiscard: () => void;
  saving: boolean;
};

export function TaskPreviewTable({ initialTasks, onSave, onDiscard, saving }: Props) {
  const [tasks, setTasks] = useState<PreviewTask[]>(initialTasks);
  const [errors, setErrors] = useState<Map<number, string>>(new Map());

  function updateField(index: number, field: keyof PreviewTask, value: string) {
    setTasks((prev) => prev.map((t, i) => (i === index ? { ...t, [field]: value } : t)));
    if (field === 'title') {
      setErrors((prev) => {
        const next = new Map(prev);
        next.delete(index);
        return next;
      });
    }
  }

  function removeRow(index: number) {
    setTasks((prev) => prev.filter((_, i) => i !== index));
    setErrors((prev) => {
      const next = new Map<number, string>();
      for (const [k, v] of prev) {
        if (k < index) next.set(k, v);
        else if (k > index) next.set(k - 1, v);
      }
      return next;
    });
  }

  function handleSave() {
    const newErrors = new Map<number, string>();
    tasks.forEach((t, i) => {
      if (!t.title.trim()) {
        newErrors.set(i, 'Title is required');
      }
    });

    if (newErrors.size > 0) {
      setErrors(newErrors);
      return;
    }

    onSave(tasks);
  }

  const noTasks = tasks.length === 0;

  return (
    <div>
      <table role="table">
        <thead>
          <tr>
            <th>Title</th>
            <th>Owner</th>
            <th>Due Date</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task, i) => (
            <tr key={i}>
              <td>
                <input
                  type="text"
                  value={task.title}
                  onChange={(e) => updateField(i, 'title', e.target.value)}
                  disabled={saving}
                  required
                  aria-label="Task title"
                  aria-invalid={errors.has(i) || undefined}
                />
                {errors.has(i) && (
                  <span role="alert" style={{ color: 'red', fontSize: '0.85em' }}>
                    {errors.get(i)}
                  </span>
                )}
              </td>
              <td>
                <input
                  type="text"
                  value={task.owner}
                  onChange={(e) => updateField(i, 'owner', e.target.value)}
                  disabled={saving}
                  aria-label="Task owner"
                />
              </td>
              <td>
                <input
                  type="date"
                  value={task.due_date}
                  onChange={(e) => updateField(i, 'due_date', e.target.value)}
                  disabled={saving}
                  aria-label="Due date"
                />
              </td>
              <td>
                <button
                  onClick={() => removeRow(i)}
                  disabled={saving}
                  aria-label="Remove task"
                  type="button"
                >
                  ×
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
        <button
          onClick={handleSave}
          disabled={saving || noTasks}
          type="button"
        >
          {saving ? 'Saving…' : 'Save Tasks'}
        </button>
        <button
          onClick={onDiscard}
          disabled={saving}
          type="button"
        >
          Discard
        </button>
      </div>
    </div>
  );
}
