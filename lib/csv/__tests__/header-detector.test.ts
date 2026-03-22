import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { detectHeaderRow } from '../header-detector.js';

describe('detectHeaderRow', () => {
  it('detects header after 14 preamble rows', () => {
    // Simulate 14 metadata rows then a header row
    const rows: string[][] = [];
    for (let i = 0; i < 14; i++) {
      rows.push(['Metadata', `Row ${i}`, '']);
    }
    rows.push(['Account Name', 'Opportunity Name', 'Amount', 'Stage', 'Close Date']);
    rows.push(['Acme Corp', 'Big Deal', '$100,000', 'Closed Won', '1/15/2026']);

    const result = detectHeaderRow(rows);
    assert.equal(result.found, true);
    assert.equal(result.headerRowIndex, 14);
    assert.equal(result.skippedPreambleRows, 14);
  });

  it('requires ≥3 matches for detection', () => {
    const rows = [
      ['Account Name', 'Opportunity Name', 'Random Col'],
      ['Acme', 'Deal', 'blah'],
    ];
    // Only 2 known matches — should fail
    const result = detectHeaderRow(rows);
    assert.equal(result.found, false);
  });

  it('requires ≥1 strong subset match', () => {
    // 3 known matches but none from strong subset
    const rows = [
      ['Stage', 'Type', 'Lead Source', 'Next Step'],
      ['Closed', 'New', 'Web', 'Call'],
    ];
    const result = detectHeaderRow(rows);
    assert.equal(result.found, false);
  });

  it('detects header with exactly 3 matches including 1 strong', () => {
    const rows = [
      ['Account Name', 'Stage', 'Lead Source'],
      ['Acme', 'Closed', 'Web'],
    ];
    const result = detectHeaderRow(rows);
    assert.equal(result.found, true);
    assert.equal(result.headerRowIndex, 0);
  });

  it('trims whitespace from headers before matching', () => {
    const rows = [
      ['  Account Name  ', ' Opportunity Name ', ' Amount '],
      ['Acme', 'Deal', '$100'],
    ];
    const result = detectHeaderRow(rows);
    assert.equal(result.found, true);
    assert.equal(result.mappings[0].status, 'matched');
  });

  it('case-insensitive matching', () => {
    const rows = [
      ['ACCOUNT NAME', 'opportunity name', 'AMOUNT'],
      ['Acme', 'Deal', '$100'],
    ];
    const result = detectHeaderRow(rows);
    assert.equal(result.found, true);
  });

  it('marks unknown columns', () => {
    const rows = [
      ['Account Name', 'Opportunity Name', 'Amount', 'Custom Field'],
      ['Acme', 'Deal', '$100', 'foo'],
    ];
    const result = detectHeaderRow(rows);
    const custom = result.mappings.find((m) => m.csvHeader === 'Custom Field');
    assert.equal(custom?.status, 'unknown');
    assert.equal(custom?.mappedField, null);
  });

  it('marks empty headers', () => {
    const rows = [
      ['Account Name', '', 'Opportunity Name', 'Amount'],
      ['Acme', '', 'Deal', '$100'],
    ];
    const result = detectHeaderRow(rows);
    const empty = result.mappings.find((m) => m.csvHeader === '');
    assert.equal(empty?.status, 'empty_skipped');
  });

  it('marks duplicate headers', () => {
    const rows = [
      ['Account Name', 'Opportunity Name', 'Amount', 'Stage', 'Stage'],
      ['Acme', 'Deal', '$100', 'Open', 'Closed'],
    ];
    const result = detectHeaderRow(rows);
    const stages = result.mappings.filter((m) => m.csvHeader === 'Stage');
    assert.equal(stages[0].status, 'matched');
    assert.equal(stages[1].status, 'duplicate_skipped');
  });

  it('returns empty mappings when no rows', () => {
    const result = detectHeaderRow([]);
    assert.equal(result.found, false);
    assert.equal(result.mappings.length, 0);
  });
});
