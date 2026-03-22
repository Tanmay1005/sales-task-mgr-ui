/**
 * Value parsers for CSV cell data.
 *
 * Each parser takes a raw string and returns { value, warning? }.
 * - Never throws — unparseable values return null + warning.
 * - No PII in warnings — only column type context, never the raw value.
 */

export type ParsedValue = {
  value: unknown;
  warning?: string;
  meta?: Record<string, unknown>;
};

/**
 * Parse a US-format currency string into a number.
 * Strips $, commas, whitespace. Supports negative values.
 * European format (EUR 1.234,56) → null with warning (v1: US only).
 */
export function parseCurrency(raw: string): ParsedValue {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') {
    return { value: null };
  }

  // Strip leading 3-letter currency code (USD, CAD, EUR, GBP, etc.)
  let stripped = trimmed;
  const currencyCodeMatch = stripped.match(/^([A-Z]{3})\s+(.+)$/);
  if (currencyCodeMatch) {
    stripped = currencyCodeMatch[2];
  }

  // Detect European format: period as thousands separator, comma as decimal
  if (/^\d{1,3}\.\d{3},\d{2}$/.test(stripped)) {
    return {
      value: null,
      warning: 'Non-US currency format detected; stored as null (v1 supports US format only)',
    };
  }

  // Strip $ sign, commas, whitespace, and surrounding parens for negative
  let cleaned = stripped.replace(/[$,\s]/g, '');
  let negative = false;

  // Handle parenthetical negatives: ($1,234) → -1234
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    cleaned = cleaned.slice(1, -1);
    negative = true;
  }

  if (cleaned.startsWith('-')) {
    negative = true;
    cleaned = cleaned.slice(1);
  }

  const num = Number(cleaned);
  if (isNaN(num) || cleaned === '') {
    return {
      value: null,
      warning: 'Unparseable currency value; stored as null',
    };
  }

  const result: ParsedValue = { value: negative ? -num : num };
  if (currencyCodeMatch) {
    result.meta = { currency: currencyCodeMatch[1] };
  }
  return result;
}

/**
 * Parse a percentage string into a decimal.
 * "85%" → 0.85, "150%" → 1.5 (no clamping).
 * Plain numbers treated as already-decimal if ≤1, otherwise as percentage.
 */
export function parsePercentage(raw: string): ParsedValue {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') {
    return { value: null };
  }

  // Explicit percentage sign
  if (trimmed.endsWith('%')) {
    const num = Number(trimmed.slice(0, -1).trim());
    if (isNaN(num)) {
      return {
        value: null,
        warning: 'Unparseable percentage value; stored as null',
      };
    }
    return { value: num / 100 };
  }

  // Plain number — if > 1, assume it's a percentage (e.g., 85 → 0.85)
  const num = Number(trimmed);
  if (isNaN(num)) {
    return {
      value: null,
      warning: 'Unparseable percentage value; stored as null',
    };
  }

  return { value: num > 1 ? num / 100 : num };
}

/**
 * Parse a date string into ISO 8601 format (YYYY-MM-DD).
 * Supports: MM/DD/YYYY, M/D/YYYY, YYYY-MM-DD.
 * Invalid dates (e.g., 02/30/2026) → null with warning.
 */
export function parseDate(raw: string): ParsedValue {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') {
    return { value: null };
  }

  // Try MM/DD/YYYY or M/D/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const month = parseInt(slashMatch[1], 10);
    const day = parseInt(slashMatch[2], 10);
    const year = parseInt(slashMatch[3], 10);

    if (!isValidDate(year, month, day)) {
      return {
        value: null,
        warning: 'Invalid date; stored as null',
      };
    }

    return {
      value: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    };
  }

  // Try YYYY-MM-DD (already ISO)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);

    if (!isValidDate(year, month, day)) {
      return {
        value: null,
        warning: 'Invalid date; stored as null',
      };
    }

    return { value: trimmed };
  }

  return {
    value: null,
    warning: 'Unrecognized date format; stored as null',
  };
}

/** Validate a calendar date (accounts for month lengths and leap years). */
function isValidDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  // Use JS Date to check: construct the date, then verify components match
  const d = new Date(year, month - 1, day);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

/**
 * Parse a boolean string.
 * "Yes", "Y", "true", "1" → true.
 * "No", "N", "false", "0", "" → false.
 */
export function parseBoolean(raw: string): ParsedValue {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed === '' || trimmed === 'no' || trimmed === 'n' || trimmed === 'false' || trimmed === '0') {
    return { value: false };
  }
  if (trimmed === 'yes' || trimmed === 'y' || trimmed === 'true' || trimmed === '1') {
    return { value: true };
  }
  return {
    value: null,
    warning: 'Unparseable boolean value; stored as null',
  };
}

/**
 * Parse an integer string.
 * Strips commas and whitespace.
 */
export function parseInteger(raw: string): ParsedValue {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-') {
    return { value: null };
  }

  const cleaned = trimmed.replace(/[,\s]/g, '');
  const num = parseInt(cleaned, 10);
  if (isNaN(num)) {
    return {
      value: null,
      warning: 'Unparseable integer value; stored as null',
    };
  }
  return { value: num };
}

/**
 * Parse a string value — just trims. Empty → null.
 */
export function parseString(raw: string): ParsedValue {
  const trimmed = raw.trim();
  return { value: trimmed === '' ? null : trimmed };
}

/** Dispatch to the correct parser by value type. */
export function parseValue(
  raw: string,
  valueType: 'string' | 'currency' | 'percentage' | 'date' | 'boolean' | 'integer',
): ParsedValue {
  switch (valueType) {
    case 'currency':
      return parseCurrency(raw);
    case 'percentage':
      return parsePercentage(raw);
    case 'date':
      return parseDate(raw);
    case 'boolean':
      return parseBoolean(raw);
    case 'integer':
      return parseInteger(raw);
    case 'string':
      return parseString(raw);
  }
}
