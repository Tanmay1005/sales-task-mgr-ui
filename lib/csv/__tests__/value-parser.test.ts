import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCurrency,
  parsePercentage,
  parseDate,
  parseBoolean,
  parseInteger,
  parseString,
} from '../value-parser.js';

describe('parseCurrency', () => {
  it('parses $47,234,500 → 47234500', () => {
    const r = parseCurrency('$47,234,500');
    assert.equal(r.value, 47234500);
    assert.equal(r.warning, undefined);
  });

  it('parses plain number 1000', () => {
    assert.equal(parseCurrency('1000').value, 1000);
  });

  it('parses $1,234.56', () => {
    assert.equal(parseCurrency('$1,234.56').value, 1234.56);
  });

  it('returns null for "TBD"', () => {
    const r = parseCurrency('TBD');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });

  it('returns null for empty string', () => {
    assert.equal(parseCurrency('').value, null);
    assert.equal(parseCurrency('').warning, undefined);
  });

  it('returns null for European format "EUR 1.234,56"', () => {
    const r = parseCurrency('EUR 1.234,56');
    assert.equal(r.value, null);
    assert.ok(r.warning?.includes('Non-US'));
  });

  it('handles negative currency ($-500)', () => {
    assert.equal(parseCurrency('-$500').value, -500);
  });

  it('returns null for just "-"', () => {
    assert.equal(parseCurrency('-').value, null);
  });
});

describe('parsePercentage', () => {
  it('parses "85%" → 0.85', () => {
    assert.equal(parsePercentage('85%').value, 0.85);
  });

  it('parses "150%" → 1.5 (no clamping)', () => {
    assert.equal(parsePercentage('150%').value, 1.5);
  });

  it('parses "0%" → 0', () => {
    assert.equal(parsePercentage('0%').value, 0);
  });

  it('returns null for empty', () => {
    assert.equal(parsePercentage('').value, null);
  });

  it('returns null for unparseable "abc%"', () => {
    const r = parsePercentage('abc%');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });

  it('treats plain number > 1 as percentage (85 → 0.85)', () => {
    assert.equal(parsePercentage('85').value, 0.85);
  });

  it('treats plain number ≤ 1 as decimal (0.85 → 0.85)', () => {
    assert.equal(parsePercentage('0.85').value, 0.85);
  });
});

describe('parseDate', () => {
  it('parses "1/2/2026" → "2026-01-02" (US locale)', () => {
    assert.equal(parseDate('1/2/2026').value, '2026-01-02');
  });

  it('parses "12/31/2025" → "2025-12-31"', () => {
    assert.equal(parseDate('12/31/2025').value, '2025-12-31');
  });

  it('returns null for invalid "02/30/2026"', () => {
    const r = parseDate('02/30/2026');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });

  it('passes through valid ISO "2026-01-02"', () => {
    assert.equal(parseDate('2026-01-02').value, '2026-01-02');
  });

  it('returns null for empty', () => {
    assert.equal(parseDate('').value, null);
  });

  it('returns null for unrecognized format "Jan 2, 2026"', () => {
    const r = parseDate('Jan 2, 2026');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });

  it('returns null for invalid month "13/01/2026"', () => {
    const r = parseDate('13/01/2026');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });
});

describe('parseBoolean', () => {
  it('"Yes" → true', () => {
    assert.equal(parseBoolean('Yes').value, true);
  });

  it('"Y" → true', () => {
    assert.equal(parseBoolean('Y').value, true);
  });

  it('"true" → true', () => {
    assert.equal(parseBoolean('true').value, true);
  });

  it('"1" → true', () => {
    assert.equal(parseBoolean('1').value, true);
  });

  it('"No" → false', () => {
    assert.equal(parseBoolean('No').value, false);
  });

  it('empty string → false', () => {
    assert.equal(parseBoolean('').value, false);
  });

  it('"maybe" → null with warning', () => {
    const r = parseBoolean('maybe');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });
});

describe('parseInteger', () => {
  it('parses "42"', () => {
    assert.equal(parseInteger('42').value, 42);
  });

  it('parses "1,234"', () => {
    assert.equal(parseInteger('1,234').value, 1234);
  });

  it('returns null for empty', () => {
    assert.equal(parseInteger('').value, null);
  });

  it('returns null for "abc"', () => {
    const r = parseInteger('abc');
    assert.equal(r.value, null);
    assert.ok(r.warning);
  });
});

describe('parseString', () => {
  it('trims whitespace', () => {
    assert.equal(parseString('  hello  ').value, 'hello');
  });

  it('returns null for empty', () => {
    assert.equal(parseString('').value, null);
  });

  it('returns null for whitespace-only', () => {
    assert.equal(parseString('   ').value, null);
  });
});
