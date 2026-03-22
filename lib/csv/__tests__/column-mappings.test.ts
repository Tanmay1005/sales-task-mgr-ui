import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHeaderLookup,
  isStrongHeader,
  KNOWN_MAPPINGS,
  STRONG_SUBSET,
} from '../column-mappings.js';

describe('column-mappings', () => {
  it('buildHeaderLookup covers all known headers', () => {
    const lookup = buildHeaderLookup();
    let totalHeaders = 0;
    for (const m of KNOWN_MAPPINGS) {
      for (const h of m.headers) {
        totalHeaders++;
        assert.ok(lookup.has(h), `Missing lookup for "${h}"`);
      }
    }
    assert.ok(totalHeaders >= 25, `Expected ≥25 header entries, got ${totalHeaders}`);
  });

  it('lookup is case-insensitive (all stored lowercase)', () => {
    const lookup = buildHeaderLookup();
    assert.ok(lookup.has('account name'));
    assert.ok(lookup.has('tcv'));
  });

  it('isStrongHeader identifies strong subset members', () => {
    assert.ok(isStrongHeader('Account Name'));
    assert.ok(isStrongHeader('OPPORTUNITY NAME'));
    assert.ok(isStrongHeader('amount'));
    assert.ok(isStrongHeader('Close Date'));
    assert.ok(isStrongHeader('Opportunity Owner'));
  });

  it('isStrongHeader rejects non-strong headers', () => {
    assert.ok(!isStrongHeader('Stage'));
    assert.ok(!isStrongHeader('Type'));
    assert.ok(!isStrongHeader('Lead Source'));
  });

  it('STRONG_SUBSET has exactly 5 entries', () => {
    assert.equal(STRONG_SUBSET.size, 5);
  });

  it('KNOWN_MAPPINGS has 15 field groups', () => {
    assert.equal(KNOWN_MAPPINGS.length, 15);
  });
});
