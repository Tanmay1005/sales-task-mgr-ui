type Props = {
  lastImportDate: string | null;
};

function formatImportDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function LastImported({ lastImportDate }: Props) {
  return (
    <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
      {lastImportDate ? `Last imported: ${formatImportDate(lastImportDate)}` : 'No imports yet'}
    </span>
  );
}
