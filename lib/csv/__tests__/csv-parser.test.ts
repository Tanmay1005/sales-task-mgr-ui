import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../csv-parser.js';

describe('parseCsv — integration', () => {
  it('parses a full CSV with preamble rows', () => {
    const lines = [
      'Report: Sales Pipeline',
      'Generated: 2026-01-15',
      '',
      ...Array(11).fill('metadata,row,data'),
      'Account Name,Opportunity Name,Amount,Stage,Close Date,Probability (%)',
      'Acme Corp,Big Deal,$47234500,Closed Won,1/15/2026,85%',
      'Beta Inc,Small Deal,$1000,Prospecting,12/31/2025,20%',
    ];
    const csv = lines.join('\n');

    const { result, log } = parseCsv(csv);
    assert.equal(result.errors.length, 0);
    assert.equal(result.headerRowIndex, 14);
    assert.equal(result.skippedPreambleRows, 14);
    assert.equal(result.rows.length, 2);

    // Value parsing
    assert.equal(result.rows[0].fields['opportunity.deal_size'], 47234500);
    assert.equal(result.rows[0].fields['opportunity.probability'], 0.85);
    assert.equal(result.rows[0].fields['opportunity.close_date'], '2026-01-15');
    assert.equal(result.rows[0].fields['opportunity.stage'], 'Closed Won');

    // Log stats
    assert.equal(log.headerDetection.rowIndex, 14);
    assert.ok(log.columnStats.matched >= 5);
  });

  it('returns error for empty CSV', () => {
    const { result } = parseCsv('');
    assert.equal(result.errors[0], 'The uploaded file is empty');
    assert.equal(result.rows.length, 0);
  });

  it('returns error when no header detected', () => {
    const csv = 'random,columns,here\na,b,c\n';
    const { result } = parseCsv(csv);
    assert.ok(result.errors[0]?.includes('Could not detect'));
  });

  it('returns error for headers-only CSV (no data rows)', () => {
    const csv = 'Account Name,Opportunity Name,Amount\n';
    const { result } = parseCsv(csv);
    assert.ok(result.errors.some((e) => e.includes('No data rows')));
  });

  it('routes unknown columns to metadata', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Custom Field',
      'Acme,Deal,$100,hello',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].metadata['Custom Field'], 'hello');
  });

  it('handles currency value "TBD" → null with warning', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount',
      'Acme,Deal,TBD',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.deal_size'], null);
    assert.ok(result.rows[0].warnings.length > 0);
  });

  it('handles invalid date "02/30/2026" → null with warning', () => {
    const csv = [
      'Account Name,Opportunity Name,Close Date',
      'Acme,Deal,02/30/2026',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.close_date'], null);
    assert.ok(result.rows[0].warnings.some((w) => w.includes('Invalid date')));
  });

  it('parses boolean "Yes" → true, empty → false', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Renewal',
      'Acme,Deal A,$100,Yes',
      'Beta,Deal B,$200,',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.renewal'], true);
    assert.equal(result.rows[1].fields['opportunity.renewal'], false);
  });

  it('marks entirely empty columns as empty_skipped', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Lead Source',
      'Acme,Deal,$100,',
      'Beta,Deal2,$200,',
    ].join('\n');
    const { result } = parseCsv(csv);
    const leadSource = result.mappings.find(
      (m) => m.csvHeader === 'Lead Source',
    );
    assert.equal(leadSource?.status, 'empty_skipped');
  });

  it('handles duplicate column headers', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Stage,Stage',
      'Acme,Deal,$100,Open,Closed',
    ].join('\n');
    const { result } = parseCsv(csv);
    const stages = result.mappings.filter(
      (m) => m.csvHeader === 'Stage',
    );
    assert.equal(stages[0].status, 'matched');
    assert.equal(stages[1].status, 'duplicate_skipped');
  });

  it('handles alternative header names (TCV, Owner, Deal Stage)', () => {
    const csv = [
      'Account Name,Opportunity Name,TCV,Owner,Deal Stage',
      'Acme,Deal,$500,John,Negotiation',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.deal_size'], 500);
    assert.equal(result.rows[0].fields['opportunity.owner'], 'John');
    assert.equal(result.rows[0].fields['opportunity.stage'], 'Negotiation');
  });

  it('handles header with extra whitespace', () => {
    const csv = [
      '  Account Name  , Opportunity Name , Amount ',
      'Acme,Deal,$100',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.errors.length, 0);
    assert.equal(result.rows[0].fields['account.name'], 'Acme');
  });

  it('percentage 150% → 1.5 (no clamping)', () => {
    const csv = [
      'Account Name,Opportunity Name,Probability (%)',
      'Acme,Deal,150%',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.probability'], 1.5);
  });

  it('European currency "EUR 1.234,56" → null with warning', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount',
      'Acme,Deal,"EUR 1.234,56"',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.deal_size'], null);
    assert.ok(result.rows[0].warnings.some((w) => w.includes('Non-US')));
  });

  it('parses SF Opportunity ID column', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Opportunity ID',
      'Acme,Deal,$100,006xxx123',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.sf_opportunity_id'], '006xxx123');
  });

  it('parses Age (Days) as integer', () => {
    const csv = [
      'Account Name,Opportunity Name,Amount,Age (Days)',
      'Acme,Deal,$100,45',
    ].join('\n');
    const { result } = parseCsv(csv);
    assert.equal(result.rows[0].fields['opportunity.age'], 45);
  });

  it('provides row index (1-based) relative to original CSV', () => {
    const csv = [
      'Preamble row 1',
      'Preamble row 2',
      'Account Name,Opportunity Name,Amount',
      'Acme,Deal,$100',
    ].join('\n');
    const { result } = parseCsv(csv);
    // Header at row index 2 (0-based), data starts at index 3 (0-based) = row 4 (1-based)
    assert.ok(result.rows[0].rowIndex > result.headerRowIndex);
  });

  it('handles Windows CRLF line endings', () => {
    const csv = 'Account Name,Opportunity Name,Amount\r\nAcme,Deal,$100\r\n';
    const { result } = parseCsv(csv);
    assert.equal(result.errors.length, 0);
    assert.equal(result.rows.length, 1);
  });
});
