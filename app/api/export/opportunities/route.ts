/**
 * GET /api/export/opportunities?sellerId=xxx — Export all opportunities for a seller as CSV.
 *
 * Joins opportunities → accounts for the full row.
 * Metadata JSON keys are NOT included per REQ-014.
 * Returns a downloadable CSV file with injection prevention applied.
 */

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db/connection';
import { createErrorResponse } from '@/lib/api/errors';
import { buildCsv } from '@/lib/export/csv-builder';

export const runtime = 'nodejs';

const OPPORTUNITY_HEADERS = [
  'Account Name',
  'Opportunity Name',
  'Deal Size',
  'Currency',
  'Stage',
  'Close Date',
  'Probability',
  'Next Step',
  'Lead Source',
  'Type',
  'Age',
  'Created Date',
  'Renewal',
  'Fiscal Period',
];

interface OpportunityRow {
  account_name: string;
  name: string;
  deal_size: number | null;
  deal_currency: string | null;
  stage: string | null;
  close_date: string | null;
  probability: number | null;
  next_step: string | null;
  lead_source: string | null;
  type: string | null;
  age: number | null;
  created_date: string | null;
  renewal: number | null;
  fiscal_period: string | null;
}

function formatDate(isoStr: string | null): string {
  if (!isoStr) return '';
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

    // Query all opportunities for this seller — metadata intentionally excluded (REQ-014)
    const opportunities = db.prepare(`
      SELECT
        a.name AS account_name,
        o.name,
        o.deal_size,
        COALESCE(o.deal_currency, 'USD') AS deal_currency,
        o.stage,
        o.close_date,
        o.probability,
        o.next_step,
        o.lead_source,
        o.type,
        o.age,
        o.created_date,
        o.renewal,
        o.fiscal_period
      FROM opportunities o
      JOIN accounts a ON o.account_id = a.id
      WHERE a.seller_id = ?
      ORDER BY o.deal_size DESC, a.name, o.name
    `).all(sellerId) as OpportunityRow[];

    // Build CSV rows
    const rows = opportunities.map(o => [
      o.account_name ?? '',
      o.name ?? '',
      o.deal_size,
      o.deal_currency ?? 'USD',
      o.stage ?? '',
      formatDate(o.close_date),
      o.probability,
      o.next_step ?? '',
      o.lead_source ?? '',
      o.type ?? '',
      o.age,
      formatDate(o.created_date),
      o.renewal === 1 ? true : o.renewal === 0 ? false : null,
      o.fiscal_period ?? '',
    ]);

    const result = buildCsv(OPPORTUNITY_HEADERS, rows);

    const today = new Date().toISOString().slice(0, 10);
    const filename = `${sanitizeFilename(seller.name)}_opportunities_${today}.csv`;

    console.log(
      `Export: type=opportunities, sellerId=${sellerId}, rows=${result.rowCount}, ` +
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
    console.error('Opportunity export error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      createErrorResponse('EXPORT_FAILED', 'Failed to export opportunities. Please try again.'),
      { status: 500 },
    );
  }
}
