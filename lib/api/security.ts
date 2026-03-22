/**
 * Security constants and helpers for the Sales Task Manager.
 *
 * ── Security Invariants (all tasks MUST follow) ──────────────────────────
 *
 * 1. NO `dangerouslySetInnerHTML` anywhere in the codebase.
 *    All user-supplied text is rendered via React's default JSX escaping.
 *
 * 2. ALL SQL queries MUST use parameterized statements (bound parameters).
 *    Zero SQL injection vectors. Never interpolate user input into SQL strings.
 *
 * 3. ALL CLI/subprocess invocations MUST use `execFile`, NEVER `exec`.
 *    This prevents shell injection by avoiding shell interpretation.
 *
 * 4. CSV exports MUST sanitize cell values via `sanitizeCsvCell()` below
 *    to prevent formula injection in spreadsheet applications.
 *
 * 5. No user-supplied input is passed to shell commands unescaped.
 *
 * 6. Content-Security-Policy header is set on all responses (see below).
 *    No CDN or external resource loading in v1 — all assets served from origin.
 *
 * ─────────────────────────────────────────────────────────────────────────
 */

// TODO: Migrate to nonce-based script-src when Next.js support stabilizes
const isDev = process.env.NODE_ENV !== 'production';
export const CSP_HEADER =
  `default-src 'self'; script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'`;

export const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: CSP_HEADER },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
];

/**
 * Characters that trigger formula evaluation in spreadsheet applications.
 * Per REQ-013 / REQ-014.
 */
const FORMULA_PREFIXES = ['=', '+', '-', '@', '\t', '\r'];

/**
 * Sanitizes a CSV cell value to prevent formula injection.
 *
 * Trims leading whitespace, then checks if the trimmed value starts with
 * a formula-triggering character. If so, prefixes the **original** value
 * (with whitespace intact) with a single quote.
 *
 * Per REQ-013: "trimmed value is checked; original value is prefixed."
 */
export function sanitizeCsvCell(value: string): string {
  const trimmed = value.trimStart();
  if (trimmed.length > 0 && FORMULA_PREFIXES.includes(trimmed[0])) {
    return "'" + value;
  }
  return value;
}
