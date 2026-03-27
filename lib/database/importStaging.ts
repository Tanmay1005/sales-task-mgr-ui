import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db';

const TTL_MS = 10 * 60 * 1000; // 10 minutes

export interface StagedImport {
  import_token: string;
  data: string; // JSON string of parsed rows
  created_at: string;
}

export function stageImport(parsedData: unknown[]): { import_token: string; created_at: string } {
  const db = getDb();
  const token = uuidv4();
  const now = new Date().toISOString();
  const id = uuidv4();

  db.prepare('INSERT INTO import_staging (id, import_token, data, created_at) VALUES (?, ?, ?, ?)').run(
    id, token, JSON.stringify(parsedData), now
  );

  return { import_token: token, created_at: now };
}

export function getStagedImport(token: string): StagedImport | null {
  const db = getDb();
  const row = db.prepare('SELECT import_token, data, created_at FROM import_staging WHERE import_token = ?').get(token) as StagedImport | undefined;

  if (!row) return null;

  // Check TTL
  const created = new Date(row.created_at).getTime();
  const now = Date.now();
  if (now - created > TTL_MS) {
    // Expired — delete and return null
    db.prepare('DELETE FROM import_staging WHERE import_token = ?').run(token);
    return null;
  }

  return row;
}

export function deleteStagedImport(token: string): void {
  const db = getDb();
  db.prepare('DELETE FROM import_staging WHERE import_token = ?').run(token);
}

export function cleanupExpiredStaging(): void {
  const db = getDb();
  const cutoff = new Date(Date.now() - TTL_MS).toISOString();
  db.prepare('DELETE FROM import_staging WHERE created_at < ?').run(cutoff);
}
