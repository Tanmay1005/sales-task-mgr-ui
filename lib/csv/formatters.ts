export function parseCurrency(value: string): number | null {
  if (!value || !value.trim()) return null;
  const cleaned = value.replace(/^[A-Z]{3}\s*/i, '').replace(/[$,\s]/g, '');
  if (cleaned === '' || cleaned === '-') return null;
  const num = parseFloat(cleaned);
  return isNaN(num) ? null : num;
}

export function parsePercentage(value: string): number | null {
  if (!value || !value.trim()) return null;
  const cleaned = value.replace(/[%\s]/g, '');
  if (cleaned === '') return null;
  const num = parseFloat(cleaned);
  if (isNaN(num)) return null;
  return num > 1 ? num / 100 : num;
}

export function parseDate(value: string): string | null {
  if (!value || !value.trim()) return null;
  const trimmed = value.trim();

  // Try ISO format first (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.split('T')[0];
  }

  // Try M/D/YYYY or MM/DD/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})[/\-](\d{1,2})[/\-](\d{2,4})$/);
  if (slashMatch) {
    const month = parseInt(slashMatch[1], 10);
    const day = parseInt(slashMatch[2], 10);
    let year = parseInt(slashMatch[3], 10);
    if (year < 100) {
      year = year <= 49 ? 2000 + year : 1900 + year;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  // Try DD-Mon-YY or DD-Mon-YYYY (e.g., 15-Mar-25)
  const monthNames: Record<string, number> = {
    jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
    jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  };
  const monMatch = trimmed.match(/^(\d{1,2})[/\- ]([A-Za-z]{3})[/\- ](\d{2,4})$/);
  if (monMatch) {
    const day = parseInt(monMatch[1], 10);
    const mon = monthNames[monMatch[2].toLowerCase()];
    let year = parseInt(monMatch[3], 10);
    if (year < 100) {
      year = year <= 49 ? 2000 + year : 1900 + year;
    }
    if (mon) {
      return `${year}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return null;
}

export function parseBoolean(value: string): boolean {
  if (!value) return false;
  const lower = value.trim().toLowerCase();
  return lower === 'yes' || lower === 'true' || lower === '1' || lower === 'y';
}

export function parseInteger(value: string): number | null {
  if (!value || !value.trim()) return null;
  const num = parseInt(value.trim(), 10);
  return isNaN(num) ? null : num;
}
