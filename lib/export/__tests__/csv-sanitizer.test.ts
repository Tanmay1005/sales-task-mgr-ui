import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCellValue } from '../csv-sanitizer';

describe('sanitizeCellValue', () => {
  it('returns regular text unchanged', () => {
    assert.equal(sanitizeCellValue('Regular text'), 'Regular text');
  });

  it('returns empty string unchanged', () => {
    assert.equal(sanitizeCellValue(''), '');
  });

  it('prefixes value starting with =', () => {
    assert.equal(sanitizeCellValue('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  });

  it('prefixes value starting with +', () => {
    assert.equal(sanitizeCellValue('+1234567890'), "'+1234567890");
  });

  it('prefixes value starting with -', () => {
    assert.equal(sanitizeCellValue('-normal text'), "'-normal text");
  });

  it('prefixes value starting with @', () => {
    assert.equal(sanitizeCellValue('@SUM(A1)'), "'@SUM(A1)");
  });

  it('prefixes value starting with tab', () => {
    assert.equal(sanitizeCellValue('\tdata'), "'\tdata");
  });

  it('prefixes value starting with carriage return', () => {
    assert.equal(sanitizeCellValue('\rdata'), "'\rdata");
  });

  it('handles leading whitespace before formula char — trims for check, prefixes original', () => {
    const value = '  =cmd|\'  /C calc\'!A0';
    const result = sanitizeCellValue(value);
    assert.equal(result, "'" + value);
  });

  it('handles leading whitespace before +', () => {
    assert.equal(sanitizeCellValue('   +100'), "'   +100");
  });

  it('does not prefix when trimmed value starts with safe char', () => {
    assert.equal(sanitizeCellValue('  Hello'), '  Hello');
  });

  it('does not prefix numbers represented as strings', () => {
    assert.equal(sanitizeCellValue('42'), '42');
  });

  it('does not prefix value starting with single quote', () => {
    assert.equal(sanitizeCellValue("'already safe"), "'already safe");
  });

  it('truncates values exceeding 10,000 characters', () => {
    const longValue = 'A'.repeat(10_001);
    const result = sanitizeCellValue(longValue);
    assert.equal(result.length, 10_000);
  });

  it('truncates then checks for formula chars', () => {
    // A value that becomes dangerous after truncation is not possible
    // since truncation only removes from the end.
    // But a long value starting with = should still be prefixed.
    const longDangerous = '=' + 'B'.repeat(10_001);
    const result = sanitizeCellValue(longDangerous);
    // Truncated to 10000 chars, then prefixed with '
    assert.equal(result.length, 10_001);
    assert.equal(result[0], "'");
    assert.equal(result[1], "=");
  });
});
