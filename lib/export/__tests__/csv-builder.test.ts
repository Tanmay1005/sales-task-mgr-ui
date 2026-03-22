import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv } from '../csv-builder';

describe('buildCsv', () => {
  it('builds CSV with headers only when no rows', () => {
    const result = buildCsv(['Name', 'Value'], []);
    assert.equal(result.content, 'Name,Value\r\n');
    assert.equal(result.rowCount, 0);
    assert.equal(result.sanitizedCellCount, 0);
  });

  it('builds CSV with headers and data rows', () => {
    const result = buildCsv(
      ['Name', 'Age'],
      [['Alice', 30], ['Bob', 25]],
    );
    assert.equal(result.content, 'Name,Age\r\nAlice,30\r\nBob,25\r\n');
    assert.equal(result.rowCount, 2);
  });

  it('escapes commas per RFC 4180', () => {
    const result = buildCsv(['Name'], [['Acme, Inc.']]);
    assert.equal(result.content, 'Name\r\n"Acme, Inc."\r\n');
  });

  it('escapes double quotes per RFC 4180', () => {
    const result = buildCsv(['Quote'], [['He said "hi"']]);
    assert.equal(result.content, 'Quote\r\n"He said ""hi"""\r\n');
  });

  it('escapes newlines in cell values', () => {
    const result = buildCsv(['Text'], [['line1\nline2']]);
    assert.equal(result.content, 'Text\r\n"line1\nline2"\r\n');
  });

  it('handles null and undefined as empty strings', () => {
    const result = buildCsv(['A', 'B'], [[null, undefined]]);
    assert.equal(result.content, 'A,B\r\n,\r\n');
  });

  it('renders booleans as true/false', () => {
    const result = buildCsv(['Flag'], [[true], [false]]);
    assert.equal(result.content, 'Flag\r\ntrue\r\nfalse\r\n');
  });

  it('renders numbers as plain strings', () => {
    const result = buildCsv(['Amount'], [[47234500], [0.85]]);
    assert.equal(result.content, 'Amount\r\n47234500\r\n0.85\r\n');
  });

  it('sanitizes formula injection in string cells', () => {
    const result = buildCsv(['Formula'], [['=SUM(A1:A10)']]);
    // Sanitized: '=SUM(A1:A10) — then the ' and = don't trigger RFC quoting
    assert.ok(result.content.includes("'=SUM(A1:A10)"));
    assert.equal(result.sanitizedCellCount, 1);
  });

  it('sanitizes leading dash', () => {
    const result = buildCsv(['Text'], [['-dangerous']]);
    assert.ok(result.content.includes("'-dangerous"));
    assert.equal(result.sanitizedCellCount, 1);
  });

  it('counts multiple sanitized cells', () => {
    const result = buildCsv(
      ['A', 'B'],
      [['=formula', '+cmd'], ['safe', '@inject']],
    );
    assert.equal(result.sanitizedCellCount, 3);
  });

  it('does not sanitize numbers', () => {
    const result = buildCsv(['Amount'], [[-500]]);
    assert.equal(result.content, 'Amount\r\n-500\r\n');
    assert.equal(result.sanitizedCellCount, 0);
  });

  it('reports correct sizeBytes', () => {
    const result = buildCsv(['A'], [['hello']]);
    assert.equal(result.sizeBytes, Buffer.byteLength(result.content, 'utf-8'));
  });

  it('handles headers with commas', () => {
    const result = buildCsv(['Name, First'], [['Alice']]);
    assert.ok(result.content.startsWith('"Name, First"'));
  });

  it('handles mixed types in a row', () => {
    const result = buildCsv(
      ['Name', 'Age', 'Active', 'Notes'],
      [['Alice', 30, true, null]],
    );
    assert.equal(result.content, 'Name,Age,Active,Notes\r\nAlice,30,true,\r\n');
  });

  it('sanitizes whitespace-prefixed formula in cells', () => {
    const result = buildCsv(['Data'], [['  =cmd|calc']]);
    assert.ok(result.content.includes("'  =cmd|calc"));
    assert.equal(result.sanitizedCellCount, 1);
  });
});
