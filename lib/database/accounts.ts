import { getDb } from '../db';
import type { Account } from '../schemas';

export function findAccountByNameAndSeller(name: string, sellerId: string): Account | null {
  const db = getDb();
  const normalized = name.replace(/\s+/g, ' ').trim();
  const row = db.prepare(
    'SELECT id, seller_id, name FROM accounts WHERE LOWER(name) = LOWER(?) AND seller_id = ?'
  ).get(normalized, sellerId);
  return (row as Account) || null;
}

export function createAccount(id: string, sellerId: string, name: string): Account {
  const db = getDb();
  const normalized = name.replace(/\s+/g, ' ').trim();
  db.prepare('INSERT INTO accounts (id, seller_id, name) VALUES (?, ?, ?)').run(id, sellerId, normalized);
  return { id, seller_id: sellerId, name: normalized };
}

export function getAccountsBySeller(sellerId: string): Account[] {
  const db = getDb();
  return db.prepare('SELECT id, seller_id, name FROM accounts WHERE seller_id = ? ORDER BY name ASC').all(sellerId) as Account[];
}
