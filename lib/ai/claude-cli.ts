import { execFile } from 'node:child_process';
import type { ParsedTask, ParseResult } from './types';

const MAX_INPUT_LENGTH = 10_000;
const TIMEOUT_MS = 30_000;

let isBusy = false;

function stripMarkdownFences(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
  return fenced ? fenced[1].trim() : raw.trim();
}

function validateTasks(parsed: unknown): parsed is ParsedTask[] {
  if (!Array.isArray(parsed)) return false;
  return parsed.every(
    (item) =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as Record<string, unknown>).title === 'string',
  );
}

export async function parseTasks(
  text: string,
  opportunityId?: string,
): Promise<ParseResult> {
  if (isBusy) {
    return { success: false, error: 'BUSY' };
  }

  const truncated = text.slice(0, MAX_INPUT_LENGTH);

  const prompt = `Parse the following text into a JSON array of tasks. Each task must have: title (string), owner (string or null), due_date (ISO 8601 date string or null). Return ONLY valid JSON, no markdown fences, no explanation. Text: ${truncated}`;

  isBusy = true;
  console.log(`CLI parse started${opportunityId ? ` for opportunity ${opportunityId}` : ''}`);

  try {
    const raw = await new Promise<string>((resolve, reject) => {
      execFile(
        'claude',
        ['-p', prompt],
        { timeout: TIMEOUT_MS },
        (error, stdout, stderr) => {
          if (error) {
            reject(error);
          } else {
            resolve(stdout);
          }
        },
      );
    });

    const cleaned = stripMarkdownFences(raw);

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      console.error('CLI parse failed: INVALID_JSON');
      return {
        success: false,
        error: 'INVALID_JSON',
        rawOutput: raw.slice(0, 500),
      };
    }

    if (!validateTasks(parsed)) {
      console.error('CLI parse failed: INVALID_JSON');
      return {
        success: false,
        error: 'INVALID_JSON',
        rawOutput: raw.slice(0, 500),
      };
    }

    const tasks: ParsedTask[] = parsed.map((item) => ({
      title: item.title,
      owner: item.owner ?? null,
      due_date: item.due_date ?? null,
    }));

    console.log(`CLI parse succeeded: ${tasks.length} task(s)`);
    return { success: true, tasks };
  } catch (err: unknown) {
    const error = err as NodeJS.ErrnoException & { killed?: boolean };

    if (error.code === 'ENOENT') {
      console.error('CLI parse failed: CLI_UNAVAILABLE');
      return { success: false, error: 'CLI_UNAVAILABLE' };
    }

    if (error.killed || error.code === 'ETIMEDOUT') {
      console.error('CLI parse failed: TIMEOUT');
      return { success: false, error: 'TIMEOUT' };
    }

    console.error('CLI parse failed: INVALID_JSON');
    return {
      success: false,
      error: 'INVALID_JSON',
      rawOutput: (error.message || '').slice(0, 500),
    };
  } finally {
    isBusy = false;
  }
}
