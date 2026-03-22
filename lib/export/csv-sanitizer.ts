/**
 * CSV injection prevention utility.
 *
 * Prevents formula injection when CSV files are opened in Excel/Sheets.
 * Checks if the trimmed value starts with dangerous characters (=, +, -, @, \t, \r)
 * and prefixes the ORIGINAL value with a single quote.
 */

const FORMULA_CHARS = /^[=+\-@]/;
const WHITESPACE_INJECTION = /^[\t\r]/;
const MAX_CELL_LENGTH = 10_000;

/**
 * Sanitizes a single cell value against CSV formula injection.
 *
 * 1. Checks the original value for \t and \r (which trimStart would remove)
 * 2. Trims leading whitespace, then checks for =, +, -, @
 * 3. Prefixes the ORIGINAL value with a single quote if dangerous
 */
export function sanitizeCellValue(value: string): string {
  if (value.length > MAX_CELL_LENGTH) {
    value = value.slice(0, MAX_CELL_LENGTH);
  }

  // Check original value for tab/CR (trimStart removes these)
  if (WHITESPACE_INJECTION.test(value)) {
    return "'" + value;
  }

  const trimmed = value.trimStart();
  if (FORMULA_CHARS.test(trimmed)) {
    return "'" + value;
  }
  return value;
}
