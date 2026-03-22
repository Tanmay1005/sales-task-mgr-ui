/**
 * Canonical error response types and helpers for all API routes and server actions.
 *
 * Usage (server action):
 *   return createApiError('VALIDATION_ERROR', 'Task title is required');
 *
 * Usage (API route):
 *   const status = getHttpStatus('NOT_FOUND');
 *   return Response.json(createErrorResponse('NOT_FOUND', 'Seller not found'), { status });
 *
 * Return type pattern for server actions:
 *   async function myAction(): Promise<ApiResult<MyData>> { ... }
 */

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'IMPORT_FAILED'
  | 'IMPORT_IN_PROGRESS'
  | 'PARSE_FAILED'
  | 'EXPORT_FAILED'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR';

export type ApiError = {
  error: ErrorCode;
  message: string;
  details?: Record<string, unknown>;
};

export type ApiResult<T> =
  | { success: true; data: T }
  | ({ success: false } & ApiError);

/** Maps each error code to its HTTP status code. */
export const ERROR_STATUS_MAP: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  NOT_FOUND: 404,
  IMPORT_FAILED: 500,
  IMPORT_IN_PROGRESS: 409,
  PARSE_FAILED: 500,
  EXPORT_FAILED: 500,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
};

const VALID_ERROR_CODES = new Set<string>(Object.keys(ERROR_STATUS_MAP));

/**
 * Returns the HTTP status code for an error code.
 * Falls back to 500 for unknown codes.
 */
export function getHttpStatus(code: string): number {
  if (VALID_ERROR_CODES.has(code)) {
    return ERROR_STATUS_MAP[code as ErrorCode];
  }
  return 500;
}

/**
 * Creates a plain error response object (for API routes).
 * Logs 500-level errors to console.error.
 */
export function createErrorResponse(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ApiError {
  const status = getHttpStatus(code);
  if (status >= 500) {
    console.error(`[${code}] ${message}`);
  }

  const response: ApiError = { error: code, message };
  if (details !== undefined) {
    response.details = details;
  }
  return response;
}

/**
 * Creates an ApiResult failure (for server actions returning ApiResult<T>).
 * Logs 500-level errors to console.error.
 */
export function createApiError(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): ApiResult<never> {
  return { success: false, ...createErrorResponse(code, message, details) };
}

/** Creates a successful ApiResult. */
export function createApiSuccess<T>(data: T): ApiResult<T> {
  return { success: true, data };
}

/** Type guard that narrows an ApiResult to the failure branch. */
export function isApiError<T>(
  result: ApiResult<T>,
): result is { success: false } & ApiError {
  return result.success === false;
}
