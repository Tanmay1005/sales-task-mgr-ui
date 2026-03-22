'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ColumnMapping, ParseResult } from '@/lib/csv/types.js';
import { KNOWN_MAPPINGS } from '@/lib/csv/column-mappings.js';
import { getFieldLabel } from '@/lib/csv/field-labels.js';
import { DefaultSellerDropdown } from './DefaultSellerDropdown.js';
import { tokens } from '@/lib/design-tokens';

type Seller = { id: string; name: string };

type Props = {
  parseResult: ParseResult;
  /** True when header detection failed — show manual mapping UI */
  headerDetectionFailed: boolean;
  /** Raw CSV headers when header detection failed */
  rawHeaders: string[];
  /** If any rows have empty opportunity.owner */
  hasEmptyOwnerRows: boolean;
  sellers: Seller[];
  sellersLoading: boolean;
  defaultSellerId: string | null;
  onDefaultSellerSelect: (sellerId: string) => void;
  /** Called when manual mappings change (header detection failed mode) */
  onManualMappingsChange: (mappings: Record<string, string>) => void;
};

/** Dropdown options for manual mapping — "not mapped" + all known fields */
const MANUAL_MAPPING_OPTIONS = [
  { value: '', label: '— Not mapped (saved as additional info) —' },
  ...KNOWN_MAPPINGS.map((m) => ({
    value: m.field,
    label: getFieldLabel(m.field),
  })),
];

/**
 * Step 2: Column mapping review.
 *
 * Two modes:
 * 1. Auto-detected headers: show read-only mapping table with status indicators
 * 2. Failed detection: show all columns with dropdown selectors for manual mapping
 */
export function ColumnMappingReview({
  parseResult,
  headerDetectionFailed,
  rawHeaders,
  hasEmptyOwnerRows,
  sellers,
  sellersLoading,
  defaultSellerId,
  onDefaultSellerSelect,
  onManualMappingsChange,
}: Props) {
  // Manual mapping state (only used when headerDetectionFailed)
  const [manualMappings, setManualMappings] = useState<Record<string, string>>({});

  const handleManualChange = useCallback(
    (csvHeader: string, fieldPath: string) => {
      const updated = { ...manualMappings, [csvHeader]: fieldPath };
      setManualMappings(updated);
      onManualMappingsChange(updated);
    },
    [manualMappings, onManualMappingsChange],
  );

  // Track used fields to prevent duplicate manual mappings
  const usedFields = new Set(Object.values(manualMappings).filter(Boolean));

  if (headerDetectionFailed) {
    return (
      <div>
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '6px',
            marginBottom: '1rem',
            color: '#991b1b',
            fontSize: '0.875rem',
          }}
        >
          Could not automatically detect column headers. Please map each column to the correct field.
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
              <th style={{ textAlign: 'left', padding: '0.5rem', color: '#374151' }}>CSV Column</th>
              <th style={{ textAlign: 'left', padding: '0.5rem', color: '#374151' }}>Maps To</th>
            </tr>
          </thead>
          <tbody>
            {rawHeaders.map((header) => {
              const trimmed = header.trim();
              if (!trimmed) return null;
              const currentValue = manualMappings[trimmed] ?? '';
              return (
                <tr key={trimmed} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '0.5rem', fontFamily: 'monospace' }}>{trimmed}</td>
                  <td style={{ padding: '0.5rem' }}>
                    <select
                      value={currentValue}
                      onChange={(e) => handleManualChange(trimmed, e.target.value)}
                      style={{
                        width: '100%',
                        maxWidth: '280px',
                        padding: '0.375rem',
                        borderRadius: '4px',
                        border: '1px solid #d1d5db',
                        fontSize: '0.8125rem',
                      }}
                    >
                      {MANUAL_MAPPING_OPTIONS.map((opt) => (
                        <option
                          key={opt.value}
                          value={opt.value}
                          disabled={opt.value !== '' && opt.value !== currentValue && usedFields.has(opt.value)}
                        >
                          {opt.label}
                          {opt.value !== '' && opt.value !== currentValue && usedFields.has(opt.value)
                            ? ' (already mapped)'
                            : ''}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {hasEmptyOwnerRows && (
          <DefaultSellerDropdown
            sellers={sellers}
            selectedSellerId={defaultSellerId}
            onSelect={onDefaultSellerSelect}
            isLoading={sellersLoading}
          />
        )}
      </div>
    );
  }

  // Auto-detected mode: read-only mapping table
  const matchedCount = parseResult.mappings.filter((m) => m.status === 'matched').length;
  const unknownCount = parseResult.mappings.filter((m) => m.status === 'unknown').length;
  const totalColumns = parseResult.mappings.length;

  return (
    <div>
      <p style={{ color: tokens.colors.gray[500], ...tokens.typography.body, marginBottom: tokens.spacing.md }}>
        <span style={{ fontWeight: 500 }}>{totalColumns} columns</span> detected
        {' — '}
        <span style={{ color: tokens.colors.success[600] }}>{matchedCount} matched</span>
        {unknownCount > 0 && (
          <>, <span style={{ color: tokens.colors.warning[600] }}>{unknownCount} unmapped</span></>
        )}
        {parseResult.skippedPreambleRows > 0 && ` (skipped ${parseResult.skippedPreambleRows} preamble rows)`}.
      </p>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #e5e7eb' }}>
            <th style={{ width: '28px', padding: '0.5rem' }}></th>
            <th style={{ textAlign: 'left', padding: '0.5rem', color: '#374151' }}>CSV Column</th>
            <th style={{ textAlign: 'left', padding: '0.5rem', color: '#374151' }}></th>
            <th style={{ textAlign: 'left', padding: '0.5rem', color: '#374151' }}>Maps To</th>
          </tr>
        </thead>
        <tbody>
          {parseResult.mappings.map((mapping, idx) => (
            <MappingRow
              key={idx}
              mapping={mapping}
              override={manualMappings[mapping.csvHeader.trim()]}
              usedFields={usedFields}
              onOverride={(field) => handleManualChange(mapping.csvHeader.trim(), field)}
            />
          ))}
        </tbody>
      </table>

      {hasEmptyOwnerRows && (
        <DefaultSellerDropdown
          sellers={sellers}
          selectedSellerId={defaultSellerId}
          onSelect={onDefaultSellerSelect}
          isLoading={sellersLoading}
        />
      )}
    </div>
  );
}

function MappingRow({
  mapping,
  override,
  usedFields,
  onOverride,
}: {
  mapping: ColumnMapping;
  override?: string;
  usedFields: Set<string>;
  onOverride: (field: string) => void;
}) {
  const { csvHeader, mappedField, status } = mapping;
  const [editing, setEditing] = useState(false);

  const trimmedHeader = csvHeader.trim();
  if (!trimmedHeader && status === 'empty_skipped') return null;

  const isSkipped = status === 'empty_skipped' || status === 'duplicate_skipped';
  const effectiveField = override !== undefined ? override : (mappedField ?? '');
  const isOverridden = override !== undefined && override !== (mappedField ?? '');
  const isEditable = !isSkipped;

  let indicator: { color: string; symbol: string };
  let label: string;
  let rowStyle: React.CSSProperties = {};

  if (isOverridden) {
    indicator = override ? { color: '#16a34a', symbol: '\u2713' } : { color: '#d97706', symbol: '\u25cf' };
    label = override ? getFieldLabel(override) : 'saved as additional info';
  } else {
    switch (status) {
      case 'matched':
        indicator = { color: '#16a34a', symbol: '\u2713' };
        label = getFieldLabel(mappedField!);
        break;
      case 'unknown':
        indicator = { color: '#d97706', symbol: '\u25cf' };
        label = 'saved as additional info';
        break;
      case 'empty_skipped':
        indicator = { color: '#9ca3af', symbol: '\u2014' };
        label = 'empty column — skipped';
        rowStyle = { opacity: 0.5 };
        break;
      case 'duplicate_skipped':
        indicator = { color: '#9ca3af', symbol: '\u2014' };
        label = `duplicate of ${mappedField ? getFieldLabel(mappedField) : 'unknown'} — skipped`;
        rowStyle = { opacity: 0.5 };
        break;
    }
  }

  return (
    <tr style={{ borderBottom: '1px solid #f3f4f6', ...rowStyle }}>
      <td style={{ padding: '0.5rem', textAlign: 'center' }}>
        <span style={{ color: indicator.color, fontWeight: 600 }}>{indicator.symbol}</span>
      </td>
      <td style={{ padding: '0.5rem', fontFamily: 'monospace' }}>{trimmedHeader || '(empty)'}</td>
      <td style={{ padding: '0.5rem', color: '#9ca3af' }}>&rarr;</td>
      <td style={{ padding: '0.5rem' }}>
        {editing ? (
          <MappingComboInput
            currentValue={effectiveField}
            usedFields={usedFields}
            onCommit={(field) => {
              onOverride(field);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <span
            style={{
              color: (status === 'matched' || isOverridden) ? '#374151' : '#6b7280',
              cursor: isEditable ? 'pointer' : 'default',
            }}
            onClick={() => isEditable && setEditing(true)}
            role={isEditable ? 'button' : undefined}
            tabIndex={isEditable ? 0 : undefined}
            onKeyDown={(e) => {
              if (isEditable && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setEditing(true);
              }
            }}
            title={isEditable ? 'Click to change mapping' : undefined}
          >
            {label}
            {isEditable && (
              <span style={{ color: '#9ca3af', fontSize: '0.75rem', marginLeft: '0.5rem' }}>
                (click to edit)
              </span>
            )}
          </span>
        )}
      </td>
    </tr>
  );
}

/** Text input with typeahead suggestions from known fields, or accept custom text. */
function MappingComboInput({
  currentValue,
  usedFields,
  onCommit,
  onCancel,
}: {
  currentValue: string;
  usedFields: Set<string>;
  onCommit: (field: string) => void;
  onCancel: () => void;
}) {
  const displayLabel = currentValue ? getFieldLabel(currentValue) : '';
  const [text, setText] = useState(displayLabel);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = MANUAL_MAPPING_OPTIONS.filter((opt) => {
    if (opt.value !== '' && opt.value !== currentValue && usedFields.has(opt.value)) return false;
    if (!text.trim()) return true;
    return opt.label.toLowerCase().includes(text.toLowerCase());
  });

  const commit = useCallback((value: string) => {
    onCommit(value);
  }, [onCommit]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (highlightIdx >= 0 && highlightIdx < filtered.length) {
        commit(filtered[highlightIdx].value);
      } else {
        // Accept typed text as-is (custom field name)
        const trimmed = text.trim();
        // Check if it matches a known field label → use the value
        const match = MANUAL_MAPPING_OPTIONS.find(
          (o) => o.label.toLowerCase() === trimmed.toLowerCase(),
        );
        commit(match ? match.value : trimmed);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    }
  }, [highlightIdx, filtered, text, commit, onCancel]);

  return (
    <div style={{ position: 'relative', maxWidth: '320px' }}>
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setHighlightIdx(-1);
        }}
        onKeyDown={handleKeyDown}
        autoFocus
        placeholder="Type to search or enter custom name..."
        aria-label="Map to field"
        className="focus-ring"
        style={{
          width: '100%',
          padding: '0.375rem 0.5rem',
          borderRadius: '4px',
          border: '1px solid #2563eb',
          fontSize: '0.8125rem',
        }}
      />
      {filtered.length > 0 && (
        <ul
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            marginTop: '2px',
            backgroundColor: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: '6px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.07)',
            maxHeight: '200px',
            overflowY: 'auto',
            zIndex: 20,
            listStyle: 'none',
            padding: '0.25rem 0',
            margin: 0,
          }}
          role="listbox"
        >
          {filtered.map((opt, i) => (
            <li
              key={opt.value}
              role="option"
              aria-selected={i === highlightIdx}
              onMouseDown={(e) => {
                e.preventDefault();
                commit(opt.value);
              }}
              onMouseEnter={() => setHighlightIdx(i)}
              style={{
                padding: '0.375rem 0.5rem',
                fontSize: '0.8125rem',
                cursor: 'pointer',
                backgroundColor: i === highlightIdx ? '#eff6ff' : 'transparent',
                color: opt.value === '' ? '#6b7280' : '#374151',
              }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
