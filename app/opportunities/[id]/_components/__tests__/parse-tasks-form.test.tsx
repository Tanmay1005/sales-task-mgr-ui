/**
 * Tests for ParseTasksForm component.
 *
 * Covers all 6 UI states: idle, loading, preview, fallback, error, saving.
 * Covers acceptance tests: parse→preview→edit→save, client-side validation,
 * empty results, PARSE_FAILED fallback, BUSY error, navigate-away cleanup.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ParseTasksForm } from '../parse-tasks-form';
import type { ApiResult } from '@/lib/api/errors';
import type { ParsedTask } from '@/lib/ai/types';

// --- Mocks ---

const mockParseTasksAction = vi.fn<
  (opportunityId: string, text: string) => Promise<ApiResult<ParsedTask[]>>
>();

vi.mock('../../parse-tasks/action', () => ({
  parseTasksAction: (...args: [string, string]) => mockParseTasksAction(...args),
}));

const mockCreateTask = vi.fn<
  (
    opportunityId: string,
    task: { title: string; owner?: string; due_date?: string },
  ) => Promise<ApiResult<unknown>>
>();

// --- Helpers ---

function renderForm(props?: Partial<Parameters<typeof ParseTasksForm>[0]>) {
  return render(
    <ParseTasksForm
      opportunityId="opp-123"
      createTask={mockCreateTask}
      {...props}
    />,
  );
}

const SAMPLE_TASKS: ParsedTask[] = [
  { title: 'Demo for VP', owner: 'Vincey', due_date: '2026-03-25' },
  { title: 'Send pricing', owner: null, due_date: null },
];

// --- Setup ---

beforeEach(() => {
  vi.clearAllMocks();
  cleanup();
});

// --- Tests ---

describe('ParseTasksForm', () => {
  describe('idle state', () => {
    it('renders textarea with placeholder and Parse Tasks button', () => {
      renderForm();
      expect(screen.getByLabelText('Task text input')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Enter tasks in natural language...')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Parse Tasks' })).toBeEnabled();
    });
  });

  describe('client-side validation', () => {
    it('shows error when submitting empty text', async () => {
      renderForm();
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Please enter some text to parse.');
      expect(mockParseTasksAction).not.toHaveBeenCalled();
    });

    it('shows error when submitting whitespace-only text', async () => {
      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), '   ');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Please enter some text to parse.');
      expect(mockParseTasksAction).not.toHaveBeenCalled();
    });

    it('clears validation error when user types', async () => {
      renderForm();
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));
      expect(screen.getByRole('alert')).toBeInTheDocument();

      await userEvent.type(screen.getByLabelText('Task text input'), 'hello');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('loading state', () => {
    it('disables textarea and button while loading', async () => {
      let resolveAction: (value: ApiResult<ParsedTask[]>) => void;
      mockParseTasksAction.mockReturnValue(
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
      );

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'Set up demo');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      expect(screen.getByLabelText('Task text input')).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Parsing…' })).toBeDisabled();

      // Resolve to avoid hanging promise
      resolveAction!({ success: true, data: [] });
    });
  });

  describe('preview state', () => {
    it('shows editable table when tasks are returned', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: SAMPLE_TASKS });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'Set up demo');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getAllByLabelText('Task title')).toHaveLength(2);
      });

      const titles = screen.getAllByLabelText('Task title') as HTMLInputElement[];
      expect(titles[0].value).toBe('Demo for VP');
      expect(titles[1].value).toBe('Send pricing');

      const owners = screen.getAllByLabelText('Task owner') as HTMLInputElement[];
      expect(owners[0].value).toBe('Vincey');
      expect(owners[1].value).toBe('');

      expect(screen.getByRole('button', { name: 'Save Tasks' })).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Discard' })).toBeEnabled();
    });

    it('allows editing fields without server call', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: SAMPLE_TASKS });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'Set up demo');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getAllByLabelText('Task title')).toHaveLength(2);
      });

      const titleInput = screen.getAllByLabelText('Task title')[0] as HTMLInputElement;
      await userEvent.clear(titleInput);
      await userEvent.type(titleInput, 'Updated title');
      expect(titleInput.value).toBe('Updated title');

      // No additional server calls after the initial parse
      expect(mockParseTasksAction).toHaveBeenCalledTimes(1);
      expect(mockCreateTask).not.toHaveBeenCalled();
    });

    it('allows removing a row', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: SAMPLE_TASKS });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'Set up demo');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getAllByLabelText('Task title')).toHaveLength(2);
      });

      const removeButtons = screen.getAllByLabelText('Remove task');
      await userEvent.click(removeButtons[0]);
      expect(screen.getAllByLabelText('Task title')).toHaveLength(1);
      expect((screen.getByLabelText('Task title') as HTMLInputElement).value).toBe('Send pricing');
    });

    it('disables Save Tasks button when all rows are removed', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: true,
        data: [{ title: 'Only task', owner: null, due_date: null }],
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'Only task');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByLabelText('Task title')).toBeInTheDocument();
      });

      await userEvent.click(screen.getByLabelText('Remove task'));
      expect(screen.getByRole('button', { name: 'Save Tasks' })).toBeDisabled();
    });
  });

  describe('save flow', () => {
    it('saves each task via createTask and clears preview on success', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: SAMPLE_TASKS });
      mockCreateTask.mockResolvedValue({ success: true, data: { id: 'task-1' } });
      const onSaved = vi.fn();

      renderForm({ onTasksSaved: onSaved });
      await userEvent.type(screen.getByLabelText('Task text input'), 'Set up demo');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Save Tasks' })).toBeEnabled();
      });

      await userEvent.click(screen.getByRole('button', { name: 'Save Tasks' }));

      await waitFor(() => {
        expect(mockCreateTask).toHaveBeenCalledTimes(2);
      });

      expect(mockCreateTask).toHaveBeenCalledWith('opp-123', {
        title: 'Demo for VP',
        owner: 'Vincey',
        due_date: '2026-03-25',
      });
      expect(mockCreateTask).toHaveBeenCalledWith('opp-123', {
        title: 'Send pricing',
      });

      await waitFor(() => {
        expect(onSaved).toHaveBeenCalled();
      });
    });

    it('shows inline error when a title is empty on save', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: true,
        data: [{ title: 'Good task', owner: null, due_date: null }],
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'tasks');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByLabelText('Task title')).toBeInTheDocument();
      });

      const titleInput = screen.getByLabelText('Task title') as HTMLInputElement;
      await userEvent.clear(titleInput);

      await userEvent.click(screen.getByRole('button', { name: 'Save Tasks' }));

      expect(screen.getByRole('alert')).toHaveTextContent('Title is required');
      expect(mockCreateTask).not.toHaveBeenCalled();
    });

    it('shows error when createTask fails', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: true,
        data: [{ title: 'A task', owner: null, due_date: null }],
      });
      mockCreateTask.mockResolvedValue({
        success: false,
        error: 'INTERNAL_ERROR',
        message: 'Database error',
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'tasks');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Save Tasks' })).toBeEnabled();
      });

      await userEvent.click(screen.getByRole('button', { name: 'Save Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Failed to save task');
      });
    });
  });

  describe('error state', () => {
    it('shows error for empty result set', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: [] });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'gibberish');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('No tasks found');
      });
    });

    it('shows BUSY error message', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: false,
        error: 'PARSE_FAILED',
        message: 'Another task is being parsed right now. Please wait ~30 seconds and try again.',
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'parse this');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByText(/wait ~30 seconds/)).toBeInTheDocument();
      });
    });

    it('shows generic error on network failure', async () => {
      mockParseTasksAction.mockRejectedValue(new Error('Network error'));

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'parse this');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
      });
    });

    it('shows RATE_LIMITED error inline', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: false,
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please wait and try again.',
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'parse this');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('alert')).toHaveTextContent('Too many requests');
      });
    });
  });

  describe('fallback state', () => {
    it('shows raw output and manual creation guidance on PARSE_FAILED', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: false,
        error: 'PARSE_FAILED',
        message: 'Could not parse tasks automatically. Please create tasks manually.',
        details: { rawOutput: 'some garbled output from CLI' },
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'parse this');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByText('Could not parse tasks automatically. Please create tasks manually.')).toBeInTheDocument();
        expect(screen.getByText('some garbled output from CLI')).toBeInTheDocument();
      });

      // Raw output in <pre> tag
      const pre = screen.getByText('some garbled output from CLI');
      expect(pre.tagName).toBe('PRE');

      // Try Again button
      expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    });

    it('returns to idle on Try Again', async () => {
      mockParseTasksAction.mockResolvedValue({
        success: false,
        error: 'PARSE_FAILED',
        message: 'Could not parse tasks automatically.',
      });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'parse this');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole('button', { name: 'Try Again' }));
      expect(screen.getByLabelText('Task text input')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Parse Tasks' })).toBeEnabled();
    });
  });

  describe('discard', () => {
    it('returns to idle when Discard is clicked', async () => {
      mockParseTasksAction.mockResolvedValue({ success: true, data: SAMPLE_TASKS });

      renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'demo tasks');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument();
      });

      await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
      expect(screen.getByLabelText('Task text input')).toBeInTheDocument();
    });
  });

  describe('navigate-away cleanup', () => {
    it('discards results if component unmounts during parse', async () => {
      let resolveAction: (value: ApiResult<ParsedTask[]>) => void;
      mockParseTasksAction.mockReturnValue(
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
      );

      const { unmount } = renderForm();
      await userEvent.type(screen.getByLabelText('Task text input'), 'demo tasks');
      await userEvent.click(screen.getByRole('button', { name: 'Parse Tasks' }));

      // Unmount while loading (simulates navigation away)
      unmount();

      // Resolve after unmount — should not throw or update state
      resolveAction!({ success: true, data: SAMPLE_TASKS });

      // No error thrown — state update was safely discarded
    });
  });
});
