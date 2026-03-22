import { describe, it, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';

// We need to mock execFile before importing the module under test.
// node:test mock.module is experimental; instead we mock at the call site.

// Since parseTasks uses the real execFile, we mock child_process via
// a module-level approach: re-import after mocking.

let mockExecFile: ReturnType<typeof mock.fn>;
let parseTasks: typeof import('../claude-cli').parseTasks;

async function loadModule() {
  // Clear module cache to pick up fresh mock state
  const modulePath = require.resolve('../claude-cli');
  delete require.cache[modulePath];

  // Also clear the types module cache
  const typesPath = require.resolve('../types');
  delete require.cache[typesPath];

  // Mock child_process.execFile
  const cp = require('node:child_process');
  mockExecFile = mock.fn();
  cp.execFile = mockExecFile;

  const mod = require('../claude-cli');
  parseTasks = mod.parseTasks;
}

function simulateExecFile(
  stdout: string | null,
  error?: { code?: string; killed?: boolean; message?: string },
) {
  mockExecFile.mock.mockImplementation(
    (
      _cmd: string,
      _args: string[],
      _opts: Record<string, unknown>,
      callback: (err: unknown, stdout: string, stderr: string) => void,
    ) => {
      if (error) {
        callback(error, '', '');
      } else {
        callback(null, stdout!, '');
      }
    },
  );
}

describe('parseTasks', () => {
  beforeEach(async () => {
    await loadModule();
  });

  it('parses valid JSON output into ParsedTask[]', async () => {
    const cliOutput = JSON.stringify([
      { title: 'Demo', owner: 'Vincey', due_date: '2026-03-25' },
      { title: 'Send proposal', owner: null, due_date: null },
    ]);
    simulateExecFile(cliOutput);

    const result = await parseTasks('Set up a demo');
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.tasks.length, 2);
      assert.deepEqual(result.tasks[0], {
        title: 'Demo',
        owner: 'Vincey',
        due_date: '2026-03-25',
      });
      assert.deepEqual(result.tasks[1], {
        title: 'Send proposal',
        owner: null,
        due_date: null,
      });
    }
  });

  it('invokes execFile with claude binary and -p flag', async () => {
    simulateExecFile('[]');
    await parseTasks('test input');

    assert.equal(mockExecFile.mock.callCount(), 1);
    const call = mockExecFile.mock.calls[0];
    assert.equal(call.arguments[0], 'claude');
    assert.equal(call.arguments[1][0], '-p');
    assert.ok(call.arguments[1][1].includes('test input'));
    assert.equal(call.arguments[2].timeout, 30000);
  });

  it('strips markdown fences from CLI output', async () => {
    const cliOutput = '```json\n[{"title":"Task A","owner":null,"due_date":null}]\n```';
    simulateExecFile(cliOutput);

    const result = await parseTasks('parse this');
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.tasks.length, 1);
      assert.equal(result.tasks[0].title, 'Task A');
    }
  });

  it('returns BUSY when a parse is already in progress', async () => {
    // Make the first call hang
    mockExecFile.mock.mockImplementation(() => {
      // Never calls callback — simulates in-progress
    });

    const first = parseTasks('first call');
    const second = await parseTasks('second call');

    assert.equal(second.success, false);
    if (!second.success) {
      assert.equal(second.error, 'BUSY');
    }

    // Clean up: the first promise will never resolve since we never call the callback,
    // but isBusy gets cleared because we need to test post-busy behavior.
    // Force-resolve by calling the callback from the mock.
    const firstCallback = mockExecFile.mock.calls[0].arguments[3];
    firstCallback(null, '[]', '');
    await first;
  });

  it('clears isBusy after completion, allowing subsequent calls', async () => {
    simulateExecFile('[]');
    const first = await parseTasks('first');
    assert.equal(first.success, true);

    simulateExecFile('[{"title":"Second","owner":null,"due_date":null}]');
    const second = await parseTasks('second');
    assert.equal(second.success, true);
    if (second.success) {
      assert.equal(second.tasks[0].title, 'Second');
    }
  });

  it('returns TIMEOUT when CLI exceeds 30 seconds', async () => {
    simulateExecFile(null, { killed: true, code: 'ETIMEDOUT' });

    const result = await parseTasks('slow input');
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error, 'TIMEOUT');
    }
  });

  it('returns CLI_UNAVAILABLE when claude binary not found', async () => {
    simulateExecFile(null, { code: 'ENOENT' });

    const result = await parseTasks('no binary');
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error, 'CLI_UNAVAILABLE');
    }
  });

  it('returns INVALID_JSON when CLI returns non-JSON', async () => {
    simulateExecFile('Sorry, I cannot parse that.');

    const result = await parseTasks('bad input');
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error, 'INVALID_JSON');
      assert.ok(result.rawOutput);
    }
  });

  it('returns INVALID_JSON when CLI returns JSON but not an array', async () => {
    simulateExecFile('{"title":"Not an array"}');

    const result = await parseTasks('object input');
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error, 'INVALID_JSON');
    }
  });

  it('returns INVALID_JSON when array items lack title field', async () => {
    simulateExecFile('[{"owner":"Bob","due_date":null}]');

    const result = await parseTasks('missing title');
    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error, 'INVALID_JSON');
    }
  });

  it('accepts empty array as valid result', async () => {
    simulateExecFile('[]');

    const result = await parseTasks('nothing here');
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.tasks.length, 0);
    }
  });

  it('truncates user input to 10,000 characters', async () => {
    simulateExecFile('[]');
    const longInput = 'x'.repeat(20_000);
    await parseTasks(longInput);

    const prompt = mockExecFile.mock.calls[0].arguments[1][1] as string;
    // The prompt prefix + 10,000 chars should be less than 10,300 (prefix is ~200 chars)
    assert.ok(prompt.length < 10_300, `Prompt too long: ${prompt.length}`);
    assert.ok(!prompt.includes('x'.repeat(10_001)), 'Input was not truncated');
  });

  it('truncates rawOutput to 500 characters', async () => {
    simulateExecFile('z'.repeat(1000));

    const result = await parseTasks('garbage');
    assert.equal(result.success, false);
    if (!result.success && result.rawOutput) {
      assert.ok(result.rawOutput.length <= 500);
    }
  });

  it('normalizes missing owner/due_date to null', async () => {
    simulateExecFile('[{"title":"Task"}]');

    const result = await parseTasks('minimal');
    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.tasks[0].owner, null);
      assert.equal(result.tasks[0].due_date, null);
    }
  });
});
