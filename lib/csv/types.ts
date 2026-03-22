/**
 * Shared types for the CSV parsing library.
 * Pure data types — no side effects, no dependencies.
 */

/** Describes how a single CSV column was mapped. */
export type ColumnMapping = {
  csvHeader: string;
  mappedField: string | null;
  status: 'matched' | 'unknown' | 'empty_skipped' | 'duplicate_skipped';
};

/** A single parsed row from the CSV. */
export type ParsedRow = {
  rowIndex: number;
  fields: Record<string, unknown>;
  metadata: Record<string, string>;
  warnings: string[];
};

/** The complete result of parsing a CSV file. */
export type ParseResult = {
  headerRowIndex: number;
  mappings: ColumnMapping[];
  rows: ParsedRow[];
  skippedPreambleRows: number;
  errors: string[];
};

/** Log entry for a single parse invocation. */
export type ParseLog = {
  headerDetection: { rowIndex: number | null; matchedCount: number; unmatchedCount: number };
  columnStats: { matched: number; unknown: number; emptySkipped: number; duplicateSkipped: number };
  valueWarnings: Record<string, number>;
};
