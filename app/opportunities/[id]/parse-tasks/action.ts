'use server';

import { parseTasks } from '@/lib/ai/claude-cli';
import type { ParsedTask } from '@/lib/ai/types';
import { createApiError, createApiSuccess, type ApiResult } from '@/lib/api/errors';
import { checkRateLimit, API_RATE_LIMIT } from '@/lib/api/rate-limit';
import { getOpportunityById } from '@/lib/db/opportunities';
import { headers } from 'next/headers';

const MAX_TEXT_LENGTH = 10_000;

function getClientIpFromHeaders(hdrs: Headers): string {
  const forwarded = hdrs.get('x-forwarded-for');
  if (!forwarded) return 'unknown';
  return forwarded.split(',')[0].trim();
}

export async function parseTasksAction(
  opportunityId: string,
  text: string,
): Promise<ApiResult<ParsedTask[]>> {
  // --- Validate inputs ---
  if (!opportunityId || !opportunityId.trim()) {
    return createApiError('VALIDATION_ERROR', 'Opportunity ID is required');
  }

  const trimmed = text?.trim() ?? '';
  if (!trimmed) {
    return createApiError('VALIDATION_ERROR', 'Text input is required');
  }
  if (trimmed.length > MAX_TEXT_LENGTH) {
    return createApiError('VALIDATION_ERROR', 'Text input exceeds maximum length');
  }

  // --- Rate limit (before any DB or CLI work) ---
  const hdrs = await headers();
  const clientIp = getClientIpFromHeaders(hdrs);
  const rateCheck = checkRateLimit(`parse:${clientIp}`, API_RATE_LIMIT);
  if (!rateCheck.allowed) {
    return createApiError('RATE_LIMITED', 'Too many requests. Please wait and try again.');
  }

  // --- Validate opportunity exists ---
  const opportunity = getOpportunityById(opportunityId.trim());
  if (!opportunity) {
    return createApiError('NOT_FOUND', 'Opportunity not found');
  }

  // --- Log request (no PII — text content omitted) ---
  console.log(`Parse request: opportunity=${opportunityId}, textLength=${trimmed.length}`);

  // --- Invoke CLI service ---
  try {
    const result = await parseTasks(trimmed, opportunityId);

    if (result.success) {
      console.log(`Parse result: success, taskCount=${result.tasks.length}`);
      return createApiSuccess(result.tasks);
    }

    // Map CLI service errors to canonical error codes
    console.log(`Parse result: failed, error=${result.error}`);
    switch (result.error) {
      case 'BUSY':
        return createApiError(
          'PARSE_FAILED',
          'Another task is being parsed right now. Please wait ~30 seconds and try again.',
        );
      case 'TIMEOUT':
        return createApiError(
          'PARSE_FAILED',
          'Task parsing timed out. Please create tasks manually.',
        );
      case 'CLI_UNAVAILABLE':
        return createApiError(
          'PARSE_FAILED',
          'Task parsing is unavailable. Please create tasks manually.',
        );
      case 'INVALID_JSON':
        return createApiError(
          'PARSE_FAILED',
          'Could not parse tasks automatically. Please create tasks manually.',
        );
    }
  } catch (err) {
    console.error('Unexpected parse error:', err instanceof Error ? err.message : 'unknown');
    return createApiError('INTERNAL_ERROR', 'An unexpected error occurred. Please try again.');
  }
}
