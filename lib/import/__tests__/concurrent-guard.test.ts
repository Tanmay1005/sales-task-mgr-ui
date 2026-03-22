import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireImportLock,
  releaseImportLock,
  clearAllLocks,
  isLocked,
} from '../concurrent-guard.js';

describe('concurrent-guard', () => {
  beforeEach(() => {
    clearAllLocks();
  });

  it('acquires lock for a new seller', () => {
    assert.equal(acquireImportLock('seller-1'), true);
    assert.equal(isLocked('seller-1'), true);
  });

  it('rejects concurrent lock for the same seller', () => {
    acquireImportLock('seller-1');
    assert.equal(acquireImportLock('seller-1'), false);
  });

  it('allows concurrent locks for different sellers', () => {
    assert.equal(acquireImportLock('seller-1'), true);
    assert.equal(acquireImportLock('seller-2'), true);
  });

  it('releases lock and allows re-acquisition', () => {
    acquireImportLock('seller-1');
    releaseImportLock('seller-1');
    assert.equal(isLocked('seller-1'), false);
    assert.equal(acquireImportLock('seller-1'), true);
  });

  it('clearAllLocks removes all locks', () => {
    acquireImportLock('seller-1');
    acquireImportLock('seller-2');
    clearAllLocks();
    assert.equal(isLocked('seller-1'), false);
    assert.equal(isLocked('seller-2'), false);
  });

  it('releasing a non-existent lock is a no-op', () => {
    assert.doesNotThrow(() => releaseImportLock('nonexistent'));
  });

  it('isLocked returns false for unknown seller', () => {
    assert.equal(isLocked('unknown'), false);
  });
});
