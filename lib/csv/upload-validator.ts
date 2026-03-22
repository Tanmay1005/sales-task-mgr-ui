/**
 * CSV upload validation — pure functions for file type, size, and content checks.
 * No side effects, no file I/O, no database access.
 */

import Papa from 'papaparse';
import type { ParseResult } from './types.js';
import { parseCsv } from './csv-parser.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export type UploadValidationError = {
  code: 'VALIDATION_ERROR' | 'IMPORT_FAILED';
  message: string;
  httpStatus: number;
  details?: Record<string, unknown>;
};

export type UploadSuccess = {
  result: ParseResult;
  warnings: string[];
  parseDurationMs: number;
};

export type UploadValidationResult =
  | { ok: true; data: UploadSuccess }
  | { ok: false; error: UploadValidationError };

/** Check file extension (case-insensitive, last segment only). */
export function isValidCsvExtension(filename: string): boolean {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot === -1) return false;
  return filename.slice(lastDot).toLowerCase() === '.csv';
}

/** Validate file size against 10MB limit. */
export function isWithinSizeLimit(sizeBytes: number): boolean {
  return sizeBytes <= MAX_FILE_SIZE;
}

/** Detect likely non-UTF-8 content by scanning for replacement character. */
function hasEncodingIssues(text: string): boolean {
  return text.includes('\uFFFD');
}

/**
 * Full upload validation pipeline.
 * Takes already-read file content (string) plus metadata.
 * Returns structured result or error.
 */
export function validateAndParse(
  content: string,
  filename: string,
  sizeBytes: number,
): UploadValidationResult {
  // 1. Extension check
  if (!isValidCsvExtension(filename)) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Only .csv files are accepted',
        httpStatus: 400,
      },
    };
  }

  // 2. Size check
  if (!isWithinSizeLimit(sizeBytes)) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'File exceeds the 10MB size limit',
        httpStatus: 413,
      },
    };
  }

  // 3. Empty file check
  if (sizeBytes === 0 || content.length === 0) {
    return {
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The uploaded file is empty',
        httpStatus: 400,
      },
    };
  }

  // 4. Encoding warning
  const warnings: string[] = [];
  if (hasEncodingIssues(content)) {
    warnings.push('File may contain non-UTF-8 characters. Some data may be displayed incorrectly.');
  }

  // 5. Parse via csvParser
  const startMs = Date.now();
  const { result } = parseCsv(content);
  const parseDurationMs = Date.now() - startMs;

  // 6. Check for parse errors
  if (result.errors.length > 0) {
    const firstError = result.errors[0];

    // "The uploaded file is empty" from csv-parser
    if (firstError === 'The uploaded file is empty') {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'The uploaded file is empty',
          httpStatus: 400,
        },
      };
    }

    // "No data rows found"
    if (firstError === 'No data rows found') {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'No data rows found',
          httpStatus: 400,
        },
      };
    }

    // Header detection failure
    if (firstError.startsWith('Could not detect column headers')) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: firstError,
          httpStatus: 400,
        },
      };
    }

    // Papa Parse errors (malformed CSV)
    if (firstError === 'This file could not be parsed. Please check the CSV format and try again.') {
      return {
        ok: false,
        error: {
          code: 'IMPORT_FAILED',
          message: firstError,
          httpStatus: 400,
          details: { parserErrors: result.errors.slice(1) },
        },
      };
    }

    // Generic parse error fallback
    return {
      ok: false,
      error: {
        code: 'IMPORT_FAILED',
        message: result.errors[0],
        httpStatus: 400,
        details: { parserErrors: result.errors.slice(1) },
      },
    };
  }

  return {
    ok: true,
    data: { result, warnings, parseDurationMs },
  };
}
