import { KNOWN_KEYWORDS } from './columnMapper';

const MIN_KEYWORD_MATCHES = 3;

export function detectHeaderRow(rows: string[][]): number {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    let matches = 0;

    for (const cell of row) {
      const normalized = cell.trim().toLowerCase().replace(/[_\-]/g, ' ').replace(/\s+/g, ' ');
      if (KNOWN_KEYWORDS.has(normalized)) {
        matches++;
        if (matches >= MIN_KEYWORD_MATCHES) {
          return i;
        }
      }
    }
  }

  return -1; // No header found
}
