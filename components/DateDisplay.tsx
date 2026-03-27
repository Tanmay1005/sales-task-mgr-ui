interface DateDisplayProps {
  value: string | null;
}

export function DateDisplay({ value }: DateDisplayProps) {
  if (!value) return <span aria-label="No value">—</span>;

  const date = new Date(value + 'T00:00:00');
  if (isNaN(date.getTime())) return <span aria-label="No value">—</span>;

  return (
    <span>
      {date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })}
    </span>
  );
}
