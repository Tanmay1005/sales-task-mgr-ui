function sanitizeCell(value: string | number | null | undefined): string {
  if (value == null) return '';
  const str = String(value);
  // Formula injection protection
  if (/^[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function escapeCsvField(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

export function generateCSV(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines: string[] = [];

  // Header row
  lines.push(headers.map(escapeCsvField).join(','));

  // Data rows
  for (const row of rows) {
    const sanitized = row.map((cell) => escapeCsvField(sanitizeCell(cell)));
    lines.push(sanitized.join(','));
  }

  return lines.join('\n') + '\n';
}

export function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9_\- ]/g, '').replace(/\s+/g, '-').trim();
  if (!cleaned) return 'export';
  return cleaned.substring(0, 50);
}
