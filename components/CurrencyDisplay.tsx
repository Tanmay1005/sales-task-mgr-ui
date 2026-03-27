interface CurrencyDisplayProps {
  value: number | null;
}

export function CurrencyDisplay({ value }: CurrencyDisplayProps) {
  if (value == null) return <span aria-label="No value">—</span>;
  return (
    <span>
      {new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(value)}
    </span>
  );
}
