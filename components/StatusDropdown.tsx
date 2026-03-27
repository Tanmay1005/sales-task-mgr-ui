'use client';

type TaskStatus = 'open' | 'in_progress' | 'completed';

interface StatusDropdownProps {
  status: TaskStatus;
  onChange: (status: TaskStatus) => Promise<void>;
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  completed: 'Completed',
};

const STATUS_COLORS: Record<TaskStatus, string> = {
  open: 'bg-blue-100 text-blue-800',
  in_progress: 'bg-yellow-100 text-yellow-800',
  completed: 'bg-green-100 text-green-800',
};

export function StatusDropdown({ status, onChange }: StatusDropdownProps) {
  return (
    <select
      value={status}
      onChange={(e) => onChange(e.target.value as TaskStatus)}
      aria-label="Task status"
      className={`rounded-full px-2.5 py-0.5 text-xs font-medium border-0 cursor-pointer ${STATUS_COLORS[status]}`}
    >
      <option value="open">{STATUS_LABELS.open}</option>
      <option value="in_progress">{STATUS_LABELS.in_progress}</option>
      <option value="completed">{STATUS_LABELS.completed}</option>
    </select>
  );
}
