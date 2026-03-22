import { getStatusColors } from '@/lib/design-tokens';

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function StatusBadge({ status }: { status: string }) {
  const colors = getStatusColors(status);
  return (
    <span
      className="badge"
      style={{ backgroundColor: colors.bg, color: colors.text }}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
