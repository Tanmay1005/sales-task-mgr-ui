/**
 * POST /api/import/upload — CSV file upload route handler.
 *
 * Accepts multipart form data with a single "file" field.
 * Validates file type, size, and content. Returns parsed data or structured error.
 * Processes entirely in memory — no disk persistence.
 */

import { NextResponse } from 'next/server';
import { createErrorResponse, type ErrorCode } from '@/lib/api/errors';
import { validateAndParse } from '@/lib/csv/upload-validator';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function POST(request: Request): Promise<NextResponse> {
  let fileSize = 0;

  try {
    // Check Content-Length header before reading body
    const contentLength = request.headers.get('content-length');
    if (contentLength && parseInt(contentLength, 10) > MAX_FILE_SIZE + 1024) {
      // Allow small overhead for multipart boundaries
      console.log(`Upload rejected: content-length=${contentLength}, reason=SIZE_LIMIT`);
      return NextResponse.json(
        createErrorResponse('VALIDATION_ERROR', 'File exceeds the 10MB size limit'),
        { status: 413 },
      );
    }

    // Parse multipart form data
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      console.log('Upload rejected: reason=INVALID_FORM_DATA');
      return NextResponse.json(
        createErrorResponse('VALIDATION_ERROR', 'No file uploaded'),
        { status: 400 },
      );
    }

    const file = formData.get('file');

    if (!file || !(file instanceof File)) {
      console.log('Upload rejected: reason=NO_FILE_FIELD');
      return NextResponse.json(
        createErrorResponse('VALIDATION_ERROR', 'No file uploaded'),
        { status: 400 },
      );
    }

    fileSize = file.size;

    // Read file content as text
    const content = await file.text();

    // Run validation pipeline
    const validationResult = validateAndParse(content, file.name, file.size);

    if (!validationResult.ok) {
      const { code, message, httpStatus, details } = validationResult.error;
      console.log(`Upload rejected: size=${fileSize}, reason=${code}`);
      return NextResponse.json(
        createErrorResponse(code as ErrorCode, message, details),
        { status: httpStatus },
      );
    }

    const { result, warnings, parseDurationMs } = validationResult.data;
    console.log(`Upload success: size=${fileSize}, rows=${result.rows.length}, parseMs=${parseDurationMs}`);

    return NextResponse.json({
      success: true,
      data: result,
      ...(warnings.length > 0 ? { warnings } : {}),
    });
  } catch (err) {
    console.error('Upload error:', err instanceof Error ? err.message : 'unknown');
    return NextResponse.json(
      createErrorResponse('INTERNAL_ERROR', 'An unexpected error occurred. Please try again.'),
      { status: 500 },
    );
  }
}
