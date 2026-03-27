import { NextRequest } from 'next/server';
import { getStagedImport, deleteStagedImport } from '@/lib/database/importStaging';
import { commitImport } from '@/lib/csv/commitImport';
import { importConfirmSchema } from '@/lib/schemas';
import { apiError } from '@/lib/errors';
import { logger } from '@/lib/logger';
import { NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = importConfirmSchema.safeParse(body);

    if (!parsed.success) {
      return apiError(400, 'validation_error', 'Import token is required');
    }

    const { import_token } = parsed.data;
    const staged = getStagedImport(import_token);

    if (!staged) {
      return apiError(400, 'invalid_token', 'Import session expired or invalid token');
    }

    const rows = JSON.parse(staged.data);

    // Delete staging first to prevent concurrent confirm
    deleteStagedImport(import_token);

    // Commit the import
    const result = commitImport(rows);

    logger.info('import_confirmed', 'CSV import confirmed and committed', {
      sellers: result.sellers,
      accounts: result.accounts,
      opportunities: result.opportunities,
    });

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An unexpected error occurred';
    if (message.includes('SQLITE_BUSY')) {
      return apiError(503, 'database_busy', 'Database is busy. Please try again.');
    }
    logger.error('import_confirm_failed', 'Import confirm failed', { error: err instanceof Error ? err : new Error(String(err)) });
    return apiError(500, 'internal_error', 'An unexpected error occurred');
  }
}
