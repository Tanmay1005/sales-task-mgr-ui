/**
 * In-memory concurrent import guard.
 * Prevents parallel imports for the same seller.
 *
 * Acceptable for single-process Replit deployment.
 * NOT a distributed lock — resets on server restart.
 */

const activeSellers = new Map<string, number>();

/** Maximum import duration before auto-expiring the lock (5 minutes). */
const LOCK_TTL_MS = 5 * 60 * 1000;

/**
 * Attempts to acquire the import lock for a seller.
 * Returns true if the lock was acquired, false if an import is already running.
 */
export function acquireImportLock(sellerId: string): boolean {
  const existing = activeSellers.get(sellerId);
  if (existing !== undefined) {
    // Auto-expire stale locks
    if (Date.now() - existing > LOCK_TTL_MS) {
      activeSellers.delete(sellerId);
    } else {
      return false;
    }
  }
  activeSellers.set(sellerId, Date.now());
  return true;
}

/** Releases the import lock for a seller. Always call this in a finally block. */
export function releaseImportLock(sellerId: string): void {
  activeSellers.delete(sellerId);
}

/** For tests: clears all locks. */
export function clearAllLocks(): void {
  activeSellers.clear();
}

/** For tests: returns whether a seller currently has an active lock. */
export function isLocked(sellerId: string): boolean {
  const existing = activeSellers.get(sellerId);
  if (existing === undefined) return false;
  if (Date.now() - existing > LOCK_TTL_MS) {
    activeSellers.delete(sellerId);
    return false;
  }
  return true;
}
