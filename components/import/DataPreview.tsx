'use client';

import type { ParseResult } from '@/lib/csv/types.js';
import { getFieldLabel } from '@/lib/csv/field-labels.js';

type Props = {
  parseResult: ParseResult;
};

/**
 * Step 3: 5-row preview table with human-readable column headers.
 * Shows the first 5 parsed data rows using mapped field names.
 */
export function DataPreview({ parseResult }: Props) {
  const { mappings, rows } = parseResult;
  const previewRows = rows.slice(0, 5);

  // Build columns to display: matched fields + unknown (metadata) columns
  const matchedColumns = mappings
    .filter((m) => m.status === 'matched' && m.mappedField)
    .map((m) => ({
      key: m.mappedField!,
      label: getFieldLabel(m.mappedField!),
      source: 'field' as const,
    }));

  const unknownColumns = mappings
    .filter((m) => m.status === 'unknown')
    .map((m) => ({
      key: m.csvHeader.trim(),
      label: m.csvHeader.trim(),
      source: 'metadata' as const,
    }));

  const columns = [...matchedColumns, ...unknownColumns];

  if (columns.length === 0) {
    return (
      <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>No columns to preview.</p>
    );
  }

  return (
    <div>
      <p style={{ color: '#6b7280', fontSize: '0.875rem', marginBottom: '1rem' }}>
        Showing {previewRows.length} of {rows.length} rows. Review the data below before importing.
      </p>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #e5e7eb', backgroundColor: '#f9fafb' }}>
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{
                    textAlign: 'left',
                    padding: '0.5rem 0.75rem',
                    color: '#374151',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {previewRows.map((row, rowIdx) => (
              <tr
                key={rowIdx}
                style={{
                  borderBottom: '1px solid #f3f4f6',
                  backgroundColor: rowIdx % 2 === 0 ? '#ffffff' : '#f9fafb',
                }}
              >
                {columns.map((col) => {
                  const rawValue =
                    col.source === 'field'
                      ? row.fields[col.key]
                      : row.metadata[col.key];
                  return (
                    <td
                      key={col.key}
                      style={{
                        padding: '0.5rem 0.75rem',
                        color: '#374151',
                        maxWidth: '200px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={formatDisplayValue(rawValue)}
                    >
                      {formatDisplayValue(rawValue)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Format a parsed value for display. */
function formatDisplayValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') {
    // Format currency-like numbers with commas
    if (Number.isInteger(value) && value > 999) {
      return value.toLocaleString();
    }
    if (!Number.isInteger(value)) {
      return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
    }
    return String(value);
  }
  return String(value);
}
