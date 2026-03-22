/**
 * Shared formatting utilities — single source of truth.
 * Replaces duplicated formatCurrency (3 copies), formatDate (4 copies), formatPercent (2 copies).
 */

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function formatCurrency(value: number | null, currencyCode?: string | null): string {
  if (value === null) return '\u2014';
  const formatted = usdFormatter.format(value);
  if (!currencyCode || currencyCode === 'USD') return formatted;
  // Non-USD: "CAD 57,000"
  return `${currencyCode} ${formatted.replace('$', '')}`;
}

export function formatDate(iso: string | null): string {
  if (!iso) return '\u2014';
  const [year, month, day] = iso.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatPercent(value: number | null): string {
  if (value === null) return '\u2014';
  return `${Math.round(value * 100)}%`;
}

export function displayValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '\u2014';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
