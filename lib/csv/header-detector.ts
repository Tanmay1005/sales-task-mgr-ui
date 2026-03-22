/**
 * Header row detection for Salesforce CSV exports.
 *
 * Algorithm (REQ-003):
 * Scan rows top-to-bottom. A row is the header if:
 *   1. At least 3 cell values exactly match known keywords (case-insensitive, trimmed)
 *   2. At least 1 of those matches is from the strong subset
 *
 * All rows above the detected header are metadata preamble — skipped.
 */

import { buildHeaderLookup, isStrongHeader, normalizeHeader, type FieldMapping } from './column-mappings.js';
import type { ColumnMapping } from './types.js';

export type HeaderDetectionResult = {
  found: boolean;
  headerRowIndex: number;
  mappings: ColumnMapping[];
  skippedPreambleRows: number;
};

/**
 * Detect the header row in parsed CSV data.
 * @param rows - 2D array of string cell values from Papa Parse
 * @returns Detection result with mappings
 */
export function detectHeaderRow(rows: string[][]): HeaderDetectionResult {
  const lookup = buildHeaderLookup();

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const row = rows[rowIdx];
    let matchCount = 0;
    let strongMatchCount = 0;

    for (const cell of row) {
      const normalized = normalizeHeader(cell);
      if (normalized === '') continue;
      if (lookup.has(normalized)) {
        matchCount++;
        if (isStrongHeader(normalized)) {
          strongMatchCount++;
        }
      }
    }

    if (matchCount >= 3 && strongMatchCount >= 1) {
      const mappings = buildMappings(row, lookup);
      return {
        found: true,
        headerRowIndex: rowIdx,
        mappings,
        skippedPreambleRows: rowIdx,
      };
    }
  }

  // No header row found
  return {
    found: false,
    headerRowIndex: -1,
    mappings: [],
    skippedPreambleRows: 0,
  };
}

/**
 * Build column mappings for a detected header row.
 * Handles: exact matches, unknown columns, empty headers, duplicate headers.
 */
function buildMappings(
  headerRow: string[],
  lookup: Map<string, FieldMapping>,
): ColumnMapping[] {
  const mappings: ColumnMapping[] = [];
  const usedFields = new Set<string>();

  for (const rawHeader of headerRow) {
    const trimmed = rawHeader.trim();

    // Empty header — skip
    if (trimmed === '') {
      mappings.push({
        csvHeader: rawHeader,
        mappedField: null,
        status: 'empty_skipped',
      });
      continue;
    }

    const normalized = normalizeHeader(trimmed);
    const mapping = lookup.get(normalized);

    if (mapping) {
      // Check for duplicate mapped field
      if (usedFields.has(mapping.field)) {
        mappings.push({
          csvHeader: rawHeader,
          mappedField: mapping.field,
          status: 'duplicate_skipped',
        });
      } else {
        usedFields.add(mapping.field);
        mappings.push({
          csvHeader: rawHeader,
          mappedField: mapping.field,
          status: 'matched',
        });
      }
    } else {
      mappings.push({
        csvHeader: rawHeader,
        mappedField: null,
        status: 'unknown',
      });
    }
  }

  return mappings;
}
