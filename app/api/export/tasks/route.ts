/**
 * GET /api/export/tasks?sellerId=xxx — Export all tasks for a seller as CSV.
 *
 * Joins tasks → opportunities → accounts to build the full row.
 * Returns a downloadable CSV file with injection prevention applied.
 */

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/connection';
import { createErrorResponse } from '@/lib/api/errors';
import { buildCsv } from '@/lib/export/csv-builder';

export const runtime = 'nodejs';

const TASK_HEADERS = [
  'Account Name',
  'Opportunity Name',
  'Deal Size',
  'Task Title',
  'Task Description',
  'Owner',
  'Due Date',
  'Status',
  'Created At',
  'Updated At',
];

interface TaskRow {
  account_name: string;
  opportunity_name: string;
  deal_size: number | null;
  title: string;
  description: string | null;
  due_date: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

function formatDate(isoStr: string | null): string {
  if (!isoStr) return '';
  // Already YYYY-MM-DD or datetime — take first 10 chars
  return isoStr.slice(0, 10);
}

function sanitizeFilename(name: string): string {
  return name.replace(/[/\\:*?"<>|]/g, '_');
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const sellerId = url.searchParams.get('sellerId');

  if (!sellerId) {
    return NextResponse.json(
      createErrorResponse('VALIDATION_ERROR', 'Seller ID is required'),
      { status: 400 },
    );
  }

  try {
    const db = getDb();

    // Verify seller exists
    const seller = db.prepare('SELECT id, name FROM sellers WHERE id = ?').get(sellerId) as
      | { id: string; name: string }
      | undefined;

    if (!seller) {
      return NextResponse.json(
        createErrorResponse('NOT_FOUND', 'Seller not found'),
        { status: 404 },
      );
    }

    // Query all tasks for this seller via accounts → opportunities → tasks
    const tasks = db.prepare(`
      SELECT
        a.name AS account_name,
        o.name AS opportunity_name,
        o.deal_size,
        t.title,
        t.description,
        t.due_date,
        t.status,
        t.created_at,
        t.updated_at
      FROM tasks t
      JOIN opportunities o ON t.opportunity_id = o.id
      JOIN accounts a ON o.account_id = a.id
      WHERE a.seller_id = ?
      ORDER BY o.deal_size DESC, a.name, o.name, t.created_at
    `).all(sellerId) as TaskRow[];

    // Build CSV rows
    const rows = tasks.map(t => [
      t.account_name ?? '',
      t.opportunity_name ?? '',
      t.deal_size,
      t.title ?? '',
      t.description ?? '',
      '', // Owner — column not yet in DB schema
      formatDate(t.due_date),
      t.status ?? '',
      formatDate(t.created_at),
      formatDate(t.updated_at),
    ]);

    const result = buildCsv(TASK_HEADERS, rows);

    const today = new Date().toISOString().slice(0, 10);
    const filename = `${sanitizeFilename(seller.name)}_tasks_${today}.csv`;

    console.log(
      `Export: type=tasks, sellerId=${sellerId}, rows=${result.rowCount}, ` +
      `size=${result.sizeBytes}B, sanitizedCells=${result.sanitizedCellCount}`,
    );

    return new NextResponse(result.content, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    console.error('Task export error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      createErrorResponse('EXPORT_FAILED', 'Failed to export tasks. Please try again.'),
      { status: 500 },
    );
  }
}
