import { NextRequest, NextResponse } from 'next/server';
import { parseCSV, ParseError } from '@/lib/csv/parseCSV';
import { stageImport } from '@/lib/database/importStaging';
import { apiError } from '@/lib/errors';
import { logger } from '@/lib/logger';

function hasNonUtf8Bytes(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer);

  // Check for UTF-16 BOM (FF FE or FE FF)
  if (bytes.length >= 2) {
    if ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF)) {
      return true;
    }
  }

  // Check for invalid UTF-8 sequences
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b <= 0x7F) continue; // ASCII

    // Skip UTF-8 BOM (EF BB BF)
    if (b === 0xEF && i + 2 < bytes.length && bytes[i + 1] === 0xBB && bytes[i + 2] === 0xBF) {
      i += 2;
      continue;
    }

    // Check multi-byte UTF-8 sequences
    let continuationBytes = 0;
    if ((b & 0xE0) === 0xC0) continuationBytes = 1;
    else if ((b & 0xF0) === 0xE0) continuationBytes = 2;
    else if ((b & 0xF8) === 0xF0) continuationBytes = 3;
    else return true; // Invalid leading byte

    if (i + continuationBytes >= bytes.length) return true;
    for (let j = 1; j <= continuationBytes; j++) {
      if ((bytes[i + j] & 0xC0) !== 0x80) return true;
    }
    i += continuationBytes;
  }

  return false;
}

export async function POST(request: NextRequest) {
  try {
    // Check content length (10MB limit for import)
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > 10 * 1024 * 1024) {
      return apiError(413, 'file_too_large', 'File must be under 10MB');
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      return apiError(400, 'invalid_file_type', 'Only .csv files are accepted');
    }

    if (!file.name.toLowerCase().endsWith('.csv')) {
      return apiError(400, 'invalid_file_type', 'Only .csv files are accepted');
    }

    // Check file size after reading
    const buffer = await file.arrayBuffer();

    if (buffer.byteLength === 0) {
      return apiError(400, 'empty_file', 'The uploaded file contains no data');
    }

    if (buffer.byteLength > 10 * 1024 * 1024) {
      return apiError(413, 'file_too_large', 'File must be under 10MB');
    }

    // Encoding validation
    if (hasNonUtf8Bytes(buffer)) {
      return apiError(400, 'unsupported_encoding', 'File must be UTF-8 encoded. Please re-export your CSV as UTF-8.');
    }

    const text = new TextDecoder('utf-8').decode(buffer);
    const result = parseCSV(text);

    // Stage the import
    const { import_token, created_at } = stageImport(result.rows);

    logger.info('import_preview', 'CSV preview generated', {
      sellers: result.sellers.length,
      accounts: result.accounts.length,
      opportunities: result.rows.length,
    });

    return NextResponse.json({
      import_token,
      created_at,
      sellers: result.sellers.length,
      accounts: result.accounts.length,
      opportunities: result.rows.length,
      total_pipeline_value: result.totalPipelineValue,
      warnings: result.warnings,
      seller_names: result.sellers,
    });
  } catch (err) {
    if (err instanceof ParseError) {
      return apiError(400, err.code, err.message);
    }
    logger.error('import_preview_failed', 'Import preview failed', { error: err instanceof Error ? err : new Error(String(err)) });
    return apiError(500, 'internal_error', 'An unexpected error occurred');
  }
}
