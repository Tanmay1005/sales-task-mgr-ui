/**
 * CSV Parser orchestrator.
 *
 * Pure function: takes raw CSV text, returns structured ParseResult.
 * No side effects, no file I/O, no database access.
 *
 * Flow: Papa Parse → header detect → column map → value parse → result
 */

import Papa from 'papaparse';
import { detectHeaderRow } from './header-detector.js';
import { buildHeaderLookup } from './column-mappings.js';
import { parseValue } from './value-parser.js';
import { normalizeHeader } from './column-mappings.js';
import type { ParseResult, ParsedRow, ParseLog } from './types.js';

/**
 * Parse a raw CSV string into structured data.
 *
 * @param csvText - Raw CSV file content (UTF-8 string)
 * @returns ParseResult with header info, mappings, parsed rows, and errors
 */
export function parseCsv(csvText: string): { result: ParseResult; log: ParseLog } {
  const log: ParseLog = {
    headerDetection: { rowIndex: null, matchedCount: 0, unmatchedCount: 0 },
    columnStats: { matched: 0, unknown: 0, emptySkipped: 0, duplicateSkipped: 0 },
    valueWarnings: {},
  };

  // Empty input check
  if (csvText.trim() === '') {
    return {
      result: {
        headerRowIndex: -1,
        mappings: [],
        rows: [],
        skippedPreambleRows: 0,
        errors: ['The uploaded file is empty'],
      },
      log,
    };
  }

  // Step 1: Papa Parse
  const parseResult = Papa.parse<string[]>(csvText, {
    header: false,
    skipEmptyLines: false,
    delimitersToGuess: [',', '\t', '|', ';'],
  });

  // Forward Papa Parse errors
  if (parseResult.errors.length > 0) {
    const errorMessages = parseResult.errors
      .slice(0, 3)
      .map((e) => `Row ${e.row ?? '?'}: ${e.message}`);
    return {
      result: {
        headerRowIndex: -1,
        mappings: [],
        rows: [],
        skippedPreambleRows: 0,
        errors: [
          'This file could not be parsed. Please check the CSV format and try again.',
          ...errorMessages,
        ],
      },
      log,
    };
  }

  const allRows = parseResult.data as string[][];

  // No data check
  if (allRows.length === 0) {
    return {
      result: {
        headerRowIndex: -1,
        mappings: [],
        rows: [],
        skippedPreambleRows: 0,
        errors: ['No data rows found'],
      },
      log,
    };
  }

  // Step 2: Detect header row
  const detection = detectHeaderRow(allRows);
  log.headerDetection.rowIndex = detection.found ? detection.headerRowIndex : null;

  if (!detection.found) {
    // Header not found — return all columns as unknown
    // The wizard caller will show manual mapping UI
    log.headerDetection.matchedCount = 0;
    log.headerDetection.unmatchedCount = 0;
    return {
      result: {
        headerRowIndex: -1,
        mappings: [],
        rows: [],
        skippedPreambleRows: 0,
        errors: [
          'Could not detect column headers. Please ensure your CSV contains columns like Account Name, Opportunity Name, etc.',
        ],
      },
      log,
    };
  }

  const { mappings, headerRowIndex, skippedPreambleRows } = detection;

  // Log column stats
  for (const m of mappings) {
    log.columnStats[
      m.status === 'matched'
        ? 'matched'
        : m.status === 'unknown'
          ? 'unknown'
          : m.status === 'empty_skipped'
            ? 'emptySkipped'
            : 'duplicateSkipped'
    ]++;
  }
  log.headerDetection.matchedCount = log.columnStats.matched;
  log.headerDetection.unmatchedCount = log.columnStats.unknown;

  // Step 3: Identify empty columns (all data cells empty for that column)
  const dataRows = allRows.slice(headerRowIndex + 1);

  // Filter out completely empty trailing rows
  const nonEmptyDataRows = dataRows.filter((row) =>
    row.some((cell) => cell.trim() !== ''),
  );

  if (nonEmptyDataRows.length === 0) {
    return {
      result: {
        headerRowIndex,
        mappings,
        rows: [],
        skippedPreambleRows,
        errors: ['No data rows found'],
      },
      log,
    };
  }

  // Mark columns that are entirely empty across all data rows
  for (let colIdx = 0; colIdx < mappings.length; colIdx++) {
    if (mappings[colIdx].status !== 'matched' && mappings[colIdx].status !== 'unknown') continue;
    const allEmpty = nonEmptyDataRows.every(
      (row) => colIdx >= row.length || row[colIdx].trim() === '',
    );
    if (allEmpty) {
      mappings[colIdx] = {
        ...mappings[colIdx],
        status: 'empty_skipped',
      };
      log.columnStats.emptySkipped++;
      if (mappings[colIdx].mappedField) {
        log.columnStats.matched--;
      } else {
        log.columnStats.unknown--;
      }
    }
  }

  // Step 4: Build header lookup for value type resolution
  const headerLookup = buildHeaderLookup();

  // Step 5: Parse each data row
  const parsedRows: ParsedRow[] = [];
  for (let i = 0; i < nonEmptyDataRows.length; i++) {
    const row = nonEmptyDataRows[i];
    const originalRowIndex = headerRowIndex + 1 + dataRows.indexOf(nonEmptyDataRows[i]) + 1; // 1-based
    const fields: Record<string, unknown> = {};
    const metadata: Record<string, string> = {};
    const warnings: string[] = [];

    for (let colIdx = 0; colIdx < mappings.length; colIdx++) {
      const mapping = mappings[colIdx];
      const rawValue = colIdx < row.length ? row[colIdx] : '';

      // Skip empty and duplicate columns
      if (mapping.status === 'empty_skipped' || mapping.status === 'duplicate_skipped') {
        continue;
      }

      if (mapping.status === 'unknown') {
        // Store unknown columns as metadata (raw string)
        const key = mapping.csvHeader.trim();
        if (key && rawValue.trim() !== '') {
          metadata[key] = rawValue.trim();
        }
        continue;
      }

      // Matched column — parse value
      if (mapping.mappedField) {
        const normalized = normalizeHeader(mapping.csvHeader);
        const fieldMapping = headerLookup.get(normalized);
        const valueType = fieldMapping?.valueType ?? 'string';
        const parsed = parseValue(rawValue, valueType);

        fields[mapping.mappedField] = parsed.value;
        // Store currency code alongside deal_size
        if (mapping.mappedField === 'opportunity.deal_size' && parsed.meta?.currency) {
          fields['opportunity.deal_currency'] = parsed.meta.currency;
        }
        if (parsed.warning) {
          warnings.push(`${mapping.csvHeader}: ${parsed.warning}`);
          const warnKey = valueType;
          log.valueWarnings[warnKey] = (log.valueWarnings[warnKey] ?? 0) + 1;
        }
      }
    }

    parsedRows.push({
      rowIndex: originalRowIndex,
      fields,
      metadata,
      warnings,
    });
  }

  return {
    result: {
      headerRowIndex,
      mappings,
      rows: parsedRows,
      skippedPreambleRows,
      errors: [],
    },
    log,
  };
}
