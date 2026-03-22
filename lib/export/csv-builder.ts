/**
 * RFC 4180-compliant CSV builder with injection prevention.
 *
 * Builds CSV content from headers and rows. All string values are
 * sanitized against formula injection before encoding.
 */

import { sanitizeCellValue } from './csv-sanitizer';

/**
 * Escapes a cell value per RFC 4180:
 * - If the value contains a comma, double-quote, or newline, wrap it in double-quotes
 * - Any double-quote within the value is escaped as two double-quotes
 */
function escapeCell(value: string): string {
  if (value.includes('"') || value.includes(',') || value.includes('\n') || value.includes('\r')) {
    return '"' + value.replace(/"/g, '""') + '"';
  }
  return value;
}

/**
 * Converts a raw cell value to a sanitized, RFC 4180-escaped CSV string.
 * Returns the number of cells that triggered injection prevention (0 or 1).
 */
function processCell(value: unknown): { cell: string; sanitized: number } {
  if (value === null || value === undefined) {
    return { cell: '', sanitized: 0 };
  }

  if (typeof value === 'boolean') {
    return { cell: value ? 'true' : 'false', sanitized: 0 };
  }

  if (typeof value === 'number') {
    return { cell: String(value), sanitized: 0 };
  }

  const str = String(value);
  const sanitizedStr = sanitizeCellValue(str);
  const wasSanitized = sanitizedStr !== str ? 1 : 0;
  return { cell: escapeCell(sanitizedStr), sanitized: wasSanitized };
}

export interface CsvBuildResult {
  content: string;
  rowCount: number;
  sanitizedCellCount: number;
  sizeBytes: number;
}

/**
 * Builds a complete CSV string from headers and data rows.
 *
 * @param headers - Column header names
 * @param rows - Array of row arrays (each row is an array of cell values)
 * @returns CSV content string with metadata
 */
export function buildCsv(headers: string[], rows: unknown[][]): CsvBuildResult {
  let sanitizedCellCount = 0;

  // Header row (headers are trusted, but still escape for RFC 4180 compliance)
  const headerLine = headers.map(h => escapeCell(h)).join(',');

  const dataLines = rows.map(row => {
    return row.map(value => {
      const { cell, sanitized } = processCell(value);
      sanitizedCellCount += sanitized;
      return cell;
    }).join(',');
  });

  const content = [headerLine, ...dataLines].join('\r\n') + '\r\n';

  return {
    content,
    rowCount: rows.length,
    sanitizedCellCount,
    sizeBytes: Buffer.byteLength(content, 'utf-8'),
  };
}
