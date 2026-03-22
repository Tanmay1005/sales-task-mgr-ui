import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CSP_HEADER,
  SECURITY_HEADERS,
  sanitizeCsvCell,
} from '../security';

describe('CSP_HEADER', () => {
  it('contains default-src, script-src, and style-src directives', () => {
    assert.ok(CSP_HEADER.includes("default-src 'self'"));
    assert.ok(CSP_HEADER.includes("script-src 'self' 'unsafe-inline'"));
    assert.ok(CSP_HEADER.includes("style-src 'self' 'unsafe-inline'"));
  });
});

describe('SECURITY_HEADERS', () => {
  it('includes Content-Security-Policy', () => {
    const csp = SECURITY_HEADERS.find(
      (h) => h.key === 'Content-Security-Policy',
    );
    assert.ok(csp);
    assert.equal(csp.value, CSP_HEADER);
  });

  it('includes X-Content-Type-Options: nosniff', () => {
    const header = SECURITY_HEADERS.find(
      (h) => h.key === 'X-Content-Type-Options',
    );
    assert.ok(header);
    assert.equal(header.value, 'nosniff');
  });

  it('includes X-Frame-Options: DENY', () => {
    const header = SECURITY_HEADERS.find(
      (h) => h.key === 'X-Frame-Options',
    );
    assert.ok(header);
    assert.equal(header.value, 'DENY');
  });

  it('includes Referrer-Policy', () => {
    const header = SECURITY_HEADERS.find(
      (h) => h.key === 'Referrer-Policy',
    );
    assert.ok(header);
    assert.equal(header.value, 'strict-origin-when-cross-origin');
  });
});

describe('sanitizeCsvCell', () => {
  it('prefixes cells starting with = to prevent formula injection', () => {
    assert.equal(sanitizeCsvCell('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  });

  it('prefixes cells starting with +', () => {
    assert.equal(sanitizeCsvCell('+1234'), "'+1234");
  });

  it('prefixes cells starting with -', () => {
    assert.equal(sanitizeCsvCell('-cmd|foo'), "'-cmd|foo");
  });

  it('prefixes cells starting with @', () => {
    assert.equal(sanitizeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  });

  it('prefixes cells starting with tab', () => {
    assert.equal(sanitizeCsvCell('\t=cmd'), "'\t=cmd");
  });

  it('prefixes cells starting with carriage return', () => {
    assert.equal(sanitizeCsvCell('\r=cmd'), "'\r=cmd");
  });

  it('returns normal text unchanged', () => {
    assert.equal(sanitizeCsvCell('Normal text'), 'Normal text');
  });

  it('returns empty string unchanged', () => {
    assert.equal(sanitizeCsvCell(''), '');
  });

  it('returns numeric strings unchanged', () => {
    assert.equal(sanitizeCsvCell('42000'), '42000');
  });

  it('handles leading whitespace before formula char (trims then checks)', () => {
    // Per REQ-013: trim first, check trimmed, prefix original
    assert.equal(sanitizeCsvCell('  =SUM(A1)'), "'  =SUM(A1)");
  });

  it('does not prefix whitespace-only strings', () => {
    assert.equal(sanitizeCsvCell('   '), '   ');
  });
});
