import { getDb } from '../db';
import type { Seller } from '../schemas';

export function hasSellers(): boolean {
  const db = getDb();
  const row = db.prepare('SELECT 1 FROM sellers LIMIT 1').get();
  return !!row;
}

export function getAllSellers(): Seller[] {
  const db = getDb();
  return db.prepare('SELECT id, name, email FROM sellers ORDER BY name ASC').all() as Seller[];
}

export function getSellerById(id: string): Seller | null {
  const db = getDb();
  const row = db.prepare('SELECT id, name, email FROM sellers WHERE id = ?').get(id);
  return (row as Seller) || null;
}

export function findSellerByName(name: string): Seller | null {
  const db = getDb();
  const normalized = name.replace(/\s+/g, ' ').trim();
  const row = db.prepare(
    'SELECT id, name, email FROM sellers WHERE LOWER(REPLACE(name, \'  \', \' \')) = LOWER(?)'
  ).get(normalized);
  return (row as Seller) || null;
}

export function createSeller(id: string, name: string): Seller {
  const db = getDb();
  const normalized = name.replace(/\s+/g, ' ').trim();
  db.prepare('INSERT INTO sellers (id, name) VALUES (?, ?)').run(id, normalized);
  return { id, name: normalized };
}
