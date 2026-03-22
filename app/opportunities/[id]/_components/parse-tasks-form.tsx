'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { parseTasksAction } from '../parse-tasks/action';
import { isApiError, type ApiResult } from '@/lib/api/errors';
import type { ParsedTask } from '@/lib/ai/types';
import { TaskPreviewTable, type PreviewTask } from './task-preview-table';

type UIState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'preview'; tasks: PreviewTask[] }
  | { kind: 'fallback'; rawOutput?: string; message: string }
  | { kind: 'error'; message: string };

type Props = {
  opportunityId: string;
  onTasksSaved?: () => void;
  createTask: (
    opportunityId: string,
    task: { title: string; owner?: string; due_date?: string },
  ) => Promise<ApiResult<unknown>>;
};

function toPreviewTasks(parsed: ParsedTask[]): PreviewTask[] {
  return parsed.map((t) => ({
    title: t.title,
    owner: t.owner ?? '',
    due_date: t.due_date ?? '',
  }));
}

export function ParseTasksForm({ opportunityId, onTasksSaved, createTask }: Props) {
  const [text, setText] = useState('');
  const [uiState, setUIState] = useState<UIState>({ kind: 'idle' });
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleParse = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setValidationError('Please enter some text to parse.');
      return;
    }
    setValidationError('');
    setUIState({ kind: 'loading' });

    let result: ApiResult<ParsedTask[]>;
    try {
      result = await parseTasksAction(opportunityId, trimmed);
    } catch {
      if (!mountedRef.current) return;
      setUIState({ kind: 'error', message: 'Something went wrong. Please try again.' });
      return;
    }

    if (!mountedRef.current) return;

    if (isApiError(result)) {
      if (result.error === 'PARSE_FAILED') {
        const rawOutput =
          result.details?.rawOutput != null ? String(result.details.rawOutput) : undefined;
        setUIState({
          kind: 'fallback',
          rawOutput,
          message: result.message,
        });
      } else {
        setUIState({ kind: 'error', message: result.message });
      }
      return;
    }

    if (result.data.length === 0) {
      setUIState({
        kind: 'error',
        message: 'No tasks found in the provided text. Please try again with different text.',
      });
      return;
    }

    setUIState({ kind: 'preview', tasks: toPreviewTasks(result.data) });
  }, [text, opportunityId]);

  const handleSave = useCallback(
    async (tasks: PreviewTask[]) => {
      setSaving(true);

      for (const task of tasks) {
        const payload: { title: string; owner?: string; due_date?: string } = {
          title: task.title.trim(),
        };
        if (task.owner.trim()) payload.owner = task.owner.trim();
        if (task.due_date) payload.due_date = task.due_date;

        const result = await createTask(opportunityId, payload);

        if (!mountedRef.current) return;

        if (isApiError(result)) {
          setSaving(false);
          setUIState({
            kind: 'error',
            message: `Failed to save task "${task.title}": ${result.message}`,
          });
          return;
        }
      }

      if (!mountedRef.current) return;

      setSaving(false);
      setText('');
      setUIState({ kind: 'idle' });
      onTasksSaved?.();
    },
    [opportunityId, createTask, onTasksSaved],
  );

  const handleDiscard = useCallback(() => {
    setUIState({ kind: 'idle' });
  }, []);

  const isLoading = uiState.kind === 'loading';
  const showTextarea =
    uiState.kind === 'idle' || uiState.kind === 'loading' || uiState.kind === 'error';

  return (
    <div>
      <h3>Parse Tasks</h3>

      {showTextarea && (
        <>
          {uiState.kind === 'error' && (
            <div role="alert" style={{ color: 'red', marginBottom: '0.5rem' }}>
              {uiState.message}
            </div>
          )}

          {validationError && (
            <div role="alert" style={{ color: 'red', marginBottom: '0.5rem' }}>
              {validationError}
            </div>
          )}

          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (validationError) setValidationError('');
            }}
            placeholder="Enter tasks in natural language..."
            disabled={isLoading}
            rows={4}
            aria-label="Task text input"
            style={{ width: '100%', resize: 'vertical' }}
          />

          <div style={{ marginTop: '0.5rem' }}>
            <button onClick={handleParse} disabled={isLoading} type="button">
              {isLoading ? 'Parsing…' : 'Parse Tasks'}
            </button>
          </div>
        </>
      )}

      {uiState.kind === 'preview' && (
        <TaskPreviewTable
          initialTasks={uiState.tasks}
          onSave={handleSave}
          onDiscard={handleDiscard}
          saving={saving}
        />
      )}

      {uiState.kind === 'fallback' && (
        <div>
          <p>{uiState.message}</p>
          {uiState.rawOutput && <pre>{uiState.rawOutput}</pre>}
          <button onClick={handleDiscard} type="button">
            Try Again
          </button>
        </div>
      )}
    </div>
  );
}
