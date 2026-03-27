import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db';
import { logger } from '../logger';

export function trackPageView(sellerId: string | null, page: string): void {
  try {
    const db = getDb();
    const id = uuidv4();
    const now = new Date().toISOString();
    db.prepare('INSERT INTO page_views (id, seller_id, page, viewed_at) VALUES (?, ?, ?, ?)').run(
      id, sellerId, page, now
    );
  } catch (err) {
    logger.warn('page_view_failed', 'Failed to track page view', {
      error: err instanceof Error ? err : new Error(String(err)),
      page,
    });
  }
}
