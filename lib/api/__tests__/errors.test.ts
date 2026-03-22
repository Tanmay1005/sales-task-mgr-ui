import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ERROR_STATUS_MAP,
  createErrorResponse,
  createApiError,
  createApiSuccess,
  isApiError,
  getHttpStatus,
  type ErrorCode,
  type ApiResult,
} from '../errors';

describe('ERROR_STATUS_MAP', () => {
  const expectedStatuses: Record<ErrorCode, number> = {
    VALIDATION_ERROR: 400,
    NOT_FOUND: 404,
    IMPORT_FAILED: 500,
    IMPORT_IN_PROGRESS: 409,
    PARSE_FAILED: 500,
    EXPORT_FAILED: 500,
    RATE_LIMITED: 429,
    INTERNAL_ERROR: 500,
  };

  for (const [code, status] of Object.entries(expectedStatuses)) {
    it(`maps ${code} to HTTP ${status}`, () => {
      assert.equal(ERROR_STATUS_MAP[code as ErrorCode], status);
    });
  }
});

describe('getHttpStatus', () => {
  it('returns correct status for known codes', () => {
    assert.equal(getHttpStatus('VALIDATION_ERROR'), 400);
    assert.equal(getHttpStatus('NOT_FOUND'), 404);
    assert.equal(getHttpStatus('RATE_LIMITED'), 429);
  });

  it('falls back to 500 for unknown codes', () => {
    assert.equal(getHttpStatus('TOTALLY_UNKNOWN'), 500);
  });
});

describe('createErrorResponse', () => {
  it('returns error and message fields', () => {
    const result = createErrorResponse('VALIDATION_ERROR', 'Task title is required');
    assert.deepEqual(result, {
      error: 'VALIDATION_ERROR',
      message: 'Task title is required',
    });
  });

  it('includes details when provided', () => {
    const result = createErrorResponse('VALIDATION_ERROR', 'Invalid', { field: 'title' });
    assert.deepEqual(result, {
      error: 'VALIDATION_ERROR',
      message: 'Invalid',
      details: { field: 'title' },
    });
  });

  it('omits details key when not provided', () => {
    const result = createErrorResponse('NOT_FOUND', 'Seller not found');
    assert.equal('details' in result, false);
  });

  it('passes through HTML in message (React handles escaping)', () => {
    const result = createErrorResponse('VALIDATION_ERROR', '<script>alert("xss")</script>');
    assert.equal(result.message, '<script>alert("xss")</script>');
  });
});

describe('createApiError', () => {
  it('returns success: false with error fields', () => {
    const result = createApiError('NOT_FOUND', 'Seller not found');
    assert.deepEqual(result, {
      success: false,
      error: 'NOT_FOUND',
      message: 'Seller not found',
    });
  });

  it('includes details when provided', () => {
    const result = createApiError('VALIDATION_ERROR', 'Bad input', { field: 'name' });
    assert.deepEqual(result, {
      success: false,
      error: 'VALIDATION_ERROR',
      message: 'Bad input',
      details: { field: 'name' },
    });
  });
});

describe('createApiSuccess', () => {
  it('wraps data in success envelope', () => {
    const result = createApiSuccess({ id: 1, name: 'Test' });
    assert.deepEqual(result, { success: true, data: { id: 1, name: 'Test' } });
  });
});

describe('isApiError', () => {
  it('returns true for error results', () => {
    const result: ApiResult<string> = createApiError('INTERNAL_ERROR', 'Something broke');
    assert.equal(isApiError(result), true);
  });

  it('returns false for success results', () => {
    const result: ApiResult<string> = createApiSuccess('hello');
    assert.equal(isApiError(result), false);
  });

  it('narrows type correctly (compile-time check)', () => {
    const result: ApiResult<{ id: number }> = createApiError('NOT_FOUND', 'Missing');
    if (isApiError(result)) {
      // If this compiles, type narrowing works
      const _code: string = result.error;
      const _msg: string = result.message;
      assert.ok(_code);
      assert.ok(_msg);
    }
  });
});
