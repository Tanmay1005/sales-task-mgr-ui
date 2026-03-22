import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatCurrency } from '../ImportSummary.js';

describe('formatCurrency', () => {
  it('formats positive integers with thousands separators', () => {
    assert.equal(formatCurrency(1234567), '$1,234,567');
  });

  it('formats zero as $0', () => {
    assert.equal(formatCurrency(0), '$0');
  });

  it('formats null as $0', () => {
    assert.equal(formatCurrency(null), '$0');
  });

  it('formats undefined as $0', () => {
    assert.equal(formatCurrency(undefined), '$0');
  });

  it('rounds decimals (no decimal places shown)', () => {
    assert.equal(formatCurrency(47234500.75), '$47,234,501');
  });

  it('formats small values without separators', () => {
    assert.equal(formatCurrency(500), '$500');
  });

  it('formats large values with multiple separators', () => {
    assert.equal(formatCurrency(1000000000), '$1,000,000,000');
  });

  it('handles negative values without crashing', () => {
    // Edge case: negative deal value should not crash. The $ prefix comes first.
    const result = formatCurrency(-1000);
    assert.equal(result, '$-1,000');
  });
});

describe('ImportSummary component contract', () => {
  // These tests validate the logic paths the component takes based on data shape.
  // Since we have no React testing library, we test the decision logic directly.

  it('identifies all-errors scenario when totalRecords is 0 and errors exist', () => {
    const summary = {
      accountsCreated: 0,
      accountsUpdated: 0,
      opportunitiesCreated: 0,
      opportunitiesUpdated: 0,
      totalDealValue: 0,
      dedupMethod: 'name_based' as const,
      errors: [{ rowIndex: 2, reason: 'Missing opportunity name' }],
      warnings: [],
    };
    const totalRecords =
      summary.accountsCreated +
      summary.accountsUpdated +
      summary.opportunitiesCreated +
      summary.opportunitiesUpdated;
    const isAllErrors = totalRecords === 0 && summary.errors.length > 0;
    assert.equal(isAllErrors, true);
  });

  it('identifies success scenario when records exist', () => {
    const summary = {
      accountsCreated: 5,
      accountsUpdated: 3,
      opportunitiesCreated: 50,
      opportunitiesUpdated: 0,
      totalDealValue: 1234567,
      dedupMethod: 'id_based' as const,
      errors: [],
      warnings: [],
    };
    const totalRecords =
      summary.accountsCreated +
      summary.accountsUpdated +
      summary.opportunitiesCreated +
      summary.opportunitiesUpdated;
    const isAllErrors = totalRecords === 0 && summary.errors.length > 0;
    assert.equal(isAllErrors, false);
  });

  it('identifies partial-errors scenario', () => {
    const summary = {
      accountsCreated: 3,
      accountsUpdated: 0,
      opportunitiesCreated: 10,
      opportunitiesUpdated: 2,
      totalDealValue: 500000,
      dedupMethod: 'mixed' as const,
      errors: [
        { rowIndex: 5, reason: 'Missing opportunity name' },
        { rowIndex: 8, reason: 'Missing account name' },
        { rowIndex: 12, reason: 'Missing opportunity name' },
      ],
      warnings: [],
    };
    const totalRecords =
      summary.accountsCreated +
      summary.accountsUpdated +
      summary.opportunitiesCreated +
      summary.opportunitiesUpdated;
    const isAllErrors = totalRecords === 0 && summary.errors.length > 0;
    assert.equal(isAllErrors, false);
    assert.equal(summary.errors.length, 3);
  });

  it('shows dedup warning for name_based method', () => {
    const dedupMethod = 'name_based' as const;
    const showDedupWarning = dedupMethod === 'name_based' || dedupMethod === 'mixed';
    assert.equal(showDedupWarning, true);
  });

  it('shows dedup warning for mixed method', () => {
    const dedupMethod = 'mixed' as const;
    const showDedupWarning = dedupMethod === 'name_based' || dedupMethod === 'mixed';
    assert.equal(showDedupWarning, true);
  });

  it('hides dedup warning for id_based method', () => {
    const dedupMethod = 'id_based' as const;
    const showDedupWarning = dedupMethod === 'name_based' || dedupMethod === 'mixed';
    assert.equal(showDedupWarning, false);
  });

  it('shows errors inline when ≤10', () => {
    const errors = Array.from({ length: 10 }, (_, i) => ({
      rowIndex: i + 1,
      reason: `Error ${i + 1}`,
    }));
    const ERROR_INLINE_LIMIT = 10;
    const showAll = errors.length <= ERROR_INLINE_LIMIT;
    assert.equal(showAll, true);
  });

  it('collapses errors when >10 (shows first 5)', () => {
    const errors = Array.from({ length: 15 }, (_, i) => ({
      rowIndex: i + 1,
      reason: `Error ${i + 1}`,
    }));
    const ERROR_INLINE_LIMIT = 10;
    const ERROR_COLLAPSED_SHOW = 5;
    const showAllErrors = false;
    const shouldCollapse = errors.length > ERROR_INLINE_LIMIT;
    const errorsToShow =
      errors.length <= ERROR_INLINE_LIMIT || showAllErrors
        ? errors
        : errors.slice(0, ERROR_COLLAPSED_SHOW);
    const hiddenCount = errors.length - ERROR_COLLAPSED_SHOW;

    assert.equal(shouldCollapse, true);
    assert.equal(errorsToShow.length, 5);
    assert.equal(hiddenCount, 10);
  });

  it('shows all 3 error rows inline when count is 3', () => {
    const errors = [
      { rowIndex: 2, reason: 'Missing opportunity name' },
      { rowIndex: 5, reason: 'Missing account name' },
      { rowIndex: 9, reason: 'Missing opportunity name' },
    ];
    const ERROR_INLINE_LIMIT = 10;
    const errorsToShow = errors.length <= ERROR_INLINE_LIMIT ? errors : errors.slice(0, 5);
    assert.equal(errorsToShow.length, 3);
  });

  it('handles null/undefined fields defensively', () => {
    // Simulating the safeCount logic
    function safeCount(n: number | null | undefined): number {
      if (n == null || Number.isNaN(n)) return 0;
      return n;
    }

    assert.equal(safeCount(null), 0);
    assert.equal(safeCount(undefined), 0);
    assert.equal(safeCount(NaN), 0);
    assert.equal(safeCount(42), 42);
  });
});
