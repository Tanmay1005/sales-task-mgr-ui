'use client';

import { useState, useCallback } from 'react';
import type { ImportSummary as ImportSummaryData } from '@/lib/import/types.js';

type Props = {
  /** Import summary data from the upsert API. Null if import returned no data. */
  summary: ImportSummaryData | null;
  /** Seller ID for dashboard navigation. */
  sellerId: string;
  /** Called when user clicks "Import Another CSV" to reset wizard to Step 1. */
  onImportAnother: () => void;
};

/** Format a number as USD currency with thousands separators, no decimals. */
export function formatCurrency(value: number | null | undefined): string {
  if (value == null) return '$0';
  return '$' + Math.round(value).toLocaleString('en-US');
}

/** Safe accessor: returns 0 for null/undefined/NaN. */
function safeCount(n: number | null | undefined): number {
  if (n == null || Number.isNaN(n)) return 0;
  return n;
}

/**
 * Import summary display — shown immediately after a successful import.
 *
 * Handles three scenarios:
 * 1. All-success: green banner, stats grid, deal value, optional dedup warning
 * 2. Partial-errors: green banner, stats grid, deal value, error rows section
 * 3. All-errors: red banner, no stats, full error list
 */
export function ImportSummary({ summary, sellerId, onImportAnother }: Props) {
  const [showAllErrors, setShowAllErrors] = useState(false);

  const handleImportAnother = useCallback(() => {
    console.log('[ImportSummary] Action: import-another');
    onImportAnother();
  }, [onImportAnother]);

  const handleGoToDashboard = useCallback(() => {
    console.log(`[ImportSummary] Action: go-to-dashboard, sellerId: ${sellerId}`);
  }, [sellerId]);

  // Null/missing summary — defensive render
  if (!summary) {
    return (
      <div style={{ padding: '1.5rem', textAlign: 'center', color: '#6b7280' }}>
        <p style={{ margin: '0 0 1rem', fontSize: '0.875rem' }}>No import data available.</p>
        <button
          type="button"
          onClick={handleImportAnother}
          style={primaryButtonStyle}
        >
          Import Another CSV
        </button>
      </div>
    );
  }

  const accountsCreated = safeCount(summary.accountsCreated);
  const accountsUpdated = safeCount(summary.accountsUpdated);
  const oppsCreated = safeCount(summary.opportunitiesCreated);
  const oppsUpdated = safeCount(summary.opportunitiesUpdated);
  const totalDealValue = summary.totalDealValue ?? 0;
  const errors = summary.errors ?? [];
  const warnings = summary.warnings ?? [];
  const dedupMethod = summary.dedupMethod;

  const totalRecords = accountsCreated + accountsUpdated + oppsCreated + oppsUpdated;
  const isAllErrors = totalRecords === 0 && errors.length > 0;

  const showDedupWarning = dedupMethod === 'name_based' || dedupMethod === 'mixed';

  // Error display logic: inline if ≤10, collapsible if >10 (show first 5)
  const ERROR_INLINE_LIMIT = 10;
  const ERROR_COLLAPSED_SHOW = 5;
  const errorsToShow = errors.length <= ERROR_INLINE_LIMIT || showAllErrors
    ? errors
    : errors.slice(0, ERROR_COLLAPSED_SHOW);
  const hiddenErrorCount = errors.length - ERROR_COLLAPSED_SHOW;

  // Log that summary was viewed
  // (useEffect avoided intentionally — this is a display-only component, log on render is fine)
  if (typeof window !== 'undefined') {
    console.log(`[ImportSummary] Viewed, sellerId: ${sellerId}`);
  }

  return (
    <div>
      {/* Banner */}
      {isAllErrors ? (
        <div
          role="alert"
          style={{
            padding: '1rem 1.25rem',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.625rem',
          }}
        >
          <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>&#x2716;</span>
          <div>
            <p style={{ margin: 0, fontWeight: 600, color: '#991b1b', fontSize: '1rem' }}>
              Import failed — all rows had validation errors
            </p>
            <p style={{ margin: '0.25rem 0 0', color: '#991b1b', fontSize: '0.875rem' }}>
              No records were saved.
            </p>
          </div>
        </div>
      ) : (
        <div
          role="status"
          style={{
            padding: '1rem 1.25rem',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: '8px',
            marginBottom: '1.5rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.625rem',
          }}
        >
          <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>&#x2714;</span>
          <p style={{ margin: 0, fontWeight: 600, color: '#166534', fontSize: '1rem' }}>
            Import complete
          </p>
        </div>
      )}

      {/* Stats grid — hidden in all-errors scenario */}
      {!isAllErrors && (
        <>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            <StatCard label="Accounts Created" value={accountsCreated} />
            <StatCard label="Accounts Updated" value={accountsUpdated} />
            <StatCard label="Opportunities Created" value={oppsCreated} />
            <StatCard label="Opportunities Updated" value={oppsUpdated} />
          </div>

          {/* Total deal value */}
          <div
            style={{
              padding: '1rem 1.25rem',
              backgroundColor: '#eff6ff',
              border: '1px solid #bfdbfe',
              borderRadius: '8px',
              marginBottom: '1.5rem',
              textAlign: 'center',
            }}
          >
            <p style={{ margin: 0, fontSize: '0.8125rem', color: '#6b7280' }}>
              Total Pipeline Value
            </p>
            <p
              data-testid="deal-value"
              style={{ margin: '0.25rem 0 0', fontSize: '1.5rem', fontWeight: 700, color: '#1e40af' }}
            >
              {formatCurrency(totalDealValue)}
            </p>
          </div>
        </>
      )}

      {/* Dedup warning banner */}
      {showDedupWarning && !isAllErrors && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '6px',
            marginBottom: '1.5rem',
            color: '#92400e',
            fontSize: '0.875rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
          }}
        >
          <span aria-hidden="true" style={{ fontSize: '1rem', lineHeight: '1.4' }}>&#x26A0;</span>
          <span>
            Import used name-based matching. For more reliable dedup, include a Salesforce
            Opportunity ID column in your CSV.
          </span>
        </div>
      )}

      {/* Warnings */}
      {warnings.length > 0 && !isAllErrors && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            borderRadius: '6px',
            marginBottom: '1.5rem',
            fontSize: '0.875rem',
            color: '#92400e',
          }}
        >
          <p style={{ margin: '0 0 0.5rem', fontWeight: 600 }}>Warnings</p>
          <ul style={{ margin: 0, padding: '0 0 0 1.25rem' }}>
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Error rows */}
      {errors.length > 0 && (
        <div
          style={{
            padding: '1rem 1.25rem',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '8px',
            marginBottom: '1.5rem',
          }}
        >
          <p style={{ margin: '0 0 0.75rem', fontWeight: 600, color: '#991b1b', fontSize: '0.875rem' }}>
            {isAllErrors
              ? `All ${errors.length} rows failed validation`
              : `${errors.length} row${errors.length === 1 ? '' : 's'} skipped`}
          </p>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: '0.8125rem',
            }}
          >
            <thead>
              <tr>
                <th
                  style={{
                    textAlign: 'left',
                    padding: '0.375rem 0.5rem',
                    borderBottom: '1px solid #fecaca',
                    color: '#991b1b',
                    fontWeight: 600,
                    width: '80px',
                  }}
                >
                  Row #
                </th>
                <th
                  style={{
                    textAlign: 'left',
                    padding: '0.375rem 0.5rem',
                    borderBottom: '1px solid #fecaca',
                    color: '#991b1b',
                    fontWeight: 600,
                  }}
                >
                  Reason
                </th>
              </tr>
            </thead>
            <tbody>
              {errorsToShow.map((err) => (
                <tr key={err.rowIndex}>
                  <td
                    style={{
                      padding: '0.375rem 0.5rem',
                      borderBottom: '1px solid #fef2f2',
                      color: '#374151',
                    }}
                  >
                    {err.rowIndex}
                  </td>
                  <td
                    style={{
                      padding: '0.375rem 0.5rem',
                      borderBottom: '1px solid #fef2f2',
                      color: '#374151',
                    }}
                  >
                    {err.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Collapsible toggle for >10 errors */}
          {errors.length > ERROR_INLINE_LIMIT && !showAllErrors && (
            <button
              type="button"
              onClick={() => setShowAllErrors(true)}
              style={{
                marginTop: '0.75rem',
                padding: '0.375rem 0.75rem',
                backgroundColor: 'transparent',
                border: '1px solid #fecaca',
                borderRadius: '4px',
                color: '#991b1b',
                fontSize: '0.8125rem',
                cursor: 'pointer',
              }}
            >
              Show {hiddenErrorCount} more
            </button>
          )}
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={handleImportAnother}
          style={{
            padding: '0.5rem 1.25rem',
            backgroundColor: '#ffffff',
            color: '#374151',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '0.875rem',
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Import Another CSV
        </button>
        <a
          href={`/dashboard?seller=${encodeURIComponent(sellerId)}`}
          onClick={handleGoToDashboard}
          style={primaryButtonStyle}
        >
          Go to Dashboard
        </a>
      </div>
    </div>
  );
}

/** Stat card sub-component for the 2x2 grid. */
function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        padding: '0.875rem 1rem',
        backgroundColor: '#f9fafb',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
      }}
    >
      <p style={{ margin: 0, fontSize: '0.75rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.025em' }}>
        {label}
      </p>
      <p style={{ margin: '0.25rem 0 0', fontSize: '1.25rem', fontWeight: 700, color: '#111827' }}>
        {value.toLocaleString()}
      </p>
    </div>
  );
}

const primaryButtonStyle: React.CSSProperties = {
  padding: '0.5rem 1.25rem',
  backgroundColor: '#2563eb',
  color: '#ffffff',
  border: 'none',
  borderRadius: '6px',
  fontSize: '0.875rem',
  fontWeight: 600,
  cursor: 'pointer',
  textDecoration: 'none',
  display: 'inline-block',
  lineHeight: '1.5',
};
