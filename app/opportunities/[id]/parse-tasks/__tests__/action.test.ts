/**
 * Tests for parseTasksAction server action.
 *
 * Mocks: CLI service, opportunity data layer, Next.js headers, rate limiter.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ParseResult } from '@/lib/ai/types';
import type { ApiResult } from '@/lib/api/errors';
import type { ParsedTask } from '@/lib/ai/types';

// --- Mocks ---

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers({ 'x-forwarded-for': '127.0.0.1' })),
}));

const mockParseTasks = vi.fn<(text: string, opportunityId?: string) => Promise<ParseResult>>();
vi.mock('@/lib/ai/claude-cli', () => ({
  parseTasks: (...args: [string, string?]) => mockParseTasks(...args),
}));

const mockGetOpportunityById = vi.fn();
vi.mock('@/lib/db/opportunities', () => ({
  getOpportunityById: (...args: [string]) => mockGetOpportunityById(...args),
}));

const mockCheckRateLimit = vi.fn().mockReturnValue({ allowed: true, retryAfterMs: 0 });
vi.mock('@/lib/api/rate-limit', () => ({
  checkRateLimit: (...args: [string, unknown]) => mockCheckRateLimit(...args),
  API_RATE_LIMIT: { maxRequests: 60, windowMs: 60_000 },
}));

// Import action after mocks are set up
const { parseTasksAction } = await import('../action');

// --- Helpers ---

function expectError(result: ApiResult<ParsedTask[]>, code: string, messagePart: string) {
  expect(result.success).toBe(false);
  if (!result.success) {
    expect(result.error).toBe(code);
    expect(result.message).toContain(messagePart);
  }
}

// --- Test setup ---

const VALID_OPPORTUNITY = {
  id: 'opp-123',
  name: 'Test Deal',
  deal_size: 50000,
  account_id: 'acc-1',
  stage: 'Negotiation',
  close_date: '2026-04-01',
  probability: 0.7,
  next_step: null,
  lead_source: null,
  type: null,
  age: 30,
  created_date: '2026-02-15',
  renewal: false,
  fiscal_period: null,
  metadata: {},
  created_at: '2026-02-15T00:00:00Z',
  updated_at: '2026-03-01T00:00:00Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetOpportunityById.mockReturnValue(VALID_OPPORTUNITY);
  mockCheckRateLimit.mockReturnValue({ allowed: true, retryAfterMs: 0 });
});

// --- Tests ---

describe('parseTasksAction', () => {
  describe('input validation', () => {
    it('rejects empty opportunityId', async () => {
      const result = await parseTasksAction('', 'some text');
      expectError(result, 'VALIDATION_ERROR', 'Opportunity ID is required');
      expect(mockParseTasks).not.toHaveBeenCalled();
    });

    it('rejects whitespace-only opportunityId', async () => {
      const result = await parseTasksAction('   ', 'some text');
      expectError(result, 'VALIDATION_ERROR', 'Opportunity ID is required');
    });

    it('rejects empty text', async () => {
      const result = await parseTasksAction('opp-123', '');
      expectError(result, 'VALIDATION_ERROR', 'Text input is required');
      expect(mockParseTasks).not.toHaveBeenCalled();
    });

    it('rejects whitespace-only text', async () => {
      const result = await parseTasksAction('opp-123', '   \n\t  ');
      expectError(result, 'VALIDATION_ERROR', 'Text input is required');
    });

    it('rejects text exceeding 10,000 characters', async () => {
      const longText = 'a'.repeat(10_001);
      const result = await parseTasksAction('opp-123', longText);
      expectError(result, 'VALIDATION_ERROR', 'Text input exceeds maximum length');
      expect(mockParseTasks).not.toHaveBeenCalled();
    });
  });

  describe('rate limiting', () => {
    it('returns RATE_LIMITED when rate limit exceeded', async () => {
      mockCheckRateLimit.mockReturnValue({ allowed: false, retryAfterMs: 5000 });
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'RATE_LIMITED', 'Too many requests');
      expect(mockParseTasks).not.toHaveBeenCalled();
    });

    it('rate limit is checked before opportunity lookup', async () => {
      mockCheckRateLimit.mockReturnValue({ allowed: false, retryAfterMs: 5000 });
      await parseTasksAction('opp-123', 'parse this');
      expect(mockGetOpportunityById).not.toHaveBeenCalled();
    });
  });

  describe('opportunity validation', () => {
    it('returns NOT_FOUND for non-existent opportunity', async () => {
      mockGetOpportunityById.mockReturnValue(null);
      const result = await parseTasksAction('opp-999', 'parse this');
      expectError(result, 'NOT_FOUND', 'Opportunity not found');
      expect(mockParseTasks).not.toHaveBeenCalled();
    });
  });

  describe('success path', () => {
    it('returns parsed tasks on success', async () => {
      const tasks = [
        { title: 'Demo for VP', owner: 'Vincey', due_date: '2026-03-25' },
        { title: 'Send pricing', owner: null, due_date: null },
      ];
      mockParseTasks.mockResolvedValue({ success: true, tasks });

      const result = await parseTasksAction('opp-123', 'Set up a demo for VP. Send pricing.');
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toEqual(tasks);
      }
    });

    it('passes trimmed text to CLI service', async () => {
      mockParseTasks.mockResolvedValue({ success: true, tasks: [] });
      await parseTasksAction('opp-123', '  some text  ');
      expect(mockParseTasks).toHaveBeenCalledWith('some text', 'opp-123');
    });
  });

  describe('CLI service error mapping', () => {
    it('maps BUSY to PARSE_FAILED with retry message', async () => {
      mockParseTasks.mockResolvedValue({ success: false, error: 'BUSY' });
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'PARSE_FAILED', 'wait ~30 seconds');
    });

    it('maps TIMEOUT to PARSE_FAILED', async () => {
      mockParseTasks.mockResolvedValue({ success: false, error: 'TIMEOUT' });
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'PARSE_FAILED', 'timed out');
    });

    it('maps CLI_UNAVAILABLE to PARSE_FAILED', async () => {
      mockParseTasks.mockResolvedValue({ success: false, error: 'CLI_UNAVAILABLE' });
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'PARSE_FAILED', 'unavailable');
    });

    it('maps INVALID_JSON to PARSE_FAILED', async () => {
      mockParseTasks.mockResolvedValue({ success: false, error: 'INVALID_JSON' });
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'PARSE_FAILED', 'Could not parse tasks automatically');
    });
  });

  describe('unexpected errors', () => {
    it('catches thrown errors and returns INTERNAL_ERROR', async () => {
      mockParseTasks.mockRejectedValue(new Error('Unexpected boom'));
      const result = await parseTasksAction('opp-123', 'parse this');
      expectError(result, 'INTERNAL_ERROR', 'unexpected error');
    });
  });
});
