/**
 * POST /api/import/confirm — Confirm and execute CSV import.
 *
 * Receives parsed CSV data (from the upload step), validates it,
 * and upserts sellers/accounts/opportunities in a single SQLite transaction.
 *
 * Uses an in-memory concurrent guard to prevent parallel imports per seller.
 */

import { NextResponse } from 'next/server';
import { createErrorResponse, getHttpStatus } from '@/lib/api/errors';
import type { ErrorCode } from '@/lib/api/errors';
import { getDb } from '@/lib/db/connection';
import { executeImport } from '@/lib/import/upsert-engine';
import { acquireImportLock, releaseImportLock } from '@/lib/import/concurrent-guard';
import type { ImportRequest } from '@/lib/import/types';

export const runtime = 'nodejs';

export async function POST(request: Request): Promise<NextResponse> {
  let body: ImportRequest;

  try {
    body = await request.json() as ImportRequest;
  } catch {
    return errorResponse('VALIDATION_ERROR', 'Invalid JSON body');
  }

  // Validate request shape
  if (!body.rows || !Array.isArray(body.rows)) {
    return errorResponse('VALIDATION_ERROR', 'No data to import');
  }
  if (body.rows.length === 0) {
    return errorResponse('VALIDATION_ERROR', 'No data to import');
  }
  if (!body.columnMappings || !Array.isArray(body.columnMappings)) {
    return errorResponse('VALIDATION_ERROR', 'Column mappings are required');
  }

  // Resolve the seller ID for the concurrent guard.
  // We need to identify *which* seller this import is for.
  // Use the first valid seller name from the rows or the default.
  const sellerKey = resolveSellerId(body);
  if (!sellerKey) {
    return errorResponse(
      'VALIDATION_ERROR',
      'Could not determine seller. Ensure rows have an opportunity owner or provide a default seller.',
    );
  }

  // Concurrent guard
  if (!acquireImportLock(sellerKey)) {
    return errorResponse(
      'IMPORT_IN_PROGRESS',
      'An import is already in progress for this seller. Please wait for it to complete.',
    );
  }

  try {
    const db = getDb();
    const { summary, durationMs } = executeImport(db, body);

    // If ALL rows failed validation, return 400
    if (summary.errors.length === body.rows.length) {
      return errorResponse('IMPORT_FAILED', 'All rows failed validation. No records were imported.', {
        errors: summary.errors,
      });
    }

    console.log(
      `Import confirmed: seller=${sellerKey}, duration=${durationMs}ms, rows=${body.rows.length}`,
    );

    return NextResponse.json({ success: true, data: summary });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown';
    console.error(`Import DB error: seller=${sellerKey}, error=${message}`);
    return errorResponse(
      'IMPORT_FAILED',
      'Import failed due to a database error. No records were saved.',
    );
  } finally {
    releaseImportLock(sellerKey);
  }
}

/** Resolve a seller key for the concurrent guard. */
function resolveSellerId(body: ImportRequest): string | null {
  // Try default seller first (most common case)
  if (body.defaultSellerName && body.defaultSellerName.trim() !== '') {
    return body.defaultSellerName.trim().toLowerCase();
  }
  // Fall back to first row's owner
  for (const row of body.rows) {
    const owner = row.fields['opportunity.owner'];
    if (owner && typeof owner === 'string' && owner.trim() !== '') {
      return owner.trim().toLowerCase();
    }
  }
  return null;
}

function errorResponse(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): NextResponse {
  const status = getHttpStatus(code);
  return NextResponse.json(createErrorResponse(code, message, details), { status });
}
